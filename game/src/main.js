// main.js — the loop: scan, harvest, discovery, delivery, and the mission clock.
import { buildInnerSector, buildOuterSector, nearestSite, siteById, RESOURCE_TYPES, WORLD_W, WORLD_H } from "./world.js";
import { newShip, stepShip, shipSpeed, SHIP } from "./ship.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { drawWorld, drawMinimap } from "./render.js";
import { createHud } from "./hud.js";

const MISSION_SECONDS = 600;
const SCAN_RANGE = 380;
const WIN_CREDITS = 1500;

const canvas = document.getElementById("game");
const minimap = document.getElementById("minimap");
const ctx = canvas.getContext("2d");
const input = createInput(canvas);
const audio = createAudio();
const hud = createHud();

let game = null;

function fitCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", fitCanvas);
fitCanvas();

function log(text) {
  game.log.push({ t: game.elapsed, text });
}

function newGame() {
  const sector = buildInnerSector();
  const ship = newShip(760, 1750);
  game = {
    sector,
    ship,
    camera: { x: 0, y: 0 },
    particles: [],
    clock: MISSION_SECONDS,
    elapsed: 0,
    credits: 0,
    cargo: { xeno: 0, helium: 0, salvage: 0 },
    cargoFloat: { xeno: 0, helium: 0, salvage: 0 },
    log: [],
    flash: 0,
    scanPulse: null,
    harvesting: null,
    gateCooldown: 0,
    strandedTimer: 0,
    over: null,
    discovered: 0,
    deliveredTotal: 0,
    muted: false,
  };
  log("Launched from Hearth Station. Survey the sector, sell what you find.");
  log("The Veyl Monolith may know where the far sites are.");
  hud.hideEnd();
  hud.hideScan();
  return game;
}

function discover(site, viaScan) {
  if (site.discovered) return;
  site.discovered = true;
  game.discovered++;
  game.flash = 1;
  audio.discovery();
  const res = site.resource ? RESOURCE_TYPES[site.resource] : null;
  const what = res ? `Found ${res.name.toLowerCase()} on ${site.name}.` : `Charted ${site.name}.`;
  log(what);
  if (viaScan) {
    hud.showBanner("✦ DISCOVERY", `${site.name} — ${res ? res.name : "a place worth reaching"}`);
  }
}

function scanResultHtml(site) {
  const res = site.resource ? RESOURCE_TYPES[site.resource] : null;
  let html = `<div>${site.blurb}</div>`;
  if (res) {
    html += `<div>Yield: <b>${res.name}</b> — hold position inside the dashed ring to harvest.</div>`;
  }
  if (site.kind === "station") {
    html += `<div>Dock slow and press <b>F</b> to sell your cargo.</div>`;
  }
  if (site.kind === "gate") {
    html += site.awake
      ? `<div>The gate is <b>awake</b>. Fly into the ring to jump.</div>`
      : `<div>The gate is <b>asleep</b>. Something old must wake it.</div>`;
  }
  if (site.fuelCache && !site.cacheTaken) {
    html += `<div>Scanners show a <b>fuel cache</b> aboard. Harvest here to recover it.</div>`;
  }
  return html;
}

function doScan() {
  const near = nearestSite(game.sector, game.ship.x, game.ship.y, SCAN_RANGE);
  if (!near) {
    hud.showScan(
      { name: "Empty Space" },
      "Nothing in scan range. Fly closer to a site — the dashed rings mark harvest ground.",
    );
    audio.scanPing();
    game.scanPulse = { age: 0, maxAge: 0.9, radius: SCAN_RANGE };
    return;
  }
  const site = near.site;
  const first = !site.scanned;
  site.scanned = true;
  audio.scanPing();
  game.scanPulse = { age: 0, maxAge: 0.9, radius: SCAN_RANGE };
  discover(site, true);
  hud.showScan(site, scanResultHtml(site));
  if (first) log(`Scanned ${site.name}.`);

  // The ruin's secret: a star chart that wakes the gate.
  if (site.id === "veyl" && !game.sector.farSitesKnown) {
    game.sector.farSitesKnown = true;
    const gate = siteById(game.sector, "far-gate");
    if (gate) gate.awake = true;
    log("Star chart recovered — the Far Gate is awake. Richer sites lie beyond it.");
    hud.showBanner("STAR CHART RECOVERED", "The Far Gate is awake — jump when ready.");
  }
}

