import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {realpath,stat} from 'node:fs/promises';
import path from 'node:path';
const exec=promisify(execFile);
const args=Object.freeze({git:['--version'],node:['--version'],python:['--version'],ffmpeg:['-version'],pandoc:['--version'],tesseract:['--version'],imagemagick:['-version']});
export async function probe({id,executable,approvedExecutables}={}){
 if(!Object.hasOwn(args,id)||typeof executable!=='string'||!path.isAbsolute(executable)||!Array.isArray(approvedExecutables))throw new Error('Probe denied');
 const resolved=await realpath(executable);
 if(!approvedExecutables.includes(resolved)||!(await stat(resolved)).isFile()||/\.(cmd|bat|ps1)$/i.test(resolved))throw new Error('Executable not approved');
 // Only trusted local operator configuration may supply approvedExecutables.
 const env={};
 for(const key of ['SystemRoot','WINDIR','LANG','LC_ALL'])if(process.env[key])env[key]=process.env[key];
 const {stdout,stderr}=await exec(resolved,args[id],{shell:false,timeout:5000,maxBuffer:16384,windowsHide:true,env,cwd:path.dirname(resolved)});
 return {id,status:'responded',versionOutput:(stdout||stderr).slice(0,2048),paidCalls:0};
}
