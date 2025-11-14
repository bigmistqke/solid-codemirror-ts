import { EditorView } from "@codemirror/view";
import type { TooltipView } from "@codemirror/view";
import type ts from "typescript";
import type { HoverInfo } from "./getHover.js";
import { createDebug } from "../../utils.js";
import { javascript } from "@codemirror/lang-javascript";
import { EditorState, Extension } from "@codemirror/state";
import { parser } from "@lezer/markdown";
import { oneDark } from "@codemirror/theme-one-dark";

const debug = createDebug('codemirror-ts/renderTooltip', true);

export type TooltipRenderer = (
  arg0: HoverInfo,
  editorView: EditorView,
) => TooltipView;

/**
 * Default, barebones tooltip renderer. Generates
 * structure of a div, containing a series of
 * span elements with the typescript `kind` as
 * classes.
 */
export const defaultRenderer: TooltipRenderer = (info: HoverInfo, editorView: EditorView) => {
  debug("Called with info:", info);
  
  const div = document.createElement("div");
  
  // Copy theme classes from the editor to ensure consistent theming
  const editorElement = editorView.dom;
  const themeClasses = editorElement.className.split(' ')
    .filter(cls => 
      cls.includes('cm-theme-') || 
      cls.includes('cm-editor') ||
      cls.includes('theme-') || 
      cls === 'cm-focused'
    );
  
  div.className = `ts-tooltip cm-tooltip-content ${themeClasses.join(' ')}`;
  
  // Apply CSS classes so the tooltip inherits from the theme properly
  div.style.padding = '8px';
  div.style.maxWidth = '400px';
  div.style.borderRadius = '4px';
  div.style.border = '1px solid var(--cm-tooltip-border, rgba(128, 128, 128, 0.3))';
  
  // Render type signature
  if (info.quickInfo?.displayParts) {
    debug("Rendering type signature", { parts: info.quickInfo.displayParts.length });
    div.appendChild(renderDisplayParts(info.quickInfo.displayParts, editorView));
  }
  
  // Render documentation
  if (info.quickInfo?.documentation && info.quickInfo.documentation.length > 0) {
    debug("Rendering documentation", { parts: info.quickInfo.documentation.length });
    const docDiv = document.createElement("div");
    docDiv.className = "tooltip-documentation";
    docDiv.style.marginTop = "8px";
    docDiv.style.borderTop = "1px solid rgba(128, 128, 128, 0.3)";
    docDiv.style.paddingTop = "8px";
    const markdownElement = renderMarkdownParts(info.quickInfo.documentation, editorView);
    
    // Debug: Log the final HTML content
    debug("Final documentation HTML:", {
      innerHTML: markdownElement.innerHTML,
      outerHTML: markdownElement.outerHTML,
      textContent: markdownElement.textContent,
      childNodes: markdownElement.childNodes.length,
      hasChildren: markdownElement.hasChildNodes()
    });
    
    docDiv.appendChild(markdownElement);
    div.appendChild(docDiv);
  }
  
  // Render JSDoc tags
  if (info.quickInfo?.tags && info.quickInfo.tags.length > 0) {
    debug("Rendering JSDoc tags", { 
      tags: info.quickInfo.tags.length,
      allTags: info.quickInfo.tags.map(t => ({ name: t.name, text: t.text, hasText: !!t.text }))
    });
    const tagsDiv = document.createElement("div");
    tagsDiv.className = "tooltip-tags";
    tagsDiv.style.marginTop = "8px";
    
    for (const tag of info.quickInfo.tags) {
      debug("Processing JSDoc tag:", { 
        name: tag.name, 
        text: tag.text, 
        textLength: tag.text?.length,
        fullTag: tag 
      });
      
      const tagDiv = document.createElement("div");
      tagDiv.className = "tooltip-tag";
      tagDiv.style.marginBottom = "4px";
      
      const tagName = document.createElement("strong");
      tagName.innerText = `@${tag.name}`;
      tagName.style.color = "#569cd6";
      tagDiv.appendChild(tagName);
      
      if (tag.text && tag.text.length > 0) {
        debug("Tag has text, rendering with markdown:", tag.text);
        tagDiv.appendChild(document.createTextNode(" "));
        
        // JSDoc tag text is often an array of SymbolDisplayParts, join them
        let tagText: string;
        if (Array.isArray(tag.text)) {
          tagText = tag.text.map((part: any) => part.text || part).join('');
          debug("Joined tag text from array:", tagText);
        } else {
          tagText = tag.text;
        }
        
        const tagMarkdownElement = renderMarkdownParts([{ text: tagText, kind: 'text' }], editorView);
        
        // Debug: Log the final HTML content for JSDoc tags
        debug("Final JSDoc tag HTML:", {
          tagName: tag.name,
          tagText,
          innerHTML: tagMarkdownElement.innerHTML,
          outerHTML: tagMarkdownElement.outerHTML,
          textContent: tagMarkdownElement.textContent,
          childNodes: tagMarkdownElement.childNodes.length
        });
        
        tagDiv.appendChild(tagMarkdownElement);
      } else {
        debug("Tag has no text content:", tag);
        // Sometimes the tag content might be in a different format
        if (tag && typeof tag === 'object') {
          debug("Full tag object structure:", JSON.stringify(tag, null, 2));
        }
      }
      
      tagsDiv.appendChild(tagDiv);
    }
    
    div.appendChild(tagsDiv);
  }
  
  if (!info.quickInfo?.displayParts) {
    debug("No display parts found in hover info");
    div.textContent = "No hover information available";
  }
  
  return { dom: div };
};

