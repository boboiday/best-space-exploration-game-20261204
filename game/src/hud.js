// hud.js — the HUD: fuel, credits, cargo, clock, log and scan panel.
import { RESOURCE_TYPES } from "./world.js";

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function createHud() {
  const el = {
    fuelFill: document.getElementById("fuel-fill"),
    fuelText: document.getElementById("fuel-text"),
    credits: document.getElementById("credits"),
    cargo: document.getElementById("cargo"),
    clock: document.getElementById("clock"),
    sector: document.getElementById("sector-name"),
    log: document.getElementById("log-list"),
    scanPanel: document.getElementById("scan-panel"),
    scanTitle: document.getElementById("scan-title"),
    scanBody: document.getElementById("scan-body"),
    banner: document.getElementById("banner"),
    hint: document.getElementById("hint"),
  };
  let lastLogCount = 0;
  let bannerTimer = 0;
  const hintHtml = el.hint.innerHTML;

  return {
    update(game, dt) {
      const ship = game.ship;
      // Fuel gauge.
      const fuelPct = Math.max(0, Math.min(100, ship.fuel));
      el.fuelFill.style.width = `${fuelPct}%`;
      el.fuelFill.style.background = fuelPct < 25 ? "#ff6b5e" : fuelPct < 50 ? "#ffb347" : "#7ee0a8";
      el.fuelText.textContent = `FUEL ${Math.round(fuelPct)}%`;

      // Credits and cargo.
      el.credits.textContent = `⧫ ${game.credits} CR`;
      const parts = [];
      for (const key of Object.keys(RESOURCE_TYPES)) {
        const n = Math.floor(game.cargo[key] || 0);
        parts.push(`${RESOURCE_TYPES[key].name.split(" ")[0]} ${n}`);
      }
      el.cargo.textContent = parts.join("  ·  ");

      // Mission clock.
      el.clock.textContent = fmtClock(game.clock);
      el.clock.classList.toggle("urgent", game.clock < 90);

      el.sector.textContent = game.sector.name;

      // Mission log: append new entries only.
      while (lastLogCount < game.log.length) {
        const entry = game.log[lastLogCount];
        const li = document.createElement("li");
        li.innerHTML = `<span class="log-time">${fmtTime(entry.t)}</span> ${entry.text}`;
        el.log.appendChild(li);
        lastLogCount++;
      }
      while (el.log.children.length > 7) el.log.removeChild(el.log.firstChild);

      // Banner fades.
      if (bannerTimer > 0) {
        bannerTimer -= dt;
        if (bannerTimer <= 0) el.banner.classList.remove("show");
      }
    },

    showScan(site, detail) {
      el.scanTitle.textContent = site.name;
      el.scanBody.innerHTML = detail;
      el.scanPanel.classList.add("show");
    },

    hideScan() {
      el.scanPanel.classList.remove("show");
    },

    showBanner(text, sub) {
      el.banner.innerHTML = `<div class="banner-title">${text}</div>${sub ? `<div class="banner-sub">${sub}</div>` : ""}`;
      el.banner.classList.add("show");
      bannerTimer = 3.2;
    },

    showEnd(title, lines) {
      el.hint.innerHTML = `<div class="end-title">${title}</div>` +
        lines.map((l) => `<div>${l}</div>`).join("") +
        `<div class="end-restart">Press R to fly again</div>`;
      el.hint.classList.add("show");
    },

    hideEnd() {
      el.hint.classList.remove("show");
      el.hint.innerHTML = hintHtml;
    },
  };
}
