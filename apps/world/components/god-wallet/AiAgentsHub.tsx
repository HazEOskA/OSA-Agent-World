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
  ["👑", "God Sovereign AI Director", "OMEGA-ORCHESTRATOR", "Koordynacja agentów, alokacja i ryzyko portfela"],
  ["⚡", "Arbitrage Sentinel Bot", "FLASH-SPREAD-V3", "Porównywanie cen na DEX-ach i ocena spreadu po kosztach"],
  ["🛡️", "MEV Shield & Frontrun Guard", "AEGIS-MEMPOOL", "Ochrona przed MEV oraz przegląd ryzyka uprawnień"],
  ["🌱", "Auto-Yield & Restaking Maximizer", "DEFI-COMPOUNDER", "Porównywanie rentowności stakingu i skarbców"],
  ["🎯", "Pool Sniper & Honeypot Hunter", "NEXUS-SNIPER", "Ocena płynności nowych pul i ryzyka honeypotów"],
  ["🐋", "Smart Money & Whale Mirror Bot", "ORCA-TRACKER", "Śledzenie transakcji obserwowanych portfeli"]
] as const;

const sections = [
  ["analysis", "Rynek i analiza"],
  ["recommendations", "Rekomendacje Master AI"],
  ["fleet", "Flota i kokpit"],
  ["arbitrage", "Skaner arbitrażu"],
  ["whales", "Smart Money"]
] as const;

const changeFormat = new Intl.NumberFormat("pl-PL", { style: "percent", maximumFractionDigits: 2, signDisplay: "exceptZero" });
const priceFormat = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "EUR" });

export function AiAgentsHub({ onBack }: { onBack: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [market, setMarket] = useState<Market>({ status: "loading" });
  const [selected, setSelected] = useState(0);
  const activeAgent = agents[selected] ?? agents[0];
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

        <nav className={styles.tabs} aria-label="Sekcje Centrum Agentów">
          {sections.map(([key, label]) => (
            <button type="button" key={key} onClick={() =>
              dialog.current?.querySelector(`#god-wallet-${key}`)?.scrollIntoView({ block: "start" })
            }>{label}</button>
          ))}
        </nav>

        <div className={styles.grid} id="god-wallet-analysis">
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

        <section className={styles.card} id="god-wallet-recommendations" aria-labelledby="recommendations-title">
          <h3 id="recommendations-title">Rekomendacje Master AI</h3>
          <div className={styles.options}>
            <div><h4>Optymalizacja portfela</h4><p>Alokacja i rebalansowanie</p></div>
            <div><h4>Pasywny przychód</h4><p>Staking i skarbce</p></div>
            <div><h4>Tarcza bezpieczeństwa</h4><p>Przegląd uprawnień tokenów</p></div>
          </div>
          <p className={styles.muted}>Brak rekomendacji. Wymagane są zweryfikowane dane portfela i połączenie z agentem.</p>
        </section>

        <div className={styles.grid} id="god-wallet-fleet">
          <section className={styles.card} aria-labelledby="agents-title">
            <h3 id="agents-title">Flota agentów i botów</h3>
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
          </section>
          <section className={styles.card} aria-labelledby="cockpit-title">
            <p className={styles.label}>Kokpit agenta</p>
            <h3 id="cockpit-title">{activeAgent[0]} {activeAgent[1]}</h3>
            <p className={styles.meta}><code>{activeAgent[2]}</code></p>
            <p>{activeAgent[3]}</p>
            <dl className={styles.trace}>
              <dt>Połączenie</dt><dd>Niepodłączony</dd>
              <dt>Saldo i zysk</dt><dd>Niezweryfikowane</dd>
              <dt>Win rate i zlecenia</dt><dd>Niezweryfikowane</dd>
            </dl>
            <h4>Parametry i profil ryzyka</h4>
            <p className={styles.muted}>Limity, stop loss, take profit i poślizg wymagają konfiguracji podłączonego agenta.</p>
            <h4>Dziennik zdarzeń</h4>
            <p className={styles.muted}>Brak zdarzeń z wykonania agenta.</p>
          </section>
        </div>

        <section className={styles.card} id="god-wallet-arbitrage" aria-labelledby="arbitrage-title">
          <h3 id="arbitrage-title">Skaner arbitrażu Cross-DEX i Flash-Loan</h3>
          <dl className={styles.trace}>
            <dt>Para</dt><dd>BTC/EUR</dd>
            <dt>Źródło spot</dt><dd>Kraken</dd>
            <dt>Spread między DEX-ami</dt><dd>Brak danych</dd>
          </dl>
          <p className={styles.muted}>Skaner wymaga co najmniej dwóch zweryfikowanych źródeł cen DEX. Akcja Flash-Loan jest wyłączona.</p>
        </section>

        <section className={styles.card} id="god-wallet-whales" aria-labelledby="whale-title">
          <h3 id="whale-title">Sygnały Smart Money i ruchy wielorybów</h3>
          <p className={styles.muted}>Brak podłączonego źródła transakcji obserwowanych portfeli. Kopiowanie transakcji jest wyłączone.</p>
        </section>
      </div>
    </dialog>
  );
}
