import { javascript } from '@codemirror/lang-javascript'
import type { EditorView } from '@codemirror/view'
import { type Component, For, Show, createMemo } from 'solid-js'
import type ts from 'typescript'
import { createDebug } from '../../utils.js'
import { CodeBlock } from './CodeBlock.js'
import type { HoverInfo } from './getHover.js'
import { SyntaxHighlighter } from './SyntaxHighlighter.js'

const debug = createDebug('codemirror-ts/TooltipComponent', true)

interface TooltipProps {
  info: HoverInfo
  editorView: EditorView
  theme?: any
}

const TypeSignature: Component<{
  parts: ts.SymbolDisplayPart[]
  theme?: any
}> = props => {
  return (
    <div class="tooltip-content">
      <SyntaxHighlighter
        code={props.parts.map(part => part.text).join('')}
        extensions={[javascript({ typescript: true })]}
        theme={props.theme}
      />
    </div>
  )
}

const Documentation: Component<{
  parts: ts.SymbolDisplayPart[]
  editorView: EditorView
  theme?: any
}> = props => {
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
        {/* For now, render as plain text - we'll improve markdown parsing later */}
        {props.parts.map(part => part.text).join('')}
      </div>
    </div>
  )
}

const JSDocTag: Component<{
  tag: any
  editorView: EditorView
  theme?: any
}> = props => {
  const tagText = createMemo(() => {
    if (props.tag.text && Array.isArray(props.tag.text)) {
      return props.tag.text.map((part: any) => part.text || part).join('')
    }
    return props.tag.text ?? ''
  })

  return (
    <div class="tooltip-tag" style={{ 'margin-bottom': '4px' }}>
      <strong style={{ color: '#569cd6' }}>@{props.tag.name}</strong>{' '}
      <Show when={tagText()}>
        {tagText => (
          <Show when={tagText().includes('```')} fallback={<span>{tagText()}</span>}>
            <CodeBlock code={tagText()} editorView={props.editorView} theme={props.theme} />
          </Show>
        )}
      </Show>
    </div>
  )
}

export const TooltipComponent: Component<TooltipProps> = props => {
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
    <div
      class={`ts-tooltip cm-tooltip-content ${themeClasses()}`}
      style={{
        padding: '8px',
        'max-width': '400px',
        'border-radius': '4px',
        border: '1px solid var(--cm-tooltip-border, rgba(128, 128, 128, 0.3))',
      }}
    >
      {/* Render type signature */}
      <Show when={props.info.quickInfo?.displayParts}>
        {parts => <TypeSignature parts={parts()} theme={props.theme} />}
      </Show>

      {/* Render documentation */}
      <Show when={props.info.quickInfo?.documentation}>
        {documentation => (
          <Documentation
            parts={documentation()}
            editorView={props.editorView}
            theme={props.theme}
          />
        )}
      </Show>

      {/* Render JSDoc tags */}
      <Show when={props.info.quickInfo?.tags}>
        {tags => (
          <div class="tooltip-tags" style={{ 'margin-top': '8px' }}>
            <For each={tags()}>
              {tag => <JSDocTag tag={tag} editorView={props.editorView} theme={props.theme} />}
            </For>
          </div>
        )}
      </Show>
    </div>
  )
}
