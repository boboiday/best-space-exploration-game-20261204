// render.js — canvas drawing: the sector, its places, and the skiff.
import { WORLD_W, WORLD_H } from "./world.js";

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ring(ctx, x, y, rx, ry, rot, stroke, width) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

function drawStarfield(ctx, sector, cam, time) {
  ctx.fillStyle = "#050914";
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  // A faint deep-blue nebula wash behind everything.
  const wash = ctx.createRadialGradient(
    cam.x + 300, cam.y + 200, 50, cam.x + 300, cam.y + 200, 900,
  );
  wash.addColorStop(0, "rgba(38, 64, 120, 0.20)");
  wash.addColorStop(1, "rgba(38, 64, 120, 0)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  for (const s of sector.stars) {
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < -4 || sx > ctx.canvas.width + 4 || sy < -4 || sy > ctx.canvas.height + 4) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(time * 1.4 + s.tw);
    ctx.globalAlpha = twinkle;
    circle(ctx, sx, sy, s.r, s.warm ? "#ffe9c4" : "#cfe4ff");
  }
  ctx.globalAlpha = 1;
}

function drawSite(ctx, s, cam, time, farKnown) {
  const sx = s.x - cam.x;
  const sy = s.y - cam.y;
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  if (sx < -s.radius - 260 || sx > W + s.radius + 260) return;
  if (sy < -s.radius - 260 || sy > H + s.radius + 260) return;

  // Harvest / scan range ring for resource sites.
  if (s.harvestRadius) {
    ctx.beginPath();
    ctx.arc(sx, sy, s.harvestRadius, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 193, 102, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  switch (s.kind) {
    case "station": {
      // Hearth Station: a ringed hub with docking arms.
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(time * 0.12);
      ring(ctx, 0, 0, s.radius, s.radius, 0, "#8fa8c8", 7);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = "#b8c8de";
        ctx.fillRect(-3, -s.radius - 14, 6, 20);
      }
      ctx.restore();
      circle(ctx, sx, sy, s.radius * 0.45, "#2b3d5c");
      circle(ctx, sx, sy, s.radius * 0.45 - 6, "#ffb347");
      circle(ctx, sx, sy, s.radius * 0.2, "#ffe9c4");
      break;
    }
    case "gas-giant": {
      const g = ctx.createRadialGradient(sx - s.radius * 0.3, sy - s.radius * 0.3, 10, sx, sy, s.radius);
      g.addColorStop(0, "#f7d9a0");
      g.addColorStop(0.55, "#d99a4e");
      g.addColorStop(1, "#8a5a28");
      circle(ctx, sx, sy, s.radius, "#000");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
      ctx.fill();
      // Cloud bands.
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = "rgba(255, 240, 200, 0.35)";
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(sx - s.radius, sy - s.radius + i * s.radius * 0.5 + 12, s.radius * 2, 9);
      }
      ctx.fillStyle = "rgba(120, 60, 20, 0.4)";
      ctx.fillRect(sx - s.radius, sy + s.radius * 0.18, s.radius * 2, 7);
      ctx.restore();
      ring(ctx, sx, sy, s.radius * 1.55, s.radius * 0.42, -0.42, "rgba(255, 220, 150, 0.75)", 10);
      ring(ctx, sx, sy, s.radius * 1.78, s.radius * 0.5, -0.42, "rgba(255, 220, 150, 0.35)", 5);
      break;
    }
    case "volcanic": {
      const g = ctx.createRadialGradient(sx - 20, sy - 20, 8, sx, sy, s.radius);
      g.addColorStop(0, "#ff8a3c");
      g.addColorStop(0.5, "#a8321e");
      g.addColorStop(1, "#3d0f08");
      circle(ctx, sx, sy, s.radius, g);
      ctx.fillStyle = "rgba(255, 200, 80, 0.85)";
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + time * 0.3;
        const px = sx + Math.cos(a) * s.radius * 0.5;
        const py = sy + Math.sin(a) * s.radius * 0.5;
        circle(ctx, px, py, 4 + 2 * Math.sin(time * 3 + i), "#ffd166");
      }
      break;
    }
    case "ice": {
      const g = ctx.createRadialGradient(sx - 24, sy - 24, 10, sx, sy, s.radius);
      g.addColorStop(0, "#eaf7ff");
      g.addColorStop(0.6, "#9fcbe8");
      g.addColorStop(1, "#4a7ba6");
      circle(ctx, sx, sy, s.radius, g);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - s.radius * 0.7, sy + s.radius * 0.2);
      ctx.lineTo(sx - s.radius * 0.1, sy - s.radius * 0.4);
      ctx.lineTo(sx + s.radius * 0.5, sy + s.radius * 0.3);
      ctx.stroke();
      break;
    }
    case "derelict": {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.5 + Math.sin(time * 0.2) * 0.05);
      ctx.fillStyle = "#5c6675";
      ctx.fillRect(-s.radius, -12, s.radius * 2, 24);
      ctx.fillStyle = "#39414f";
      ctx.fillRect(-s.radius * 0.5, -26, s.radius, 14);
      ctx.fillStyle = "#ffb347";
      ctx.fillRect(s.radius * 0.55, -6, 12, 12);
      ctx.fillStyle = "rgba(255, 179, 71, 0.9)";
      circle(ctx, -s.radius * 0.7, 0, 3, "#ffd166");
      ctx.restore();
      break;
    }
    case "ruin": {
      // The Veyl Monolith: a dark slab with a glowing glyph.
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.sin(time * 0.15) * 0.08);
      ctx.fillStyle = "#1c2233";
      ctx.beginPath();
      ctx.moveTo(-18, s.radius);
      ctx.lineTo(-14, -s.radius);
      ctx.lineTo(14, -s.radius);
      ctx.lineTo(18, s.radius);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = s.scanned ? "#7ee0ff" : "#4a5a7a";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = s.scanned ? "#7ee0ff" : "#7ee0ff";
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 2);
      circle(ctx, 0, -6, 7, "#7ee0ff");
      ctx.globalAlpha = 1;
      ctx.restore();
      break;
    }
    case "comets": {
      // A drifting field of icy rocks.
      const drift = time * 6;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const rr = s.radius * (0.25 + ((i * 37) % 70) / 100);
        const px = sx + Math.cos(a + drift * 0.002 * (i % 3 + 1)) * rr;
        const py = sy + Math.sin(a * 1.3) * rr * 0.8;
        circle(ctx, px, py, 5 + (i % 3) * 2.5, "#b9c9d9");
        ctx.strokeStyle = "rgba(200, 230, 255, 0.5)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 26 - (i % 4) * 8, py + 10);
        ctx.stroke();
      }
      break;
    }
    case "nebula": {
      const g = ctx.createRadialGradient(sx, sy, 10, sx, sy, s.radius);
      g.addColorStop(0, "rgba(255, 120, 160, 0.30)");
      g.addColorStop(0.5, "rgba(150, 80, 200, 0.18)");
      g.addColorStop(1, "rgba(150, 80, 200, 0)");
      circle(ctx, sx, sy, s.radius, g);
      circle(ctx, sx - s.radius * 0.3, sy - s.radius * 0.2, s.radius * 0.35, "rgba(255, 180, 120, 0.22)");
      circle(ctx, sx + s.radius * 0.35, sy + s.radius * 0.25, s.radius * 0.3, "rgba(140, 220, 255, 0.20)");
      break;
    }
    case "crystal": {
      const g = ctx.createRadialGradient(sx, sy, 10, sx, sy, s.radius);
      g.addColorStop(0, "rgba(126, 224, 255, 0.30)");
      g.addColorStop(1, "rgba(126, 224, 255, 0)");
      circle(ctx, sx, sy, s.radius, g);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.3;
        const rr = s.radius * (0.35 + ((i * 53) % 55) / 100);
        const px = sx + Math.cos(a) * rr;
        const py = sy + Math.sin(a) * rr;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a);
        ctx.fillStyle = "#7ee0ff";
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(6, 8);
        ctx.lineTo(-6, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case "star": {
      const pulse = 1 + 0.06 * Math.sin(time * 2.2);
      const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, s.radius * pulse);
      g.addColorStop(0, "#fff8e0");
      g.addColorStop(0.4, "#ffe9a8");
      g.addColorStop(1, "rgba(255, 200, 90, 0)");
      circle(ctx, sx, sy, s.radius * pulse, g);
      circle(ctx, sx, sy, s.radius * 0.45, "#fff3c4");
      break;
    }
    case "gate": {
      // The Far Gate: a ring, asleep (dim) or awake (amber, spinning).
      const awake = s.awake;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(time * (awake ? 0.5 : 0.08));
      ring(ctx, 0, 0, s.radius, s.radius, 0, awake ? "#ffb347" : "#4a5a7a", 9);
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        circle(ctx, s.radius, 0, 6, awake ? "#ffd166" : "#5c6675");
      }
      ctx.restore();
      const inner = ctx.createRadialGradient(sx, sy, 4, sx, sy, s.radius * 0.8);
      if (awake) {
        inner.addColorStop(0, "rgba(255, 210, 120, 0.85)");
        inner.addColorStop(1, "rgba(255, 140, 60, 0.05)");
      } else {
        inner.addColorStop(0, "rgba(90, 110, 150, 0.35)");
        inner.addColorStop(1, "rgba(90, 110, 150, 0)");
      }
      circle(ctx, sx, sy, s.radius * 0.8, inner);
      break;
    }
    default:
      circle(ctx, sx, sy, s.radius, "#888");
  }

  // Name label under every site.
  ctx.font = "600 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  const labelY = sy + s.radius + 20;
  ctx.fillStyle = "rgba(5, 9, 20, 0.65)";
  const w = ctx.measureText(s.name).width + 12;
  ctx.fillRect(sx - w / 2, labelY - 12, w, 17);
  ctx.fillStyle = s.discovered ? "#ffd166" : "#cfe4ff";
  ctx.fillText(s.name, sx, labelY + 1);

  // Discovery marker.
  if (s.discovered) {
    ctx.fillStyle = "#ffd166";
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillText("✦ DISCOVERED", sx, labelY + 16);
  } else if (s.kind === "gate" && !farKnown && s.id === "far-gate") {
    ctx.fillStyle = "#8fa8c8";
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillText("ASLEEP — SCAN THE VEYL MONOLITH", sx, labelY + 16);
  }
}