export const renderDisplayParts = (displayParts: ts.SymbolDisplayPart[], editorView?: EditorView) => {
  const div = document.createElement("div");
  div.className = "tooltip-content";
  
  debug("renderDisplayParts called with:", displayParts.map(p => `"${p.text}" (${p.kind})`));
  
  if (!displayParts || displayParts.length === 0) {
    div.textContent = "No display parts";
    return div;
  }
  
  let currentLine = div;
  let isInCodeBlock = false;
  let codeBuffer = "";
  
  try {
    for (let i = 0; i < displayParts.length; i++) {
      const part = displayParts[i];
      if (!part) continue;
    
    // Handle line breaks
    if (part.text.includes('\n')) {
      const lines = part.text.split('\n');
      for (let j = 0; j < lines.length; j++) {
        const lineText = lines[j];
        if (lineText) {
          const span = document.createElement("span");
          span.className = `quick-info-${part.kind}`;
          span.innerText = lineText;
          currentLine.appendChild(span);
        }
        if (j < lines.length - 1) {
          currentLine = document.createElement("div");
          div.appendChild(currentLine);
        }
      }
      continue;
    }
    
    // Detect code blocks - look for triple backticks anywhere in the text
    if (part.text.includes("```")) {
      const text = part.text;
      let startIndex = 0;
      
      while (true) {
        const backtickIndex = text.indexOf("```", startIndex);
        if (backtickIndex === -1) {
          // No more backticks, add remaining text
          if (startIndex < text.length) {
            const remainingText = text.slice(startIndex);
            if (isInCodeBlock) {
              codeBuffer += remainingText;
            } else {
              const span = document.createElement("span");
              span.className = `quick-info-${part.kind}`;
              span.innerText = remainingText;
              currentLine.appendChild(span);
            }
          }
          break;
        }
        
        // Add text before backticks
        if (backtickIndex > startIndex) {
          const beforeText = text.slice(startIndex, backtickIndex);
          if (isInCodeBlock) {
            codeBuffer += beforeText;
          } else {
            const span = document.createElement("span");
            span.className = `quick-info-${part.kind}`;
            span.innerText = beforeText;
            currentLine.appendChild(span);
          }
        }
        
        // Handle the backticks
        if (!isInCodeBlock) {
          // Start code block
          isInCodeBlock = true;
          codeBuffer = "";
          
          // Check if there's a language specifier after the backticks
          const afterBackticks = text.slice(backtickIndex + 3);
          const newlineIndex = afterBackticks.indexOf('\n');
          if (newlineIndex !== -1) {
            // Skip the language specifier line
            startIndex = backtickIndex + 3 + newlineIndex + 1;
          } else {
            startIndex = backtickIndex + 3;
          }
        } else {
          // End code block
          isInCodeBlock = false;
          // Render highlighted code block
          if (codeBuffer.trim() && editorView) {
            const codeElement = createCodeBlockElement(codeBuffer.trim(), undefined, editorView);
            currentLine.appendChild(codeElement);
            // Add a new line after code block
            currentLine = document.createElement("div");
            div.appendChild(currentLine);
          }
          codeBuffer = "";
          startIndex = backtickIndex + 3;
        }
      }
      continue;
    }
    
    if (isInCodeBlock) {
      codeBuffer += part.text;
      continue;
    }
    
    // Render markdown-style elements
    if (part.text.startsWith("**") && part.text.endsWith("**")) {
      const strong = document.createElement("strong");
      strong.innerText = part.text.slice(2, -2);
      currentLine.appendChild(strong);
      continue;
    }
    
    if (part.text.startsWith("*") && part.text.endsWith("*") && !part.text.startsWith("**")) {
      const em = document.createElement("em");
      em.innerText = part.text.slice(1, -1);
      currentLine.appendChild(em);
      continue;
    }
    
    if (part.text.startsWith("`") && part.text.endsWith("`")) {
      const code = document.createElement("code");
      code.className = "inline-code cm-code";
      code.innerText = part.text.slice(1, -1);
      currentLine.appendChild(code);
      continue;
    }
    
    // Regular text with TypeScript kind styling
    const span = document.createElement("span");
    span.className = `quick-info-${part.kind}`;
    
    // Apply syntax highlighting based on TypeScript's semantic information
    const isDarkTheme = editorView ? isDarkMode(editorView) : false;
    
    if (isDarkTheme) {
      applySyntaxHighlightingDark(span, part.kind, part.text);
    } else {
      applySyntaxHighlighting(span, part.kind, part.text);
    }
    span.innerText = part.text;
    currentLine.appendChild(span);
    }
  } catch (error) {
    debug("Error rendering display parts:", error);
    div.textContent = `Error rendering tooltip: ${error}`;
  }
  
  return div;
};



