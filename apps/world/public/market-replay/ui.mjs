import { replay, validateSnapshot, POLICIES, CONFIG } from "./engine.mjs";
const byId = id => document.getElementById(id);
const money = new Intl.NumberFormat("pl-PL",{style:"currency",currency:"EUR"});
const labels = ["Podążanie za ruchem","Powrót do średniej"];
let count=0, snapshot;
const format = t => new Date(t).toISOString().replace("T"," ").slice(0,16)+" UTC";

function results() { return POLICIES.map(p=>replay(snapshot,p,count)); }
function draw() {
  const values = results();
  const used = values[0].processed;
  byId("position").textContent = "Minuta "+used+" / "+snapshot.candles.length;
  const cut = values[0].blockedAt;
  byId("info").classList.toggle("blocked", cut !== null);
  byId("info").textContent = cut ? "BLOKADA: luka w danych przed "+format(cut)
    : used ? format(snapshot.candles[used-1].time + snapshot.intervalMs)+" · zamknięcie "+money.format(values[0].lastClose)
    : "Kliknij „Kolejna minuta” albo odtwórz całość.";
  byId("step").disabled = !!cut || count >= snapshot.candles.length;
  byId("all").disabled = byId("step").disabled;
  byId("reset").disabled = count === 0;
  byId("export").disabled = count === 0;
  const candles = snapshot.candles.slice(0,used);
  const low = Math.min(...candles.map(c=>c.close)), high = Math.max(...candles.map(c=>c.close));
  byId("chart").setAttribute("points", candles.map((c,i) =>
    (8+884*i/Math.max(1,candles.length-1)).toFixed(2)+","+
    (137-129*(c.close-low)/Math.max(high-low,1)).toFixed(2)).join(" "));
  byId("results").replaceChildren(...values.map((row,i)=>{
    const card = document.createElement("article");
    const title = document.createElement("h2"); title.textContent=labels[i]; card.append(title);
    const list = document.createElement("dl");
    for (const [k,v] of [
      ["Saldo wirtualne",money.format(row.cash)],["Wycena łącznie",money.format(row.markToMarket)],
      ["Zmiana wyceny",money.format(row.markToMarket-CONFIG.startingCash)],
      ["Prowizje",money.format(row.fees)],["Realizacje",String(row.fills.length)],
      ["Ostatnia propozycja",row.pending==="BUY"?"Kup":row.pending==="SELL"?"Sprzedaj":"Brak ruchu"]
    ]) {
      const dt=document.createElement("dt"), dd=document.createElement("dd");
      dt.textContent=k; dd.textContent=v; list.append(dt,dd);
    }
    card.append(list); return card;
  }));
}
try {
  if (globalThis.OSA_OFFLINE_SNAPSHOT) snapshot=validateSnapshot(globalThis.OSA_OFFLINE_SNAPSHOT);
  else {
    const response=await fetch("./snapshot.json");
    if (!response.ok) throw new Error("Nie udało się odczytać lokalnej migawki");
    snapshot=validateSnapshot(await response.json());
  }
  byId("source").textContent="Źródło: "+snapshot.source+" · pobranie: "+format(Date.parse(snapshot.capturedAt))+" · SHA-256 odpowiedzi: "+snapshot.rawSha256;
  byId("step").onclick=()=>{ count++; draw(); };
  byId("all").onclick=()=>{ count=snapshot.candles.length; draw(); };
  byId("reset").onclick=()=>{ count=0; draw(); };
  byId("export").onclick=()=>{
    const report={inputMode:"REAL_HISTORICAL_SNAPSHOT", executionMode:"SIMULATED", config:CONFIG, snapshot, count, results:results()};
    const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));
    const a=document.createElement("a"); a.href=url; a.download="osa-market-replay-evidence.json"; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  };
  draw();
} catch(e) {
  byId("position").textContent="Nie można uruchomić replayu";
  byId("info").textContent=e instanceof Error?e.message:"Błąd wejścia";
}
