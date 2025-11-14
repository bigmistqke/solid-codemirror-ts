import { whenComputed } from '@bigmistqke/solid-whenever'
import { acceptCompletion, autocompletion, completionStatus } from '@codemirror/autocomplete'
import { indentLess, indentMore } from '@codemirror/commands'
import { javascript } from '@codemirror/lang-javascript'
import { indentUnit } from '@codemirror/language'
import { oneDark } from '@codemirror/theme-one-dark'
import { keymap, ViewUpdate } from '@codemirror/view'
import {
  tsAutocomplete,
  tsFacet,
  tsGoto,
  tsHover,
  tsLinter,
  tsSync,
  tsTwoslash,
} from '@valtown/codemirror-ts'
import { basicSetup, EditorView } from 'codemirror'
import * as Comlink from 'comlink'
import {
  createComputed,
  createContext,
  createEffect,
  createResource,
  mapArray,
  mergeProps,
  on,
  onCleanup,
  ParentProps,
  Resource,
  splitProps,
  useContext,
} from 'solid-js'
import type TS from 'typescript'
import './index.css'
import type { LSPAPI } from './types'
import { createDebug } from './utils'
export * from './use-ata'

const debug = createDebug('solid-codemirror-ts', true)

interface LSPContext extends Omit<CodeMirrorProviderProps, 'children'> {
  comlink: Comlink.Remote<LSPAPI>
  api: Resource<Comlink.Remote<LSPAPI>>
}

const lspContext = createContext<LSPContext>()

function useLSPContext() {
  const context = useContext(lspContext)
  if (!context) {
    throw new Error(`Expected context to be defined`)
  }
  return context
}

export interface CodeMirrorProviderProps extends ParentProps {
  packages?: Array<string>
  tsconfig?: TS.CompilerOptions
  files: Record<string, string>
}

export function LSPProvider(props: CodeMirrorProviderProps) {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), {
    type: 'module',
  })
  const comlink = Comlink.wrap<LSPAPI>(worker)
  const [api] = createResource(() => comlink.initialize().then(() => comlink))
  const context = mergeProps({ api, comlink }, splitProps(props, ['children'])[1])

  whenComputed(api, api => {
    whenComputed(
      () => props.tsconfig,
      options => api.setCompilerOptions(options),
    )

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

  createEffect(
    on(
      () => ({ path: props.path, config: { ...props.config } }),
      ({ path, config }) => {
        const editor = new EditorView({
          parent: container,
          doc: lsp.files[props.path],
          extensions: [
            basicSetup,
            javascript({
              typescript: true,
              jsx: true,
            }),
            oneDark,
            autocompletion({ override: [tsAutocomplete()] }),
            tsFacet.of({
              worker: lsp.comlink,
              path: `file:///${path}`,
            }),
            tsGoto(config.tsGoto),
            tsHover(config.tsHover),
            tsLinter(),
            tsSync(config.tsSync),
            tsTwoslash(),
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
          ],
        })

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
      },
    ),
  )

  return (
    <div style="all: initial; width: 100%; height: 100%; overflow: auto;">
      <div ref={container} />
    </div>
  )
}
