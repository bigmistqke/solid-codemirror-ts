import { type Tooltip, hoverTooltip } from "@codemirror/view";
import { Compartment } from "@codemirror/state";
import { tsFacet } from "../facet/tsFacet.js";
import { type TooltipRenderer, defaultRenderer } from "./renderTooltip.js";
import { tooltipTheme } from "./tooltipTheme.js";

/**
 * This binds the CodeMirror `hoverTooltip` method
 * with a code that pulls types and documentation
 * from the TypeScript environment.
 */
export function tsHover({
  renderTooltip = defaultRenderer,
}: {
  renderTooltip?: TooltipRenderer;
} = {}) {
  console.log("tsHover: Setting up hover with renderer:", renderTooltip.name || "anonymous");
  
  return [
    tooltipTheme,
    hoverTooltip(async (view, pos): Promise<Tooltip | null> => {
    console.log("tsHover: Hover triggered at position", pos);
    
    const config = view.state.facet(tsFacet);
    console.log("tsHover: Got config:", config);
    
    if (!config?.worker) {
      console.log("tsHover: No worker found in config");
      return null;
    }
    
    console.log("tsHover: Requesting hover data from worker");
    const hoverData = await config.worker.getHover({
      path: config.path,
      pos,
    });

    console.log("tsHover: Worker returned hover data:", hoverData);

    if (!hoverData) {
      console.log("tsHover: No hover data found at location", { pos });
      config.log?.("tsHover: no hover data found at location", { pos });
      return null;
    }

    console.log("tsHover: Creating tooltip with data:", {
      start: hoverData.start,
      end: hoverData.end,
      quickInfo: hoverData.quickInfo,
      displayPartsCount: hoverData.quickInfo?.displayParts?.length || 0
    });

    return {
      pos: hoverData.start,
      end: hoverData.end,
      create: () => {
        console.log("tsHover: Creating tooltip DOM with renderer:", renderTooltip.name || "anonymous");
        const result = renderTooltip(hoverData, view);
        console.log("tsHover: Renderer returned:", result);
        return result;
      },
    };
  })
  ];
}
