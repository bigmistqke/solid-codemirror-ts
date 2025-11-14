import type { EditorView, TooltipView } from "@codemirror/view";
import type ts from "typescript";
import type { HoverInfo } from "./getHover.js";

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
  console.log("defaultRenderer: Called with info:", info);
  console.log("defaultRenderer: EditorView:", editorView);
  
  const div = document.createElement("div");
  
  // Copy theme classes from the editor to ensure consistent theming
  const editorElement = editorView.dom;
  console.log("defaultRenderer: Editor element classes:", editorElement.className);
  
  const themeClasses = editorElement.className.split(' ')
    .filter(cls => 
      cls.includes('cm-theme-') || 
      cls.includes('cm-editor') ||
      cls.includes('theme-') || 
      cls === 'cm-focused'
    );
  
  console.log("defaultRenderer: Filtered theme classes:", themeClasses);
  
  div.className = `ts-tooltip cm-tooltip-content ${themeClasses.join(' ')}`;
  
  // Apply CSS classes so the tooltip inherits from the theme properly
  // Don't set inline styles - let the CSS cascade work
  div.style.padding = '8px';
  div.style.maxWidth = '400px';
  div.style.borderRadius = '4px';
  div.style.border = '1px solid var(--cm-tooltip-border, rgba(128, 128, 128, 0.3))';
  
  console.log("defaultRenderer: Using theme classes for styling");
  
  if (info.quickInfo?.displayParts) {
    console.log("defaultRenderer: Rendering tooltip with display parts:", info.quickInfo.displayParts.length, "parts");
    console.log("defaultRenderer: Display parts:", info.quickInfo.displayParts);
    div.appendChild(renderDisplayParts(info.quickInfo.displayParts, editorView));
  } else {
    console.log("defaultRenderer: No display parts found in hover info");
    div.textContent = "No hover information available";
  }
  
  console.log("defaultRenderer: Final div:", div);
  return { dom: div };
};

export const renderDisplayParts = (displayParts: ts.SymbolDisplayPart[], editorView?: EditorView) => {
  const div = document.createElement("div");
  div.className = "tooltip-content";
  
  console.log("renderDisplayParts called with:", displayParts.map(p => `"${p.text}" (${p.kind})`));
  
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
    
    // Detect code blocks for syntax highlighting
    if (part.kind === "punctuation" && (part.text === "```" || part.text.startsWith("```"))) {
      if (!isInCodeBlock) {
        isInCodeBlock = true;
        codeBuffer = "";
        // Skip the opening backticks
        continue;
      } else {
        isInCodeBlock = false;
        // Render highlighted code block
        if (codeBuffer.trim() && editorView) {
          const codeElement = renderHighlightedCode(codeBuffer.trim(), editorView);
          currentLine.appendChild(codeElement);
        }
        codeBuffer = "";
        continue;
      }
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
    console.log(`renderDisplayParts: Processing part "${part.text}" with kind "${part.kind}", isDarkTheme: ${isDarkTheme}`);
    
    if (isDarkTheme) {
      console.log("renderDisplayParts: Applying dark theme highlighting");
      applySyntaxHighlightingDark(span, part.kind, part.text);
    } else {
      console.log("renderDisplayParts: Applying light theme highlighting");
      applySyntaxHighlighting(span, part.kind, part.text);
    }
    span.innerText = part.text;
    console.log("renderDisplayParts: Span after styling:", span.outerHTML);
    currentLine.appendChild(span);
    }
  } catch (error) {
    console.error("Error rendering display parts:", error);
    div.textContent = `Error rendering tooltip: ${error}`;
  }
  
  return div;
};

function renderHighlightedCode(code: string, editorView: EditorView): HTMLElement {
  const pre = document.createElement("pre");
  const codeElement = document.createElement("code");
  
  pre.className = "tooltip-code-block cm-code";
  codeElement.className = "tooltip-code cm-code";
  codeElement.innerText = code;
  
  pre.appendChild(codeElement);
  return pre;
}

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
  console.log(`applySyntaxHighlighting: Processing "${text}" with kind "${kind}"`);
  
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
  console.log(`applySyntaxHighlighting: Found color "${color}" for kind "${kind}"`);
  
  if (color && color !== 'inherit') {
    console.log(`applySyntaxHighlighting: Setting color to "${color}"`);
    element.style.color = color;
  } else {
    console.log(`applySyntaxHighlighting: No color found, applying fallback for text "${text}"`);
    // Fallback: apply basic syntax highlighting based on text content
    applyFallbackHighlighting(element, text);
  }
  
  // Add font weight for certain kinds
  if (['keyword', 'const', 'let', 'var', 'function', 'class', 'interface', 'type'].includes(kind)) {
    console.log(`applySyntaxHighlighting: Setting bold font weight for kind "${kind}"`);
    element.style.fontWeight = 'bold';
  }
  
  console.log(`applySyntaxHighlighting: Final element style:`, {
    color: element.style.color,
    fontWeight: element.style.fontWeight
  });
}

function applyFallbackHighlighting(element: HTMLElement, text: string): void {
  console.log(`applyFallbackHighlighting: Processing text "${text}"`);
  
  // Basic keyword detection
  const keywords = ['const', 'let', 'var', 'function', 'class', 'interface', 'type', 'enum', 'namespace'];
  const types = ['string', 'number', 'boolean', 'object', 'void', 'any', 'unknown', 'never'];
  
  if (keywords.includes(text)) {
    console.log(`applyFallbackHighlighting: "${text}" is a keyword, setting blue color`);
    element.style.color = '#0000ff';
    element.style.fontWeight = 'bold';
  } else if (types.includes(text)) {
    console.log(`applyFallbackHighlighting: "${text}" is a type, setting teal color`);
    element.style.color = '#267f99';
  } else if (text.match(/^[A-Z][a-zA-Z0-9]*$/)) {
    // Likely a type or class name (starts with capital letter)
    console.log(`applyFallbackHighlighting: "${text}" looks like a type/class name, setting teal color`);
    element.style.color = '#267f99';
  } else if (text.match(/^[a-z][a-zA-Z0-9]*$/)) {
    // Likely a variable or function name
    console.log(`applyFallbackHighlighting: "${text}" looks like a variable/function name, setting brown color`);
    element.style.color = '#795e26';
  } else {
    console.log(`applyFallbackHighlighting: "${text}" didn't match any patterns`);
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

function escapeHtml(text: string): string {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}
