import { randomUUID } from "node:crypto";

const tickerUrl = "https://api.kraken.com/0/public/Ticker?pair=XBTEUR";
const cacheMs = 15_000;
const freshnessMs = 45_000;

interface MarketReading {
  id: string;
  source: "Kraken Spot";
  pair: "BTC/EUR";
  price: number;
  openUtc: number;
  readAt: string;
  expiresAt: number;
}

let cached: MarketReading | undefined;
let pending: Promise<MarketReading> | undefined;

async function fetchTicker(): Promise<MarketReading> {
  const response = await fetch(tickerUrl, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(4_000)
  });
  if (!response.ok) throw new Error("Kraken HTTP error");

  const payload = await response.json() as {
    error?: unknown[];
    result?: Record<string, { c?: string[]; o?: string }>;
  };
  const ticker = payload.result?.XXBTZEUR ?? payload.result?.XBTEUR;
  const price = Number(ticker?.c?.[0]);
  const openUtc = Number(ticker?.o);
  if (payload.error?.length !== 0 || !Number.isFinite(price) || price <= 0 ||
      !Number.isFinite(openUtc) || openUtc <= 0) {
    throw new Error("Invalid Kraken ticker");
  }

  const now = Date.now();
  return {
    id: randomUUID(),
    source: "Kraken Spot",
    pair: "BTC/EUR",
    price,
    openUtc,
    readAt: new Date(now).toISOString(),
    expiresAt: now + freshnessMs
  };
}

export async function readMarket() {
  if (cached && Date.now() < cached.expiresAt - freshnessMs + cacheMs) {
    return { status: "fresh" as const, reading: cached };
  }

  try {
    pending ??= fetchTicker().then((reading) => {
      cached = reading;
      return reading;
    }).finally(() => {
      pending = undefined;
    });
    return { status: "fresh" as const, reading: await pending };
  } catch {
    return cached
      ? { status: "stale" as const }
      : { status: "unavailable" as const };
  }
}
