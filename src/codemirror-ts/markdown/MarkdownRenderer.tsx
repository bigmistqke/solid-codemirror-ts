import { parser as markdownParser, Table, Strikethrough } from '@lezer/markdown'
import { type Component, For, Match, Switch, createMemo, Show } from 'solid-js'
import type { SyntaxNode } from '@lezer/common'
import { javascript } from '@codemirror/lang-javascript'
import { SyntaxHighlighter } from '../hover/SyntaxHighlighter.js'

interface MarkdownRendererProps {
  content: string
  theme?: any
}

interface ParsedNode {
  type: string
  from: number
  to: number
  children: ParsedNode[]
  content: string
}

function parseMarkdownTree(node: SyntaxNode, input: string): ParsedNode {
  const children: ParsedNode[] = []
  let child = node.firstChild
  
  // If this is a paragraph or similar container, we need to handle text between children
  const textContainerTypes = [
    'Paragraph', 'Emphasis', 'StrongEmphasis', 'Link', 'LinkLabel',
    'Strikethrough', 'ListItem', 'TaskListItem', 'Blockquote',
    'TableCell', 'TableHeader', 'Table', 'TableRow'
  ]
  
  
  if (child && textContainerTypes.includes(node.name)) {
    let lastEnd = node.from
    
    // For list items, skip the list marker
    if ((node.name === 'ListItem' || node.name === 'TaskListItem') && child?.name === 'ListMark') {
      lastEnd = child.to
      child = child.nextSibling
      
      // For task lists, also skip the task marker that follows
      if (node.name === 'TaskListItem' && child?.name === 'TaskMarker') {
        lastEnd = child.to
        child = child.nextSibling
      }
    }
    
    while (child) {
      // Add any text between the last child and this child
      if (child.from > lastEnd) {
        const textContent = input.slice(lastEnd, child.from)
        if (textContent) {
          children.push({
            type: 'Text',
            from: lastEnd,
            to: child.from,
            content: textContent,
            children: []
          })
        }
      }
      
      // Skip various mark types during parsing
      const skipInParsing = [
        'TaskMarker', 'QuoteMark', 'BlockQuoteMark', 'StrikethroughMark', 
        'TableDelimiter', 'HeaderMark', 'TableDelimiterRow'
      ]
      if (skipInParsing.includes(child.name)) {
        lastEnd = child.to
        child = child.nextSibling
        continue
      }
      
      children.push(parseMarkdownTree(child, input))
      lastEnd = child.to
      child = child.nextSibling
    }
    
    // Add any remaining text after the last child
    if (lastEnd < node.to) {
      const textContent = input.slice(lastEnd, node.to)
      if (textContent) {
        children.push({
          type: 'Text',
          from: lastEnd,
          to: node.to,
          content: textContent,
          children: []
        })
      }
    }
  } else {
    // For other node types, just parse children normally
    while (child) {
      children.push(parseMarkdownTree(child, input))
      child = child.nextSibling
    }
  }
  
  return {
    type: node.name,
    from: node.from,
    to: node.to,
    content: input.slice(node.from, node.to),
    children
  }
}

