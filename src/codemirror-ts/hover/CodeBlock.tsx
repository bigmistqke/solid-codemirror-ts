import type { EditorView } from '@codemirror/view'
import { type Component, createMemo } from 'solid-js'
import { javascript } from '@codemirror/lang-javascript'
import { createDebug } from '../../utils.js'
import { SyntaxHighlighter } from './SyntaxHighlighter.js'

const debug = createDebug('codemirror-ts/CodeBlock', true)

interface CodeBlockProps {
  code: string
  editorView: EditorView
  theme?: any
  language?: string
}

export const CodeBlock: Component<CodeBlockProps> = props => {
  const extractCodeFromMarkdown = (text: string) => {
    // Handle fenced code blocks
    const fencedMatch = text.match(/```(\w+)?\s*\n?([\s\S]*?)\n?```/)
    if (fencedMatch) {
      const [, language, code] = fencedMatch
      return { code: (code || '').trim(), language }
    }

    // Handle inline code
    const inlineMatch = text.match(/`([^`]+)`/)
    if (inlineMatch) {
      return { code: inlineMatch[1], language: undefined }
    }

    // Return as-is if no markdown
    return { code: text, language: props.language }
  }

  const parsedCode = createMemo(() => {
    const result = extractCodeFromMarkdown(props.code)
    debug('CodeBlock parsed:', result)
    return result
  })

  const getLanguageExtensions = createMemo(() => {
    const language = parsedCode().language
    if (!language) return []
    
    const isTypeScript = language === 'ts' || language === 'typescript'
    const isJavaScript = language === 'js' || language === 'javascript' || isTypeScript
    
    if (isJavaScript) {
      return [javascript({ typescript: isTypeScript })]
    }
    
    return []
  })

  return (
    <div class="tooltip-code-container">
      <pre
        class="tooltip-code-block cm-code"
        style={{
          background: 'rgba(0, 0, 0, 0.1)',
          padding: '8px',
          'border-radius': '4px',
          'font-family': 'monospace',
        }}
      >
        <SyntaxHighlighter
          code={parsedCode().code ?? ''}
          extensions={getLanguageExtensions()}
          theme={props.theme}
        />
      </pre>
    </div>
  )
}
