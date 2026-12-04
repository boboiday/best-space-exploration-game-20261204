// ship.js — the survey skiff: thrust, inertia, drift and braking.
export const SHIP = {
  thrustAccel: 260, // px / s^2
  maxSpeed: 340,
  brake: 420, // px / s^2
  turnRate: 4.6, // rad / s
  fuelBurn: 2.6, // fuel units per second of full thrust
  radius: 13,
};

export function newShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: 100,
    thrusting: false,
    braking: false,
    waypoint: null, // {x, y} or null
    autopilot: false,
  };
}

// Steer the nose toward a target angle, limited by turn rate.
export function steerToward(ship, targetAngle, dt) {
  let diff = targetAngle - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const step = Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
  ship.angle += step;
  return Math.abs(diff) < 0.12;
}

export function stepShip(ship, input, dt) {
  ship.thrusting = false;
  ship.braking = false;

  // Autopilot: point at the waypoint and burn until close.
  if (ship.autopilot && ship.waypoint) {
    const dx = ship.waypoint.x - ship.x;
    const dy = ship.waypoint.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 26) {
      ship.autopilot = false;
      ship.waypoint = null;
    } else {
      const facing = steerToward(ship, Math.atan2(dy, dx), dt);
      const speed = Math.hypot(ship.vx, ship.vy);
      if (facing && speed < SHIP.maxSpeed * 0.75 && ship.fuel > 0) {
        ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
        ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
        ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
        ship.thrusting = true;
      } else if (speed > 40) {
        // Ease off: gentle braking so the skiff settles on the mark.
        const s = Math.max(0, speed - SHIP.brake * 0.5 * dt);
        ship.vx = (ship.vx / speed) * s;
        ship.vy = (ship.vy / speed) * s;
        ship.braking = true;
      }
    }
  } else if (input.forward && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    ship.thrusting = true;
  }

  // Manual turning with A/D or arrow keys.
  if (input.turnLeft) ship.angle -= SHIP.turnRate * dt;
  if (input.turnRight) ship.angle += SHIP.turnRate * dt;

  // Space brakes: kill velocity, keep position.
  if (input.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 0) {
      const s = Math.max(0, speed - SHIP.brake * dt);
      ship.vx = (ship.vx / speed) * s;
      ship.vy = (ship.vy / speed) * s;
      ship.braking = true;
    }
  }

  // Gentle drag so drift is visible but the skiff stays controllable.
  const drag = Math.exp(-0.12 * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  // Clamp top speed.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft world bounds: the sector pushes back instead of stopping dead.
  const margin = 60;
  if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > 4200 - margin) { ship.x = 4200 - margin; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < margin) { ship.y = margin; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > 3200 - margin) { ship.y = 3200 - margin; ship.vy = -Math.abs(ship.vy) * 0.4; }
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
