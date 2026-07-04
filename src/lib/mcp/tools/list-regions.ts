import { defineTool } from "@lovable.dev/mcp-js";
import { REGIONS } from "@/game/regions";

export default defineTool({
  name: "list_regions",
  title: "List galactic regions",
  description: "List every region of the Nebular Echo campaign with its level range, tagline and accent color.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => {
    const rows = REGIONS.map((r) => ({
      id: r.id,
      name: r.name,
      tagline: r.tagline,
      start_level: r.startLevel,
      end_level: r.endLevel,
      color: r.color,
    }));
    return {
      content: [{ type: "text", text: JSON.stringify(rows, null, 2) }],
      structuredContent: { regions: rows },
    };
  },
});