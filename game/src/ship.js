// ship.js — the survey cutter and its Newtonian flight model: thrust pushes,
// nothing stops you but your own brake, and drift is a tool — a good pilot
// coasts half the sector on one burn. Fuel and hull live here too; they are
// the two numbers every route decision is made against.

import { SHIP } from './config.js';
import { clamp, wrapAngle } from './random.js';

export class Ship {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2;
    this.fuel = SHIP.fuelMax;
    this.fuelMax = SHIP.fuelMax;
    this.hull = SHIP.hullMax;
    this.thrusting = false;
    this.boosting = false;
    this.braking = false;
    this.throttle = 0; // 0..1, smoothed for the engine sound and flame
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  get stranded() {
    return this.fuel <= 0.01 && this.speed < 14;
  }

  // input: {turn: -1..1, thrust: bool, boost: bool, brake: bool}
  update(dt, input, particles, rng) {
    if (input.turn) this.angle = wrapAngle(this.angle + input.turn * SHIP.turnRate * dt);

    this.boosting = input.boost && input.thrust && this.fuel > 0;
    this.thrusting = input.thrust && this.fuel > 0;
    this.braking = input.brake;

    let drain = 0;
    if (this.thrusting) {
      const accel = SHIP.thrustAccel * (this.boosting ? SHIP.boostMultiplier : 1);
      this.vx += Math.cos(this.angle) * accel * dt;
      this.vy += Math.sin(this.angle) * accel * dt;
      drain = this.boosting ? SHIP.boostDrain : SHIP.fuelDrain;
      // Exhaust streams from the tail, faster and hotter under boost.
      const tailX = this.x - Math.cos(this.angle) * SHIP.radius;
      const tailY = this.y - Math.sin(this.angle) * SHIP.radius;
      const puffs = this.boosting ? 3 : 2;
      for (let i = 0; i < puffs; i++) particles.exhaust(tailX, tailY, this.angle, rng, this.boosting);
    }
    if (this.braking && this.speed > 1) {
      const decel = Math.min(this.speed, SHIP.brakeAccel * dt);
      const s = (this.speed - decel) / this.speed;
      this.vx *= s;
      this.vy *= s;
    }
    this.fuel = clamp(this.fuel - drain * dt, 0, this.fuelMax);

    // A whisper of drag keeps the top speed honest without killing drift.
    const sp = this.speed;
    if (sp > SHIP.maxSpeed) {
      const s = SHIP.maxSpeed / sp;
      this.vx *= s;
      this.vy *= s;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const target = this.thrusting ? (this.boosting ? 1 : 0.62) : 0;
    this.throttle += (target - this.throttle) * Math.min(1, dt * 7);
  }

  bounce(nx, ny, restitution = 0.45) {
    const dot = this.vx * nx + this.vy * ny;
    if (dot < 0) {
      this.vx -= (1 + restitution) * dot * nx;
      this.vy -= (1 + restitution) * dot * ny;
    }
  }

  refuel(amount) {
    const before = this.fuel;
    this.fuel = clamp(this.fuel + amount, 0, this.fuelMax);
    return this.fuel - before;
  }

  repair(amount) {
    const before = this.hull;
    this.hull = clamp(this.hull + amount, 0, SHIP.hullMax);
    return this.hull - before;
  }
}
