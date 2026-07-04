import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { SHIPS } from "@/game/ships";

export default defineTool({
  name: "list_ships",
  title: "List starfighters",
  description: "List every starfighter in Nebular Echo with its stats, tag, description and diamond unlock cost.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => {
    const rows = SHIPS.map((s) => ({
      id: s.id,
      name: s.name,
      tag: s.tag,
      cost_diamonds: s.cost,
      speed: s.speed,
      hp_mul: s.hpMul,
      fire_mul: s.fireMul,
      dmg_mul: s.dmgMul,
      desc: s.desc,
    }));
    return {
      content: [{ type: "text", text: JSON.stringify(rows, null, 2) }],
      structuredContent: { ships: rows },
    };
  },
});

void z;