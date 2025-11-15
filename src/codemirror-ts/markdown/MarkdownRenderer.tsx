import type { SyntaxNode } from '@lezer/common'
import { parser as markdownParser, Strikethrough, Table } from '@lezer/markdown'
import { type Component, createMemo, For, Show } from 'solid-js'
import { LezerHighlighter } from '../hover/LezerHighlighter.js'

interface MarkdownRendererProps {
  content: string
  theme?: any
  editorView?: any
}

interface ParsedNode {
  type: string
  from: number
  to: number
  children: ParsedNode[]
  content: string
}

/**
 * # Advanced Mathematical Operations
 *
 * This function demonstrates **comprehensive markdown support** in JSDoc comments.
 *
 * ## Text Formatting Examples
 *
 * - **Bold text** for emphasis
 * - *Italic text* for subtle emphasis
 * - ***Bold and italic*** combined
 * - ~~Strikethrough~~ for deprecated features
 * - `inline code` for code references
 *
 * ## Links and References
 *
 * - [MDN Math Documentation](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math)
 * - [TypeScript Handbook](https://www.typescriptlang.org/docs/ "Official TypeScript Docs")
 * - See also: {@link https://mathjs.org/}
 *
 * ## Lists Examples
 *
 * ### Unordered List of Features:
 * * Fast computation
 * * Type-safe operations
 *   * With nested items
 *   * Supporting **formatted** text
 * * Zero dependencies
 *
 * ### Ordered Algorithm Steps:
 * 1. Validate input parameters
 * 2. Perform multiplication
 * 3. Return the result
 *    1. With proper type checking
 *    2. Including error handling
 *
 *
 * ## Blockquotes
 *
 * > "Mathematics is the language of the universe."
 * >
 * > This function implements basic arithmetic operations
 * > with full TypeScript support.
 *
 * ## Code Examples
 *
 * ### Basic Usage:
 * ```javascript
 * // Simple multiplication
 * const result = multiply(3, 4);
 * console.log(result); // 12
 * ```
 *
 * ### Advanced Usage with Types:
 * ```typescript
 * // Using with TypeScript types
 * type Calculator = {
 *   multiply: (x: number, y: number) => number;
 * };
 *
 * const calc: Calculator = {
 *   multiply: (x, y) => x * y
 * };
 * ```
 *
 * ## Performance Table
 *
 * | Operation | Time (ms) | Memory (KB) |
 * |-----------|-----------|-------------|
 * | multiply  | 0.001     | 8           |
 * | divide    | 0.002     | 12          |
 * | power     | 0.003     | 16          |
 *
 * ---
 *
 * ## Mixed Content Example
 *
 * This function performs **multiplication** of two `number` values.
 * It's *extremely fast* and supports both positive and negative numbers.
 * The result is always a `number` type, even for large values like `999999 * 999999`.
 *
 * @param x - First number to multiply (`x` can be any valid number)
 * @param y - Second number to multiply (`y` can be any valid number)
 * @returns The **product** of `x * y` as a *number*
 *
 * @example
 * Basic multiplication with inline `code`:
 * ```js
 * multiply(3, 4); // returns 12
 * multiply(-5, 3); // returns -15
 * ```
 *
 * @example
 * With **variables** and *type annotations*:
 * ```typescript
 * const a: number = 5;
 * const b: number = 6;
 * const result = multiply(a, b); // result is 30
 * ```
 *
 * @see [Math.imul()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/imul) - For 32-bit multiplication
 * @see {@link sum} - Related addition function
 *
 * @todo Add support for ~~float~~ **BigInt** multiplication
 * @deprecated Use `multiplyBigInt` for values larger than `Number.MAX_SAFE_INTEGER`
 */
function parseMarkdownTree(node: SyntaxNode, input: string): ParsedNode {
  const children: ParsedNode[] = []
  let child = node.firstChild

  // If this is a paragraph or similar container, we need to handle text between children
  const textContainerTypes = [
    'Paragraph',
    'Emphasis',
    'StrongEmphasis',
    'Link',
    'LinkLabel',
    'Strikethrough',
    'ListItem',
    'TaskListItem',
    'Blockquote',
    'TableCell',
    'TableHeader',
    'Table',
    'TableRow',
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
            children: [],
          })
        }
      }

      // Skip various mark types during parsing
      const skipInParsing = [
        'TaskMarker',
        'QuoteMark',
        'BlockQuoteMark',
        'StrikethroughMark',
        'TableDelimiter',
        'HeaderMark',
        'TableDelimiterRow',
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
          children: [],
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
    children,
  }
}

