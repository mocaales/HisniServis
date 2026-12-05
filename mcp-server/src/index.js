#!/usr/bin/env node
// Vstopna točka MCP strežnika HišniServis (transport stdio).
// Poverilnice računa agenta prebere iz okoljskih spremenljivk.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { OdjemalecApi, preberiNastavitve } from "./odjemalec.js";
import { ustvariStreznik } from "./streznik.js";

try {
  const nastavitve = preberiNastavitve();
  const streznik = ustvariStreznik(new OdjemalecApi(nastavitve));

  await streznik.connect(new StdioServerTransport());

  // stdout je rezerviran za protokol MCP, dnevnik gre na stderr.
  console.error(`HišniServis MCP strežnik teče (API: ${nastavitve.apiUrl}).`);
} catch (error) {
  console.error(`HišniServis MCP: ${error.message}`);
  process.exit(1);
}
