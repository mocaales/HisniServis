// Zažene testno okolje za E2E: MongoDB replica set v pomnilniku + backend (server.js).
// Spremenljivke nastavimo pred zagonom, zato jih morebiten backend/.env (dotenv) ne prepiše
// in testi nikoli ne pišejo v pravo bazo.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { MongoMemoryReplSet } from "mongodb-memory-server";

export const BACKEND_PORT = 5051;
export const FRONTEND_PORT = 5174;

const mapaBackenda = fileURLToPath(new URL("../backend/", import.meta.url));

// Replica set je potreben, ker izbira ponudbe uporablja transakcijo.
const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });

const backend = spawn(process.execPath, ["server.js"], {
  cwd: mapaBackenda,
  stdio: "inherit",
  env: {
    ...process.env,
    DB_MODE: "local",
    MONGO_URI_LOCAL: replSet.getUri("hisniservis-e2e"),
    JWT_SECRET: "e2e-testni-skrivni-kljuc",
    PORT: String(BACKEND_PORT),
    CORS_ORIGIN: `http://localhost:${FRONTEND_PORT}`
  }
});

let ustavljanje = false;

async function ustavi(koda = 0) {
  if (ustavljanje) return;
  ustavljanje = true;
  backend.kill("SIGTERM");
  await replSet.stop();
  process.exit(koda);
}

backend.on("exit", (koda) => {
  if (!ustavljanje) {
    console.error(`Backend se je nepričakovano ustavil (koda ${koda}).`);
    ustavi(1);
  }
});

process.on("SIGINT", () => ustavi(0));
process.on("SIGTERM", () => ustavi(0));
