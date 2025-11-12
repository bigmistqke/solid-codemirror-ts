import { when } from '@bigmistqke/solid-whenever'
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
  createResource,
  createRoot,
  createSelector,
  mapArray,
  on,
  onCleanup,
  onMount,
  untrack,
} from 'solid-js'
import './index.css'
import { createDebug } from './utils'
import { API } from './worker'

const debug = createDebug('solid-codemirror-ts', true)

const LSP = createRoot(() => {
  const worker = Comlink.wrap<Comlink.Remote<API>>(
    new Worker(new URL('./worker.ts', import.meta.url), {
      type: 'module',
    }),
  )
  const [api] = createResource(() => worker.initialize().then(() => worker))
  return { api, worker }
})

export function CodeMirror(props: {
  files: Record<string, string>
  path: string
  types?: Record<string, string>
  packages?: Array<string>
  onInput?(event: { path: string; source: string; update: ViewUpdate }): void
  onEditor?(editor: EditorView): void
}) {
  let container!: HTMLDivElement
  const isSelected = createSelector(() => props.path)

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
          worker: LSP.worker,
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
      when(LSP.api, api => {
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
              createComputed(
                when(
                  () => isSelected(path),
                  () => {
                    debug('editor.dispatch', {
                      path,
                      changes: {
                        from: 0,
                        to: editor.state.doc.length,
                        insert: untrack(() => props.files[path]),
                      },
                    })
                    editor.dispatch({
                      changes: {
                        from: 0,
                        to: editor.state.doc.length,
                        insert: untrack(() => props.files[path]),
                      },
                    })
                  },
                ),
              )
              onCleanup(() => api.deleteFile(`file:///${path}`))
            },
          ),
        )
      }),
    )
  })

  return (
    <div style="all: initial; width: 100%; height: 100%; overflow: auto;">
      <div ref={container} />
    </div>
  )
}
