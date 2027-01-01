import "./styles.css";
import catalog from "./data/approved-public-catalog.json";
import registry from "./data/public-app-registry.json";
import { subdomains } from "./data/subdomains.js";

const ALLOWED_PUBLIC_HOSTS = new Set(catalog.activeApps.map((app) => app.canonicalHost));

function publicUrl(value) {
  try {
    const url = new URL(value);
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

function renderCards() {
  const grid = document.getElementById("cards-grid");
  if (!grid) return;

  for (const item of subdomains) {
    const url = publicUrl(item.url);
    if (!url) continue;
    const card = document.createElement("a");
    card.href = url;
    card.target = "_blank";
    card.rel = "noopener noreferrer";
    card.className = "card";
    card.setAttribute("aria-label", `Visit ${item.name} — ${item.category}`);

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
    footer.append(text("span", new URL(url).hostname, "card-subdomain"), text("span", "Visit ↗", "card-visit-btn"));

    card.append(accent, icon, heading, text("p", item.description, "card-description"), footer);
    grid.appendChild(card);
  }

  const count = document.querySelector(".stat-value");
  if (count) count.textContent = String(catalog.counts.active);

  const pending = document.getElementById("verification-status");
  if (pending) {
    pending.textContent = catalog.counts.active
      ? `${catalog.counts.active} approved public app${catalog.counts.active === 1 ? "" : "s"} available; ${catalog.counts.pending} pending approval.`
      : `No public apps are approved for activation. ${catalog.counts.pending} app${catalog.counts.pending === 1 ? "" : "s"} remain pending Registry approval; legacy aliases are unverified.`;
  }
}

renderCards();
