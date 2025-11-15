import { Extension } from '@codemirror/state'
import type { TooltipView } from '@codemirror/view'
import { EditorView } from '@codemirror/view'
import { render } from 'solid-js/web'
import { createDebug } from '../../utils.js'
import type { HoverInfo } from './getHover.js'
import { TooltipComponent } from './TooltipComponent.js'

const debug = createDebug('codemirror-ts/renderTooltip', true)

export type TooltipRenderer = (
  arg0: HoverInfo,
  editorView: EditorView,
  theme?: any, // Theme extension to use for code blocks
) => TooltipView

/**
 * Default, barebones tooltip renderer. Generates
 * structure of a div, containing a series of
 * span elements with the typescript `kind` as
 * classes.
 */
/**
 * New Solid-based tooltip renderer
 */
export const defaultTooltipRenderer: TooltipRenderer = (
  info: HoverInfo,
  editorView: EditorView,
  theme: Extension,
) => {
  debug('Solid renderer called with info:', info)

  const div = document.createElement('div')

  // Use Solid to render the component into the div
  const dispose = render(() => TooltipComponent({ info, editorView, theme }), div)

  // Return the tooltip with cleanup
  return {
    dom: div,
    destroy: dispose,
  }
}
