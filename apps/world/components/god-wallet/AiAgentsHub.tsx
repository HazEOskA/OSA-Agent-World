"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./AiAgentsHub.module.css";

type Market =
  | { status: "loading" | "stale" | "unavailable" }
  | { status: "fresh"; reading: { id: string; price: number; openUtc: number; readAt: string; expiresAt: number } };

type Blocker = {
  requestId?: string;
  marketId?: string;
  upstreamStatus?: number;
  blocker: "market" | "neurosa" | "permission" | "connection";
};

const messages: Record<Blocker["blocker"], string> = {
  market: "Brak świeżego kursu BTC/EUR. Analiza została wstrzymana.",
  neurosa: "NeurOSA jest niedostępna. Kontekst nie został odczytany.",
  permission: "Brak uprawnień do odczytu kontekstu NeurOSA.",
  connection: "Nie udało się połączyć z serwerem World."
};

const agents = [
  ["👑", "God Sovereign AI Director", "OMEGA-ORCHESTRATOR"],
  ["⚡", "Arbitrage Sentinel Bot", "FLASH-SPREAD-V3"],
  ["🛡️", "MEV Shield & Frontrun Guard", "AEGIS-MEMPOOL"],
  ["🌱", "Auto-Yield & Restaking Maximizer", "DEFI-COMPOUNDER"],
  ["🎯", "Pool Sniper & Honeypot Hunter", "NEXUS-SNIPER"],
  ["🐋", "Smart Money & Whale Mirror Bot", "ORCA-TRACKER"]
] as const;

const changeFormat = new Intl.NumberFormat("pl-PL", { style: "percent", maximumFractionDigits: 2, signDisplay: "exceptZero" });
const priceFormat = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "EUR" });

export function AiAgentsHub({ onBack }: { onBack: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [market, setMarket] = useState<Market>({ status: "loading" });
  const [selected, setSelected] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Blocker | null>(null);

  useEffect(() => {
    const panel = dialog.current;
    panel?.showModal();
    return () => panel?.close();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let refresh: ReturnType<typeof setTimeout>;
    let expiry: ReturnType<typeof setTimeout>;

    async function read() {
      try {
        const response = await fetch("/api/god-wallet/market", { signal: controller.signal });
        const value = await response.json() as Market;
        if (controller.signal.aborted) return;
        clearTimeout(expiry);
        if (value.status === "fresh") {
          const remaining = value.reading.expiresAt - Date.now();
          setMarket(remaining > 0 ? value : { status: "stale" });
          if (remaining > 0) expiry = setTimeout(() => setMarket({ status: "stale" }), remaining);
        } else {
          setMarket({ status: value.status === "stale" ? "stale" : "unavailable" });
        }
      } catch {
        if (!controller.signal.aborted) setMarket({ status: "unavailable" });
      } finally {
        if (!controller.signal.aborted) refresh = setTimeout(() => void read(), 20_000);
      }
    }

    void read();
    return () => {
      controller.abort();
      clearTimeout(refresh);
      clearTimeout(expiry);
    };
  }, []);

  async function checkAnalysis() {
    setBusy(true);
    setResult(null);
    try {
      const response = await fetch("/api/god-wallet/analysis", { method: "POST" });
      setResult(await response.json() as Blocker);
    } catch {
      setResult({ blocker: "connection" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} className={styles.hub} aria-labelledby="god-wallet-title" onCancel={(event) => {
      event.preventDefault();
      onBack();
    }}>
      <div className={styles.content}>
        <button type="button" className={styles.back} onClick={onBack}>← Wróć do mapy</button>
        <header className={styles.hero}>
          <div className={styles.emblem} aria-hidden="true">🤖</div>
          <div>
            <p className={styles.label}>God Wallet</p>
            <h2 id="god-wallet-title">Centrum Agentów i Botów AI</h2>
            <p className={styles.muted}>Dane rynkowe i analiza BTC/EUR</p>
          </div>
          <div className={styles.autopilot}>
            <span>Autopilot</span>
            <button type="button" role="switch" aria-label="Autopilot" aria-checked={false} disabled>Wyłączony</button>
          </div>
        </header>

        <div className={styles.grid}>
          <div>
            <section className={styles.card} aria-labelledby="market-title">
              <p className={styles.label}>Kraken Spot</p>
              <h3 id="market-title">BTC/EUR</h3>
              <div role="status">
                {market.status === "fresh" ? (
                  <>
                    <span className={styles.fresh}>Świeży odczyt</span>
                    <p className={styles.price}>{priceFormat.format(market.reading.price)}</p>
                    <p>Od otwarcia dnia UTC {changeFormat.format(market.reading.price / market.reading.openUtc - 1)}</p>
                    <p>Czas odczytu <time dateTime={market.reading.readAt}>{new Date(market.reading.readAt).toLocaleString("pl-PL", { timeZone: "UTC" })} UTC</time></p>
                    <p className={styles.meta}>ID odczytu <code>{market.reading.id}</code></p>
                  </>
                ) : (
                  <p>{market.status === "loading" ? "Pobieranie kursu…" : market.status === "stale"
                    ? "Odczyt przeterminowany. Brak świeżego kursu." : "Brak świeżego kursu. Kraken jest niedostępny."}</p>
                )}
              </div>
            </section>

            <section className={styles.card} aria-labelledby="analysis-title">
              <p className={styles.label}>NeurOSA</p>
              <h3 id="analysis-title">Analiza rynku</h3>
              <button type="button" className={styles.run} onClick={() => void checkAnalysis()}
                disabled={market.status !== "fresh" || busy}>
                {busy ? "Sprawdzanie dostępu…" : "Przeanalizuj zmianę BTC/EUR"}
              </button>
              {result && <p role="alert">{messages[result.blocker]}{result.upstreamStatus ? ` (HTTP ${result.upstreamStatus})` : ""}</p>}
              {result?.requestId && (
                <dl className={styles.trace}>
                  <dt>Request ID</dt><dd><code>{result.requestId}</code></dd>
                  <dt>Odczyt rynku</dt><dd><code>{result.marketId ?? "Brak"}</code></dd>
                  <dt>Kontekst</dt><dd>Nieodczytany</dd>
                  <dt>Wykonawca</dt><dd>Brak</dd>
                  <dt>Wynik</dt><dd>Brak wykonania</dd>
                  <dt>Zapis pamięci</dt><dd>Brak zapisu</dd>
                </dl>
              )}
            </section>
          </div>

          <section className={styles.card} aria-labelledby="agents-title">
            <h3 id="agents-title">Katalog agentów</h3>
            <ul className={styles.agents}>
              {agents.map(([icon, name, code], index) => (
                <li key={code}>
                  <button type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>
                    <span aria-hidden="true">{icon}</span>
                    <strong>{name}</strong>
                    <small>Niepodłączony</small>
                  </button>
                </li>
              ))}
            </ul>
            <p className={styles.meta}><code>{agents[selected]?.[2]}</code></p>
            <p className={styles.muted}>Saldo, zysk, win rate i liczba zleceń są niezweryfikowane.</p>
          </section>
        </div>
      </div>
    </dialog>
  );
}
