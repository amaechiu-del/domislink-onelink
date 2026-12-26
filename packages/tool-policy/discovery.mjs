import {access,stat} from 'node:fs/promises';
import {constants} from 'node:fs';
import path from 'node:path';
const names=Object.freeze({git:['git'],gh:['gh'],node:['node'],python:['python3','python'],ollama:['ollama'],'llama.cpp':['llama-cli'],ffmpeg:['ffmpeg'],pandoc:['pandoc'],imagemagick:['magick'],tesseract:['tesseract'],wrangler:['wrangler'],codex:['codex'],cline:['cline'],openhands:['openhands'],opencode:['opencode']});
export async function discover({directories=(process.env.PATH||'').split(path.delimiter)}={}){
 const found=[];
 for(const [id,aliases] of Object.entries(names)){
  let executable;
  for(const dir of directories.filter(d=>typeof d==='string'&&path.isAbsolute(d))){
   for(const name of aliases){
    for(const suffix of process.platform==='win32'?['.exe','.cmd','.bat']:['']){
     const candidate=path.join(dir,name+suffix);
     try{if((await stat(candidate)).isFile()){await access(candidate,constants.X_OK);executable=candidate;break;}}catch{}
    }
    if(executable)break;
   }
   if(executable)break;
  }
  if(executable)found.push({id,executable,availability:'file_detected',zeroCostVerified:false,authorized:false});
 }
 return found;
}
if(process.argv[1]&&import.meta.url===new URL('file:'+path.resolve(process.argv[1]).replaceAll('\\','/')).href) console.log(JSON.stringify(await discover(),null,2));
