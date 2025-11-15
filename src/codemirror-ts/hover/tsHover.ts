import { Extension } from '@codemirror/state'
import { type Tooltip, hoverTooltip } from '@codemirror/view'
import { createDebug } from '../../utils.js'
import { tsFacet } from '../facet/tsFacet.js'
import { type TooltipRenderer, defaultTooltipRenderer } from './renderTooltip.js'
import { tooltipTheme } from './tooltipTheme.js'

const debug = createDebug('codemirror-ts/tsHover', true)

/**
 * This binds the CodeMirror `hoverTooltip` method
 * with a code that pulls types and documentation
 * from the TypeScript environment.
 */
export function tsHover({
  renderTooltip = defaultTooltipRenderer,
  theme,
}: {
  renderTooltip?: TooltipRenderer
  theme: Extension
} = {}) {
  debug('Setting up hover with renderer:', renderTooltip.name || 'anonymous')

  return [
    tooltipTheme,
    hoverTooltip(async (view, pos): Promise<Tooltip | null> => {
      debug('Hover triggered at position', pos)

      const config = view.state.facet(tsFacet)
      debug('Got config:', config)

      if (!config?.worker) {
        debug('No worker found in config')
        return null
      }

      debug('Requesting hover data from worker')
      const hoverData = await config.worker.getHover({
        path: config.path,
        pos,
      })

      debug('Worker returned hover data:', hoverData)

      if (!hoverData) {
        debug('No hover data found at location', { pos })
        config.log?.('tsHover: no hover data found at location', { pos })
        return null
      }

      debug('Creating tooltip with data:', {
        start: hoverData.start,
        end: hoverData.end,
        quickInfo: hoverData.quickInfo,
        displayPartsCount: hoverData.quickInfo?.displayParts?.length || 0,
      })

      return {
        pos: hoverData.start,
        end: hoverData.end,
        create: () => {
          debug('Creating tooltip DOM with renderer:', renderTooltip.name || 'anonymous')
          const result = renderTooltip(hoverData, view, theme)
          debug('Renderer returned:', result)
          return result
        },
      }
    }),
  ]
}
