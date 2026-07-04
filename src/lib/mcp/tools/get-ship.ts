import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { SHIP_BY_ID, type ShipId } from "@/game/ships";

const SHIP_IDS = [
  "interceptor","vanguard","phantom","titan","spectre","nova","warden","seraph","archon",
] as const;

export default defineTool({
  name: "get_ship",
  title: "Get starfighter details",
  description: "Get full stats and lore for a single starfighter by its id.",
  inputSchema: {
    id: z.enum(SHIP_IDS).describe("Ship id, e.g. 'phantom' or 'archon'."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ id }) => {
    const s = SHIP_BY_ID[id as ShipId];
    return {
      content: [{ type: "text", text: JSON.stringify(s, null, 2) }],
      structuredContent: { ship: s },
    };
  },
});