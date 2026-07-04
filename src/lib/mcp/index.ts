import { defineMcp } from "@lovable.dev/mcp-js";
import listShips from "./tools/list-ships";
import listRegions from "./tools/list-regions";
import getShip from "./tools/get-ship";

export default defineMcp({
  name: "nebular-echo-mcp",
  title: "Nebular Echo",
  version: "0.1.0",
  instructions:
    "Public game reference for Nebular Echo — a 3D space combat RPG. Use these tools to look up starfighters, their stats and diamond unlock costs, and the campaign's galactic regions.",
  tools: [listShips, getShip, listRegions],
});