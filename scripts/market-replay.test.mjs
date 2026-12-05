import {readFile} from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import { replay, parseKraken, validateSnapshot, POLICIES, CONFIG } from "../apps/world/public/market-replay/engine.mjs";
const fixture=JSON.parse(await readFile(new URL("../apps/world/public/market-replay/snapshot.json",import.meta.url)));
const base=fixture.candles[0].time;
function row(i,price,open=price){return {time:base+i*60_000,open,high:Math.max(price,open),low:Math.min(price,open),close:price};}
const snap=candles=>({...fixture,candles});
const input=snap([row(0,100),row(1,100),row(2,100),row(3,105),row(4,110,101)]);
test("replay of the same exchange snapshot is deterministic for both policies",()=>{
  assert.equal(fixture.candles.length,120);
  for(const p of POLICIES) {
    const a=replay(fixture,p), b=replay(fixture,p);
    assert.deepEqual(a,b);assert.equal(a.blockedAt,null);assert.equal(a.mode,"SIMULATED");
    assert.ok(a.fills.length>0);assert.ok(a.cash>=0);assert.ok(a.units>=0);
  }
  assert.notDeepEqual(replay(fixture,POLICIES[0]).fills,replay(fixture,POLICIES[1]).fills);
});
test("decision at close fills only on next open and adds fees/spread/slippage",()=>{
  const partial=replay(input,POLICIES[0],4);
  assert.equal(partial.pending,"BUY");assert.equal(partial.fills.length,0);
  const x=replay(input,POLICIES[0]).fills[0];
  assert.equal(x.time,input.candles[4].time);
  assert.equal(x.price,101*(1+(CONFIG.spreadBps/2+CONFIG.slippageBps)/10000));
  assert.ok(x.fee>0);
});
test("changing a future candle cannot change past decisions",()=>{
  const changed=snap([...input.candles.slice(0,4),row(4,400)]);
  assert.deepEqual(replay(changed,POLICIES[0],4),replay(input,POLICIES[0],4));
});
test("gap blocks pending fill and all subsequent candles",()=>{
  const x=replay(snap([...input.candles.slice(0,4),row(5,500),row(6,501)]),POLICIES[0]);
  assert.equal(x.blockedAt,row(5,500).time);assert.equal(x.processed,4);assert.equal(x.fills.length,0);
});
test("rejects duplicated, future and malformed candles",()=>{
  assert.throws(()=>validateSnapshot(snap([row(0,10),row(0,10)])));
  assert.throws(()=>validateSnapshot(snap([row(0,NaN)])));
  assert.throws(()=>validateSnapshot(snap([row(900,12)])));
});
test("Kraken parser drops open tail and rejects stale captured data and provider errors",()=>{
  const mk=(i,p)=>[base/1000+i*60,String(p),String(p),String(p),String(p),String(p),"1.0",1];
  const raw={error:[],result:{XXBTZEUR:[mk(0,100),mk(1,101),mk(2,888)],last:base/1000+120}};
  const digest="a".repeat(64), when=new Date(base+121000).toISOString();
  assert.deepEqual(parseKraken(raw,when,digest).candles.map(c=>c.close),[100,101]);
  assert.throws(()=>parseKraken(raw,new Date(base+700000).toISOString(),digest),/świeża/);
  assert.throws(()=>parseKraken({...raw,error:["EGeneral"]},when,digest));
});
