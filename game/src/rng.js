// Deterministic Mulberry32 PRNG for reproducible stadium crowds, turf grain, and physics variance.

export class SeededRandom {
  constructor(seed = 20261207) {
    this.state = seed >>> 0;
  }

  next() {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min, max) {
    return min + (max - min) * this.next();
  }

  int(min, max) {
    return Math.floor(this.range(min, max + 1));
  }

  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function hypot2(dx, dy) {
  return Math.sqrt(dx * dx + dy * dy);
}

export function normalize2(dx, dy) {
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 1e-6) return { x: 1, y: 0, len: 0 };
  return { x: dx / len, y: dy / len, len };
}
