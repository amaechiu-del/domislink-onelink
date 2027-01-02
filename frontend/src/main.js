import "./styles.css";
import {actions,matches,shareApp,fragment} from "./shortcuts.js";
import catalog from "./data/approved-public-catalog.json";
import "./launcher.css";
import { subdomains } from "./data/subdomains.js";

const ALLOWED_PUBLIC_HOSTS = new Set(catalog.activeApps.map((app) => app.canonicalHost));

function publicUrl(value) {
  try {
    const url = new URL(value);
    if (url.username || url.password || url.port || url.search || url.hash || url.pathname !== "/") return null;
    if (url.protocol !== "https:" || !ALLOWED_PUBLIC_HOSTS.has(url.hostname)) return null;
    return url.href;
  } catch {
    return null;
  }
}

function text(tag, value, className = "") {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

const byId = id => document.getElementById(id);
const query = byId("query"), filter = byId("filter"), language = byId("language");
const labels = {
  sw: ["Programu","Tafuta","Zote","Vipendwa","Hivi karibuni","Hakuna matokeo","Inasubiri uthibitisho","Nje ya mtandao","Fungua","Hifadhi","Futa historia"],
  de: ["Apps entdecken","Suchen","Alle","Favoriten","Zuletzt","Keine Treffer","Prüfung ausstehend","Offline","Öffnen","Speichern","Verlauf löschen"],
  en: ["Explore apps","Search apps","All apps","Favourites","Recent","No matches","Verification pending","Offline","Open","Save","Clear history"],
  fr: ["Explorer","Rechercher","Toutes","Favoris","Récentes","Aucun résultat","Vérification en attente","Hors ligne","Ouvrir","Enregistrer","Effacer l’historique"],
  es: ["Explorar","Buscar","Todas","Favoritas","Recientes","Sin resultados","Verificación pendiente","Sin conexión","Abrir","Guardar","Borrar historial"]
};
const historyIds = [];
const saved = new Set();
try {
  for (const id of JSON.parse(localStorage.getItem("onelink.pins") || "[]"))
    if (subdomains.some(app => app.appId === id)) saved.add(id);
} catch {}
const persist = (key,value) => {
  try { localStorage.setItem("onelink."+key,value); } catch {}
};
try {
  const lang = localStorage.getItem("onelink.locale");
  if (Object.hasOwn(labels,lang)) language.value = lang;
  if (localStorage.getItem("onelink.lite")==="true") {
    document.body.classList.add("lite");
    byId("lite").setAttribute("aria-pressed","true");
  }
} catch {}
byId("home").onclick = () => {
  history.replaceState(null,"",location.pathname);
  filter.selectedIndex=0;
  query.value="";
  renderCards();
  query.focus();
};
addEventListener("hashchange",()=>{query.value="";filter.selectedIndex=0;renderCards();});
function renderCards() {
  const grid = document.getElementById("cards-grid");
  if (!grid) return;

  grid.replaceChildren();
  const [title, search, all, favourites, recent, empty, pending, offline, open, save, clear] = labels[language.value];
  document.documentElement.lang = language.value;
  byId("apps-title").textContent = title;
  query.placeholder = search;
  query.setAttribute("aria-label",search);
  const selected = filter.value || all;
  const position = filter.selectedIndex;
  filter.replaceChildren(...[all,favourites,recent,...new Set(subdomains.map(a=>a.category))].map(t=>new Option(t,t)));
  filter.selectedIndex = Math.max(0,position);
  const [share,,,first,,pinned,back,unavailable] = actions[language.value];
  byId("home").textContent="↩ "+back;
  filter.setAttribute("aria-label",title);
  const pins=byId("pins");
  pins.replaceChildren();
  pins.hidden = !saved.size;
  if (saved.size) pins.append(text("strong",pinned));
  for (const id of saved) {
    const app=subdomains.find(a=>a.appId===id);
    if (!app) continue;
    const shortcut=text("button",app.icon+" "+app.name);
    shortcut.onclick=()=>{query.value="";filter.selectedIndex=0;history.pushState(null,"",fragment(id));renderCards();grid.querySelector("a[href]")?.focus();};
    pins.append(shortcut);
  }
  const deep = location.hash.startsWith("#app=");
  const items = position === 2 ? historyIds.map(id=>subdomains.find(a=>a.appId===id)) : subdomains;
  for (const item of items) {
    if (position === 1 && !saved.has(item.appId)) continue;
    if (position > 2 && item.category !== selected) continue;
    if (deep && fragment(item.appId)!==location.hash) continue;
    if (!matches(item,query.value)) continue;
    const url = publicUrl(item.url);
    if (!url) continue;
    const card = document.createElement("a");
    card.href = url;
    card.target = "_blank";
    card.rel = "noopener noreferrer";
    card.className = "card";
    card.setAttribute("aria-label", `${open} ${item.name} — ${item.category}`);

    const accent = document.createElement("div");
    accent.className = "card-accent";
    accent.style.background = `linear-gradient(90deg, ${item.color}, ${item.color}99)`;

    const icon = document.createElement("div");
    icon.className = "card-icon-wrap";
    icon.style.background = `${item.color}22`;
    icon.style.color = item.color;
    icon.append(text("span", item.icon));

    const heading = document.createElement("div");
    const category = text("p", item.category, "card-category");
    category.style.color = item.color;
    heading.append(category, text("h3", item.name, "card-name"));

    const footer = document.createElement("div");
    footer.className = "card-footer";
    footer.append(text("span", new URL(url).hostname, "card-subdomain"), text("span", open+" ↗", "card-visit-btn"));

    card.append(accent, icon, heading, text("p", item.description, "card-description"), footer);
    const row = text("div","");
    row.setAttribute("role","listitem");
    const pin = text("button","★ "+save);
    pin.setAttribute("aria-label",save+" "+item.name);
    pin.setAttribute("aria-pressed",String(saved.has(item.appId)));
    pin.onclick = () => {
      if (!saved.delete(item.appId)) saved.add(item.appId);
      try { localStorage.setItem("onelink.pins",JSON.stringify([...saved])); } catch {}
      pin.setAttribute("aria-pressed",String(saved.has(item.appId)));
      renderCards(); filter.focus();
    };
    card.onclick = () => {
      const i = historyIds.indexOf(item.appId);
      if (i >= 0) historyIds.splice(i,1);
      historyIds.unshift(item.appId);
      historyIds.splice(6);
    };
    if (!navigator.onLine) card.removeAttribute("href");
    row.append(card,pin);
    if (saved.has(item.appId) && saved.size>1) {
      const move=text("button","↑ "+first);
      move.onclick=()=>{
        const order=[item.appId,...saved];
        saved.clear();
        order.forEach(id=>saved.add(id));
        persist("pins",JSON.stringify([...saved]));
        renderCards();
        byId("pins").querySelector("button").focus();
      };
      row.append(move);
    }
    const send=text("button",share+" · QR");
    send.onclick=()=>shareApp(item,language.value);
    row.append(send);
    grid.append(row);
  }
  byId("verification-status").textContent = [
    !navigator.onLine && offline,
    grid.childElementCount || (deep ? unavailable : subdomains.length ? empty : pending)
  ].filter(Boolean).join(" · ");
  if (position === 2 && historyIds.length) {
    const reset = text("button",clear);
    reset.onclick = () => { historyIds.length = 0; renderCards(); filter.focus(); };
    byId("verification-status").append(reset);
  }
}
query.oninput = filter.onchange = () => {
  if (location.hash) history.replaceState(null,"",location.pathname);
  renderCards();
};
language.onchange=()=>{persist("locale",language.value);renderCards();};
byId("lite").onclick = event => {
  const value=String(document.body.classList.toggle("lite"));
  event.currentTarget.setAttribute("aria-pressed",value);
  persist("lite",value);
};
for (const event of ["online","offline","pageshow"]) addEventListener(event,renderCards);
renderCards();
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/onelink-sw.js").catch(()=>console.warn("Offline shell unavailable"));
