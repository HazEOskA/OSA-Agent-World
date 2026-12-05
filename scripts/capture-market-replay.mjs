import { createHash } from "node:crypto";
import { readFile,writeFile } from "node:fs/promises";
import { parseKraken } from "../apps/world/public/market-replay/engine.mjs";
const endpoint = "https://api.kraken.com/0/public/OHLC?pair=XBTEUR&interval=1";
let bytes;
const local = process.argv[2];
if (local) {
  if (!process.argv[3]) throw new Error("Z plikiem podaj czas pobrania w ISO 8601");
  bytes = await readFile(local);
} else {
  const response = await fetch(endpoint,{signal:AbortSignal.timeout(12_000),redirect:"error",headers:{Accept:"application/json"}});
  if (!response.ok) throw new Error("Kraken HTTP "+response.status);
  bytes = Buffer.from(await response.arrayBuffer());
}
const capturedAt = local ? new Date(process.argv[3]).toISOString() : new Date().toISOString();
const snapshot = parseKraken(JSON.parse(bytes.toString("utf8")), capturedAt, createHash("sha256").update(bytes).digest("hex"));
await writeFile(new URL("../apps/world/public/market-replay/snapshot.json",import.meta.url), JSON.stringify(snapshot,null,2)+"\n");
console.log(JSON.stringify({capturedAt,candles:snapshot.candles.length,rawSha256:snapshot.rawSha256}));
