import type ts from "typescript";
import type { EditorView } from "@codemirror/view";
import { renderDisplayParts as enhancedRenderDisplayParts } from "./hover/renderTooltip.js";

/**
 * Shared method between the default tooltipRenderer
 * and default autocompleteRenderer. This renders TypeScript's
 * SymbolDisplayPart into HTML with syntax highlighting and markdown support.
 */
export const renderDisplayParts = (displayParts: ts.SymbolDisplayPart[], editorView: EditorView) => {
  return enhancedRenderDisplayParts(displayParts, editorView);
};