function drawShip(ctx, ship, cam, time, particles) {
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Hull: a dart silhouette, navy with amber trim.
  ctx.fillStyle = "#dfe9f5";
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(10, 10);
  ctx.lineTo(4, 6);
  ctx.lineTo(0, 12);
  ctx.lineTo(-4, 6);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffb347";
  ctx.fillRect(-2, -8, 4, 10);
  ctx.fillStyle = "#2b3d5c";
  circle(ctx, 0, -6, 3.5, "#2b3d5c");
  ctx.fillStyle = "#7ee0ff";
  circle(ctx, 0, -6, 1.8, "#7ee0ff");
  // Engine glow while thrusting.
  if (ship.thrusting) {
    const flick = 10 + Math.random() * 8;
    ctx.fillStyle = "rgba(255, 179, 71, 0.9)";
    ctx.beginPath();
    ctx.moveTo(-4, 12);
    ctx.lineTo(0, 12 + flick);
    ctx.lineTo(4, 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Thrust particles trail behind the skiff.
  for (const p of particles) {
    const px = p.x - cam.x;
    const py = p.y - cam.y;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    circle(ctx, px, py, p.size, p.color);
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, game, time) {
  const cam = game.camera;
  drawStarfield(ctx, game.sector, cam, time);
  for (const s of game.sector.sites) drawSite(ctx, s, cam, time, game.sector.farSitesKnown);

  // Waypoint marker.
  if (game.ship.waypoint) {
    const wx = game.ship.waypoint.x - cam.x;
    const wy = game.ship.waypoint.y - cam.y;
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wx, wy, 10 + 2 * Math.sin(time * 4), 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx - 16, wy);
    ctx.lineTo(wx + 16, wy);
    ctx.moveTo(wx, wy - 16);
    ctx.lineTo(wx, wy + 16);
    ctx.stroke();
  }

  // Scan pulse expanding from the ship.
  if (game.scanPulse) {
    const p = game.scanPulse;
    const px = game.ship.x - cam.x;
    const py = game.ship.y - cam.y;
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.maxAge);
    ctx.strokeStyle = "#7ee0ff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, 20 + (p.age / p.maxAge) * p.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Harvest beam between ship and site.
  if (game.harvesting) {
    const t = game.harvesting.site;
    ctx.strokeStyle = "rgba(255, 209, 102, 0.7)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(game.ship.x - cam.x, game.ship.y - cam.y);
    ctx.lineTo(t.x - cam.x, t.y - cam.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawShip(ctx, game.ship, cam, time, game.particles);

  // Discovery flash.
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(255, 209, 102, ${game.flash * 0.22})`;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }

  // World edge warning.
  const m = 90;
  if (game.ship.x < m || game.ship.x > WORLD_W - m || game.ship.y < m || game.ship.y > WORLD_H - m) {
    ctx.fillStyle = "rgba(255, 120, 90, 0.9)";
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("EDGE OF THE CHARTED SECTOR — TURN BACK", ctx.canvas.width / 2, 28);
  }
}

export function drawMinimap(canvas, game) {
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "rgba(8, 14, 30, 0.85)";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(140, 170, 210, 0.5)";
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1);
  const sx = W / WORLD_W;
  const sy = H / WORLD_H;
  for (const s of game.sector.sites) {
    const px = s.x * sx;
    const py = s.y * sy;
    if (s.kind === "station") {
      ctx.fillStyle = "#ffb347";
      ctx.fillRect(px - 3, py - 3, 6, 6);
    } else if (s.kind === "gate") {
      ctx.strokeStyle = s.awake ? "#ffd166" : "#5c6675";
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (s.discovered || game.sector.farSitesKnown) {
      ctx.fillStyle = s.discovered ? "#ffd166" : "#8fa8c8";
      circle(ctx, px, py, s.discovered ? 3.5 : 2.5, s.discovered ? "#ffd166" : "#8fa8c8");
    } else {
      ctx.fillStyle = "rgba(143, 168, 200, 0.55)";
      ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
    }
  }
  // Viewport rectangle.
  const cam = game.camera;
  ctx.strokeStyle = "rgba(207, 228, 255, 0.6)";
  ctx.strokeRect(cam.x * sx, cam.y * sy, 1280 * sx, 800 * sy);
  // The skiff.
  ctx.fillStyle = "#ffffff";
  circle(ctx, game.ship.x * sx, game.ship.y * sy, 3.5, "#ffffff");
  ctx.fillStyle = "#ffd166";
  circle(ctx, game.ship.x * sx, game.ship.y * sy, 2, "#ffd166");
}
