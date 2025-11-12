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
  tsLinterWorker,
  tsSync,
  tsTwoslash,
} from '@valtown/codemirror-ts'
import { basicSetup, EditorView } from 'codemirror'
import * as Comlink from 'comlink'
import {
  createComputed,
  createContext,
  createResource,
  mapArray,
  mergeProps,
  on,
  onCleanup,
  onMount,
  ParentProps,
  Resource,
  splitProps,
  untrack,
  useContext,
} from 'solid-js'
import ts from 'typescript'
import './index.css'
import { createDebug } from './utils'
import { TSLSP } from './worker'

const debug = createDebug('solid-codemirror-ts', true)

interface LSPContext extends Omit<CodeMirrorProviderProps, 'children'> {
  comlink: Comlink.Remote<TSLSP>
  api: Resource<Comlink.Remote<TSLSP>>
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
  types?: Record<string, string>
  packages?: Array<string>
  tsconfig?: ts.CompilerOptions
  files: Record<string, string>
}

export function LSPProvider(props: CodeMirrorProviderProps) {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), {
    type: 'module',
  })
  const comlink = Comlink.wrap<TSLSP>(worker)
  const [api] = createResource(() => comlink.initialize().then(() => comlink))
  const context = mergeProps({ api, comlink }, splitProps(props, ['children'])[1])

  whenComputed(api, api => {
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

    whenComputed(
      () => props.types,
      types => {
        api.setTypes(types)
      },
    )
  })

  return <lspContext.Provider value={context}>{props.children}</lspContext.Provider>
}

export function CodeMirror(props: {
  path: string
  onInput?(event: { path: string; source: string; update: ViewUpdate }): void
  onEditor?(editor: EditorView): void
}) {
  const lsp = useLSPContext()
  let container!: HTMLDivElement

  onMount(() => {
    const editor = new EditorView({
      extensions: [
        basicSetup,
        javascript({
          typescript: true,
          jsx: true,
        }),
        oneDark,
        tsFacet.of({
          worker: lsp.comlink,
          path: `file:///${props.path}`,
        }),
        autocompletion({ override: [tsAutocomplete()] }),
        tsSync(),
        tsLinterWorker(),
        tsHover(),
        tsGoto({}),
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
      parent: container,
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

    createComputed(
      on(
        () => props.path,
        () => {
          editor.dispatch({
            changes: {
              from: 0,
              to: editor.state.doc.length,
              insert: untrack(() => lsp.files[props.path]),
            },
          })
        },
      ),
    )
  })

  return (
    <div style="all: initial; width: 100%; height: 100%; overflow: auto;">
      <div ref={container} />
    </div>
  )
}
