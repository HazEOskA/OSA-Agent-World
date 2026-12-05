import { randomUUID } from "node:crypto";
import { readMarket } from "../../../../lib/god-wallet-market";

const brainStatus = "https://neurosa-memory-staging-staging.up.railway.app/api/v1/brain/status";

export async function POST(request: Request) {
  const requestId = randomUUID();
  const reply = (status: number, blocker: string, marketId?: string, upstreamStatus?: number) =>
    Response.json({
      requestId,
      marketId,
      blocker,
      upstreamStatus,
      context: "unread",
      execution: "not_started",
      memory: "not_written"
    }, { status, headers: { "Cache-Control": "no-store" } });

  if (request.headers.get("sec-fetch-site") !== "same-origin") {
    return reply(403, "permission");
  }
  const market = await readMarket();
  if (market.status !== "fresh") return reply(503, "market");

  // This read-only probe checks the real authorization boundary without touching test or production memory.
  try {
    const response = await fetch(brainStatus, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(4_000)
    });
    if (response.status === 401 || response.status === 403) {
      return reply(403, "permission", market.reading.id, response.status);
    }
    return reply(503, "neurosa", market.reading.id, response.status);
  } catch {
    return reply(503, "neurosa", market.reading.id);
  }
}
