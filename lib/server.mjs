import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { openDesk } from "./desk.mjs";

const mime={html:"text/html",css:"text/css",js:"text/javascript",json:"application/json",xml:"application/xml"};
const denied = (res,status=403) => {res.writeHead(status);res.end();};
function send(res, value, ext="json", code=200) {
  res.writeHead(code,{"Content-Type":mime[ext]+"; charset=utf-8"});
  res.end(ext==="json"?JSON.stringify(value):value);
}
async function form(req){
  const chunks=[];
  let size=0;
  for await (const chunk of req){
    size+=chunk.length;
    if(size>96000)throw new Error("Input exceeds 96 KB.");
    chunks.push(chunk);
  }
  try{return JSON.parse(Buffer.concat(chunks).toString("utf8"));}
  catch{throw new Error("Expected a JSON object.");}
}
function pathKey(path){
  return path.slice(1)+(path.endsWith("/")?"index.html":"");
}
export async function serve(root, port=4786, assets=root){
  let desk,origin,writing=false;
  const server=createServer({requestTimeout:12000,headersTimeout:8000},async(req,res)=>{
    try{
      res.setHeader("X-Content-Type-Options","nosniff");
      res.setHeader("Referrer-Policy","no-referrer");
      res.setHeader("Cache-Control","no-store");
      res.setHeader("Cross-Origin-Resource-Policy","same-origin");
      res.setHeader("X-Frame-Options","DENY");
      res.setHeader("X-Robots-Tag","noindex, nofollow, noarchive");
      res.setHeader("Content-Security-Policy","default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
      if(!desk || req.headers.host!==origin.slice(7) || (req.headers.origin && req.headers.origin!==origin))return denied(res);
      if(req.headers["sec-fetch-site"] && !["none","same-origin"].includes(req.headers["sec-fetch-site"]))return denied(res);
      const path=req.url.split("?")[0];
      if(req.method==="POST"){
        if(req.headers.origin!==origin || req.headers["x-wire-desk"]!=="local" ||
           req.headers["content-type"]?.split(";")[0]!=="application/json")return denied(res);
        const data=await form(req);
        if(writing)return send(res,{error:"Another action is in progress."},"json",409);
        writing=true;
        try{
          if(path==="/api/draft")return send(res,desk.save(data.draft));
          if(path==="/api/preview")return send(res,await desk.stage(data.story));
          if(path==="/api/accept")return send(res,desk.accept(data.id));
          if(path==="/api/rollback")return send(res,await desk.rollback(data.release));
          return denied(res,404);
        }finally{writing=false;}
      }
      if(!["GET","HEAD"].includes(req.method))return denied(res,405);
      if(path==="/api/state")return send(res,desk.state());
      if(path==="/desk" || path==="/wire"){res.writeHead(302,{Location:path+"/"});return res.end();}
      if(["/desk/","/desk/desk.css","/desk/desk.js"].includes(path)){
        const file=pathKey(path).slice(5);
        return send(res,readFileSync(join(assets,"ui",file)),file.split(".").at(-1));
      }
      const download=path.match(/^\/export\/([a-z0-9-]+)\.json$/);
      if(download){
        const item=desk.state().stories.find(s=>s.slug===download[1]);
        if(!item)return denied(res,404);
        res.setHeader("Content-Disposition",'attachment; filename="'+item.slug+'.json"');
        const {schema,status,published_at,...fields}=item;
        return send(res,{schema:"wire_desk_private_v1",edition:desk.live.id,status:"private",edition_time:published_at,...fields});
      }
      if(path==="/robots.txt"){res.writeHead(200,{"Content-Type":"text/plain"});return res.end("User-agent: *\nDisallow: /\n");}
      const candidate=path.match(/^\/preview\/([a-f0-9]{64})(\/.*)$/);
      const pending=candidate && desk.pending;
      if(candidate && candidate[1]!==pending?.id)return denied(res,410);
      const key=pathKey(candidate?candidate[2]:path);
      const pages=candidate?pending.edition.pages:desk.live.pages;
      let body=pages.get(key);
      if(body===undefined)return denied(res,404);
      if(key.endsWith(".html")){
        if(candidate)body=body.replaceAll('href="/','href="/preview/'+candidate[1]+'/');
        const label=candidate?"Preview &middot; not saved":desk.state().demo?"Simulation &middot; fictional examples":"Local edition &middot; private";
        body=body.replace("<body>",'<body><aside class="private-bar">'+label+' &nbsp; <a href="/desk/">Open Wire Desk</a></aside>');
      }
      if(key==="styles.css")body+='\n.private-bar{background:#182e2b;color:#fff;font:600 12px/1.5 system-ui;padding:7px 4%;text-align:right}.private-bar a{color:#ffe4bf;text-decoration:underline}';
      return send(res,body,key.split(".").at(-1));
    }catch(error){
      const msg=error?.code || error instanceof TypeError?"Check the file, URL or form fields and try again.":error.message;
      if(!res.headersSent)send(res,{error:String(msg).slice(0,300)},"json",400);
      else res.destroy();
    }
  });
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(port,"127.0.0.1",resolve);});
  origin="http://127.0.0.1:"+server.address().port;
  try{desk=await openDesk(root,origin);}catch(err){server.close();throw err;}
  return {server,origin,desk};
}
