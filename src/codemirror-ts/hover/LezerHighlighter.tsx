import { highlightTree } from '@lezer/highlight'
import { javascript } from '@codemirror/lang-javascript'
import { oneDarkHighlightStyle } from '@codemirror/theme-one-dark'
import { type Component, createMemo } from 'solid-js'
import { createDebug } from '../../utils.js'

const debug = createDebug('codemirror-ts/LezerHighlighter', true)

interface LezerHighlighterProps {
  code: string
  language?: 'javascript' | 'typescript'
  theme?: any
  editorView?: any
}

export const LezerHighlighter: Component<LezerHighlighterProps> = (props) => {
  const themeClasses = createMemo(() => {
    if (!props.editorView) return ''
    const classes = props.editorView.dom.className
      .split(' ')
      .filter(
        (cls: string) =>
          cls.includes('cm-theme-') ||
          cls.includes('cm-editor') ||
          cls.includes('theme-') ||
          cls === 'cm-focused',
      )
      .join(' ')
    
    debug('Editor DOM classes:', props.editorView.dom.className)
    debug('Filtered theme classes:', classes)
    
    // Also check what highlighting classes exist in the DOM
    const editorContent = props.editorView.dom.querySelector('.cm-content')
    if (editorContent) {
      const highlightedElements = editorContent.querySelectorAll('[class*="cm-"]')
      const highlightClasses = Array.from(highlightedElements).slice(0, 5).map((el: Element) => el.className)
      debug('Sample highlighting classes in editor:', highlightClasses)
    }
    
    return classes
  })

  const highlightedCode = createMemo(() => {
    debug('LezerHighlighter rendering with:', {
      code: props.code.substring(0, 50) + (props.code.length > 50 ? '...' : ''),
      language: props.language,
      hasTheme: !!props.theme,
      themeClasses: themeClasses()
    })

    const lang = javascript({ typescript: props.language === 'typescript' })
    const tree = lang.language.parser.parse(props.code)
    
    debug('Parsed tree:', {
      from: tree.from,
      to: tree.to,
      type: tree.type?.name,
      hasChildren: tree.firstChild !== null
    })
    
    let html = ''
    let pos = 0
    let tokenCount = 0
    
    // Use the oneDark theme's actual HighlightStyle
    highlightTree(tree, oneDarkHighlightStyle, (from, to, classes) => {
      tokenCount++
      
      // Add any unhighlighted text before this token
      if (from > pos) {
        html += escapeHtml(props.code.slice(pos, from))
      }
      
      // Add the highlighted token
      const tokenText = props.code.slice(from, to)
      debug(`Token ${tokenCount}:`, { 
        text: tokenText.substring(0, 20), 
        from, 
        to, 
        classes 
      })
      
      if (classes) {
        html += `<span class="${classes}">${escapeHtml(tokenText)}</span>`
      } else {
        html += escapeHtml(tokenText)
      }
      
      pos = to
    })
    
    // Add any remaining unhighlighted text
    if (pos < props.code.length) {
      html += escapeHtml(props.code.slice(pos))
    }
    
    debug('Final result:', {
      tokenCount,
      htmlLength: html.length,
      htmlPreview: html.substring(0, 100) + (html.length > 100 ? '...' : '')
    })
    
    return html
  })
  
  return (
    <code 
      class={`cm-content cm-editor ${themeClasses()}`}
      style={{ 
        'font-family': 'monospace',
        'white-space': 'pre',
        'display': 'block',
        'background': 'transparent'
      }}
      innerHTML={highlightedCode()}
    />
  )
}

function escapeHtml(text: string): string {
  const div = document.createElement('div')
  div.textContent = text
  return div.innerHTML
}