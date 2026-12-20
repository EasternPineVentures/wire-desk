import os from "node:os";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { openDesk } from "./lib/desk.mjs";
import { serve } from "./lib/server.mjs";
import { join,dirname } from "node:path";
import { writeFileSync,readFileSync,mkdirSync,renameSync } from "node:fs";
import {createHash, randomUUID} from "node:crypto";
try{os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL);}catch{}
const assets=fileURLToPath(new URL(".",import.meta.url));
const clean=process.argv.includes("--blank");
const root=clean?join(assets,"my-publication"):assets;
if(clean){
  mkdirSync(join(root,"archive"),{recursive:true});
  try{writeFileSync(join(root,"desk.json"),JSON.stringify({title:"My Research",home:"/",demo:false},null,2),{flag:"wx"});}
  catch(e){if(e.code!=="EEXIST")throw e;}
}
const command=process.argv[2]??"start";
const port=Number(process.env.WIRE_PORT??4786);
if(!Number.isInteger(port)||port<1024||port>65535)throw new Error("Invalid local port");
const origin="http://127.0.0.1:"+port;
async function main(){
  if(command==="start"){
    const {desk}=await serve(root,port,assets);
    const url=origin+"/desk/";
    console.log("Wire Desk - private on this computer\n"+url+"\n"+desk.state().stories.length+" stories. Press Ctrl+C to stop.");
    if(process.argv.includes("--open")&&process.platform==="win32")spawn("explorer.exe",[url],{windowsHide:true,stdio:"ignore"}).unref();
    return;
  }
  if(!["check","build"].includes(command))throw new Error("Use start, check or build.");
  const desk=await openDesk(root,origin);
  console.log("Verified",desk.state().stories.length,"stories and",desk.live.pages.size,"reader files.",desk.live.id);
  if(command==="check")return;
  const out=join(root,".wire","builds"),id=randomUUID();
  const tmp=join(out,"staging-"+id);
  const manifest={edition:desk.live.id,scope:"local-preview",origin,files:{}};
  for(const [path,text] of desk.live.pages){
    const file=join(tmp,"reader",path);
    mkdirSync(dirname(file),{recursive:true});
    writeFileSync(file,text,{flag:"wx"});
    if(readFileSync(file,"utf8")!==text)throw new Error("Failed readback");
    manifest.files[path]=createHash("sha256").update(text).digest("hex");
  }
  writeFileSync(join(tmp,"manifest.json"),JSON.stringify(manifest,null,2)+"\n",{flag:"wx"});
  renameSync(tmp,join(out,id));
  console.log("Verified local build",join(out,id));
}
main().catch(e=>{console.error(e.code==="EADDRINUSE"?"Port already in use. Check for another desk or change WIRE_PORT.":e.message);process.exitCode=1;});