function isDarkMode(editorView: EditorView): boolean {
  // Check for dark theme indicators in the editor
  const editorElement = editorView.dom;
  const classList = editorElement.classList;
  
  // Check for common dark theme class names
  if (classList.contains('cm-theme-dark') || 
      classList.contains('dark') || 
      classList.contains('cm-dark') ||
      editorElement.className.includes('dark')) {
    return true;
  }
  
  // Check background color - if it's dark, assume dark theme
  const computedStyle = window.getComputedStyle(editorElement);
  const backgroundColor = computedStyle.backgroundColor;
  
  if (backgroundColor && backgroundColor !== 'rgba(0, 0, 0, 0)' && backgroundColor !== 'transparent') {
    // Parse RGB values to determine if background is dark
    const rgb = backgroundColor.match(/\d+/g);
    if (rgb && rgb.length >= 3) {
      const r = parseInt(rgb[0] || '0');
      const g = parseInt(rgb[1] || '0');  
      const b = parseInt(rgb[2] || '0');
      const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      return luminance < 0.5; // Dark if luminance is less than 50%
    }
  }
  
  return false;
}

function applySyntaxHighlighting(element: HTMLElement, kind: string, text: string): void {
  // Map TypeScript display part kinds to colors based on common syntax highlighting
  const colorMap: Record<string, string> = {
    // Keywords
    'keyword': '#0000ff', // blue
    'const': '#0000ff',
    'let': '#0000ff', 
    'var': '#0000ff',
    'function': '#0000ff',
    'class': '#0000ff',
    'interface': '#0000ff',
    'type': '#0000ff',
    'enum': '#0000ff',
    'namespace': '#0000ff',
    'import': '#0000ff',
    'export': '#0000ff',
    
    // Types and classes
    'className': '#267f99', // teal
    'interfaceName': '#267f99',
    'typeParameterName': '#267f99',
    'enumName': '#267f99',
    'moduleName': '#267f99',
    'typeAliasName': '#267f99',
    
    // Functions and methods
    'functionName': '#795e26', // brown
    'methodName': '#795e26',
    'propertyName': '#001080', // dark blue
    
    // Parameters and variables
    'parameterName': '#001080',
    'localName': '#001080',
    'aliasName': '#001080',
    
    // Literals
    'stringLiteral': '#a31515', // red
    'numericLiteral': '#098658', // green
    'regularExpressionLiteral': '#a31515',
    
    // Comments
    'comment': '#008000', // green
    'jsDocComment': '#008000',
    
    // Operators and punctuation - inherit default color
    'operator': 'inherit',
    'punctuation': 'inherit',
    'space': 'inherit',
    'lineBreak': 'inherit',
    'text': 'inherit',
  };
  
  const color = colorMap[kind];
  
  if (color && color !== 'inherit') {
    element.style.color = color;
  } else {
    // Fallback: apply basic syntax highlighting based on text content
    applyFallbackHighlighting(element, text);
  }
  
  // Add font weight for certain kinds
  if (['keyword', 'const', 'let', 'var', 'function', 'class', 'interface', 'type'].includes(kind)) {
    element.style.fontWeight = 'bold';
  }
}

