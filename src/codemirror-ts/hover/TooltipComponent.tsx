import { highlightingFor } from '@codemirror/language'
import type { EditorView } from '@codemirror/view'
import { For, Show, createContext, createMemo, useContext } from 'solid-js'
import type ts from 'typescript'
import { createDebug } from '../../utils.js'
import { MDNode, MDRenderer } from '../markdown/MarkdownRenderer.js'
import type { HoverInfo } from './getHover.js'
import { LezerHighlighter } from './LezerHighlighter.js'

const debug = createDebug('codemirror-ts/TooltipComponent', true)

interface TooltipProps {
  info: HoverInfo
  editorView: EditorView
}

// Tags that should display their content in a block format
const BLOCK_TAGS = [
  'example',
  'description',
  'summary',
  'remarks',
  'see',
  'todo',
  'deprecated',
  'throws',
  'fires',
  'listens',
  'yields',
  'emits',
] as const

function createHighlighter(editorView: EditorView) {
  return {
    style: (tags: readonly any[]) => {
      // Use highlightingFor to get the CSS classes for these tags
      return highlightingFor(editorView.state, tags)
    },
  }
}

const TooltipComponentContext = createContext<{ editorView: EditorView }>()
function useTooltipComponentContext() {
  const context = useContext(TooltipComponentContext)
  if (!context) {
    throw new Error('useTooltipComponentContext should be called inside TooltipComponent')
  }
  return context
}

/**********************************************************************************/
/*                                                                                */
/*                                    Components                                  */
/*                                                                                */
/**********************************************************************************/

const codeRenderers = {
  CodeBlock: (props: { node: MDNode }) => {
    const context = useTooltipComponentContext()
    return (
      <div style={{ margin: '8px 0' }}>
        <LezerHighlighter
          code={props.node.content.replace(/^```[\w]*\n/, '').replace(/\n```$/, '')}
          language="typescript"
          highlighter={createHighlighter(context.editorView)}
        />
      </div>
    )
  },
  FencedCode: (props: { node: MDNode }) => {
    const context = useTooltipComponentContext()
    return (
      <div
        style={{
          'background-color': 'var(--cm-editor-background, rgba(128, 128, 128, 0.1))',
          padding: '8px',
          'border-radius': '4px',
          margin: '8px 0',
        }}
      >
        <LezerHighlighter
          code={props.node.content.replace(/^```[\w]*\n/, '').replace(/\n```$/, '')}
          language="typescript"
          highlighter={createHighlighter(context.editorView)}
        />
      </div>
    )
  },
}

function TypeSignature(props: { parts: ts.SymbolDisplayPart[] }) {
  const context = useTooltipComponentContext()
  return (
    <div class="tooltip-content">
      <LezerHighlighter
        code={props.parts.map(part => part.text).join('')}
        language="typescript"
        highlighter={createHighlighter(context.editorView)}
      />
    </div>
  )
}

function Documentation(props: { parts: ts.SymbolDisplayPart[] }) {
  return (
    <div
      class="tooltip-documentation"
      style={{
        'margin-top': '8px',
        'border-top': '1px solid rgba(128, 128, 128, 0.3)',
        'padding-top': '8px',
      }}
    >
      <div class="tooltip-markdown-content">
        <MDRenderer
          content={props.parts.map(part => part.text).join('')}
          renderers={codeRenderers}
        />
      </div>
    </div>
  )
}

function JSDocTag(props: { tag: any }) {
  const tagText = createMemo(() => {
    if (props.tag.text && Array.isArray(props.tag.text)) {
      return props.tag.text.map((part: any) => part.text || part).join('')
    }
    return props.tag.text ?? ''
  })

  const isBlockTag = createMemo(() => BLOCK_TAGS.includes(props.tag.name))

  return (
    <div class="tooltip-tag" style={{ 'margin-bottom': '4px' }}>
      <strong style={{ color: '#569cd6' }}>@{props.tag.name}</strong>
      <Show when={tagText()}>
        <Show
          when={isBlockTag()}
          fallback={
            <>
              {' '}
              <span style={{ display: 'inline' }}>
                <MDRenderer content={tagText()} renderers={codeRenderers} />
              </span>
            </>
          }
        >
          <div style={{ 'margin-top': '4px', 'margin-left': '12px' }}>
            <MDRenderer content={tagText()} renderers={codeRenderers} />
          </div>
        </Show>
      </Show>
    </div>
  )
}

export function TooltipComponent(props: TooltipProps) {
  debug('TooltipComponent rendered with info:', props.info)

  // Get theme classes from the editor to ensure consistent theming
  const themeClasses = createMemo(() => {
    return props.editorView.dom.className
      .split(' ')
      .filter(
        cls =>
          cls.includes('cm-theme-') ||
          cls.includes('cm-editor') ||
          cls.includes('theme-') ||
          cls === 'cm-focused',
      )
      .join(' ')
  })

  return (
    <TooltipComponentContext.Provider value={props}>
      <div
        class={`ts-tooltip cm-tooltip-content ${themeClasses()}`}
        style={{
          padding: '8px',
          'max-width': '600px',
          'max-height': '400px',
          'overflow-y': 'auto',
          'border-radius': '4px',
          border: '1px solid var(--cm-tooltip-border, rgba(128, 128, 128, 0.3))',
          'background-color': 'var(--cm-tooltip-bg, inherit)',
          'z-index': '1000',
          position: 'relative',
        }}
      >
        {/* Render type signature */}
        <Show when={props.info.quickInfo?.displayParts}>
          {parts => <TypeSignature parts={parts()} />}
        </Show>

        {/* Render documentation */}
        <Show when={props.info.quickInfo?.documentation}>
          {documentation => <Documentation parts={documentation()} />}
        </Show>

        {/* Render JSDoc tags */}
        <Show when={props.info.quickInfo?.tags}>
          {tags => (
            <div class="tooltip-tags" style={{ 'margin-top': '8px' }}>
              <For each={tags()}>{tag => <JSDocTag tag={tag} />}</For>
            </div>
          )}
        </Show>
      </div>
    </TooltipComponentContext.Provider>
  )
}
