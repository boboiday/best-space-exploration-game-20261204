// world.js — sector generation: every site, its place, its yield and its secret.
import { mulberry32 } from "./random.js";

export const WORLD_W = 4200;
export const WORLD_H = 3200;
export const SECTOR_SEED = 20261204;

export const RESOURCE_TYPES = {
  xeno: { name: "Xenocrystals", color: "#7ee0ff", price: 18 },
  helium: { name: "Helium-3", color: "#ffd166", price: 12 },
  salvage: { name: "Salvage", color: "#ff9e6b", price: 9 },
};

function site(id, name, kind, x, y, radius, opts) {
  return Object.assign(
    {
      id, name, kind, x, y, radius,
      resource: null, yieldRate: 0, harvestRadius: 0,
      discovered: false, scanned: false, depleted: false,
      blurb: "",
    },
    opts || {},
  );
}

export function buildInnerSector() {
  const rng = mulberry32(SECTOR_SEED);
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: rng() * WORLD_W,
      y: rng() * WORLD_H,
      r: 0.6 + rng() * 1.7,
      tw: rng() * Math.PI * 2,
      warm: rng() > 0.72,
    });
  }
  const sites = [
    site("hearth", "Hearth Station", "station", 620, 1620, 46, {
      blurb: "Home port. Dock slow and press F to sell your cargo.",
    }),
    site("aurelia", "Aurelia Prime", "gas-giant", 940, 520, 132, {
      resource: "helium", yieldRate: 1.6, harvestRadius: 230,
      blurb: "A ringed gas giant. Skim the cloud tops for helium-3.",
    }),
    site("cinderfall", "Cinderfall", "volcanic", 3350, 620, 92, {
      resource: "xeno", yieldRate: 1.1, harvestRadius: 190,
      blurb: "An ember volcanic world. Xenocrystals grow in its cooling flows.",
    }),
    site("glaciermere", "Glaciermere", "ice", 3620, 2450, 104, {
      resource: "helium", yieldRate: 1.2, harvestRadius: 200,
      blurb: "A locked ice world. Helium-3 sleeps under the glaciers.",
    }),
    site("hollow-ark", "The Hollow Ark", "derelict", 2050, 820, 58, {
      resource: "salvage", yieldRate: 1.4, harvestRadius: 170,
      fuelCache: 45,
      blurb: "A derelict station, dark for decades. Salvage — and a fuel cache.",
    }),
    site("veyl", "The Veyl Monolith", "ruin", 1520, 2620, 56, {
      resource: "xeno", yieldRate: 0.9, harvestRadius: 160,
      blurb: "An alien ruin older than any chart. It knows the far sites.",
    }),
    site("shatterfield", "The Shatterfield", "comets", 2920, 1820, 150, {
      resource: "salvage", yieldRate: 1.0, harvestRadius: 240,
      blurb: "A comet field, tumbling slow. Rich salvage in the ice.",
    }),
    site("emberwomb", "The Emberwomb", "nebula", 640, 2820, 165, {
      resource: "xeno", yieldRate: 1.3, harvestRadius: 250,
      blurb: "A nebula nursery where young stars are born. Crystals drift here.",
    }),
    site("far-gate", "The Far Gate", "gate", 3920, 1520, 72, {
      blurb: "A jump gate, asleep. Scan the Veyl Monolith to wake it.",
    }),
  ];
  return { name: "Kestrel Reach", stars, sites, farSitesKnown: false };
}

export function buildOuterSector() {
  const rng = mulberry32(SECTOR_SEED + 77);
  const stars = [];
  for (let i = 0; i < 380; i++) {
    stars.push({
      x: rng() * WORLD_W,
      y: rng() * WORLD_H,
      r: 0.6 + rng() * 1.9,
      tw: rng() * Math.PI * 2,
      warm: rng() > 0.6,
    });
  }
  const sites = [
    site("hearth-out", "Hearth Relay", "station", 620, 1620, 46, {
      blurb: "The gate's far relay. Sell cargo here, same as home.",
    }),
    site("xeno-fields", "The Xenofields", "crystal", 1100, 700, 150, {
      resource: "xeno", yieldRate: 2.6, harvestRadius: 250,
      blurb: "Vast xenocrystal fields, twice as rich as anything in the Reach.",
    }),
    site("gilded-wreck", "The Gilded Wreck", "derelict", 3100, 900, 90, {
      resource: "salvage", yieldRate: 2.2, harvestRadius: 210,
      fuelCache: 60,
      blurb: "A gilded colony wreck. Salvage piled high, tanks still full.",
    }),
    site("pale-sun", "The Pale Sun", "star", 3500, 2300, 120, {
      resource: "helium", yieldRate: 2.0, harvestRadius: 230,
      blurb: "A pale dwarf star. Helium-3 rains from its corona.",
    }),
    site("veil-garden", "The Veil Garden", "nebula", 1400, 2700, 170, {
      resource: "xeno", yieldRate: 2.1, harvestRadius: 250,
      blurb: "A garden nebula, thick with crystal spores.",
    }),
    site("far-gate-back", "The Far Gate", "gate", 3920, 1520, 72, {
      blurb: "The gate home, back to the Kestrel Reach.",
    }),
  ];
  return { name: "The Outer Dark", stars, sites, farSitesKnown: true };
}

export function siteById(sector, id) {
  return sector.sites.find((s) => s.id === id) || null;
}

export function nearestSite(sector, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of sector.sites) {
    const d = Math.hypot(s.x - x, s.y - y) - s.radius;
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best ? { site: best, edgeDist: bestD } : null;
}
