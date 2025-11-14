import { whenComputed } from '@bigmistqke/solid-whenever'
import { acceptCompletion, autocompletion, completionStatus } from '@codemirror/autocomplete'
import { indentLess, indentMore } from '@codemirror/commands'
import { javascript } from '@codemirror/lang-javascript'
import { indentUnit } from '@codemirror/language'
import type { Extension } from '@codemirror/state'
import { keymap, ViewUpdate } from '@codemirror/view'
import { trackDeep } from '@solid-primitives/deep'
import { basicSetup, EditorView } from 'codemirror'
import * as Comlink from 'comlink'
import {
  Accessor,
  createComputed,
  createContext,
  createEffect,
  createResource,
  mapArray,
  mergeProps,
  on,
  onCleanup,
  ParentProps,
  splitProps,
  useContext,
} from 'solid-js'
import type TS from 'typescript'
import {
  tsAutocomplete,
  tsFacet,
  tsGoto,
  tsHover,
  tsLinter,
  tsSync,
  tsTwoslash,
} from './codemirror-ts'
import './index.css'
import type { LSPAPI } from './types'
import { createDebug } from './utils'
export * from './use-ata'

const debug = createDebug('solid-codemirror-ts', true)

interface LSPContext extends Omit<LSPProviderProps, 'children'> {
  api: Comlink.Remote<LSPAPI>
  initialized: Accessor<boolean>
}

const lspContext = createContext<LSPContext>()

function useLSPContext() {
  const context = useContext(lspContext)
  if (!context) {
    throw new Error(`Expected context to be defined`)
  }
  return context
}

export interface LSPProviderProps extends ParentProps {
  packages?: Array<string>
  tsconfig?: TS.CompilerOptions
  files: Record<string, string>
}

export function LSPProvider(props: LSPProviderProps) {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), {
    type: 'module',
  })
  const api = Comlink.wrap<LSPAPI>(worker)
  const [initialized] = createResource(() => api.initialize().then(() => true))
  const context = mergeProps(
    {
      api,
      initialized() {
        return !!initialized()
      },
    },
    splitProps(props, ['children'])[1],
  )

  whenComputed(
    () => props.tsconfig,
    options => api.setCompilerOptions(options),
  )

  whenComputed(initialized, () => {
    createComputed(
      mapArray(
        () => Object.keys(props.files),
        path => {
          createComputed(() => {
            debug('api.updateFile', {
              path: `file:///${path}`,
              code: props.files[path]!,
            })
            api.updateFile({
              path: `file:///${path}`,
              code: props.files[path]!,
            })
          })
          onCleanup(() => api.deleteFile(`file:///${path}`))
        },
      ),
    )
  })

  return <lspContext.Provider value={context}>{props.children}</lspContext.Provider>
}

export interface CodeMirrorProps {
  path: string
  theme?: Extension
  onInput?(event: { path: string; source: string; update: ViewUpdate }): void
  onEditor?(editor: EditorView): void
  config?: {
    tsSync?: Parameters<typeof tsSync>[0]
    tsHover?: Parameters<typeof tsHover>[0]
    tsGoto?: Parameters<typeof tsGoto>[0]
  }
}

export function CodeMirror(props: CodeMirrorProps) {
  const lsp = useLSPContext()
  let container!: HTMLDivElement

  function createEditor(extensions: Array<Extension>) {
    const editor = new EditorView({
      parent: container,
      doc: lsp.files[props.path],
      extensions: [
        basicSetup,
        javascript({
          typescript: true,
          jsx: true,
        }),
        ...(props.theme ? [props.theme] : []),
        keymap.of([
          {
            key: 'Tab',
            preventDefault: true,
            shift: indentLess,
            run: e => {
              if (!completionStatus(e.state)) return indentMore(e)
              return acceptCompletion(e)
            },
          },
        ]),
        indentUnit.of('  '),
        EditorView.updateListener.of(update => {
          if (update.docChanged) {
            const source = editor.state.doc.toString()
            debug('onInput', { path: props.path, source, update })
            props.onInput?.({ path: props.path, source, update })
          }
        }),
        ...extensions,
      ],
    })

    return editor
  }

  createEffect(
    on(
      () => [lsp.initialized(), trackDeep(props.config ?? {})] as const,
      ([initialized], _, previousEditor: EditorView | undefined) => {
        // Preserve selection and focus state from previous editor
        const selection = previousEditor?.state.selection
        const shouldFocus = previousEditor?.hasFocus

        // Cleanup previous editor
        previousEditor?.destroy()

        const editor = createEditor(
          initialized
            ? [
                autocompletion({ override: [tsAutocomplete()] }),
                tsFacet.of({
                  worker: lsp.api,
                  path: `file:///${props.path}`,
                }),
                tsGoto(props.config?.tsGoto),
                tsHover({ ...props.config?.tsHover, theme: props.theme }),
                tsLinter(),
                tsSync(props.config?.tsSync),
                tsTwoslash(),
              ]
            : [],
        )

        // Restore selection and focus if we had a previous editor
        if (selection) {
          editor.dispatch({ selection })
          if (shouldFocus) {
            editor.focus()
          }
        }

        props.onEditor?.(editor)

        createComputed(
          on(
            () => props.path,
            path => {
              const facetConfig = editor.state.facet(tsFacet)
              if (!facetConfig) return
              debug('update facetConfig.path', `file:///${path}`)
              facetConfig.path = `file:///${path}`
            },
          ),
        )

        return editor
      },
    ),
  )

  return (
    <div style="all: initial; width: 100%; height: 100%; overflow: auto;">
      <div ref={container} />
    </div>
  )
}
