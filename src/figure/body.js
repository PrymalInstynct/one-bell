// The figure: smooth limbs and trunk that follow the joints from solve.js, with muscles that can be painted.
import {
  BufferAttribute, BufferGeometry, CapsuleGeometry, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, Quaternion,
  SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { BELL, BODY } from './solve.js';

const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const bump = (x, at, width) => Math.exp(-(((x - at) / width) ** 2));
const curve = points => { // a smooth line through [s, value]
  const slope = points.map((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    return (b[1] - a[1]) / (b[0] - a[0]);
  });
  return s => {
    let i = 1;
    while (i < points.length - 1 && points[i][0] < s) i++;
    const [a, b] = [points[i - 1], points[i]], w = b[0] - a[0], t = Math.min(1, Math.max(0, (s - a[0]) / w)), u = 1 - t;
    return a[1] * (1 + 2 * t) * u * u + slope[i - 1] * w * t * u * u + b[1] * t * t * (3 - 2 * t) - slope[i] * w * t * t * u;
  };
};
/** 1 when angle `a` is within `half` of `at`, fading out over the last bit. Angles: 0 front, 90 outward, 180 back. */
const sector = (a, at, half) => {
  const d = Math.abs(((a - at + 540) % 360) - 180);
  return Math.min(1, Math.max(0, (half - d) / 7));
};
const range = (s, from, to) => Math.min(1, Math.max(0, (s - from) / 0.018)) * Math.min(1, Math.max(0, (to - s) / 0.018));

/** A closed tube of rings. `size(s, angle)` is the radius, `paint(s, angle)` the muscle: [name, strength]. */
class Tube {
  constructor(rings, sides, size, paint, material) {
    this.rings = rings; this.sides = sides; this.shape = []; this.muscle = [];
    const index = [];
    for (let i = 0; i < rings; i++) {
      const s = i / (rings - 1);
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * 360, r = size(s, a);
        this.shape.push(Math.cos((a * Math.PI) / 180) * r, Math.sin((a * Math.PI) / 180) * r);
        this.muscle.push(paint(s, a) ?? null);
        if (i < rings - 1) {
          const n = i * sides + k, m = i * sides + ((k + 1) % sides);
          index.push(n, n + sides, m, m, n + sides, m + sides);
        }
      }
    }
    this.geometry = new BufferGeometry();
    const count = rings * sides;
    this.geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    this.geometry.setAttribute('color', new BufferAttribute(new Float32Array(count * 3).fill(1), 3));
    this.geometry.setIndex(index);
    this.mesh = new Mesh(this.geometry, material);
    this.mesh.castShadow = true; this.mesh.frustumCulled = false;
  }

  /** `ring(s)` gives { p, x, z }: the middle of the ring, its front and its outward direction. */
  follow(ring) {
    const pos = this.geometry.attributes.position.array;
    for (let i = 0, n = 0, m = 0; i < this.rings; i++) {
      const { p, x, z } = ring(i / (this.rings - 1));
      for (let k = 0; k < this.sides; k++, m += 2) {
        const f = this.shape[m], o = this.shape[m + 1];
        pos[n++] = p.x + x.x * f + z.x * o; pos[n++] = p.y + x.y * f + z.y * o; pos[n++] = p.z + x.z * f + z.z * o;
      }
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }

  paint(base, colorOf) {
    const out = this.geometry.attributes.color, c = new Color();
    this.muscle.forEach((m, i) => {
      c.copy(base);
      const hot = m && colorOf(m[0]);
      if (hot) c.lerp(hot, m[1]);
      out.setXYZ(i, c.r, c.g, c.b);
    });
    out.needsUpdate = true;
  }
}

const cap = (s, from, to) => { // rounds both ends
  const a = Math.min(1, s / from), b = Math.min(1, (1 - s) / to);
  return Math.sqrt(1 - (1 - a) ** 2) * Math.sqrt(1 - (1 - b) ** 2);
};

// ---- Leg: 0 hip, 0.5 knee, 1 ankle ----
const legFront = curve([[0, 0.085], [0.12, 0.09], [0.28, 0.088], [0.42, 0.064], [0.5, 0.06], [0.58, 0.048], [0.75, 0.043], [1, 0.034]]);
const legBack = curve([[0, 0.088], [0.12, 0.088], [0.28, 0.08], [0.42, 0.06], [0.5, 0.05], [0.58, 0.056], [0.68, 0.071], [0.8, 0.056], [0.92, 0.036], [1, 0.036]]);
const legSide = curve([[0, 0.082], [0.15, 0.084], [0.3, 0.075], [0.44, 0.056], [0.5, 0.053], [0.58, 0.05], [0.67, 0.057], [0.8, 0.046], [0.92, 0.033], [1, 0.032]]);
const legSize = (s, a) => {
  const c = Math.cos((a * Math.PI) / 180), o = Math.sin((a * Math.PI) / 180), f = c > 0 ? legFront(s) : legBack(s), w = legSide(s);
  const r = 1 / Math.sqrt((c / f) ** 2 + (o / w) ** 2);
  return cap(s, 0.08, 0.008) * (r + 0.007 * bump(s, 0.4, 0.05) * sector(a, 330, 45) + 0.006 * bump(s, 0.36, 0.06) * sector(a, 40, 40) + 0.004 * bump(s, 0.5, 0.03) * sector(a, 0, 40));
};
const legPaint = (s, a) => {
  if (s < 0.47) {
    const q = sector(a, 12, 78) * range(s, 0.06, 0.455), h = sector(a, 180, 62) * range(s, 0.1, 0.46), i = sector(a, 285, 38) * range(s, 0.05, 0.36);
    if (i > q && i > h) return ['adductors', i];
    return h > q ? ['hamstrings', h] : q ? ['quads', q] : null;
  }
  const c = sector(a, 180, 88) * range(s, 0.545, 0.86);
  return c ? ['calves', c] : null;
};

// ---- Arm: 0 shoulder, 0.5 elbow, 1 wrist ----
const armFront = curve([[0, 0.054], [0.1, 0.061], [0.22, 0.054], [0.33, 0.052], [0.44, 0.041], [0.52, 0.04], [0.62, 0.044], [0.8, 0.033], [1, 0.026]]);
const armBack = curve([[0, 0.054], [0.1, 0.061], [0.24, 0.055], [0.36, 0.046], [0.47, 0.038], [0.6, 0.041], [0.8, 0.031], [1, 0.026]]);
const armSide = curve([[0, 0.052], [0.1, 0.06], [0.22, 0.05], [0.33, 0.042], [0.45, 0.038], [0.58, 0.046], [0.8, 0.036], [1, 0.031]]);
const armSize = (s, a) => {
  const c = Math.cos((a * Math.PI) / 180), o = Math.sin((a * Math.PI) / 180);
  return cap(s, 0.13, 0.008) / Math.sqrt((c / (c > 0 ? armFront(s) : armBack(s))) ** 2 + (o / armSide(s)) ** 2);
};
const armPaint = (s, a) => {
  if (s < 0.235 - 0.05 * Math.cos((a * Math.PI) / 90)) return ['shoulders', range(s, -1, 0.235 - 0.05 * Math.cos((a * Math.PI) / 90))];
  if (s < 0.47) {
    const b = sector(a, 0, 68) * range(s, 0.2, 0.46), t = sector(a, 180, 92) * range(s, 0.2, 0.45);
    return b > t ? ['biceps', b] : t ? ['triceps', t] : null;
  }
  const f = range(s, 0.54, 0.84);
  return f ? ['forearms', f] : null;
};

// ---- Trunk: 0 crotch, 1 neck ----
const trunkSide = curve([[0, 0.12], [0.1, 0.156], [0.2, 0.158], [0.34, 0.128], [0.44, 0.122], [0.62, 0.15], [0.76, 0.17], [0.85, 0.172], [0.9, 0.138], [0.95, 0.08], [1, 0.058]]);
const trunkFront = curve([[0, 0.07], [0.1, 0.092], [0.25, 0.09], [0.42, 0.083], [0.62, 0.1], [0.74, 0.11], [0.86, 0.08], [0.95, 0.058], [1, 0.056]]);
const trunkBack = curve([[0, 0.06], [0.1, 0.092], [0.25, 0.084], [0.4, 0.07], [0.6, 0.092], [0.78, 0.106], [0.88, 0.085], [0.95, 0.064], [1, 0.058]]);
const trunkSize = (s, a) => {
  const c = Math.cos((a * Math.PI) / 180), o = Math.sin((a * Math.PI) / 180), f = c > 0 ? trunkFront(s) : trunkBack(s), w = trunkSide(s), n = 2.35;
  const r = (Math.abs(c / f) ** n + Math.abs(o / w) ** n) ** (-1 / n);
  const away = Math.min(Math.abs(((a + 180) % 360) - 180), 180 - Math.abs(((a + 180) % 360) - 180));
  const groove = 0.007 * bump(away, 0, 7) * range(s, 0.22, 0.86);
  const pecs = 0.012 * bump(s, 0.735, 0.06) * (sector(a, 36, 34) + sector(a, 324, 34));
  const lats = 0.008 * bump(s, 0.62, 0.1) * (sector(a, 128, 40) + sector(a, 232, 40));
  return cap(s, 0.06, 0.01) * (r - groove + pecs + lats);
};
const trunkPaint = (s, a) => {
  const m = a > 180 ? 360 - a : a; // both sides alike
  const front = m < 90, best = [];
  const add = (name, w) => { if (w > 0) best.push([name, w]); };
  if (front) {
    add('chest', sector(m, 34, 42) * range(s, 0.645, 0.825));
    add('abs', sector(m, 0, 33) * range(s, 0.2, 0.635));
    add('hipflexors', sector(m, 45, 32) * range(s, 0.08, 0.215));
  }
  add('obliques', sector(m, 66, 34) * range(s, 0.235, 0.6));
  if (!front) {
    add('upperback', sector(m, 180, 72 - 60 * Math.max(0, 0.72 - s)) * range(s, 0.66, 0.965));
    add('lowerback', sector(m, 180, 30) * range(s, 0.225, 0.5));
    add('lats', sector(m, 128, 44) * range(s, 0.42, 0.7));
  } else add('upperback', sector(m, 90, 50) * range(s, 0.875, 0.96));
  return best.sort((x, y) => y[1] - x[1])[0] ?? null;
};

/** The middle line of a limb with a rounded corner at the joint. */
function limb({ a, b, c, front }, before = 0) {
  const l0 = a.distanceTo(b), l1 = l0 + before, l2 = b.distanceTo(c), d1 = b.clone().sub(a).divideScalar(l0), d2 = c.clone().sub(b).divideScalar(l2);
  const round = 0.055 + 0.03 * (1 - d1.dot(d2)) / 2, axis = v().crossVectors(front, d1).normalize();
  if (axis.lengthSq() < 0.5) axis.set(0, 0, 1);
  return s => {
    let p, t;
    const dist = (s < 0.5 ? s * 2 - 1 : (s - 0.5) * 2) * (s < 0.5 ? l1 : l2); // from the joint
    if (dist < -round) { p = b.clone().addScaledVector(d1, dist); t = d1.clone(); }
    else if (dist > round) { p = b.clone().addScaledVector(d2, dist); t = d2.clone(); }
    else {
      const u = (dist + round) / (2 * round), from = b.clone().addScaledVector(d1, -round), to = b.clone().addScaledVector(d2, round);
      const m = from.clone().lerp(b, u), n = b.clone().lerp(to, u);
      p = m.clone().lerp(n, u); t = d1.clone().lerp(d2, u).normalize();
    }
    const x = v().crossVectors(t, axis).normalize();
    return { p, x: x.dot(front) < 0 && Math.abs(dist) > round && d1.dot(d2) > 0.98 ? x.negate() : x, z: axis };
  };
}

export class Figure {
  constructor() {
    this.group = new Group();
    this.skin = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, side: DoubleSide });
    this.kit = new MeshStandardMaterial({ color: '#1c1d22', roughness: 0.75 });
    this.plain = new MeshStandardMaterial({ color: '#eceae4', roughness: 0.62 });
    this.iron = new MeshStandardMaterial({ color: '#26282d', roughness: 0.45, metalness: 0.35 });
    this.steel = new MeshStandardMaterial({ color: '#b9bcc2', roughness: 0.3, metalness: 0.8 });
    this.base = new Color('#eceae4');
    this.tubes = { trunk: new Tube(64, 60, trunkSize, trunkPaint, this.skin) };
    for (const side of ['R', 'L']) {
      this.tubes[`leg${side}`] = new Tube(72, 36, legSize, legPaint, this.skin);
      this.tubes[`arm${side}`] = new Tube(60, 28, armSize, armPaint, this.skin);
    }
    for (const t of Object.values(this.tubes)) this.group.add(t.mesh);
    this.parts = { head: this.makeHead(), footR: this.makeFoot(), footL: this.makeFoot(), handR: this.makeHand(), handL: this.makeHand(), glutes: this.makeGlutes(), shorts: null };
    for (const p of Object.values(this.parts)) if (p) this.group.add(p);
    this.bell = this.makeBell();
    this.group.add(this.bell);
    this.paint({});
  }

  add(group, geometry, material, at = [0, 0, 0], scale = [1, 1, 1], turn = [0, 0, 0]) {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...at); mesh.scale.set(...scale); mesh.rotation.set(...turn); mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  }

  makeHead() {
    const g = new Group(), ball = new SphereGeometry(1, 40, 28);
    this.add(g, skull(), this.plain);
    this.add(g, ball, this.plain, [0.096, -0.02, 0], [0.013, 0.021, 0.011]);
    this.add(g, ball, this.plain, [0, -0.01, 0.078], [0.017, 0.026, 0.01]);
    this.add(g, ball, this.plain, [0, -0.01, -0.078], [0.017, 0.026, 0.01]);
    this.add(g, new TorusGeometry(1, 0.13, 10, 44), this.kit, [0, 0.05, 0], [0.0935, 0.0755, 0.13], [Math.PI / 2, 0, 0]);
    this.add(g, new CapsuleGeometry(0.056, 0.08, 6, 24), this.plain, [-0.014, -0.115, 0]);
    return g;
  }

  makeFoot() {
    const g = new Group(), ball = new SphereGeometry(1, 28, 20);
    this.add(g, ball, this.kit, [-0.012, -0.035, 0], [0.058, 0.044, 0.038]);
    this.add(g, ball, this.kit, [0.06, -0.044, 0], [0.095, 0.034, 0.043]);
    this.add(g, new CapsuleGeometry(0.036, 0.035, 6, 18), this.kit, [0, 0, 0]);
    const toe = new Group();
    toe.position.set(BODY.ball, -BODY.ankle, 0);
    this.add(toe, ball, this.kit, [0.012, 0.026, 0], [0.066, 0.026, 0.045]);
    g.add(toe); g.toe = toe;
    return g;
  }

  makeHand() {
    const g = new Group(), ball = new SphereGeometry(1, 22, 16), fist = new Group(), open = new Group();
    this.add(fist, ball, this.plain, [0.004, 0.066, 0], [0.036, 0.047, 0.043]);
    this.add(fist, ball, this.plain, [0.03, 0.062, 0], [0.018, 0.034, 0.036]);
    this.add(open, ball, this.plain, [0, 0.06, 0], [0.016, 0.05, 0.042]);
    this.add(open, ball, this.plain, [0, 0.125, 0], [0.012, 0.05, 0.036]);
    this.add(open, ball, this.plain, [0.006, 0.07, 0.042], [0.012, 0.036, 0.013], [0.5, 0, 0]);
    this.add(g, ball, this.plain, [0, 0.01, 0], [0.026, 0.034, 0.031]);
    g.add(fist, open); g.fist = fist; g.open = open;
    return g;
  }

  /** Buttocks belong to the thigh as much as to the hips, so they turn halfway with it. */
  makeGlutes() {
    const g = new Group();
    this.glute = new MeshStandardMaterial({ color: '#eceae4', roughness: 0.62 });
    for (const s of [1, -1]) g[s] = this.add(g, new SphereGeometry(1, 32, 24), this.glute, [0, 0, 0], [0.083, 0.102, 0.08]);
    return g;
  }

  makeBell() {
    const g = new Group(), { r, arm } = BELL;
    this.add(g, new SphereGeometry(r, 48, 32), this.iron, [0, -arm, 0]);
    // Handle: a rounded arch in the plane of the grip.
    const points = [];
    for (let i = 0; i <= 40; i++) points.push(archPoint(i / 40));
    this.add(g, sweep(points, 0.0165), this.iron);
    this.band = this.add(g, new TorusGeometry(0.052, 0.0075, 12, 40), new MeshStandardMaterial({ color: '#10102e', roughness: 0.5 }), [0, -arm + r * 0.86, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    return g;
  }

  /** `levels`: { muscle: 0..1 } painted from pale to `hot`, or a function that gives a colour per muscle. */
  paint(levels, hot = '#ff4a1c') {
    const strong = new Color(hot);
    const colorOf = typeof levels === 'function' ? m => { const c = levels(m); return c ? new Color(c) : null; }
      : m => (levels[m] ? this.base.clone().lerp(strong, Math.min(1, 0.18 + 0.82 * levels[m])) : null);
    for (const t of Object.values(this.tubes)) t.paint(this.base, colorOf);
    this.glute.color.copy(colorOf('glutes') ?? this.base);
  }

  look({ skin = '#eceae4', kit = '#10102e', bell = '#ff8bd1', band = '#10102e', shine = 0.35 } = {}) {
    this.base.set(skin); this.plain.color.set(skin); this.kit.color.set(kit); this.iron.color.set(bell); this.iron.metalness = shine; this.band.material.color.set(band);
  }

  update(j) {
    const q = new Quaternion(), spine = [
      [0, j.pelvis.p.clone().add(v(0, -0.07, 0).applyQuaternion(j.pelvis.q)), j.pelvis.q],
      [0.26, j.belly.p, j.belly.q.clone().slerp(j.pelvis.q, 0.5)],
      [0.5, j.chest.p, j.chest.q.clone().slerp(j.belly.q, 0.5)],
      [0.86, j.chest.p.clone().add(v(0, BODY.chest - 0.01, 0).applyQuaternion(j.chest.q)), j.chest.q],
      [1, j.neck.p.clone().add(v(0, 0.01, 0).applyQuaternion(j.neck.q)), j.neck.q],
    ];
    this.tubes.trunk.follow(s => {
      let i = 1;
      while (i < spine.length - 1 && spine[i][0] < s) i++;
      const [a, b] = [spine[i - 1], spine[i]], t = (s - a[0]) / (b[0] - a[0]);
      q.copy(a[2]).slerp(b[2], t);
      return { p: a[1].clone().lerp(b[1], t), x: v(1, 0, 0).applyQuaternion(q), z: v(0, 0, 1).applyQuaternion(q) };
    });
    for (const side of ['R', 'L']) {
      const s = side === 'L' ? -1 : 1, flip = ring => u => { const r = ring(u); return { ...r, z: r.z.clone().multiplyScalar(outward(r.z, j, side)) }; };
      this.tubes[`leg${side}`].follow(flip(limb(j[`leg${side}`], 0.05)));
      this.tubes[`arm${side}`].follow(flip(limb(j[`arm${side}`], 0.045)));
      const foot = this.parts[`foot${side}`], hand = this.parts[`hand${side}`], leg = j[`leg${side}`];
      foot.position.copy(j[`foot${side}`].p); foot.quaternion.copy(j[`foot${side}`].q);
      foot.toe.rotation.z = (j[`foot${side}`].toe * Math.PI) / 180;
      hand.position.copy(j[`hand${side}`].p); hand.quaternion.copy(j[`hand${side}`].q);
      hand.fist.visible = j[`hand${side}`].open < 0.5; hand.open.visible = !hand.fist.visible;
      const thigh = leg.b.clone().sub(leg.a).normalize(), down = v(0, -1, 0).applyQuaternion(j.pelvis.q);
      const back = v(-1, 0, 0).applyQuaternion(j.pelvis.q), mid = down.clone().lerp(thigh, 0.38).normalize();
      back.addScaledVector(mid, -back.dot(mid)).normalize();
      const glute = this.parts.glutes[s], x = back.clone().negate(), y = mid.clone().negate();
      glute.position.copy(j.pelvis.p).add(v(0, 0, 0.068 * s).applyQuaternion(j.pelvis.q)).addScaledVector(back, 0.043).addScaledVector(mid, 0.03);
      glute.quaternion.setFromRotationMatrix(glute.matrix.makeBasis(x, y, v().crossVectors(x, y)));
    }
    this.parts.head.position.copy(j.head.p); this.parts.head.quaternion.copy(j.head.q);
    this.bell.visible = !!j.bell;
    if (j.bell) { this.bell.position.copy(j.bell.p); this.bell.quaternion.copy(j.bell.q); }
  }
}

/** Tubes are drawn from the front around the outside. Their winding must match the side they are on. */
const outward = (z, j, side) => (z.dot(v(0, 0, side === 'L' ? -1 : 1).applyQuaternion(j.pelvis.q)) < 0 ? -1 : 1);

function skull() { // an egg with a chin
  const g = new SphereGeometry(1, 48, 36), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], low = Math.max(0, -y);
    p.setXYZ(i, x * 0.094 * (1 - 0.3 * low * low) + 0.022 * low, y * 0.122 + 0.002, z * 0.078 * (1 - 0.38 * low * low));
  }
  g.computeVertexNormals();
  return g;
}
function archPoint(t) { // half a rounded rectangle from horn to horn
  const w = 0.064, low = -BELL.arm + BELL.r * 0.72, a = Math.PI * (1 - t), n = 0.55;
  const x = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** n * w, y = Math.sin(a) ** n;
  return v(0, low + (0 - low) * y, x * (1 - 0.12 * (1 - y)));
}
function sweep(points, r) {
  const sides = 14, pos = [], index = [];
  points.forEach((p, i) => {
    const t = points[Math.min(points.length - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize(), x = v(1, 0, 0), y = v().crossVectors(t, x);
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2, o = p.clone().addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r);
      pos.push(o.x, o.y, o.z);
      if (i < points.length - 1) { const n = i * sides + k, m = i * sides + ((k + 1) % sides); index.push(n, m, n + sides, m, m + sides, n + sides); }
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}