function applyFallbackHighlighting(element: HTMLElement, text: string): void {
  // Basic keyword detection
  const keywords = ['const', 'let', 'var', 'function', 'class', 'interface', 'type', 'enum', 'namespace'];
  const types = ['string', 'number', 'boolean', 'object', 'void', 'any', 'unknown', 'never'];
  
  if (keywords.includes(text)) {
    element.style.color = '#0000ff';
    element.style.fontWeight = 'bold';
  } else if (types.includes(text)) {
    element.style.color = '#267f99';
  } else if (text.match(/^[A-Z][a-zA-Z0-9]*$/)) {
    // Likely a type or class name (starts with capital letter)
    element.style.color = '#267f99';
  } else if (text.match(/^[a-z][a-zA-Z0-9]*$/)) {
    // Likely a variable or function name
    element.style.color = '#795e26';
  }
}

function applySyntaxHighlightingDark(element: HTMLElement, kind: string, text: string): void {
  // Dark theme color mapping
  const colorMap: Record<string, string> = {
    // Keywords
    'keyword': '#569cd6', // light blue
    'const': '#569cd6',
    'let': '#569cd6',
    'var': '#569cd6', 
    'function': '#569cd6',
    'class': '#569cd6',
    'interface': '#569cd6',
    'type': '#569cd6',
    'enum': '#569cd6',
    'namespace': '#569cd6',
    'import': '#569cd6',
    'export': '#569cd6',
    
    // Types and classes
    'className': '#4ec9b0', // cyan
    'interfaceName': '#4ec9b0',
    'typeParameterName': '#4ec9b0',
    'enumName': '#4ec9b0',
    'moduleName': '#4ec9b0',
    'typeAliasName': '#4ec9b0',
    
    // Functions and methods
    'functionName': '#dcdcaa', // yellow
    'methodName': '#dcdcaa',
    'propertyName': '#9cdcfe', // light blue
    
    // Parameters and variables
    'parameterName': '#9cdcfe',
    'localName': '#9cdcfe',
    'aliasName': '#9cdcfe',
    
    // Literals
    'stringLiteral': '#ce9178', // orange
    'numericLiteral': '#b5cea8', // light green
    'regularExpressionLiteral': '#ce9178',
    
    // Comments
    'comment': '#6a9955', // green
    'jsDocComment': '#6a9955',
    
    // Operators and punctuation - inherit default color
    'operator': 'inherit',
    'punctuation': 'inherit',
    'space': 'inherit',
    'lineBreak': 'inherit',
    'text': 'inherit',
  };
  
  const color = colorMap[kind];
  if (color && color !== 'inherit') {
    element.style.color = color;
  } else {
    // Fallback: apply basic syntax highlighting based on text content  
    applyFallbackHighlightingDark(element, text);
  }
  
  // Add font weight for certain kinds
  if (['keyword', 'const', 'let', 'var', 'function', 'class', 'interface', 'type'].includes(kind)) {
    element.style.fontWeight = 'bold';
  }
}

