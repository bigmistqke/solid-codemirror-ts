import { type Component, For, createMemo } from "solid-js";
import type { EditorView } from "@codemirror/view";
import { javascript } from "@codemirror/lang-javascript";
import type ts from "typescript";
import type { HoverInfo } from "./getHover.js";
import { createDebug } from "../../utils.js";
import { CodeBlock } from "./CodeBlock.js";
import { SyntaxHighlighter } from "./SyntaxHighlighter.js";

const debug = createDebug('codemirror-ts/TooltipComponent', true);

interface TooltipProps {
  info: HoverInfo;
  editorView: EditorView;
  theme?: any;
}

const TypeSignature: Component<{ 
  parts: ts.SymbolDisplayPart[]; 
  theme?: any;
}> = (props) => {
  // Convert TypeScript display parts to a single code string
  const typeSignatureCode = createMemo(() => {
    return props.parts.map(part => part.text).join('');
  });

  return (
    <div class="tooltip-content">
      <SyntaxHighlighter 
        code={typeSignatureCode()} 
        extensions={[javascript({ typescript: true })]}
        theme={props.theme}
      />
    </div>
  );
};

const Documentation: Component<{ 
  parts: ts.SymbolDisplayPart[]; 
  editorView: EditorView;
  theme?: any;
}> = (props) => {
  const fullText = createMemo(() => props.parts.map(part => part.text).join(""));
  
  return (
    <div class="tooltip-documentation" style={{
      "margin-top": "8px",
      "border-top": "1px solid rgba(128, 128, 128, 0.3)",
      "padding-top": "8px"
    }}>
      <div class="tooltip-markdown-content">
        {/* For now, render as plain text - we'll improve markdown parsing later */}
        {fullText()}
      </div>
    </div>
  );
};

const JSDocTag: Component<{ 
  tag: any; 
  editorView: EditorView;
  theme?: any;
}> = (props) => {
  const tagText = createMemo(() => {
    if (props.tag.text && Array.isArray(props.tag.text)) {
      return props.tag.text.map((part: any) => part.text || part).join('');
    }
    return props.tag.text || '';
  });

  return (
    <div class="tooltip-tag" style={{ "margin-bottom": "4px" }}>
      <strong style={{ color: "#569cd6" }}>@{props.tag.name}</strong>
      {tagText() && (
        <>
          {" "}
          {tagText().includes('```') ? (
            <CodeBlock 
              code={tagText()} 
              editorView={props.editorView} 
              theme={props.theme} 
            />
          ) : (
            <span>{tagText()}</span>
          )}
        </>
      )}
    </div>
  );
};

export const TooltipComponent: Component<TooltipProps> = (props) => {
  debug("TooltipComponent rendered with info:", props.info);

  // Get theme classes from the editor to ensure consistent theming
  const editorElement = () => props.editorView.dom;
  const themeClasses = createMemo(() => {
    const classes = editorElement().className.split(' ')
      .filter(cls => 
        cls.includes('cm-theme-') || 
        cls.includes('cm-editor') ||
        cls.includes('theme-') || 
        cls === 'cm-focused'
      );
    return classes.join(' ');
  });

  return (
    <div 
      class={`ts-tooltip cm-tooltip-content ${themeClasses()}`}
      style={{
        padding: "8px",
        "max-width": "400px",
        "border-radius": "4px",
        border: "1px solid var(--cm-tooltip-border, rgba(128, 128, 128, 0.3))"
      }}
    >
      {/* Render type signature */}
      {props.info.quickInfo?.displayParts && (
        <TypeSignature 
          parts={props.info.quickInfo.displayParts} 
          theme={props.theme}
        />
      )}

      {/* Render documentation */}
      {props.info.quickInfo?.documentation && props.info.quickInfo.documentation.length > 0 && (
        <Documentation 
          parts={props.info.quickInfo.documentation} 
          editorView={props.editorView}
          theme={props.theme}
        />
      )}

      {/* Render JSDoc tags */}
      {props.info.quickInfo?.tags && props.info.quickInfo.tags.length > 0 && (
        <div class="tooltip-tags" style={{ "margin-top": "8px" }}>
          <For each={props.info.quickInfo.tags}>
            {(tag) => (
              <JSDocTag 
                tag={tag} 
                editorView={props.editorView} 
                theme={props.theme} 
              />
            )}
          </For>
        </div>
      )}

      {/* Fallback if no display parts */}
      {!props.info.quickInfo?.displayParts && (
        <div>No hover information available</div>
      )}
    </div>
  );
};