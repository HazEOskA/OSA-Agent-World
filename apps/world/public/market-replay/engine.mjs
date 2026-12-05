export const INTERVAL_MS = 60_000;
export const CONFIG = Object.freeze({ startingCash: 10_000, orderCash: 2_500, feeBps: 40, spreadBps: 10, slippageBps: 5 });
export const POLICIES = Object.freeze(["trend-demo", "mean-reversion-demo"]);

export function parseKraken(raw, capturedAt, rawSha256, limit = 120) {
  const capturedMs = Date.parse(capturedAt);
  const rows = raw?.result?.XXBTZEUR;
  if (!Number.isFinite(capturedMs) || !Array.isArray(raw?.error) || raw.error.length ||
      !Array.isArray(rows) || rows.length < 2 || !/^[a-f0-9]{64}$/.test(rawSha256) ||
      !Number.isInteger(limit) || limit < 1 || limit > 720) throw new Error("Nieprawidłowa odpowiedź Kraken");
  // Kraken always includes the current, not-yet-committed interval as its last row.
  const candles = rows.slice(0, -1).slice(-limit).map(row => {
    if (!Array.isArray(row) || row.length !== 8 || !Number.isSafeInteger(row[0])) throw new Error("Nieprawidłowa świeca");
    const [time, open, high, low, close] = row.slice(0, 5).map(Number);
    return { time:time * 1000, open, high, low, close };
  });
  const snapshot = { version:1, pair:"BTC/EUR", source:"Kraken public OHLC",
    endpoint:"https://api.kraken.com/0/public/OHLC?pair=XBTEUR&interval=1",
    capturedAt, rawSha256, intervalMs:INTERVAL_MS, candles };
  validateSnapshot(snapshot);
  const last = candles.at(-1).time + INTERVAL_MS;
  if (last > capturedMs || capturedMs - last > 3 * INTERVAL_MS) throw new Error("Migawka nie jest świeża w chwili pobrania");
  return snapshot;
}

export function validateSnapshot(snapshot) {
  if (snapshot?.version !== 1 || snapshot.pair !== "BTC/EUR" || snapshot.intervalMs !== INTERVAL_MS ||
      !Number.isFinite(Date.parse(snapshot.capturedAt)) || !/^[a-f0-9]{64}$/.test(snapshot.rawSha256) ||
      !Array.isArray(snapshot.candles) || snapshot.candles.length < 1 || snapshot.candles.length > 720) {
    throw new Error("Nieprawidłowa migawka");
  }
  for (const [i,c] of snapshot.candles.entries()) {
    if (!c || !Number.isSafeInteger(c.time) || c.time <= 0 || c.time % INTERVAL_MS !== 0 ||
        c.time + INTERVAL_MS > Date.parse(snapshot.capturedAt) ||
        [c.open,c.high,c.low,c.close].some(p => !Number.isFinite(p) || p <= 0) ||
        c.high < Math.max(c.open,c.close) || c.low > Math.min(c.open,c.close) ||
        (i > 0 && c.time <= snapshot.candles[i-1].time)) throw new Error("Nieprawidłowe lub nieuporządkowane świece");
  }
  return snapshot;
}

function signal(observed, holding, policy) {
  const base = observed.at(-4)?.close;
  if (!base) return "HOLD";
  const delta = (observed.at(-1).close / base - 1) * (policy === POLICIES[0] ? 1 : -1);
  if (!holding && delta >= 0.0007) return "BUY";
  if (holding && delta <= -0.0007) return "SELL";
  return "HOLD";
}

export function replay(snapshot, policy, count = snapshot.candles.length) {
  validateSnapshot(snapshot);
  if (!POLICIES.includes(policy) || !Number.isInteger(count) || count < 0 || count > snapshot.candles.length) throw new Error("Nieprawidłowy przebieg");
  let cash = CONFIG.startingCash, units = 0, pending = "HOLD", fees = 0, blockedAt = null;
  let previous;
  const observed = [], fills = [], decisions = [], equity = [];
  for (const c of snapshot.candles.slice(0,count)) {
    if (previous && c.time - previous.time !== INTERVAL_MS) {
      blockedAt = c.time;
      pending = "HOLD";
      break;
    }
    const opening = c.open;
    if (pending === "BUY" || pending === "SELL") {
      const buy = pending === "BUY";
      const friction = (CONFIG.spreadBps / 2 + CONFIG.slippageBps) / 10_000;
      const price = opening * (buy ? 1+friction : 1-friction);
      const feeRate = CONFIG.feeBps / 10_000;
      const quantity = buy ? Math.min(cash,CONFIG.orderCash) / (price * (1+feeRate)) : units;
      if (quantity > 0) {
        const notional = price * quantity, fee = notional * feeRate;
        cash += buy ? -notional-fee : notional-fee;
        units += buy ? quantity : -quantity;
        fees += fee;
        fills.push({time:c.time,decisionTime:previous.time+INTERVAL_MS,side:pending,price,quantity,fee,mode:"SIMULATED"});
      }
    }
    observed.push(c);
    equity.push(cash + units*c.close);
    pending = signal(observed,units > 0,policy);
    decisions.push({at:c.time+INTERVAL_MS,action:pending});
    previous = c;
  }
  return {policy,processed:observed.length,blockedAt, cash, units, fees,
    markToMarket:equity.at(-1)??cash, lastClose:previous?.close??null, pending, fills, decisions, mode:"SIMULATED"};
}