const renderNode = (node: ParsedNode, theme?: any, editorView?: any): any => {
  // Don't render certain mark types
  const skipTypes = [
    'EmphasisMark',
    'CodeMark',
    'LinkMark',
    'StrikethroughMark',
    'ListMark',
    'TaskMarker',
    'QuoteMark',
    'BlockQuoteMark',
    'TableDelimiter',
    'HeaderMark',
    'TableDelimiterRow',
  ]
  if (skipTypes.includes(node.type)) {
    return null
  }

  // Handle leaf nodes (text content)
  if (
    node.children.length === 0 &&
    !['Document', 'Paragraph', 'Emphasis', 'StrongEmphasis', 'InlineCode'].includes(node.type)
  ) {
    // For most leaf nodes, just return the content
    if (node.type === 'CodeText' || node.type === 'InlineCode' || node.type === 'CodeSpan') {
      return (
        <code
          style={{
            'background-color': 'var(--cm-editor-background, rgba(128, 128, 128, 0.1))',
            padding: '2px 4px',
            'border-radius': '3px',
            'font-family': 'monospace',
          }}
        >
          {node.content.replace(/^`/, '').replace(/`$/, '')}
        </code>
      )
    }
    return node.content
  }

  const nodeRenderers: Record<string, () => any> = {
    // Root document container
    Document: () => (
      <Show when={node.children.length > 0} fallback={<span>{node.content}</span>}>
        <For each={node.children}>{child => renderNode(child, theme, editorView)}</For>
      </Show>
    ),

    // Regular paragraph text
    Paragraph: () => (
      <Show when={node.children.length > 0} fallback={<span>{node.content}</span>}>
        <span>
          <For each={node.children}>{child => renderNode(child, theme, editorView)}</For>
        </span>
      </Show>
    ),

    // # Heading 1
    ATXHeading1: () => <h1>{node.content.replace(/^#\s+/, '')}</h1>,
    // ## Heading 2
    ATXHeading2: () => <h2>{node.content.replace(/^##\s+/, '')}</h2>,
    // ### Heading 3
    ATXHeading3: () => <h3>{node.content.replace(/^###\s+/, '')}</h3>,
    // #### Heading 4
    ATXHeading4: () => <h4>{node.content.replace(/^####\s+/, '')}</h4>,
    // ##### Heading 5
    ATXHeading5: () => <h5>{node.content.replace(/^#####\s+/, '')}</h5>,
    // ###### Heading 6
    ATXHeading6: () => <h6>{node.content.replace(/^######\s+/, '')}</h6>,

    // Indented code block (4+ spaces)
    CodeBlock: () => (
      <div style={{ margin: '8px 0' }}>
        <LezerHighlighter
          code={node.content.replace(/^```[\w]*\n/, '').replace(/\n```$/, '')}
          language="typescript"
          theme={theme}
          editorView={editorView}
        />
      </div>
    ),

    // ``` fenced code blocks ```
    FencedCode: () => (
      <div
        style={{
          'background-color': 'var(--cm-editor-background, rgba(128, 128, 128, 0.1))',
          padding: '8px',
          'border-radius': '4px',
          margin: '8px 0',
        }}
      >
        <LezerHighlighter
          code={node.content.replace(/^```[\w]*\n/, '').replace(/\n```$/, '')}
          language="typescript"
          theme={theme}
          editorView={editorView}
        />
      </div>
    ),

    // `inline code`
    InlineCode: () => (
      <code
        style={{
          'background-color': 'var(--cm-editor-background, rgba(128, 128, 128, 0.1))',
          padding: '2px 4px',
          'border-radius': '3px',
          'font-family': 'monospace',
        }}
      >
        {node.content.replace(/^`+|`+$/g, '')}
      </code>
    ),

    // Plain text content
    Text: () => node.content,

    // *italic* or _italic_
    Emphasis: () => (
      <em>
        <Show when={node.children.length > 0} fallback={node.content.replace(/^\*|\*$/g, '')}>
          <For each={node.children}>{child => renderNode(child, theme, editorView)}</For>
        </Show>
      </em>
    ),

    // **bold** or __bold__
    StrongEmphasis: () => (
      <strong>
        <Show when={node.children.length > 0} fallback={node.content.replace(/^\*\*|\*\*$/g, '')}>
          <For each={node.children}>{child => renderNode(child, theme, editorView)}</For>
        </Show>
      </strong>
    ),

    // [link text](url) or [link text](url "title")
    Link: () => (
      <a href={extractLinkUrl(node)} target="_blank" rel="noopener noreferrer">
        <For each={node.children}>{child => renderNode(child, theme, editorView)}</For>
      </a>
    ),

    // ![alt text](image.jpg) or ![alt text](image.jpg "title")
    Image: () => <img src={extractLinkUrl(node)} alt={extractImageAlt(node)} />,

    // - bullet list or * bullet list
    BulletList: () => (
      <ul>
        <For each={node.children}>{child => renderNode(child, theme, editorView)}</For>
      </ul>
    ),

    // 1. ordered list
    OrderedList: () => (
      <ol>
        <For each={node.children}>{child => renderNode(child, theme, editorView)}</For>
      </ol>
    ),

    // List item content
    ListItem: () => (
      <li>
        <For each={node.children}>{child => renderNode(child, theme, editorView)}</For>
      </li>
    ),

    // > blockquote
    Blockquote: () => (
      <blockquote
        style={{
          'border-left': '4px solid var(--cm-editor-selectionBackground, #ddd)',
          'padding-left': '16px',
          margin: '8px 0',
        }}
      >
        <For each={node.children}>{child => renderNode(child, theme, editorView)}</For>
      </blockquote>
    ),

    // --- or *** or ___
    HorizontalRule: () => (
      <hr
        style={{
          border: 'none',
          'border-top': '1px solid var(--cm-editor-selectionBackground, #ddd)',
          margin: '16px 0',
        }}
      />
    ),

    // Soft line break
    LineBreak: () => <br />,
    // Hard line break (two spaces + newline)
    HardLineBreak: () => <br />,

    // | col1 | col2 | table syntax
    Table: () => (
      <table
        style={{
          'border-collapse': 'collapse',
          margin: '8px 0',
          width: '100%',
        }}
      >
        <Show when={node.children.some(child => child.type === 'TableHeader')}>
          <thead>
            <For each={node.children.filter(child => child.type === 'TableHeader')}>
              {header => (
                <tr>
                  <For each={header.children.filter(child => child.type === 'TableCell')}>
                    {cell => (
                      <th
                        style={{
                          border: '1px solid var(--cm-editor-selectionBackground, #ddd)',
                          padding: '6px 12px',
                          'font-weight': 'bold',
                          'background-color':
                            'var(--cm-editor-background, rgba(128, 128, 128, 0.05))',
                          'text-align': 'left',
                        }}
                      >
                        {renderNode(cell, theme, editorView)}
                      </th>
                    )}
                  </For>
                </tr>
              )}
            </For>
          </thead>
        </Show>
        <tbody>
          <For each={node.children.filter(child => child.type === 'TableRow')}>
            {row => (
              <tr>
                <For each={row.children.filter(child => child.type === 'TableCell')}>
                  {cell => (
                    <td
                      style={{
                        border: '1px solid var(--cm-editor-selectionBackground, #ddd)',
                        padding: '6px 12px',
                        'text-align': 'left',
                      }}
                    >
                      {renderNode(cell, theme, editorView)}
                    </td>
                  )}
                </For>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    ),

    // Table row - handled within Table
    TableRow: () => null,
    // Table header - handled within Table  
    TableHeader: () => null,

    // Table cell content
    TableCell: () => (
      <Show when={node.children.length > 0} fallback={node.content}>
        <For each={node.children}>{child => renderNode(child, theme, editorView)}</For>
      </Show>
    ),

    // ~~strikethrough~~
    Strikethrough: () => (
      <del>
        <For each={node.children}>{child => renderNode(child, theme, editorView)}</For>
      </del>
    ),

    // Missing block-level nodes
    // Heading 1\n======= (underlined with =)
    SetextHeading1: () => <h1>{node.content.split('\n')[0]}</h1>,
    // Heading 2\n------- (underlined with -)
    SetextHeading2: () => <h2>{node.content.split('\n')[0]}</h2>,
    // Raw HTML block content
    HTMLBlock: () => <div innerHTML={node.content} />,
    // [link]: url "title" (link reference definition)
    LinkReference: () => "",
    // <!-- HTML comment block -->
    CommentBlock: () => "",
    // <?xml processing instruction?>
    ProcessingInstructionBlock: () => "",

    // Missing inline nodes
    // \\escaped character
    Escape: () => node.content.slice(1),
    // &amp; &lt; HTML entities
    Entity: () => {
      // Simple HTML entity decoder
      const entities: Record<string, string> = {
        '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'",
        '&nbsp;': '\u00A0', '&copy;': '\u00A9', '&reg;': '\u00AE', '&trade;': '\u2122'
      }
      return entities[node.content] || node.content
    },
    // <span>inline HTML</span>
    HTMLTag: () => <span innerHTML={node.content} />,
    // <!-- inline comment -->
    Comment: () => "",
    // <?xml inline processing instruction?>
    ProcessingInstruction: () => "",
    // <https://example.com> or https://example.com (auto-detected links)
    Autolink: () => (
      <a href={node.content} target="_blank" rel="noopener noreferrer">
        {node.content}
      </a>
    ),

    // Missing token/mark types - return empty string
    // # (header marker)
    HeaderMark: () => "",
    // > (quote marker)
    QuoteMark: () => "",
    // [ ] (link bracket markers)
    LinkMark: () => "",
    // * _ (emphasis markers)
    EmphasisMark: () => "",
    // ` (code markers)
    CodeMark: () => "",
    // "title" part in [text](url "title")
    LinkTitle: () => (
      <For each={node.children}>{child => renderNode(child, theme, editorView)}</For>
    ),
    // [label] part in [label](url)
    LinkLabel: () => (
      <For each={node.children}>{child => renderNode(child, theme, editorView)}</For>
    ),
    // URL part in links
    URL: () => node.content,
    // Code content without markers
    CodeText: () => node.content,
    // js in ```js (language info)
    CodeInfo: () => "",

    // Extension nodes (GFM and others)
    // ~~ (strikethrough markers)
    StrikethroughMark: () => "",
    // | (table delimiter)
    TableDelimiter: () => "",
    // - [x] task list item or - [ ] task list item
    Task: () => (
      <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
        <For each={node.children}>{child => renderNode(child, theme, editorView)}</For>
      </div>
    ),
    // [x] or [ ] (task markers)
    TaskMarker: () => "",
    // ^superscript^
    Superscript: () => (
      <sup>
        <For each={node.children}>{child => renderNode(child, theme, editorView)}</For>
      </sup>
    ),
    // ^ (superscript markers)
    SuperscriptMark: () => "",
    // ~subscript~
    Subscript: () => (
      <sub>
        <For each={node.children}>{child => renderNode(child, theme, editorView)}</For>
      </sub>
    ),
    // ~ (subscript markers)
    SubscriptMark: () => "",
    // :emoji_name:
    Emoji: () => <span>{node.content}</span>,
  }

  const renderer = nodeRenderers[node.type]
  return renderer?.() ?? node.content
}

function extractLinkUrl(node: ParsedNode): string {
  const urlNode = node.children.find(child => child.type === 'URL')
  return urlNode ? urlNode.content : '#'
}

function extractImageAlt(node: ParsedNode): string {
  const altNode = node.children.find(child => child.type === 'AltText')
  return altNode ? altNode.content : ''
}

export const MarkdownRenderer: Component<MarkdownRendererProps> = props => {
  const parsedContent = createMemo(() => {
    // Use parser with table and strikethrough support
    const parserWithExtensions = markdownParser.configure([Table, Strikethrough])
    const tree = parserWithExtensions.parse(props.content)
    return parseMarkdownTree(tree.topNode, props.content)
  })

  return (
    <span class="markdown-content" style={{ display: 'contents' }}>
      {renderNode(parsedContent(), props.theme, props.editorView)}
    </span>
  )
}