function applyFallbackHighlightingDark(element: HTMLElement, text: string): void {
  // Basic keyword detection for dark theme
  const keywords = ['const', 'let', 'var', 'function', 'class', 'interface', 'type', 'enum', 'namespace'];
  const types = ['string', 'number', 'boolean', 'object', 'void', 'any', 'unknown', 'never'];
  
  if (keywords.includes(text)) {
    element.style.color = '#569cd6';
    element.style.fontWeight = 'bold';
  } else if (types.includes(text)) {
    element.style.color = '#4ec9b0';
  } else if (text.match(/^[A-Z][a-zA-Z0-9]*$/)) {
    // Likely a type or class name (starts with capital letter)
    element.style.color = '#4ec9b0';
  } else if (text.match(/^[a-z][a-zA-Z0-9]*$/)) {
    // Likely a variable or function name
    element.style.color = '#dcdcaa';
  }
}

/**
 * Renders TypeScript display parts as markdown by parsing the syntax tree
 * and creating proper HTML elements with CodeMirror theme classes.
 */
export const renderMarkdownParts = (displayParts: ts.SymbolDisplayPart[], editorView?: EditorView) => {
  const div = document.createElement("div");
  div.className = "tooltip-markdown-content";
  
  // Join all parts into one text string first, then parse as markdown
  const fullText = displayParts.map(part => part.text).join("");
  
  debug("renderMarkdownParts: Processing text:", { 
    text: fullText, 
    length: fullText.length,
    hasEditor: !!editorView 
  });
  
  try {
    if (editorView && fullText.trim()) {
      // Create a markdown parser (simplified to avoid version conflicts)
      const markdownParser = parser;
      
      debug("Parsing markdown with configured parser");
      const tree = markdownParser.parse(fullText);
      
      debug("Markdown syntax tree created:", {
        tree: tree.toString(),
        length: tree.length,
        topNode: tree.topNode.name
      });
      
      // Log the entire tree structure
      let nodeCount = 0;
      tree.iterate({
        enter(node: any) {
          nodeCount++;
          debug(`Node ${nodeCount}:`, {
            name: node.name,
            from: node.from,
            to: node.to,
            text: fullText.slice(node.from, node.to),
            type: node.type?.name || 'unknown'
          });
          return true;
        }
      });
      
      debug(`Total nodes found: ${nodeCount}`);
      
      // Walk the tree and create DOM elements
      const container = renderMarkdownTreeDirect(tree, fullText, editorView);
      div.appendChild(container);
    } else {
      debug("No editor view or empty text, using fallback");
      div.textContent = fullText;
    }
  } catch (error) {
    debug("Error rendering markdown with Lezer:", error);
    // Fallback to plain text
    div.textContent = fullText;
  }
  
  return div;
};

/**
 * Renders a markdown syntax tree directly using Lezer highlighting system.
 * This properly handles code blocks and uses the editor's theme.
 */
