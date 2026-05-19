// Bioluminescent palette
const PALETTE = [
  [0, 240, 255],    // cyan
  [255, 0, 225],    // magenta
  [255, 215, 0],    // gold
  [120, 100, 255],  // violet
  [0, 255, 180],    // mint
];

export class Particle {
  constructor(x, y, vx, vy, life, color, size = 2) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.maxLife = life;
    this.color = color;
    this.size = size;
    this.target = null; // optional {x,y} for orbit
  }

  update(dt) {
    if (this.target) {
      // Orbit pull
      const dx = this.target.x - this.x;
      const dy = this.target.y - this.y;
      const dist = Math.hypot(dx, dy) || 1;
      const pull = 0.0018;
      this.vx += (dx / dist) * pull * dt;
      this.vy += (dy / dist) * pull * dt;
      // Tangential swirl
      this.vx += -dy / dist * 0.0008 * dt;
      this.vy += dx / dist * 0.0008 * dt;
      this.vx *= 0.985;
      this.vy *= 0.985;
    } else {
      this.vy += 0.00002 * dt; // tiny gravity
      this.vx *= 0.995;
      this.vy *= 0.995;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
  }

  draw(ctx) {
    const alpha = Math.max(0, this.life / this.maxLife);
    const r = this.size * (0.6 + alpha * 0.8);
    const [cr, cg, cb] = this.color;
    const grad = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, r * 4);
    grad.addColorStop(0, `rgba(${cr},${cg},${cb},${alpha})`);
    grad.addColorStop(0.4, `rgba(${cr},${cg},${cb},${alpha * 0.5})`);
    grad.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(this.x, this.y, r * 4, 0, Math.PI * 2);
    ctx.fill();
  }

  get dead() { return this.life <= 0; }
}

export function pickColor(idx) {
  return PALETTE[idx % PALETTE.length];
}

export class ParticleSystem {
  constructor(maxParticles = 600) {
    this.particles = [];
    this.maxParticles = maxParticles;
  }

  spawn(p) {
    if (this.particles.length >= this.maxParticles) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].update(dt);
      if (this.particles[i].dead) this.particles.splice(i, 1);
    }
  }

  render(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) p.draw(ctx);
    ctx.restore();
  }

  ambient(width, height, dt) {
    if (Math.random() < 0.08 * (dt / 16)) {
      const x = Math.random() * width;
      const y = Math.random() * height;
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.02 + Math.random() * 0.04;
      this.spawn(new Particle(
        x, y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        2500 + Math.random() * 2500,
        pickColor(Math.floor(Math.random() * 5)),
        1 + Math.random() * 1.5,
      ));
    }
  }
}
