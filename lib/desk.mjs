import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync, lstatSync, existsSync } from "node:fs";
import { join } from "node:path";
import { validateCollection } from "./validate.mjs";
import { renderPages } from "./reader.mjs";

const hash = x => createHash("sha256").update(x).digest("hex");
const check = (value, why) => { if (!value) throw new Error(why); };
const isoDay = new Intl.DateTimeFormat("en-CA", {timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"});
const fileFor = s => isoDay.format(new Date(s.published_at)) + "-" + s.slug + ".json";
const serialize = value => JSON.stringify(value, null, 2) + "\n";
const idOf = x => hash(serialize(x));
const read = path => JSON.parse(readFileSync(path, "utf8"));
function replace(path, value) {
  const tmp = path + "." + randomUUID();
  writeFileSync(tmp, serialize(value), {flag:"wx", mode:0o600});
  renameSync(tmp,path);
}
function regular(path) {
  const stat=lstatSync(path);
  check(stat.isFile() && stat.nlink === 1 && stat.size <= 48000,"Expected a small, regular story file.");
  return new TextDecoder("utf-8",{fatal:true}).decode(readFileSync(path));
}
function verifyPages(pages, stories, origin) {
  check(pages.size === stories.length+5, "Incomplete edition");
  for(const [name,text] of pages) {
    check(/^(?:index\.html|sitemap\.xml|styles\.css|wire\/(?:rss\.xml|(?:[a-z0-9-]+\/)?index\.html))$/.test(name),"Invalid output path");
    if(name.endsWith(".html")) check(!/<(?:script|iframe|object|base|form)\b/i.test(text),"Active content in static reader");
  }
  for(const {slug} of stories) {
    const route="/wire/"+slug+"/";
    check(pages.has(route.slice(1)+"index.html") && pages.get("wire/index.html").includes('href="'+route+'"') &&
      pages.get("wire/rss.xml").includes("<link>"+origin+route+"</link>") &&
      pages.get("sitemap.xml").includes("<loc>"+origin+route+"</loc>"), "Missing published route for "+slug);
  }
}
export async function openDesk(root, origin, clock=()=>new Date()) {
  const config=read(join(root,"desk.json"));
  check(typeof config.title==="string" && config.title.trim().length>=1 && config.title.length<=64,"Set a valid publication name");
  const brand={title:config.title,home:config.home==="/"?origin:config.home};
  const data=join(root,".wire");
  const editions=join(data,"editions");
  mkdirSync(editions,{recursive:true});
  const pointer=join(data,"current.json");
  const archive=join(root,"archive");
  const inputs=readdirSync(archive).sort().map(name=>({name,text:regular(join(archive,name))}));
  const imported=inputs.length?await validateCollection(inputs,clock()):[];
  const seed=idOf(imported);
  const importedCalls=new Set(imported.filter(s=>s.market_view?.kind==="call").map(s=>s.slug));
  const inputFor = story => ({name:fileFor(story),text:serialize(story)});
  async function build(records) {
    const stories=records.length?await validateCollection(records.map(inputFor),clock()):[];
    const pages=renderPages(stories,origin,brand);
    verifyPages(pages,stories,origin);
    const snapshot={format:1,stories};
    return {snapshot,pages,id:idOf(snapshot)};
  }
  function retain(b) {
    const file=join(editions,b.id+".json");
    if(!existsSync(file)) writeFileSync(file,serialize(b.snapshot),{flag:"wx",mode:0o600});
    check(hash(readFileSync(file))===b.id,"Stored edition has changed");
  }
  async function restore(id) {
    check(/^[a-f0-9]{64}$/.test(id),"Invalid edition ID");
    const bytes=readFileSync(join(editions,id+".json"));
    check(hash(bytes)===id,"Stored edition has changed");
    const b=await build(JSON.parse(bytes).stories);
    check(b.id===id,"Story validation changed the saved edition");
    return b;
  }
  let state, live, preview=null;
  if(!existsSync(pointer)) {
    live=await build(imported);
    retain(live);
    state={seed,current:live.id,previous:null,draft:null,revision:0};
    replace(pointer,state);
  } else {
    state=read(pointer);
    check(state.seed===seed,"Imported archive changed. Restore its original files or start a separate desk.");
    live=await restore(state.current);
  }
  function store(change) {
    check(idOf(read(pointer))===idOf(state),"Desk changed. Restart before continuing.");
    const next={...state,...change,revision:state.revision+1};
    replace(pointer,next); state=next;
    preview=null;
  }
  function promote(edition,draft) {
    retain(edition);
    store({current:edition.id,previous:live.id,draft});
    live=edition;
    return {ok:true,release:live.id,url:"/wire/"};
  }
  return {
    get live(){return live;},
    get pending(){
      if(preview){
        const age=+clock()-preview.issued;
        if(age<0 || age>=900000)preview=null;
      }
      return preview;
    },
    state:()=>({title:brand.title,release:live.id,stories:live.snapshot.stories,draft:state.draft,previous:!!state.previous,demo:!!config.demo}),
    save(draft){
      check(draft===null || (typeof draft==="object" && !Array.isArray(draft) && Buffer.byteLength(serialize(draft))<=64000),"Invalid draft");
      store({draft});return {ok:true};
    },
    async stage(story){
      preview=null;
      check(story && typeof story==="object" && !Array.isArray(story),"Expected one story");
      for(const key of ["schema","status","published_at","example"]) check(!Object.hasOwn(story,key),"The desk owns "+key);
      const now=clock();
      const item={...story,schema:"coinfox_wire_story_v1",status:"published",published_at:now.toISOString()};
      const m=item.market_view;
      if(m?.kind==="review" && !importedCalls.has(m.call_slug)){
        check(m.verdict==="unresolved" && m.call_seen_live_at===null,"Private calls have no public observation. Keep this review unresolved.");
      }
      const edition=await build([item,...live.snapshot.stories]);
      const id=hash(randomUUID()+edition.id);
      preview={id,edition,base:live.id,issued:+now,slug:item.slug};
      return {id,url:"/preview/"+id+"/wire/"+item.slug+"/",story:item};
    },
    accept(id){
      const age=+clock()-preview?.issued;
      check(preview && preview.id===id && live.id===preview.base && age>=0 && age<900000,"Preview expired or changed. Preview the story again.");
      const {edition:next,slug}=preview;
      const result=promote(next,null);
      return {...result,url:"/wire/"+slug+"/"};
    },
    async rollback(release){
      check(live.id===release && state.previous,"Previous edition unavailable or view has changed");
      return promote(await restore(state.previous),state.draft);
    }
  };
}
