import { createStagingAuth } from '../../../shared/onelink/staging-auth-routes.mjs';
export default {async fetch(request,env){
 if(env.DEPLOYMENT_ENV!=='staging'||!env.AUTH_DB)return new Response('Staging configuration required',{status:503});
 try{return await createStagingAuth({db:env.AUTH_DB,issuer:env.OIDC_ISSUER,redirectUri:env.OIDC_REDIRECT_URI,clientId:env.OIDC_CLIENT_ID})(request);}
 catch{return new Response('Invalid staging configuration',{status:503});}
}};