function renderMarkdownTreeDirect(tree: any, text: string, editorView: EditorView): HTMLElement {
  const container = document.createElement("div");
  container.className = "cm-markdown-rendered";
  
  debug("Starting to render markdown tree with", tree.topNode);
  
  try {
    // Walk through the tree and render each node appropriately
    renderNode(tree.topNode, container, text, editorView);
  } catch (error) {
    debug("Error in renderMarkdownTreeDirect:", error);
    container.textContent = text;
  }
  
  return container;
}

/**
 * Recursively render a tree node into DOM elements.
 */
function renderNode(node: any, parent: HTMLElement, text: string, editorView: EditorView): void {
  debug("Rendering node:", {
    name: node.name,
    from: node.from,
    to: node.to,
    text: text.slice(node.from, node.to)
  });
  
  const nodeText = text.slice(node.from, node.to);
  
  switch (node.name) {
    case 'CodeBlock':
    case 'FencedCode':
      debug("Found code block node!");
      const codeBlock = renderCodeBlockFromNode(node, text, editorView);
      parent.appendChild(codeBlock);
      break;
      
    case 'InlineCode':
      const inlineCode = document.createElement("code");
      inlineCode.className = "inline-code cm-code";
      // Remove the backticks
      inlineCode.textContent = nodeText.replace(/`/g, '');
      parent.appendChild(inlineCode);
      break;
      
    case 'StrongEmphasis':
      debug("Processing StrongEmphasis node:", { text: nodeText });
      const strong = document.createElement("strong");
      
      // Check if this node has children, if so traverse them
      const strongCursor = node.cursor();
      if (strongCursor.firstChild()) {
        do {
          renderNode(strongCursor.node, strong, text, editorView);
        } while (strongCursor.nextSibling());
      } else {
        // No children, use the node text and remove markdown
        strong.textContent = nodeText.replace(/\*\*/g, '');
      }
      parent.appendChild(strong);
      break;
      
    case 'Emphasis':
      debug("Processing Emphasis node:", { text: nodeText });
      const em = document.createElement("em");
      
      // Check if this node has children, if so traverse them
      const emCursor = node.cursor();
      if (emCursor.firstChild()) {
        do {
          renderNode(emCursor.node, em, text, editorView);
        } while (emCursor.nextSibling());
      } else {
        // No children, use the node text and remove markdown
        em.textContent = nodeText.replace(/\*/g, '');
      }
      parent.appendChild(em);
      break;
      
    case 'Document':
    case 'Paragraph':
      // For Document and Paragraph nodes, always traverse children
      debug("Processing Document/Paragraph node:", {
        nodeType: node.name,
        text: nodeText,
        hasChildren: !!node.cursor().firstChild()
      });
      
      const cursor = node.cursor();
      if (cursor.firstChild()) {
        do {
          renderNode(cursor.node, parent, text, editorView);
        } while (cursor.nextSibling());
      } else {
        // If no children, add the text content directly
        if (nodeText.trim()) {
          debug("Adding Document/Paragraph text directly:", nodeText.trim());
          parent.appendChild(document.createTextNode(nodeText.trim()));
        }
      }
      break;
      
    default:
      // For other nodes, check if they have children
      const otherCursor = node.cursor();
      if (otherCursor.firstChild()) {
        debug("Traversing children of node:", node.name);
        do {
          renderNode(otherCursor.node, parent, text, editorView);
        } while (otherCursor.nextSibling());
      } else {
        // Leaf node - add text content directly
        if (nodeText.trim()) {
          debug("Adding leaf node text:", {
            nodeType: node.name,
            text: nodeText.trim(),
            parentTagName: parent.tagName
          });
          parent.appendChild(document.createTextNode(nodeText.trim()));
        } else {
          debug("Skipping empty leaf node:", {
            nodeType: node.name,
            text: nodeText
          });
        }
      }
      break;
  }
}

/**
 * Renders a code block node, extracting language info and content.
 */
function renderCodeBlockFromNode(node: any, text: string, editorView: EditorView): HTMLElement {
  const nodeText = text.slice(node.from, node.to);
  debug("Rendering code block node with text:", nodeText);
  
  // Try to parse fenced code block structure
  const fencedMatch = nodeText.match(/```(\w+)?\s*\n?([\s\S]*?)\n?```/);
  if (fencedMatch) {
    const [, language, code] = fencedMatch;
    return createCodeBlockElement((code || '').trim(), language, editorView);
  }
  
  // Fallback for indented code blocks
  const lines = nodeText.split('\n');
  const codeContent = lines.map(line => line.replace(/^    /, '')).join('\n').trim();
  return createCodeBlockElement(codeContent, undefined, editorView);
}

/**
 * Creates a properly styled code block element using the editor's theme.
 */
function createCodeBlockElement(code: string, language: string | undefined, editorView: EditorView): HTMLElement {
  const pre = document.createElement("pre");
  pre.className = "tooltip-code-block cm-code";
  
  debug("Creating code block element:", { code, language });
  
  if (language && (language === 'js' || language === 'javascript' || language === 'ts' || language === 'typescript')) {
    // Use the editor's highlighting for JS/TS
    debug("Applying syntax highlighting for language:", language);
    const highlightedCode = renderCodeWithEditorTheme(code, language, editorView);
    pre.appendChild(highlightedCode);
  } else {
    // Plain code block
    debug("No syntax highlighting, using plain text for language:", language);
    const codeElement = document.createElement("code");
    codeElement.className = "tooltip-code cm-code";
    codeElement.textContent = code;
    pre.appendChild(codeElement);
  }
  
  return pre;
}

/**
 * Renders code using CodeMirror's own rendering system for perfect theme integration.
 */
function renderCodeWithEditorTheme(code: string, language: string, editorView: EditorView): HTMLElement {
  debug("renderCodeWithEditorTheme called with:", { code, language });
  
  const container = document.createElement("div");
  container.className = "tooltip-code-container";
  
  try {
    // Simple approach: check if the main editor is dark and apply oneDark if so
    const isDark = isDarkMode(editorView);
    debug("isDarkMode detected:", isDark);
    
    // Create a mini CodeMirror editor just for this code block
    const isTypeScript = language === 'ts' || language === 'typescript';
    
    const miniEditor = new EditorView({
      state: EditorState.create({
        doc: code,
        extensions: [
          // Use the same language support as the main editor
          javascript({ typescript: isTypeScript }),
          // Apply oneDark theme if the main editor is dark
          ...(isDark ? [oneDark] : []),
          // Make it read-only and hide cursor
          EditorView.editable.of(false),
          EditorView.theme({
            "&": { 
              outline: "none",
              fontSize: "inherit",
              fontFamily: "inherit"
            },
            ".cm-content": { 
              caretColor: "transparent", 
              padding: "0",
              minHeight: "auto"
            },
            ".cm-focused": { outline: "none" },
            ".cm-editor": { 
              fontSize: "inherit", 
              fontFamily: "inherit",
              background: "transparent"
            },
            ".cm-scroller": { 
              fontFamily: "inherit",
              fontSize: "inherit"
            }
          })
        ]
      }),
      parent: container
    });
    
    // Style the mini editor container to integrate seamlessly
    miniEditor.dom.style.cssText = `
      display: block;
      width: 100%;
      border: none;
      outline: none;
      font-family: inherit;
      font-size: inherit;
      line-height: inherit;
    `;
    
    debug("Created mini CodeMirror editor for code highlighting with theme inheritance");
    
    // Store reference for cleanup if needed
    (container as any)._miniEditor = miniEditor;
    
  } catch (error) {
    debug("Error creating mini editor:", error);
    // Fallback to plain text
    const codeElement = document.createElement("code");
    codeElement.className = "tooltip-code cm-code";
    codeElement.textContent = code;
    container.appendChild(codeElement);
  }
  
  return container;
}



