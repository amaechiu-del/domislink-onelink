import { revocationRecovery } from '../../../shared/onelink/revocation-recovery.mjs';
import { createStagingAuth } from '../../../shared/onelink/staging-auth-routes.mjs';
import { tokenVault } from '../../../shared/onelink/registry-server.mjs';

const controlCentreAsset = /^\/assets\/(?:services-[\w-]{8}\.(?:css|js)|modulepreload-polyfill-[\w-]{8}\.js)$/;
const engineeringLink = '</engineering/>; rel="related"';
export default {
 async scheduled(event,env){
  if(env.DEPLOYMENT_ENV!=='staging'||env.REVOCATION_RETRY_ENABLED!=='true'||!env.AUTH_DB)return;
  if(!/^[a-fA-F0-9]{64}$/.test(env.REGISTRY_VAULT_KEY||'')||!/^https:\/\/domislink-sso-registry-staging\.[a-z0-9-]+\.workers\.dev$/.test(env.OIDC_ISSUER||'')||!/^dl_[A-Za-z0-9_-]+$/.test(env.OIDC_CLIENT_ID||''))throw new Error('Invalid recovery configuration');
  const vault=await tokenVault(Uint8Array.from(env.REGISTRY_VAULT_KEY.match(/../g),x=>parseInt(x,16)));
  await revocationRecovery({db:env.AUTH_DB,vault,revoke:async credentials=>{
   let ok=true;
   for(const kind of ['refresh_token','access_token']){
    try{const res=await fetch(env.OIDC_ISSUER+'/oauth/revoke',{method:'POST',redirect:'manual',signal:AbortSignal.timeout(10000),headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:env.OIDC_CLIENT_ID,token:credentials[kind],token_type_hint:kind})});if(!res.ok)ok=false;}catch{ok=false;}
   }
   return ok;
  }}).drain();
 },
 async fetch(request,env){
 if(env.DEPLOYMENT_ENV!=='staging'||!env.AUTH_DB)return new Response('Staging configuration required',{status:503});
 try{
  let vault;
  if(env.REGISTRY_ORIGIN||env.REGISTRY_VAULT_KEY){
   if(!/^https:\/\/domislink-services-registry-staging\.[a-z0-9-]+\.workers\.dev$/.test(env.REGISTRY_ORIGIN||'')||!/^[a-fA-F0-9]{64}$/.test(env.REGISTRY_VAULT_KEY||''))throw new Error('Invalid Registry configuration');
   vault=await tokenVault(Uint8Array.from(env.REGISTRY_VAULT_KEY.match(/../g),x=>parseInt(x,16)));
  }
  const handleAuth = createStagingAuth({db:env.AUTH_DB,issuer:env.OIDC_ISSUER,redirectUri:env.OIDC_REDIRECT_URI,clientId:env.OIDC_CLIENT_ID,vault,registryOrigin:env.REGISTRY_ORIGIN});
  const url = new URL(request.url);
  const ownOrigin = url.origin === new URL(env.OIDC_REDIRECT_URI).origin;
  const isHubPath = url.pathname.startsWith('/engineering/') || url.pathname.startsWith('/api/engineering/v1/');
  if (ownOrigin && env.ENGINEERING_HUB && isHubPath) return await env.ENGINEERING_HUB.fetch(request);

  const isControlCentre = url.pathname === '/services.html' || controlCentreAsset.test(url.pathname);
  if (ownOrigin && env.ONELINK_ASSETS && isControlCentre && ['GET', 'HEAD'].includes(request.method)) {
   url.search = '';
   return await env.ONELINK_ASSETS.fetch(new Request(url, {method:request.method}));
  }

  const result = await handleAuth(request);
  if (env.ENGINEERING_HUB && url.pathname === '/api/auth/session' && request.method === 'GET' && result.ok) {
   result.headers.set('link', engineeringLink);
  }
  return result;
 }catch{return new Response('Invalid staging configuration',{status:503});}
}};
