import "./styles.css";
import registry from "./data/public-app-registry.json";
import { subdomains } from "./data/subdomains.js";

const PRIVATE_HOSTS = new Set(registry.privateServices);

function publicUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".domislink.com")) return null;
    if (PRIVATE_HOSTS.has(url.hostname)) return null;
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
    if (!url) {
      console.warn("Skipped non-public OneLink entry:", item.id);
      continue;
    }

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
    footer.append(
      text("span", new URL(url).hostname, "card-subdomain"),
      text("span", "Visit ↗", "card-visit-btn"),
    );

    card.append(accent, icon, heading, text("p", item.description, "card-description"), footer);
    card.addEventListener("mouseenter", () => {
      card.style.boxShadow = `0 16px 48px ${item.color}22, 0 0 0 1px ${item.color}44`;
    });
    card.addEventListener("mouseleave", () => {
      card.style.boxShadow = "";
    });
    grid.appendChild(card);
  }

  const count = document.querySelector(".stat-value");
  if (count) count.textContent = String(subdomains.length);

  const pending = document.getElementById("verification-status");
  if (pending && registry.aliases.length) {
    pending.textContent = `Verification pending for ${registry.aliases.length} legacy alias${registry.aliases.length === 1 ? "" : "es"}; no redirect or public app link is active until Registry and hosted checks pass.`;
  }
}

renderCards();
