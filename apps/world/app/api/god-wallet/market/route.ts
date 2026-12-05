import { readMarket } from "../../../../lib/god-wallet-market";

export async function GET() {
  const market = await readMarket();
  return Response.json(market, {
    status: market.status === "fresh" ? 200 : 503,
    headers: { "Cache-Control": "no-store" }
  });
}
