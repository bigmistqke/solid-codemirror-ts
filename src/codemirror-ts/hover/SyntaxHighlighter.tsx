import { EditorState, type Extension } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { type Component, createEffect, onCleanup } from 'solid-js'
import { createDebug } from '../../utils.js'

const debug = createDebug('codemirror-ts/SyntaxHighlighter', true)

interface SyntaxHighlighterProps {
  code: string
  extensions?: Extension[]
  theme?: any
}

export const SyntaxHighlighter: Component<SyntaxHighlighterProps> = props => {
  let containerRef: HTMLDivElement = null!

  createEffect(() => {
    //const { code, extensions: userExtensions = [], theme } = props

    debug('Creating SyntaxHighlighter with:', {
      code: props.code.substring(0, 100) + (props.code.length > 100 ? '...' : ''),
      extensionsCount: props.extensions?.length ?? 0,
      hasTheme: !!props.theme,
    })

    if (!props.code.trim()) {
      containerRef.textContent = props.code
      return
    }

    try {
      const miniEditor = new EditorView({
        state: EditorState.create({
          doc: props.code,
          extensions: [
            EditorView.editable.of(false),
            // Custom theme that removes all backgrounds and interactive elements
            EditorView.theme({
              '&': {
                outline: 'none',
                fontSize: 'inherit',
                fontFamily: 'inherit',
                background: 'transparent !important',
              },
              '&.cm-focused': {
                outline: 'none',
                background: 'transparent !important',
              },
              '.cm-content': {
                caretColor: 'transparent',
                padding: '0',
                minHeight: 'auto',
                background: 'transparent !important',
              },
              '.cm-editor': {
                fontSize: 'inherit',
                fontFamily: 'inherit',
                background: 'transparent !important',
                outline: 'none',
              },
              '.cm-scroller': {
                fontFamily: 'inherit',
                fontSize: 'inherit',
                background: 'transparent !important',
              },
              '.cm-line': {
                background: 'transparent !important',
              },
              '.cm-activeLine': {
                background: 'transparent !important',
              },
              '.cm-activeLineGutter': {
                background: 'transparent !important',
              },
              '.cm-gutters': {
                background: 'transparent !important',
                border: 'none',
              },
            }),
            // Add user-provided extensions (language support, etc.)
            ...(props.extensions ?? []),
            ...(props.theme ? [props.theme] : []),
          ],
        }),
        parent: containerRef,
      })

      // Additional styling to ensure no backgrounds
      miniEditor.dom.style.cssText = `
        display: inline;
        width: 100%;
        border: none;
        outline: none;
        font-family: inherit;
        font-size: inherit;
        line-height: inherit;
        background: transparent !important;
      `

      // Also ensure the content area has no background
      const content = miniEditor.dom.querySelector('.cm-content')
      if (content) {
        ;(content as HTMLElement).style.background = 'transparent'
        ;(content as HTMLElement).style.outline = 'none'
      }

      const editor = miniEditor.dom.querySelector('.cm-editor')
      if (editor) {
        ;(editor as HTMLElement).style.background = 'transparent'
        ;(editor as HTMLElement).style.outline = 'none'
      }

      debug('🚀 SyntaxHighlighter mini editor created')

      onCleanup(() => {
        debug('🧹 Cleaning up SyntaxHighlighter mini editor')
        miniEditor.destroy()
      })
    } catch (error) {
      debug('❌ Error creating SyntaxHighlighter mini editor:', error)
      containerRef.textContent = props.code
    }
  })

  return (
    <span style={{ display: 'inline' }}>
      <div ref={containerRef!} style={{ display: 'inline' }} />
    </span>
  )
}
