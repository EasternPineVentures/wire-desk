"use strict";
const $ = id => document.getElementById(id);
const fieldNames = ["headline","deck","body","slug","tags","tickers","instrument","month","direction",
  "thesis","invalidation","review-at","original","verdict","note","seen","evidence"];
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const time = new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
const day = new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"America/New_York"});
const dateLabel = new Intl.DateTimeFormat("en-US",{weekday:"long",month:"long",day:"numeric",timeZone:"America/New_York"});
let state, preview, dirty = false, manualSlug = false, busy = false, limit = 5;
const kind = () => document.querySelector('input[name="kind"]:checked').value;
const calls = () => state.stories.filter(s => s.market_view?.kind === "call");
const val = id => $(id).value.trim();
const localDate = id => val(id) ? new Date(val(id)).toISOString() : null;
const lines = text => text.split(/\n\s*\n/).map(clean).filter(Boolean);
function clean(value) { return value.trim().replace(/[\r\n\t]+/g," "); }
function slugify(value) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
    .replace(/['’]/g,"").replace(/[^a-z0-9]+/g,"-").slice(0,80).replace(/^-+|-+$/g,"");
}
function node(tag, text, cls) {
  const el=document.createElement(tag);
  if(text!==undefined) el.textContent=text;
  if(cls) el.className=cls;
  return el;
}
function safeUrl(value) {
  const url=new URL(value,location.origin);
  if(url.origin!==location.origin || url.username || url.password) throw Error("Unexpected preview address.");
  return url.href;
}
async function api(path, body) {
  const options={cache:"no-store",mode:"same-origin",redirect:"error",credentials:"same-origin"};
  if(body!==undefined) Object.assign(options,{method:"POST",headers:{"Content-Type":"application/json","X-Wire-Desk":"local"},body:JSON.stringify(body)});
  const response=await fetch("/api/"+path,options);
  const data=await response.json();
  if(!response.ok || data.error) throw Error(data.error || "Request failed. Check the local service.");
  return data;
}
function notice(text="", error=false) {
  $("message").hidden=!text;
  $("message").classList.toggle("error",error);
  $("message").textContent=text;
  if(text) $("message").focus();
}
function lock(value) {
  busy=value;
  for(const id of ["fields","new","save","preview","accept","search","show-more"]) $(id).disabled=value || !state;
  $("restore").disabled=value || !state?.previous;
  $("editor").setAttribute("aria-busy",String(value));
  for(const btn of $("stories").querySelectorAll("button")) btn.disabled=value;
}
async function request(action) {
  if(busy) return;
  lock(true);
  try { await action(); }
  catch(err) { notice(err.message || "Unable to reach Wire Desk.",true); }
  finally { lock(false); }
}
function confirmAction(title, description, verb) {
  const dialog=$("confirm");
  $("dialog-title").textContent=title;
  $("dialog-text").textContent=description;
  $("proceed").textContent=verb;
  dialog.returnValue="";
  return new Promise(resolve=>{
    dialog.addEventListener("close",()=>resolve(dialog.returnValue==="yes"),{once:true});
    dialog.showModal();
  });
}
function savedLabel(text) {
  $("saved").textContent=text;
  $("saved").classList.toggle("dirty",dirty);
}
function resetPreview() {
  preview=null;
  $("review-strip").hidden=true;
  $("reopen").removeAttribute("href");
}
function updateCounts() {
  for(const id of ["headline","deck"]) $(id+"-count").textContent=$(id).value.length+" / "+$(id).maxLength;
  const n=val("body").match(/\S+/g)?.length || 0;
  $("words").textContent=n+" word"+(n===1?"":"s");
}
function changed() {
  dirty=true;
  resetPreview();
  updateCounts();
  savedLabel("Unsaved changes");
  notice();
}
function sourceRows() { return Array.from($("sources").children); }
function updateSources() {
  const rows=sourceRows();
  rows.forEach((row,i)=>{
    row.querySelector(".source-label").textContent="Source "+(i+1);
    row.querySelector(".source-url").textContent="HTTPS link "+(i+1);
    const remove=row.querySelector("button");
    remove.hidden=rows.length===1;
    remove.setAttribute("aria-label","Remove source "+(i+1));
  });
  $("more").disabled=rows.length>=6;
}
function addSource(data={}) {
  const row=node("div",undefined,"source");
  for(const [key,type,hint,max,min] of [["label","text","U.S. Treasury",80,2],["url","url","https://home.treasury.gov/…",400,1]]) {
    const label=node("label"), input=node("input");
    Object.assign(input,{type,placeholder:hint,maxLength:max,minLength:min,required:true,value:data[key] || ""});
    if(key==="url") {input.spellcheck=false; input.pattern="https://.+"; input.title="Use the full public HTTPS address.";}
    label.append(node("span","","source-"+key),input);
    row.append(label);
  }
  const remove=node("button","Remove","link");
  remove.type="button";
  remove.onclick=()=>{row.remove();updateSources();changed();$("more").focus();};
  row.append(remove);
  $("sources").append(row);
  updateSources();
  return row;
}
function getDraft() {
  const fields=Object.fromEntries(fieldNames.map(id=>[id,$(id).value]));
  const sources=sourceRows().map(row=>{
    const [label,url]=row.querySelectorAll("input");
    return {label:label.value,url:url.value};
  });
  return {...fields,kind:kind(),sources,manualSlug};
}
function marketFields() {
  for(const value of ["call","review"]) {
    const group=$(value+"-fields");
    group.hidden=group.disabled=kind()!==value;
  }
  const linked=calls().find(s=>s.slug===val("original"));
  $("original-facts").textContent=linked
    ? linked.market_view.instrument+" · "+linked.market_view.contract_month+" · "+linked.market_view.direction+" · Review due "+time.format(new Date(linked.market_view.review_at))
    : (calls().length ? "Choose an earlier call to attach this review to its original record." : "There are no earlier calls in this edition.");
  $("seen").required=$("evidence").required=val("verdict")!=="unresolved";
}
function populate(draft) {
  const d=draft || {};
  $("editor").reset();
  for(const el of $("editor").querySelectorAll("input,textarea,select")) el.setCustomValidity("");
  for(const id of fieldNames) if(typeof d[id]==="string") $(id).value=d[id];
  for(const radio of $("editor").querySelectorAll("[name=kind]")) radio.checked=radio.value===(["call","review"].includes(d.kind)?d.kind:"note");
  manualSlug=Boolean(d.manualSlug);
  $("sources").replaceChildren();
  const sources=Array.isArray(d.sources) && d.sources.length ? d.sources.slice(0,6) : [{}];
  sources.forEach(addSource);
  marketFields();updateCounts();resetPreview();
  dirty=false;
  savedLabel(draft?"Saved draft loaded":"New draft");
}
function fail(element,text) {
  const input=typeof element==="string"?$(element):element;
  input.setCustomValidity(text);
  input.reportValidity();
  return null;
}
function getStory() {
  const form=$("editor");
  for(const el of form.querySelectorAll("input,textarea,select")) el.setCustomValidity("");
  if(!form.reportValidity()) return null;
  const d=getDraft(), body=lines(d.body);
  if(!body.length || body.length>24 || body.some(s=>s.length<20 || s.length>1500) || body.join("").length>12000)
    return fail("body","Use 1–24 paragraphs of 20–1,500 characters each, up to 12,000 characters in total.");
  for(const id of ["headline","deck",...(kind()==="call"?["thesis","invalidation"]:kind()==="review"?["note"]:[])])
    if(clean(d[id]).length<$(id).minLength) return fail(id,"Enter at least "+$(id).minLength+" characters.");
  if(state.stories.some(s=>s.slug===d.slug)) return fail("slug","This address is already in use. Choose a new one.");
  const list=id=>val(id).split(",").map(s=>s.trim()).filter(Boolean);
  const tags=list("tags").map(s=>s.toLowerCase().replace(/\s+/g,"-"));
  const tickers=list("tickers").map(s=>s.toUpperCase());
  if(tags.length>8 || new Set(tags).size!==tags.length || tags.some(t=>t.length>32 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(t)))
    return fail("tags","Use at most eight distinct tags, up to 32 letters, numbers or hyphens each.");
  if(tickers.length>8 || new Set(tickers).size!==tickers.length || tickers.some(t=>!/^([A-Z][A-Z0-9]{0,7})$/.test(t)))
    return fail("tickers","Use up to eight distinct symbols, each starting with a letter and up to eight characters long.");
  const story={slug:val("slug"),headline:clean(d.headline),deck:clean(d.deck),body,tags,tickers,
    sources:d.sources.map(s=>({label:s.label.trim(),url:s.url.trim()}))};
  if(d.kind==="call") {
    if(!val("month")) return fail("month","Choose a quarterly expiry.");
    if(Date.parse(d["review-at"])<=Date.now()) return fail("review-at","Choose a future review time.");
    story.market_view={kind:"call",instrument:d.instrument,contract_month:d.month,direction:d.direction,
      thesis:clean(d.thesis),invalidation:clean(d.invalidation),review_at:localDate("review-at")};
  }
  if(d.kind==="review") {
    const linked=calls().find(s=>s.slug===d.original);
    if(!linked) return fail("original","Select a call in this edition.");
    const seen=localDate("seen"), evidence=localDate("evidence");
    if(seen && (seen<linked.published_at || Date.parse(seen)>Date.now())) return fail("seen","Use an actual observation after the call appeared and before now.");
    if(evidence && Date.parse(evidence)>Date.now()) return fail("evidence","Evidence cannot be in the future.");
    if(d.verdict!=="unresolved") {
      if(seen>=linked.market_view.review_at) return fail("seen","The call must have been seen publicly before the review deadline.");
      if(evidence<=seen || (d.verdict==="supported" && evidence<linked.market_view.review_at)) return fail("evidence","Evidence must follow the public observation. A supported call also needs evidence at or after its deadline.");
    }
    story.market_view={kind:"review",call_slug:d.original,verdict:d.verdict,note:clean(d.note),call_seen_live_at:seen,evidence_at:evidence};
  }
  return story;
}
function displayArchive() {
  const q=val("search").toLowerCase();
  const records=state.stories.filter(s=>[s.headline,s.slug,...s.tags,...s.tickers,s.market_view?.instrument].join(" ").toLowerCase().includes(q));
  $("stories").replaceChildren();
  $("search-status").textContent=records.length+" matches";
  if(!records.length) $("stories").append(node("li",q?"No stories match your search.":"This edition has no stories yet.","hint"));
  $("show-more").hidden=records.length<=limit;
  for(const s of records.slice(0,limit)) {
    const item=node("li"), meta=node("div",undefined,"story-meta");
    const type=s.market_view?.kind;
    const stamp=node("time",day.format(new Date(s.published_at)));
    stamp.dateTime=s.published_at;
    meta.append(node("span",type==="call"?s.market_view.instrument+" call":type==="review"?"Call review":"Market note"),stamp);
    const title=node("a",s.headline,"title-link");
    title.href="/wire/"+encodeURIComponent(s.slug)+"/";title.target="_blank";title.rel="noopener";
    const tools=node("div",undefined,"story-actions");
    const download=node("a","Export JSON ↓");
    download.href="/export/"+encodeURIComponent(s.slug)+".json";
    download.download=s.slug+".json";
    download.setAttribute("aria-label","Export JSON for "+s.headline);
    tools.append(download);
    if(type==="call"){
      const link=node("button","Write review","link");
      link.type="button";
      link.onclick=()=>startStory(s.slug);
      tools.append(link);
    }
    item.append(meta,title,tools);
    $("stories").append(item);
  }
}
async function load(restore=true) {
  const data=await api("state");
  state=data;
  $("brand").textContent=state.title;
  document.title="Wire Desk · "+state.title;
  $("demo").hidden=!state.demo;
  $("original").replaceChildren(new Option("Select a call…",""));
  for(const s of calls()) $("original").append(new Option(s.market_view.instrument+" · "+s.headline,s.slug));
  $("edition-info").textContent=state.stories.length+" "+(state.stories.length===1?"story":"stories")+
    (state.demo?" · Includes synthetic examples":" · Private to this machine");
  $("release").textContent="Current edition "+String(state.release).slice(0,12)+(state.previous?"":" · No earlier edition");
  $("search").value="";limit=5;
  displayArchive();
  if(restore) populate(state.draft);
  return data;
}
async function startStory(callSlug) {
  if(busy) return;
  if((dirty || state.draft || val("headline")) && !await confirmAction("Start a new story?","Unsaved edits will be discarded. Saving a new draft will replace the current saved draft.","Start new story")) return;
  populate();
  if(callSlug) {
    document.querySelector('input[value="review"]').checked=true;
    $("original").value=callSlug;
    marketFields();changed();
  }
  notice();$("headline").focus();
}
$("editor").addEventListener("submit",e=>e.preventDefault());
$("editor").addEventListener("input",e=>{
  e.target.setCustomValidity("");
  if(e.target.id==="slug") manualSlug=Boolean(e.target.value);
  if(e.target.id==="headline" && !manualSlug) $("slug").value=slugify(e.target.value);
  if(["original","verdict"].includes(e.target.id) || e.target.name==="kind") marketFields();
  changed();
});
$("more").onclick=()=>{const row=addSource();changed();row.querySelector("input").focus();};
$("search").oninput=()=>{limit=5;displayArchive();};
$("show-more").onclick=()=>{limit+=8;displayArchive();};
$("new").onclick=()=>startStory();
$("save").onclick=()=>{
  const draft=getDraft();
  request(async()=>{
    await api("draft",{draft});
    state.draft=draft;dirty=false;resetPreview();savedLabel("Draft saved on this computer");
  });
};
$("preview").onclick=()=>{
  const story=getStory();
  if(!story) return;
  const tab=window.open("about:blank","_blank");
  if(tab) tab.opener=null;
  request(async()=>{
    try {
      resetPreview();
      const result=await api("preview",{story});
      const url=safeUrl(result.url);
      $("reopen").href=url;preview=result;
      $("review-strip").hidden=false;
      $("review-strip").scrollIntoView({block:"nearest"});
      notice();
      if(tab && !tab.closed) tab.location.replace(url);
    } catch(err) {if(tab && !tab.closed) tab.close();throw err;}
  });
};
$("accept").onclick=async()=>{
  if(!preview || busy) return;
  const selected=preview;
  if(!await confirmAction("Add to the private edition?",selected.story.headline+" will enter the local archive. This clears the saved draft. The public website will stay unchanged.","Add privately")) return;
  if(selected!==preview || busy) return;
  request(async()=>{
    const result=await api("accept",{id:selected.id});
    dirty=false;resetPreview();state=null;
    try {await load();} catch {throw Error("The story was added. Reload the page to view the updated edition.");}
    notice("Added to the private edition.");
    const article=node("a","Read the story ↗");
    article.href=safeUrl(result.url);article.target="_blank";article.rel="noopener";
    $("message").append(" ",article);
  });
};
$("restore").onclick=async()=>{
  if(!state?.previous || busy) return;
  if(!await confirmAction("Restore the previous edition?","This replaces the current local edition with its predecessor. Save your draft first if you want to keep unsaved edits. The public website will stay unchanged.","Restore edition")) return;
  request(async()=>{
    await api("rollback",{release:state.release});
    resetPreview();state=null;dirty=false;
    try {await load();} catch {throw Error("Edition restored. Reload the page to see it.");}
    notice("Previous private edition restored.");
  });
};
window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue="";}});
$("today").textContent=dateLabel.format(new Date())+" ET";
for(const label of document.querySelectorAll(".zone")) label.textContent=zone.replaceAll("_"," ");
const now=new Date(), year=now.getFullYear();
for(let y=year-1;y<=year+3;y++) for(const month of [3,6,9,12]) {
  const value=y+"-"+String(month).padStart(2,"0");
  const option=new Option(["March","June","September","December"][month/3-1]+" "+y,value);
  $("month").append(option);
}
$("month").insertBefore(new Option("Choose…","",true,true),$("month").firstChild);
$("month").required=true;
request(async()=>{await load();});
