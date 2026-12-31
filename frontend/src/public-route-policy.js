const PRIVATE_HOSTS = new Set([
  "pay.domislink.com",
  "paystack.domislink.com",
  "sec.domislink.com",
  "admin.domislink.com",
  "dashboard.domislink.com",
  "analytics.domislink.com",
  "cms.domislink.com",
  "configuration.domislink.com",
  "registry.domislink.com",
  "sso.domislink.com",
]);

export function isPublicRoute(item) {
  if (!item || item.public === false || !item.url) return false;
  let parsed;
  try { parsed = new URL(item.url); } catch { return false; }
  if (parsed.protocol !== "https:") return false;
  if (!parsed.hostname.endsWith(".domislink.com")) return false;
  if (PRIVATE_HOSTS.has(parsed.hostname)) return false;
  const host = parsed.hostname.toLowerCase();
  if (/(^|[-.])(pay|payment|admin|backend|internal|private|secret|security)([-.]|$)/.test(host)) return false;
  return true;
}

export function publicRoutes(items) {
  return items.filter(isPublicRoute);
}