function doDeliver() {
  const near = nearestSite(game.sector, game.ship.x, game.ship.y, 140);
  if (!near || near.site.kind !== "station") {
    log("No station in docking range. Fly home to Hearth Station to sell.");
    return;
  }
  if (shipSpeed(game.ship) > 90) {
    log("Too fast to dock. Brake with Space first.");
    return;
  }
  const total = Object.keys(RESOURCE_TYPES).reduce(
    (sum, k) => sum + Math.floor(game.cargo[k]) * RESOURCE_TYPES[k].price, 0,
  );
  if (total <= 0) {
    log("Cargo hold is empty. Go harvest something first.");
    return;
  }
  game.credits += total;
  game.deliveredTotal += total;
  for (const k of Object.keys(game.cargo)) {
    game.cargo[k] = 0;
    game.cargoFloat[k] = 0;
  }
  audio.deliver();
  log(`Sold cargo for ${total} CR. Balance now ${game.credits} CR.`);
  if (game.credits >= WIN_CREDITS && !game.over) {
    endGame("CONTRACT COMPLETE", [
      `You banked ${game.credits} CR — the salvage contract is fulfilled.`,
      `${game.discovered} sites discovered, ${game.deliveredTotal} CR delivered in total.`,
      "The Reach is yours, surveyor.",
    ]);
  }
}

function endGame(title, lines) {
  game.over = { title, lines };
  audio.fail();
  hud.showEnd(title, lines);
}

function jumpGate(gate) {
  const goingOut = game.sector.name === "Kestrel Reach";
  game.sector = goingOut ? buildOuterSector() : buildInnerSector();
  // Keep what the surveyor learned: the chart stays known, the gate stays awake.
  if (goingOut) {
    game.sector.farSitesKnown = true;
  }
  const other = siteById(game.sector, goingOut ? "far-gate-back" : "far-gate");
  if (other) other.awake = true;
  game.ship.x = 3700;
  game.ship.y = 1520;
  game.ship.vx = -60;
  game.ship.vy = 0;
  game.ship.waypoint = null;
  game.ship.autopilot = false;
  game.clock += 90;
  game.gateCooldown = 4;
  game.harvesting = null;
  audio.gateJump();
  game.flash = 1;
  if (goingOut) {
    log("Jumped the Far Gate — welcome to the Outer Dark. Yields are richer here.");
    hud.showBanner("THE OUTER DARK", "Richer sites. Ninety seconds added to the clock.");
  } else {
    log("Jumped home through the Far Gate, back to the Kestrel Reach.");
    hud.showBanner("BACK IN THE REACH", "Ninety seconds added to the clock.");
  }
}

