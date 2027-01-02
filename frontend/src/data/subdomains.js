import catalog from "./approved-public-catalog.json";

const PRESENTATION = {
  store: { icon: "🛍️", category: "Commerce", description: "A public storefront for DomisLink products and services.", color: "#6366f1" },
  builder: { icon: "🧱", category: "Creation", description: "Build and publish DomisLink pages and lightweight apps.", color: "#8b5cf6" },
  church: { icon: "⛪", category: "Community", description: "Tools for church members, groups, events and communications.", color: "#ec4899" },
  "ai-business": { name: "DomisLink AIBiz", icon: "💼", category: "Business", description: "Business workflows and intelligent customer-service tools.", color: "#10b981" }
};

export const subdomains = catalog.activeApps.map((app) => {
  const presentation = PRESENTATION[app.appId] ?? { icon: "🔗", category: "Public app", description: "Approved public DomisLink application.", color: "#6366f1" };
  return {
    ...app,
    ...presentation,
    subdomain: app.canonicalHost.split(".")[0],
    url: `https://${app.canonicalHost}`
  };
});
