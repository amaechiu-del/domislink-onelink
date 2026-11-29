import { createStagingAuth } from '../../../shared/onelink/staging-auth-routes.mjs';
import { tokenVault } from '../../../shared/onelink/registry-server.mjs';
export default {async fetch(request,env){
 if(env.DEPLOYMENT_ENV!=='staging'||!env.AUTH_DB)return new Response('Staging configuration required',{status:503});
 try{
  let vault;
  if(env.REGISTRY_ORIGIN||env.REGISTRY_VAULT_KEY){
   if(!/^https:\/\/domislink-services-registry-staging\.[a-z0-9-]+\.workers\.dev$/.test(env.REGISTRY_ORIGIN||'')||!/^[a-fA-F0-9]{64}$/.test(env.REGISTRY_VAULT_KEY||''))throw new Error('Invalid Registry configuration');
   vault=await tokenVault(Uint8Array.from(env.REGISTRY_VAULT_KEY.match(/../g),x=>parseInt(x,16)));
  }
  return await createStagingAuth({db:env.AUTH_DB,issuer:env.OIDC_ISSUER,redirectUri:env.OIDC_REDIRECT_URI,clientId:env.OIDC_CLIENT_ID,vault,registryOrigin:env.REGISTRY_ORIGIN})(request);
 }catch{return new Response('Invalid staging configuration',{status:503});}
}};