function update(dt) {
  if (game.over) {
    if (input.restartPressed) {
      input.restartPressed = false;
      newGame();
      applyScenario();
    }
    return;
  }

  game.elapsed += dt;
  game.clock -= dt;
  if (game.clock <= 0) {
    game.clock = 0;
    endGame("TIME UP", [
      `The mission window closed with ${game.credits} CR banked.`,
      `${game.discovered} sites discovered, ${game.deliveredTotal} CR delivered.`,
      "The sector keeps its secrets — for now.",
    ]);
    return;
  }
  if (game.gateCooldown > 0) game.gateCooldown -= dt;
  if (game.flash > 0) game.flash = Math.max(0, game.flash - dt * 1.6);
  if (game.scanPulse) {
    game.scanPulse.age += dt;
    if (game.scanPulse.age >= game.scanPulse.maxAge) game.scanPulse = null;
  }

  // Edge-triggered actions.
  if (input.scanPressed) {
    input.scanPressed = false;
    audio.unlock();
    doScan();
  }
  if (input.deliverPressed) {
    input.deliverPressed = false;
    doDeliver();
  }
  if (input.restartPressed) {
    input.restartPressed = false;
    newGame();
    applyScenario();
    return;
  }
  if (input.click) {
    const c = input.click;
    input.click = null;
    audio.unlock();
    handleClick(c.x, c.y);
  }

  // Any manual thrust cancels autopilot.
  if (input.forward || input.turnLeft || input.turnRight || input.brake) {
    game.ship.autopilot = false;
    game.ship.waypoint = null;
  }

  stepShip(game.ship, input, dt);
  audio.setThrust(game.ship.thrusting);

  // Thrust particles.
  if (game.ship.thrusting) {
    const backX = game.ship.x - Math.cos(game.ship.angle) * 16;
    const backY = game.ship.y - Math.sin(game.ship.angle) * 16;
    for (let i = 0; i < 2; i++) {
      game.particles.push({
        x: backX + (Math.random() - 0.5) * 6,
        y: backY + (Math.random() - 0.5) * 6,
        vx: -Math.cos(game.ship.angle) * 90 + (Math.random() - 0.5) * 40,
        vy: -Math.sin(game.ship.angle) * 90 + (Math.random() - 0.5) * 40,
        life: 0.45, maxLife: 0.45,
        size: 2 + Math.random() * 2,
        color: Math.random() > 0.5 ? "#ffb347" : "#ff8a3c",
      });
    }
  }
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) game.particles.splice(i, 1);
  }

  // Harvest: slow and inside a site's dashed ring.
  const speed = shipSpeed(game.ship);
  const near = nearestSite(game.sector, game.ship.x, game.ship.y, 1e9);
  let harvesting = null;
  if (near && near.site.harvestRadius && near.edgeDist <= near.site.harvestRadius && speed < 60) {
    harvesting = { site: near.site };
    const site = near.site;
    if (site.resource) {
      game.cargoFloat[site.resource] += site.yieldRate * dt;
      const whole = Math.floor(game.cargoFloat[site.resource]);
      if (whole > Math.floor(game.cargo[site.resource])) {
        game.cargo[site.resource] = whole;
        if (whole % 5 === 0) audio.harvestTick();
      }
    }
    if (site.fuelCache && !site.cacheTaken) {
      site.cacheTaken = true;
      game.ship.fuel = Math.min(100, game.ship.fuel + site.fuelCache);
      log(`Fuel cache recovered aboard ${site.name} — +${site.fuelCache}% fuel.`);
      audio.discovery();
    }
    if (!game.harvesting) {
      log(`Harvesting ${site.name}… hold position to fill the hold.`);
    }
  }
  game.harvesting = harvesting;

  // Jump gate transit.
  const gate = siteById(game.sector, game.sector.name === "Kestrel Reach" ? "far-gate" : "far-gate-back");
  if (gate && gate.awake && game.gateCooldown <= 0) {
    const d = Math.hypot(gate.x - game.ship.x, gate.y - game.ship.y);
    if (d < gate.radius + 12) jumpGate(gate);
  }

  // Stranded: no fuel, no speed, nowhere near a station.
  if (game.ship.fuel <= 0 && speed < 5) {
    const station = nearestSite(game.sector, game.ship.x, game.ship.y, 1e9);
    const nearStation = station && station.site.kind === "station" && station.edgeDist < 120;
    if (!nearStation) {
      game.strandedTimer += dt;
      if (game.strandedTimer > 3) {
        endGame("STRANDED", [
          "Fuel dry, drifting cold — no station in reach.",
          `${game.credits} CR banked, ${game.discovered} sites discovered.`,
          "Next run, mind the gauge.",
        ]);
        return;
      }
    } else {
      game.strandedTimer = 0;
    }
  } else {
    game.strandedTimer = 0;
  }

  // Camera follows the skiff, clamped to the sector.
  const vw = canvas.width;
  const vh = canvas.height;
  game.camera.x = Math.max(0, Math.min(WORLD_W - vw, game.ship.x - vw / 2));
  game.camera.y = Math.max(0, Math.min(WORLD_H - vh, game.ship.y - vh / 2));
  if (WORLD_W < vw) game.camera.x = (WORLD_W - vw) / 2;
  if (WORLD_H < vh) game.camera.y = (WORLD_H - vh) / 2;
}

function handleClick(cx, cy) {
  const wx = cx + game.camera.x;
  const wy = cy + game.camera.y;
  // Clicked a site? Scan it if close, else set autopilot for it.
  const hit = nearestSite(game.sector, wx, wy, 90);
  if (hit) {
    const site = hit.site;
    const d = Math.hypot(site.x - game.ship.x, site.y - game.ship.y) - site.radius;
    if (d < SCAN_RANGE) {
      doScan();
    } else {
      game.ship.waypoint = { x: site.x, y: site.y };
      game.ship.autopilot = true;
      hud.hideScan();
      log(`Autopilot set for ${site.name}.`);
    }
    return;
  }
  // Empty space: autopilot waypoint.
  game.ship.waypoint = { x: wx, y: wy };
  game.ship.autopilot = true;
  hud.hideScan();
}

