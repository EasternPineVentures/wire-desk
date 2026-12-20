import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, readdirSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDesk } from "../lib/desk.mjs";
import { serve } from "../lib/server.mjs";

const time=Date.parse("2026-12-19T16:00:00.000Z");
const origin="http://127.0.0.1:4786";
function fresh(t){
  const root=mkdtempSync(join(tmpdir(),"wire-test-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  mkdirSync(join(root,"archive"));
  writeFileSync(join(root,"desk.json"),JSON.stringify({title:"Testing",home:"/"}));
  return root;
}
const item={slug:"close-watch",headline:"Conditions for a range break",deck:"Fictional session for local software verification.",
  tags:["synthetic"],tickers:["ES"],sources:[{url:"https://www.cmegroup.com/",label:"CME Group"}],
  body:["This is a made-up example for a local test. No market claim is being made."]};
const call={kind:"call",instrument:"ES",contract_month:"2027-03",direction:"range",
  thesis:"A simulated closing price between one and five.",invalidation:"Any simulated close outside of the interval.",
  review_at:"2026-12-19T20:00:00.000Z"};
test("private preview, explicit acceptance, restart, rollback, recovery",async t=>{
  const root=fresh(t);
  const d=await openDesk(root,origin,()=>new Date(time));
  const base=d.live.id;
  d.save({headline:"secret draft"});
  const p=await d.stage(item);
  assert.equal(d.live.id,base);
  assert(!d.live.pages.get("index.html").includes("secret draft"));
  assert.throws(()=>d.accept("bogus"));
  const {release,url}=d.accept(p.id);
  assert.equal(url,"/wire/close-watch/");
  assert.throws(()=>d.accept(p.id));
  assert.equal(d.state().draft,null);
  const restored=await openDesk(root,origin,()=>new Date(time));
  assert.equal(restored.live.id,release);
  assert(restored.live.pages.get("wire/rss.xml").includes(origin+url));
  assert(restored.live.pages.get("sitemap.xml").includes(origin+url));
  await assert.rejects(restored.stage(item));
  await assert.rejects(restored.rollback(base));
  await restored.rollback(release);
  assert.equal(restored.live.id,base);
  await restored.rollback(base);
  assert.equal(restored.live.id,release);
});
test("saved edits and expired previews cannot be accepted",async t=>{
  let now=time;
  const d=await openDesk(fresh(t),origin,()=>new Date(now));
  const p=await d.stage(item);
  d.save({headline:"Changed"});
  assert.throws(()=>d.accept(p.id));
  const q=await d.stage(item);
  assert.equal(d.pending.id,q.id);
  now+=900000;
  assert.equal(d.pending,null);
  assert.throws(()=>d.accept(q.id));
  await assert.rejects(d.stage({...item,published_at:"2020-01-01"}));
  assert.equal(d.state().stories.length,0);
});
test("review links to a call and cannot mislabel a local call as public",async t=>{
  let now=time;
  const d=await openDesk(fresh(t),origin,()=>new Date(now));
  d.accept((await d.stage({...item,market_view:call})).id);
  now+=18000000;
  const review={kind:"review",call_slug:item.slug,note:"We lack evidence that this call was ever publicly observed.",verdict:"supported",call_seen_live_at:"2026-12-19T17:00:00.000Z",evidence_at:"2026-12-19T20:00:00.000Z"};
  const story={...item,slug:"later-review",market_view:review};
  await assert.rejects(d.stage(story),/public observation/);
  d.accept((await d.stage({...story,market_view:{...review,verdict:"unresolved",call_seen_live_at:null,evidence_at:null}})).id);
  assert(d.live.pages.get("wire/later-review/index.html").includes("/wire/close-watch/"));
});
test("tamper detection refuses corrupted edition",async t=>{
  const root=fresh(t);
  const d=await openDesk(root,origin);
  writeFileSync(join(root,".wire","editions",d.live.id+".json"),"{}");
  await assert.rejects(openDesk(root,origin),/changed/);
});
test("loopback only, no arbitrary paths, no cross-site mutations, no automatic acceptance",async t=>{
  const root=fresh(t);
  const {server,origin:url}=await serve(root,0);
  t.after(()=>{server.closeAllConnections();server.close();});
  const post=(action,data,origin=url)=>fetch(url+"/api/"+action,{method:"POST",headers:{origin,"content-type":"application/json","X-Wire-Desk":"local"},body:JSON.stringify(data)});
  assert.equal(server.address().address,"127.0.0.1");
  assert.equal((await fetch(url+"/.wire/current.json")).status,404);
  assert.equal((await post("preview",{story:item},"https://example.org")).status,403);
  const preview=await (await post("preview",{story:item})).json();
  assert((await (await fetch(url+preview.url)).text()).includes(item.headline));
  assert.equal((await fetch(url+"/wire/close-watch/")).status,404);
  assert.equal((await post("accept",{id:preview.id})).status,200);
  assert.equal((await fetch(url+preview.url)).status,410);
  const article=await fetch(url+"/wire/close-watch/");
  assert.equal(article.status,200);
  assert.match(article.headers.get("x-robots-tag"),/noindex/);
  const out=await (await fetch(url+"/export/close-watch.json")).json();
  assert.equal(out.slug,item.slug);
  assert.equal(out.status,"private");
  assert.equal(out.published_at,undefined);
});
