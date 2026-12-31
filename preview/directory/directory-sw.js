// Serve only the standalone public preview. Skip query strings, APIs and sign-in.
const name='onelink-directory-preview-v1';
const page=new URL('OneLink-Directory.html',self.registration.scope).href;
const download=()=>fetch(page,{credentials:'omit',redirect:'error',cache:'no-store'});
async function remember(response){
 const cache=await caches.open(name);
 if(!response.ok||!response.headers.get('content-type')?.includes('text/html')||
    /private|no-store/i.test(response.headers.get('cache-control')||'')||
    !(await response.clone().text()).includes('// catalog:start')){
  await cache.delete(page);
  return false;
 }
 await cache.put(page,response.clone());
 return true;
}
async function load(){
 let response;
 try{response=await download()}
 catch{
  const cached=await (await caches.open(name)).match(page);
  if(!cached)return Response.error();
  const html=(await cached.text()).replace('<html lang="en">','<html lang="en" data-snapshot="true">');
  const headers=new Headers(cached.headers);
  for(const field of ['content-length','content-encoding','etag'])headers.delete(field);
  return new Response(html,{headers});
 }
 await remember(response).catch(()=>false);
 return response;
}
self.addEventListener('install',event=>event.waitUntil(download().then(remember).then(ok=>{
 if(!ok)throw Error('Preview unavailable');
})));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method==='GET'&&request.mode==='navigate'&&request.url===page)event.respondWith(load());
});