// --- Screenshot scenarios: real mid-game states, driven by the game's own state ---
function applyScenario() {
  const params = new URLSearchParams(window.location.search);
  const scenario = params.get("scenario");
  if (!scenario) return;
  const S = game.ship;

  if (scenario === "cover") {
    S.x = 1180; S.y = 760; S.vx = 120; S.vy = -40;
    S.angle = -0.5;
    S.fuel = 72;
    S.thrusting = true;
    game.credits = 340;
    game.cargo = { xeno: 6, helium: 4, salvage: 2 };
    game.clock = 462;
    game.elapsed = 138;
    const a = siteById(game.sector, "aurelia");
    const c = siteById(game.sector, "cinderfall");
    const h = siteById(game.sector, "hollow-ark");
    if (a) { a.discovered = true; a.scanned = true; }
    if (c) { c.discovered = true; c.scanned = true; }
    if (h) { h.discovered = true; h.scanned = true; }
    game.discovered = 3;
    game.log = [];
    game.log.push({ t: 12, text: "Scanned Aurelia Prime — helium-3 in the cloud tops." });
    game.log.push({ t: 41, text: "Found xenocrystals on Cinderfall." });
    game.log.push({ t: 88, text: "Fuel cache recovered aboard The Hollow Ark — +45% fuel." });
    game.log.push({ t: 121, text: "Sold cargo for 214 CR. Balance now 340 CR." });
  } else if (scenario === "scan") {
    S.x = 3350; S.y = 880; S.vx = 0; S.vy = 0;
    S.angle = Math.PI / 2;
    S.fuel = 61;
    game.credits = 120;
    game.cargo = { xeno: 3, helium: 0, salvage: 1 };
    game.clock = 505;
    game.elapsed = 95;
    const c = siteById(game.sector, "cinderfall");
    if (c) { c.discovered = true; c.scanned = true; }
    game.discovered = 1;
    game.scanPulse = { age: 0.35, maxAge: 0.9, radius: SCAN_RANGE };
    game.log = [];
    game.log.push({ t: 20, text: "Scanned Aurelia Prime — helium-3 in the cloud tops." });
    game.log.push({ t: 64, text: "Found xenocrystals on Cinderfall." });
    game.log.push({ t: 95, text: "Scanned Cinderfall." });
    hud.showScan(c, scanResultHtml(c));
  } else if (scenario === "harvest") {
    S.x = 2050; S.y = 930; S.vx = 0; S.vy = 0;
    S.angle = -Math.PI / 2;
    S.fuel = 84;
    game.credits = 210;
    game.cargo = { xeno: 2, helium: 0, salvage: 7 };
    game.cargoFloat = { xeno: 2, helium: 0, salvage: 7 };
    game.clock = 388;
    game.elapsed = 212;
    const h = siteById(game.sector, "hollow-ark");
    if (h) { h.discovered = true; h.scanned = true; h.cacheTaken = true; }
    game.discovered = 2;
    game.harvesting = { site: h };
    game.log = [];
    game.log.push({ t: 41, text: "Found xenocrystals on Cinderfall." });
    game.log.push({ t: 130, text: "Fuel cache recovered aboard The Hollow Ark — +45% fuel." });
    game.log.push({ t: 150, text: "Harvesting The Hollow Ark… hold position to fill the hold." });
  } else if (scenario === "gate") {
    game.sector = buildOuterSector();
    game.sector.farSitesKnown = true;
    const g = siteById(game.sector, "far-gate-back");
    if (g) g.awake = true;
    S.x = 3660; S.y = 1520; S.vx = 60; S.vy = 0;
    S.angle = 0;
    S.fuel = 58;
    game.credits = 820;
    game.cargo = { xeno: 11, helium: 6, salvage: 4 };
    game.clock = 402;
    game.elapsed = 288;
    const x = siteById(game.sector, "xeno-fields");
    const w = siteById(game.sector, "gilded-wreck");
    if (x) { x.discovered = true; x.scanned = true; }
    if (w) { w.discovered = true; w.scanned = true; }
    game.discovered = 5;
    game.log = [];
    game.log.push({ t: 96, text: "Star chart recovered — the Far Gate is awake. Richer sites lie beyond it." });
    game.log.push({ t: 140, text: "Jumped the Far Gate — welcome to the Outer Dark. Yields are richer here." });
    game.log.push({ t: 201, text: "Found xenocrystals on The Xenofields." });
    game.log.push({ t: 260, text: "Scanned The Gilded Wreck — salvage piled high." });
  }
  // Re-center the camera on the preset position.
  const vw = canvas.width;
  const vh = canvas.height;
  game.camera.x = Math.max(0, Math.min(WORLD_W - vw, S.x - vw / 2));
  game.camera.y = Math.max(0, Math.min(WORLD_H - vh, S.y - vh / 2));
}

let last = performance.now();
let framesDrawn = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawWorld(ctx, game, now / 1000);
  drawMinimap(minimap, game);
  hud.update(game, dt);
  framesDrawn++;
  if (framesDrawn === 3) window.__shotReady = true;
  requestAnimationFrame(frame);
}

document.getElementById("mute").addEventListener("click", (e) => {
  audio.unlock();
  game.muted = !game.muted;
  audio.setMuted(game.muted);
  e.target.textContent = game.muted ? "SOUND: OFF" : "SOUND: ON";
});
window.addEventListener("keydown", (e) => {
  if (e.code === "KeyM") {
    game.muted = !game.muted;
    audio.setMuted(game.muted);
    document.getElementById("mute").textContent = game.muted ? "SOUND: OFF" : "SOUND: ON";
  }
  audio.unlock();
});
canvas.addEventListener("pointerdown", () => audio.unlock());

newGame();
applyScenario();
requestAnimationFrame(frame);
