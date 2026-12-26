// Trusted server configuration only; never expose tokens to browser callers.
const segment=s=>{if(typeof s!=='string'||!/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,99}$/.test(s)||s==='..')throw new Error('Invalid identifier');return encodeURIComponent(s)};
async function read(url,token,fetcher){
 if(typeof token!=='string'||!token)throw new Error('Missing credential');
 const r=await fetcher(url,{method:'GET',redirect:'error',signal:AbortSignal.timeout(10000),headers:{Authorization:'Bearer '+token,Accept:'application/json'}});
 if(!r.ok)throw new Error('Provider read failed: '+r.status);
 const reader=r.body.getReader();let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1048576)throw new Error('Response too large');chunks.push(value);}}finally{await reader.cancel();}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 return JSON.parse(new TextDecoder().decode(bytes));
}
export function githubRepository({owner,repo,allowedRepositories,token,fetcher=fetch}){
 const key=owner+'/'+repo;
 if(!Array.isArray(allowedRepositories)||!allowedRepositories.includes(key))throw new Error('Repository denied');
 return read('https://api.github.com/repos/'+segment(owner)+'/'+segment(repo),token,fetcher);
}
export function cloudflarePages({account,project,allowedProjects,token,fetcher=fetch}){
 if(!/^[a-f0-9]{32}$/.test(account)||!Array.isArray(allowedProjects)||!allowedProjects.includes(account+'/'+project))throw new Error('Project denied');
 return read('https://api.cloudflare.com/client/v4/accounts/'+account+'/pages/projects/'+segment(project),token,fetcher);
}