const renderNode = (node: ParsedNode, theme?: any): any => {
  // Don't render certain mark types
  const skipTypes = [
    'EmphasisMark', 'CodeMark', 'LinkMark', 'StrikethroughMark', 
    'ListMark', 'TaskMarker', 'QuoteMark', 'BlockQuoteMark', 
    'TableDelimiter', 'HeaderMark', 'TableDelimiterRow'
  ]
  if (skipTypes.includes(node.type)) {
    return null
  }
  
  // Handle leaf nodes (text content)
  if (node.children.length === 0 && !['Document', 'Paragraph', 'Emphasis', 'StrongEmphasis', 'InlineCode'].includes(node.type)) {
    // For most leaf nodes, just return the content
    if (node.type === 'CodeText' || node.type === 'InlineCode' || node.type === 'CodeSpan') {
      return (
        <code style={{ 
          'background-color': 'var(--cm-editor-background, rgba(128, 128, 128, 0.1))',
          'padding': '2px 4px',
          'border-radius': '3px',
          'font-family': 'monospace'
        }}>
          {node.content.replace(/^`/, '').replace(/`$/, '')}
        </code>
      )
    }
    return node.content
  }

  return (
    <Switch>
      <Match when={node.type === 'Document'}>
        <Show when={node.children.length > 0} fallback={<span>{node.content}</span>}>
          <For each={node.children}>{child => renderNode(child, theme)}</For>
        </Show>
      </Match>
      
      <Match when={node.type === 'Paragraph'}>
        <Show when={node.children.length > 0} fallback={<span>{node.content}</span>}>
          <span>
            <For each={node.children}>{child => renderNode(child, theme)}</For>
          </span>
        </Show>
      </Match>
      
      <Match when={node.type === 'ATXHeading1'}>
        <h1>{node.content.replace(/^#\s+/, '')}</h1>
      </Match>
      
      <Match when={node.type === 'ATXHeading2'}>
        <h2>{node.content.replace(/^##\s+/, '')}</h2>
      </Match>
      
      <Match when={node.type === 'ATXHeading3'}>
        <h3>{node.content.replace(/^###\s+/, '')}</h3>
      </Match>
      
      <Match when={node.type === 'ATXHeading4'}>
        <h4>{node.content.replace(/^####\s+/, '')}</h4>
      </Match>
      
      <Match when={node.type === 'ATXHeading5'}>
        <h5>{node.content.replace(/^#####\s+/, '')}</h5>
      </Match>
      
      <Match when={node.type === 'ATXHeading6'}>
        <h6>{node.content.replace(/^######\s+/, '')}</h6>
      </Match>
      
      <Match when={node.type === 'CodeBlock'}>
        <div style={{ 'margin': '8px 0' }}>
          <SyntaxHighlighter 
            code={node.content.replace(/^```[\w]*\n/, '').replace(/\n```$/, '')}
            extensions={[javascript({ typescript: true })]}
            theme={theme}
          />
        </div>
      </Match>
      
      <Match when={node.type === 'FencedCode'}>
        <div style={{ 
          'background-color': 'var(--cm-editor-background, rgba(128, 128, 128, 0.1))',
          'padding': '8px',
          'border-radius': '4px',
          'margin': '8px 0'
        }}>
          <SyntaxHighlighter 
            code={node.content.replace(/^```[\w]*\n/, '').replace(/\n```$/, '')}
            extensions={[javascript({ typescript: true })]}
            theme={theme}
          />
        </div>
      </Match>
      
      
      <Match when={node.type === 'InlineCode'}>
        <code style={{ 
          'background-color': 'var(--cm-editor-background, rgba(128, 128, 128, 0.1))',
          'padding': '2px 4px',
          'border-radius': '3px',
          'font-family': 'monospace'
        }}>
          {/* Extract text content without the CodeMark backticks */}
          {node.content.replace(/^`+|`+$/g, '')}
        </code>
      </Match>
      
      
      <Match when={node.type === 'Text'}>
        {node.content}
      </Match>
      
      <Match when={node.type === 'Emphasis'}>
        <em>
          <Show when={node.children.length > 0} fallback={node.content.replace(/^\*|\*$/g, '')}>
            <For each={node.children}>{child => renderNode(child, theme)}</For>
          </Show>
        </em>
      </Match>
      
      <Match when={node.type === 'StrongEmphasis'}>
        <strong>
          <Show when={node.children.length > 0} fallback={node.content.replace(/^\*\*|\*\*$/g, '')}>
            <For each={node.children}>{child => renderNode(child, theme)}</For>
          </Show>
        </strong>
      </Match>
      
      <Match when={node.type === 'Link'}>
        <a href={extractLinkUrl(node)} target="_blank" rel="noopener noreferrer">
          <For each={node.children}>{child => renderNode(child, theme)}</For>
        </a>
      </Match>
      
      <Match when={node.type === 'Image'}>
        <img src={extractLinkUrl(node)} alt={extractImageAlt(node)} />
      </Match>
      
      <Match when={node.type === 'BulletList'}>
        <ul><For each={node.children}>{child => renderNode(child, theme)}</For></ul>
      </Match>
      
      <Match when={node.type === 'OrderedList'}>
        <ol><For each={node.children}>{child => renderNode(child, theme)}</For></ol>
      </Match>
      
      <Match when={node.type === 'ListItem'}>
        <li><For each={node.children}>{child => renderNode(child, theme)}</For></li>
      </Match>
      
      <Match when={node.type === 'Blockquote'}>
        <blockquote style={{ 
          'border-left': '4px solid var(--cm-editor-selectionBackground, #ddd)',
          'padding-left': '16px',
          'margin': '8px 0'
        }}>
          <For each={node.children}>{child => renderNode(child, theme)}</For>
        </blockquote>
      </Match>
      
      <Match when={node.type === 'HorizontalRule'}>
        <hr style={{ 
          'border': 'none',
          'border-top': '1px solid var(--cm-editor-selectionBackground, #ddd)',
          'margin': '16px 0'
        }} />
      </Match>
      
      <Match when={node.type === 'LineBreak'}>
        <br />
      </Match>
      
      <Match when={node.type === 'HardLineBreak'}>
        <br />
      </Match>
      
      <Match when={node.type === 'Table'}>
        <table style={{ 
          'border-collapse': 'collapse',
          'margin': '8px 0',
          'width': '100%'
        }}>
          <Show when={node.children.some(child => child.type === 'TableHeader')}>
            <thead>
              <For each={node.children.filter(child => child.type === 'TableHeader')}>{header => (
                <tr>
                  <For each={header.children.filter(child => child.type === 'TableCell')}>{cell => (
                    <th style={{ 
                      'border': '1px solid var(--cm-editor-selectionBackground, #ddd)',
                      'padding': '6px 12px',
                      'font-weight': 'bold',
                      'background-color': 'var(--cm-editor-background, rgba(128, 128, 128, 0.05))',
                      'text-align': 'left'
                    }}>
                      {renderNode(cell, theme)}
                    </th>
                  )}</For>
                </tr>
              )}</For>
            </thead>
          </Show>
          <tbody>
            <For each={node.children.filter(child => child.type === 'TableRow')}>{row => (
              <tr>
                <For each={row.children.filter(child => child.type === 'TableCell')}>{cell => (
                  <td style={{ 
                    'border': '1px solid var(--cm-editor-selectionBackground, #ddd)',
                    'padding': '6px 12px',
                    'text-align': 'left'
                  }}>
                    {renderNode(cell, theme)}
                  </td>
                )}</For>
              </tr>
            )}</For>
          </tbody>
        </table>
      </Match>
      
      <Match when={node.type === 'TableRow'}>
        {/* TableRows are handled within Table */}
        {null}
      </Match>
      
      <Match when={node.type === 'TableCell'}>
        {/* Render TableCell content directly */}
        <Show when={node.children.length > 0} fallback={node.content}>
          <For each={node.children}>{child => renderNode(child, theme)}</For>
        </Show>
      </Match>
      
      <Match when={node.type === 'TableHeader'}>
        {/* TableHeaders are handled within Table */}
        {null}
      </Match>
      
      <Match when={node.type === 'Strikethrough'}>
        <del>
          <For each={node.children}>{child => renderNode(child, theme)}</For>
        </del>
      </Match>
      
      
      
      <Match when={true}>
        {node.content}
      </Match>
    </Switch>
  )
}

function extractLinkUrl(node: ParsedNode): string {
  const urlNode = node.children.find(child => child.type === 'URL')
  return urlNode ? urlNode.content : '#'
}

function extractImageAlt(node: ParsedNode): string {
  const altNode = node.children.find(child => child.type === 'AltText')
  return altNode ? altNode.content : ''
}

export const MarkdownRenderer: Component<MarkdownRendererProps> = (props) => {
  const parsedContent = createMemo(() => {
    // Use parser with table and strikethrough support
    const parserWithExtensions = markdownParser.configure([Table, Strikethrough])
    const tree = parserWithExtensions.parse(props.content)
    return parseMarkdownTree(tree.topNode, props.content)
  })
  
  return (
    <span class="markdown-content" style={{ display: 'contents' }}>
      {renderNode(parsedContent(), props.theme)}
    </span>
  )
}