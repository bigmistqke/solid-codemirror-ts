import { type Component, createEffect, onCleanup } from "solid-js";
import { EditorView } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { javascript } from "@codemirror/lang-javascript";
import { createDebug } from "../../utils.js";

const debug = createDebug('codemirror-ts/SyntaxHighlighter', true);

interface SyntaxHighlighterProps {
  code: string;
  language?: 'typescript' | 'javascript' | 'ts' | 'js';
  theme?: any;
}

export const SyntaxHighlighter: Component<SyntaxHighlighterProps> = (props) => {
  let containerRef: HTMLDivElement | undefined;
  let miniEditor: EditorView | undefined;

  createEffect(() => {
    const { code, language, theme } = props;
    
    debug("Creating SyntaxHighlighter with:", { 
      code: code.substring(0, 100) + (code.length > 100 ? '...' : ''),
      language, 
      hasTheme: !!theme 
    });

    // Clean up previous editor
    if (miniEditor) {
      miniEditor.destroy();
      miniEditor = undefined;
    }

    if (!code.trim() || !containerRef) {
      if (containerRef) containerRef.textContent = code;
      return;
    }

    try {
      const isTypeScript = language === 'typescript' || language === 'ts';
      const isJavaScript = language === 'javascript' || language === 'js' || isTypeScript;
      
      const extensions = [
        EditorView.editable.of(false),
        // Custom theme that removes all backgrounds and interactive elements
        EditorView.theme({
          "&": { 
            outline: "none",
            fontSize: "inherit",
            fontFamily: "inherit",
            background: "transparent !important"
          },
          "&.cm-focused": { 
            outline: "none",
            background: "transparent !important"
          },
          ".cm-content": { 
            caretColor: "transparent", 
            padding: "0",
            minHeight: "auto",
            background: "transparent !important"
          },
          ".cm-editor": { 
            fontSize: "inherit", 
            fontFamily: "inherit",
            background: "transparent !important",
            outline: "none"
          },
          ".cm-scroller": { 
            fontFamily: "inherit",
            fontSize: "inherit",
            background: "transparent !important"
          },
          ".cm-line": {
            background: "transparent !important"
          },
          ".cm-activeLine": {
            background: "transparent !important"
          },
          ".cm-activeLineGutter": {
            background: "transparent !important"
          },
          ".cm-gutters": {
            background: "transparent !important",
            border: "none"
          }
        })
      ];

      // Add language support for JS/TS
      if (isJavaScript) {
        extensions.push(javascript({ typescript: isTypeScript }));
      }

      // Add theme if provided (for syntax highlighting colors only)
      if (theme) {
        extensions.push(theme);
        debug("✅ Added theme to SyntaxHighlighter");
      } else {
        debug("⚠️ No theme provided to SyntaxHighlighter");
      }
      
      miniEditor = new EditorView({
        state: EditorState.create({
          doc: code,
          extensions
        }),
        parent: containerRef
      });
      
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
      `;

      // Also ensure the content area has no background
      const content = miniEditor.dom.querySelector('.cm-content');
      if (content) {
        (content as HTMLElement).style.background = 'transparent';
        (content as HTMLElement).style.outline = 'none';
      }

      const editor = miniEditor.dom.querySelector('.cm-editor');
      if (editor) {
        (editor as HTMLElement).style.background = 'transparent';
        (editor as HTMLElement).style.outline = 'none';
      }
      
      debug("🚀 SyntaxHighlighter mini editor created");
      
    } catch (error) {
      debug("❌ Error creating SyntaxHighlighter mini editor:", error);
      // Fallback to plain text
      if (containerRef) {
        containerRef.textContent = code;
      }
    }
  });

  onCleanup(() => {
    if (miniEditor) {
      debug("🧹 Cleaning up SyntaxHighlighter mini editor");
      miniEditor.destroy();
      miniEditor = undefined;
    }
  });

  return (
    <span style={{ display: "inline" }}>
      <div ref={containerRef} style={{ display: "inline" }} />
    </span>
  );
};