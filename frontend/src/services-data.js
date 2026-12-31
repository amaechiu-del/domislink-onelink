// Public-safe metadata only. Private Pay, SSO, security, admin and backend services are excluded.
export const centralServices = Object.freeze([
  {id:'onelink', name:'OneLink', category:'Accounts', purpose:'Public account experience and application discovery', lifecycle:'development', public:true},
  {id:'ai-studio', name:'AI Studio', category:'AI', purpose:'Public AI-assisted application experiences', lifecycle:'planned', public:true},
  {id:'branding', name:'Branding Centre', category:'Platform', purpose:'Reusable public brand and theme assets', lifecycle:'planned', public:true},
  {id:'social', name:'Social Media Centre', category:'Marketing', purpose:'Public campaign and publishing surfaces', lifecycle:'planned', public:true},
  {id:'sso', name:'SSO Gateway', category:'Identity', purpose:'Private OIDC issuer and sessions', lifecycle:'migration', public:false},
  {id:'paystack', name:'Central Pay', category:'Payments', purpose:'Private checkout, webhooks and reconciliation', lifecycle:'integration pending', public:false},
  {id:'whatsapp', name:'WhatsApp Command Centre', category:'Communications', purpose:'Private API transport and templates', lifecycle:'integration pending', public:false},
  {id:'messaging', name:'Communications Centre', category:'Communications', purpose:'Private message-provider adapters', lifecycle:'planned', public:false},
  {id:'releases', name:'PWA & Release Centre', category:'Platform', purpose:'Private build and deployment governance', lifecycle:'planned', public:false},
  {id:'configuration', name:'Configuration Centre', category:'Security', purpose:'Private configuration and secrets', lifecycle:'planned', public:false},
  {id:'analytics', name:'Analytics & Audit', category:'Observability', purpose:'Private telemetry and audited activity', lifecycle:'planned', public:false},
  {id:'registry', name:'Services Registry', category:'Platform', purpose:'Private service metadata and authorized integrations', lifecycle:'development', public:false}
]);
export const publicServices = Object.freeze(centralServices.filter(s => s.public === true));
export function selectServices(items,{query='',category='all'}={}) {
  const q=query.trim().toLowerCase();
  return items.filter(s => (category==='all'||s.category===category) &&
    (!q||[s.name,s.purpose,s.category,s.id].some(v=>v.toLowerCase().includes(q))));
}
