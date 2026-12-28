// Everyone and everything on the stage, drawn as plain shapes (light.js lights them).
// Units: the caller scales the canvas, 0,0 is the ground under the thing, up is negative y.
(() => {
  const F = window.FYR = window.FYR || {};
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const noise = x => { const i = Math.floor(x), f = x - i; return lerp(hash(i), hash(i + 1), f * f * (3 - 2 * f)); };
  const sway = (t, s = 0) => noise(t + s * 17.3) * 2 - 1;
  F.math = { TAU, clamp, lerp, smooth, hash, noise, sway };

  /* ------------------------------------------------------------- shape tools */

  const curve = (c, p, k = 1) => { // closed, soft, through every point
    const n = p.length / 2, X = i => p[((i + n) % n) * 2], Y = i => p[((i + n) % n) * 2 + 1];
    c.moveTo(X(0), Y(0));
    for (let i = 0; i < n; i++) c.bezierCurveTo(X(i) + (X(i + 1) - X(i - 1)) / 6 * k, Y(i) + (Y(i + 1) - Y(i - 1)) / 6 * k, X(i + 1) - (X(i + 2) - X(i)) / 6 * k, Y(i + 1) - (Y(i + 2) - Y(i)) / 6 * k, X(i + 1), Y(i + 1));
    c.closePath();
  };
  const blob = (c, p, k = 1) => { c.beginPath(); curve(c, p, k); c.fill(); };
  const poly = (c, p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
  const disc = (c, x, y, r, s = 1) => { c.beginPath(); c.ellipse(x, y, r, r * s, 0, 0, TAU); c.fill(); };
  const along = (p, u) => { // point and width on a soft line [x, y, width, ...]
    const n = p.length / 3, f = clamp(u) * (n - 1), i = Math.min(n - 2, Math.floor(f)), t = f - i;
    const g = (j, k) => p[clamp(j, 0, n - 1) * 3 + k];
    return [0, 1, 2].map(k => { const a = g(i - 1, k), b = g(i, k), d = g(i + 1, k), e = g(i + 2, k); return .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); });
  };
  const tube = (c, p, seg = 5) => { // a limb, a neck, a trunk
    const n = (p.length / 3 - 1) * seg, L = [], R = [];
    let first, last;
    for (let i = 0; i <= n; i++) {
      const a = along(p, i / n), b = along(p, (i + .02) / n), z = along(p, (i - .02) / n), d = Math.hypot(b[0] - z[0], b[1] - z[1]) || 1;
      const nx = -(b[1] - z[1]) / d, ny = (b[0] - z[0]) / d, w = Math.max(a[2], 0);
      L.push(a[0] + nx * w, a[1] + ny * w); R.unshift(a[0] - nx * w, a[1] - ny * w);
      if (!i) first = a; last = a;
    }
    poly(c, L.concat(R));
    if (first[2] > .002) disc(c, first[0], first[1], first[2]); if (last[2] > .002) disc(c, last[0], last[1], last[2]);
  };
  const line = (c, w, ...p) => { c.lineWidth = w; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  const at = (c, x, y, a, fn) => { c.save(); c.translate(x, y); c.rotate(a); fn(); c.restore(); };
  const hole = (c, fn) => { c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = c.strokeStyle = c.canvas.cut || '#000'; fn(); c.restore(); };
  const joint = (ax, ay, bx, by, l1, l2, dir) => {
    const dx = bx - ax, dy = by - ay, d = clamp(Math.hypot(dx, dy), .001, l1 + l2 - .001);
    const a = Math.atan2(dy, dx) + dir * Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    return [ax + Math.cos(a) * l1, ay + Math.sin(a) * l1];
  };
  const glow = (g, x, y, r, col, a = 1) => {
    const k = g.createRadialGradient(x, y, 0, x, y, r);
    k.addColorStop(0, `rgba(${col},${a})`); k.addColorStop(.25, `rgba(${col},${a * .38})`); k.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  F.shape = { curve, blob, poly, disc, tube, line, at, hole, glow, along };

  /* ----------------------------------------------------------- the traveller */

  const stepAt = (p, a, lift) => { // a foot is planted for 60% of the stride, then swings
    p = ((p % 1) + 1) % 1;
    if (p < .6) return [lerp(a, -a, p / .6), 0];
    const q = (p - .6) / .4; return [lerp(-a, a, q * q * (3 - 2 * q)), -Math.sin(q * Math.PI) * lift];
  };

  // fat: how thick the clothes are. hands: front and rear hand from the shoulder.
  const KIT = [
    { lean: .22, fat: .92, head: [.012, .010], front: [.17, -.05], rear: [-.05, .27], swing: 1 },
    { lean: .14, fat: 1.34, head: [.014, .004], front: [.23, .05], rear: [.02, .17] },
    { lean: .06, fat: .96, head: [.006, 0], front: [.19, .10], rear: [-.05, .28], swing: 1 },
    { lean: .10, fat: 1.0, head: [.012, .002], front: [.165, .13], rear: [.215, -.015] },
    { lean: .10, fat: 1.16, head: [.012, .004], front: [.245, .055], rear: [.06, .115] },
    { lean: .05, fat: 1.14, head: [.006, .002], front: [.255, .045], rear: [-.06, .27], swing: .6 },
    { lean: .12, fat: 1.24, head: [.018, .008], front: [.235, .075], rear: [.055, .125] },
    { lean: .08, fat: 1.74, head: [.004, -.012], front: [.25, .10], rear: [.05, .15] },
  ];

  F.man = (c, kit, o) => {
    const K = KIT[kit], { t = 0, phase = 0, gait = 0, float = 0, id = 0 } = o, f = K.fat, wind = o.wind ?? 1;
    const br = Math.sin(t * 1.5 + id * 2) * .004 * (1 - gait);
    const a = .155, w1 = stepAt(phase, a, .085), w2 = stepAt(phase + .5, a, .085);
    let f1 = [lerp(.115, w1[0], gait), w1[1] * gait], f2 = [lerp(-.10, w2[0], gait), w2[1] * gait];
    const hip = [0, -(.505 - .012 * gait + Math.cos(phase * TAU * 2) * .011 * gait)];
    if (float) { const s = Math.sin(t * .7 + id) * .03; f1 = [lerp(f1[0], .10 + s, float), lerp(f1[1], -.10, float)]; f2 = [lerp(f2[0], -.17 - s, float), lerp(f2[1], -.06, float)]; }
    const lean = K.lean + gait * .05, sn = Math.sin(lean), cs = Math.cos(lean);
    const P = (u, v) => [hip[0] + sn * u + cs * v, hip[1] - cs * u + sn * v];
    const sh = P(.295 + br, .0), nk = P(.345 + br, .012), hx = nk[0] + K.head[0] + .008, hy = nk[1] - .062 + K.head[1];

    // legs
    for (const [x, y, s] of [[f1[0], f1[1], .012], [f2[0], f2[1], -.012]]) {
      const kn = joint(hip[0] + s, hip[1], x, y - .045, .245, .232, -1), ax = x, ay = y - .045;
      const cx = lerp(kn[0], ax, .32), cy = lerp(kn[1], ay, .32), g = lerp(1, f, .75);
      tube(c, [hip[0] + s, hip[1] - .02, .066 * g, lerp(hip[0], kn[0], .5) + .006, lerp(hip[1], kn[1], .5), .058 * g, kn[0], kn[1], .040 * g, cx - .010, cy, .041 * g, ax, ay, .024 * lerp(1, g, .8)]);
      const b = kit > 4 ? 1.25 : kit === 1 ? 1.35 : 1, tip = float ? .03 : Math.max(0, -y) * .5;
      at(c, ax, ay, tip * 5, () => blob(c, [-.036 * b, .0, -.040 * b, .034, -.026 * b, .045, .05, .045, .088 * lerp(1, b, .4), .042, .086 * lerp(1, b, .4), .024, .042, .006 - .008 * b, .018 * b, -.022]));
    }
    // body
    const w = f * .5 + .5;
    blob(c, [...P(-.035, -.070 * w), ...P(.07, -.064 * w), ...P(.19, -.078 * f), ...P(.29, -.068 * f), ...P(.345, -.026), ...P(.34, .03), ...P(.285, .064 * f), ...P(.18, .078 * f), ...P(.06, .062 * w), ...P(-.035, .070 * w)]);
    tube(c, [...P(.30, .0), .042, ...nk, .034, hx - .004, hy + .02, .036], 3);
    blob(c, [hx - .052, hy - .014, hx - .040, hy - .056, hx + .004, hy - .070, hx + .042, hy - .050, hx + .052, hy - .014, hx + .062, hy + .004, hx + .052, hy + .014, hx + .046, hy + .040, hx + .022, hy + .054, hx - .020, hy + .040, hx - .046, hy + .022]);

    // arms
    const sw = Math.sin(phase * TAU) * .15 * gait * (K.swing || 0), bob = Math.sin(phase * TAU * 2) * .008 * gait;
    const hf = [sh[0] + K.front[0] + (K.swing ? -sw * .25 : 0), sh[1] + K.front[1] + bob + br], hr = [sh[0] + K.rear[0] + sw, sh[1] + K.rear[1] + bob - Math.abs(sw) * .12];
    const arm = (h, d) => { const s = [sh[0] + d, sh[1] + .012], e = joint(s[0], s[1], h[0], h[1], .158, .150, 1); tube(c, [...s, .043 * f, lerp(s[0], e[0], .5), lerp(s[1], e[1], .5), .035 * f, ...e, .029 * f, lerp(e[0], h[0], .45), lerp(e[1], h[1], .45), .028 * f, ...h, .019 * lerp(1, f, .6)], 4); disc(c, h[0] + .006, h[1], .026 * lerp(1, f, .35)); return e; };
    arm(hr, -.012); arm(hf, .006);

    const W = i => sway(t * 1.3, i + id) * .022 * wind + gait * .035;
    const hem = (len, back, front, tears = 0) => { // cloth from the waist down, blown back
      const y = hip[1] + len, x0 = Math.min(f1[0], f2[0], -.06) * clamp(len * 2.2) - back - W(1), x1 = Math.max(f1[0], f2[0], .06) * clamp(len * 2.2) + front;
      const p = [...P(.05, -.070 * f), ...P(.05, .070 * f), lerp(hip[0] + .07, x1, .7), lerp(hip[1], y, .55), x1, y - .012];
      const n = 7; for (let i = 1; i < n; i++) p.push(lerp(x1, x0, i / n), y + (tears ? (i % 2 ? tears : -tears * .7) : Math.sin(i * 1.7) * .006));
      p.push(x0, y - .008, lerp(hip[0] - .075, x0, .6), lerp(hip[1], y, .5)); poly(c, p);
    };
    const cape = (len, spread, tears = 0) => { // from the shoulders
      const s0 = P(.345, .03), s1 = P(.335, -.05), y = sh[1] + len, bx = sh[0] - .10 - spread - W(2) * 2;
      const p = [...s0, ...s1, sh[0] - .085, sh[1] + .10, lerp(sh[0] - .1, bx, .6), sh[1] + len * .6, bx, y - .01];
      for (let i = 1; i < 6; i++) p.push(lerp(bx, hip[0] + .02, i / 6), y + (tears ? (i % 2 ? tears : -tears * .6) : W(3 + i) * .25)); p.push(hip[0] + .035, y - .02, sh[0] + .05, sh[1] + .14); poly(c, p);
    };

    if (kit === 0) { // a hide round the hips, wild hair, a stone in the fist
      hem(.17, .012, .012, .016);
      for (let i = 0; i < 15; i++) { const q = lerp(-2.9, .2, i / 14) - .35, l = .050 + hash(i + 3) * .035 + (i < 6 ? .025 : 0); at(c, hx - .012, hy - .018, q, () => poly(c, [.02, -.022, .055 + l, W(i) * .4, .02, .022])); }
      blob(c, [hx + .02, hy + .03, hx + .055, hy + .035, hx + .045, hy + .078, hx + .015, hy + .088, hx - .01, hy + .05]);
      at(c, hf[0] + .022, hf[1] - .018, -.4, () => poly(c, [-.040, .012, -.030, -.034, .006, -.056, .044, -.040, .056, .002, .032, .034, -.012, .040]));
    }
    if (kit === 1) { // furs, a spear, a bow on the back
      hem(.25, .03, .03, .012);
      blob(c, [...P(-.02, -.095), ...P(.12, -.105), ...P(.27, -.11), ...P(.35, -.07), ...P(.36, .05), ...P(.26, .10), ...P(.10, .095), ...P(-.02, .09)]);
      blob(c, [hx + .036, hy - .062, hx - .01, hy - .092, hx - .062, hy - .066, hx - .084, hy, hx - .078, hy + .07, hx - .01, hy + .092, hx + .046, hy + .066, hx + .03, hy + .02]);
      for (let i = 0; i < 18; i++) { const q = lerp(-2.0, 2.3, i / 17); at(c, hx + .002, hy + .002, q - .5, () => poly(c, [.045, -.012, .090 + hash(i) * .014, .003, .045, .012])); }
      for (let i = 0; i < 10; i++) { const s = P(.33 - i * .036, -.10); at(c, s[0], s[1], Math.PI - .6 + hash(i) * .5, () => poly(c, [0, -.014, .034, 0, 0, .014])); }
      const r = Math.atan2(hf[1] - hr[1], hf[0] - hr[0]);
      at(c, hf[0], hf[1], r, () => { c.lineWidth = .015; c.beginPath(); c.moveTo(-.62, .008); c.lineTo(.56, 0); c.stroke(); poly(c, [.54, -.017, .60, -.026, .72, 0, .60, .026, .54, .017]); poly(c, [.50, -.013, .555, -.015, .555, .015, .50, .013]); });
      const b = P(.16, -.115); at(c, b[0], b[1], lean + .24, () => { c.lineWidth = .013; c.beginPath(); c.moveTo(.0, -.36); c.quadraticCurveTo(-.13, -.17, -.075, 0); c.quadraticCurveTo(-.13, .17, .0, .33); c.stroke(); line(c, .004, 0, -.36, 0, .33); });
    }
    if (kit === 2) { // linen kilt, head cloth, the curved bronze sword
      hem(.20, .012, .034); poly(c, [...P(.0, .05), hip[0] + .15, hip[1] + .20, hip[0] + .05, hip[1] + .215]);
      blob(c, [hx + .036, hy - .056, hx - .006, hy - .080, hx - .056, hy - .058, hx - .082, hy + .0, hx - .092, hy + .078, hx - .04, hy + .092, hx - .012, hy + .04, hx + .004, hy - .008], .7);
      poly(c, [hx + .008, hy + .02, hx + .034, hy + .115, hx - .012, hy + .125, hx - .036, hy + .03]); line(c, .010, hx + .040, hy - .054, hx + .060, hy - .088, hx + .052, hy - .10);
      at(c, hf[0] + .004, hf[1], .42, () => { line(c, .018, 0, .055, 0, -.115); c.beginPath(); c.moveTo(-.010, -.11); c.bezierCurveTo(-.012, -.17, .070, -.20, .092, -.29); c.bezierCurveTo(.108, -.36, .06, -.42, .0, -.44); c.bezierCurveTo(.045, -.40, .058, -.35, .045, -.30); c.bezierCurveTo(.022, -.235, -.035, -.20, .010, -.11); c.fill(); });
    }
    if (kit === 3) { // legionary: crest, tall shield, short sword
      hem(.155, .014, .016, .010); cape(.40, .03);
      blob(c, [hx + .046, hy - .036, hx + .020, hy - .078, hx - .030, hy - .078, hx - .062, hy - .034, hx - .066, hy + .024, hx - .10, hy + .052, hx - .05, hy + .048, hx - .018, hy + .020, hx + .020, hy + .012, hx + .024, hy + .054, hx + .044, hy + .056, hx + .046, hy + .0], .8);
      const cr = []; for (let i = 0; i <= 12; i++) { const q = lerp(-.42, -2.95, i / 12), l = .128 + (i % 2) * .009 + Math.sin(i / 12 * 3) * .012; cr.push(hx - .008 + Math.cos(q) * l, hy - .018 + Math.sin(q) * l); } for (let i = 12; i >= 0; i--) { const q = lerp(-.55, -2.8, i / 12); cr.push(hx - .008 + Math.cos(q) * .072, hy - .016 + Math.sin(q) * .072); } poly(c, cr);
      at(c, hf[0] + .035, hf[1] + .06, .03, () => { c.beginPath(); c.moveTo(-.022, -.29); c.quadraticCurveTo(.052, -.27, .058, 0); c.quadraticCurveTo(.052, .27, -.022, .29); c.quadraticCurveTo(.012, 0, -.022, -.29); c.fill(); disc(c, .060, 0, .022, 1.5); });
      at(c, hr[0], hr[1], -.16, () => { disc(c, -.048, 0, .018); line(c, .016, -.04, 0, .04, 0); poly(c, [.030, -.034, .046, -.034, .046, .034, .030, .034]); poly(c, [.04, -.019, .24, -.016, .30, 0, .24, .016, .04, .019]); });
    }
    if (kit === 4) { // hooded, a cloak, a crossbow
      hem(.17, .02, .015); cape(.60, .10, .010);
      blob(c, [hx + .054, hy - .040, hx + .026, hy - .084, hx - .030, hy - .098, hx - .090, hy - .060, hx - .130, hy + .008, hx - .088, hy + .034, hx - .080, hy + .092, hx + .006, hy + .096, hx + .046, hy + .062, hx + .026, hy + .024, hx + .030, hy - .012], .9);
      at(c, hf[0] - .02, hf[1] - .006, -.07, () => { poly(c, [-.30, .018, -.27, -.022, -.10, -.016, .17, -.014, .17, .014, -.09, .018, -.20, .046, -.29, .062]); c.lineWidth = .017; c.beginPath(); c.moveTo(.085, -.185); c.quadraticCurveTo(.185, -.10, .165, 0); c.quadraticCurveTo(.175, .085, .055, .15); c.stroke(); line(c, .005, .085, -.185, -.03, -.012, .055, .15); line(c, .009, -.03, -.022, .22, -.022); poly(c, [.20, -.033, .245, -.022, .20, -.011]); c.lineWidth = .010; c.beginPath(); c.ellipse(.20, .002, .030, .024, 0, 0, TAU); c.stroke(); });
      const q = P(.03, -.10); at(c, q[0], q[1], .5, () => { poly(c, [-.03, -.06, .03, -.06, .022, .10, -.022, .10]); for (let i = -1; i < 2; i++) line(c, .008, i * .015, -.05, i * .02, -.105); });
    }
    if (kit === 5) { // long coat, wide hat, a revolver
      hem(.375, .075, .03); poly(c, [...P(.10, -.08), hip[0] - .16 - W(4) * 2.4, hip[1] + .33, hip[0] - .03, hip[1] + .36, ...P(.0, .03)]);
      blob(c, [hx - .118, hy - .038, hx - .062, hy - .052, hx - .052, hy - .112, hx - .020, hy - .128, hx + .006, hy - .118, hx + .034, hy - .126, hx + .048, hy - .056, hx + .124, hy - .030, hx + .128, hy - .022, hx + .050, hy - .030, hx - .05, hy - .026, hx - .108, hy - .024], .72);
      poly(c, [...P(.36, -.05), hx - .10 - W(5) * 2, hy + .092, hx - .13 - W(6) * 2.4, hy + .135, ...P(.30, -.04)]); blob(c, [...P(.38, -.035), ...P(.38, .038), ...P(.33, .06), ...P(.32, -.05)]);
      at(c, hf[0] + .012, hf[1] - .004, -.05, () => { blob(c, [-.018, -.020, .012, -.018, .008, .012, -.012, .062, -.040, .058, -.024, .010], .8); poly(c, [-.022, -.030, .062, -.032, .062, -.002, -.010, .0]); poly(c, [.055, -.030, .196, -.028, .196, -.013, .055, -.010]); poly(c, [.182, -.038, .194, -.038, .194, -.026, .176, -.026]); blob(c, [.006, -.034, .046, -.034, .050, -.016, .046, .004, .006, .004, .002, -.016]); poly(c, [-.030, -.034, -.016, -.048, -.010, -.028]); });
    }
    if (kit === 6) { // helmet, night vision, pack, rifle
      blob(c, [...P(.02, -.075), ...P(.03, -.175), ...P(.20, -.195), ...P(.34, -.170), ...P(.36, -.09), ...P(.30, -.05)], .7); const r = P(.385, -.13); at(c, r[0], r[1], lean + Math.PI / 2, () => disc(c, 0, 0, .030, 1.9)); line(c, .005, ...P(.33, -.16), P(.62, -.20)[0], P(.62, -.20)[1]);
      blob(c, [hx + .052, hy - .032, hx + .030, hy - .082, hx - .030, hy - .088, hx - .070, hy - .048, hx - .070, hy + .008, hx - .044, hy + .024, hx - .008, hy + .010, hx + .030, hy - .020], .85); poly(c, [hx + .036, hy - .046, hx + .062, hy - .040, hx + .060, hy - .018, hx + .102, hy - .014, hx + .102, hy + .010, hx + .056, hy + .008, hx + .036, hy - .014]);
      poly(c, [...P(.30, .06), ...P(.29, .115), ...P(.12, .115), ...P(.10, .06)]); const q = P(-.03, .06); poly(c, [q[0] - .01, q[1], q[0] + .05, q[1] + .01, q[0] + .045, q[1] + .10, q[0] - .01, q[1] + .10]);
      at(c, hf[0] - .02, hf[1], .10, () => { poly(c, [-.335, -.022, -.30, -.040, -.19, -.030, -.19, .004, -.30, .042, -.335, .048]); poly(c, [-.20, -.036, .07, -.036, .07, .012, -.20, .010]); poly(c, [-.13, .0, -.095, .0, -.112, .070, -.146, .066]); poly(c, [-.055, .0, -.012, .0, .012, .092, -.030, .100]); poly(c, [.06, -.030, .195, -.027, .195, .006, .06, .010]); poly(c, [.19, -.020, .295, -.020, .295, -.006, .19, -.006]); poly(c, [.275, -.027, .325, -.027, .325, .001, .275, .001]); poly(c, [-.12, -.074, .012, -.074, .026, -.082, .026, -.044, .012, -.050, -.12, -.050]); poly(c, [-.08, -.052, -.05, -.052, -.05, -.030, -.08, -.030]); });
    }
    if (kit === 7) { // pressure suit and rail gun
      blob(c, [hx - .100, hy - .012, hx - .070, hy - .088, hx + .002, hy - .114, hx + .074, hy - .084, hx + .102, hy - .008, hx + .076, hy + .070, hx - .002, hy + .096, hx - .074, hy + .072]);
      blob(c, [...P(-.02, -.12), ...P(.0, -.235), ...P(.16, -.255), ...P(.36, -.235), ...P(.40, -.14), ...P(.34, -.08)], .6); tube(c, [...P(.16, -.22), .014, ...P(.05, -.20), .014, ...P(.02, .0), .014, ...P(.10, .12), .014]);
      poly(c, [...P(.26, .10), ...P(.25, .165), ...P(.13, .165), ...P(.12, .10)]);
      at(c, hf[0] - .02, hf[1] + .008, -.04, () => { poly(c, [-.30, -.040, -.12, -.052, .10, -.052, .10, .026, -.10, .030, -.15, .064, -.30, .046]); poly(c, [.09, -.048, .50, -.040, .50, -.022, .09, -.018]); poly(c, [.09, -.002, .50, -.008, .50, .010, .09, .020]); for (const x of [.17, .27, .37, .46]) poly(c, [x, -.052, x + .026, -.052, x + .026, .022, x, .022]); poly(c, [-.10, -.090, .03, -.090, .03, -.050, -.10, -.050]); poly(c, [-.07, .02, -.03, .02, -.05, .095, -.09, .090]); });
    }
    return { sh, hf, hr, head: [hx, hy] };
  };

  F.manGlow = (g, kit, o, j) => { // the few things on the traveller that shine
    const [hx, hy] = j.head, [x, y] = j.hf;
    if (kit === 6) { glow(g, hx + .100, hy - .002, .10, '120,255,170', .9); g.fillStyle = '#D9FFE6'; g.fillRect(hx + .094, hy - .010, .010, .016); }
    if (kit === 7) {
      const s = .75 + Math.sin(o.t * 5) * .25;
      g.fillStyle = 'rgba(255,205,140,.92)'; blob(g, [hx + .018, hy - .058, hx + .066, hy - .052, hx + .088, hy - .004, hx + .066, hy + .042, hx + .022, hy + .044, hx + .038, hy - .004]); glow(g, hx + .06, hy, .15, '255,190,120', .35);
      g.fillStyle = `rgba(170,225,255,${s})`; g.fillRect(x + .07, y - .010, .41, .012); glow(g, x + .47, y - .004, .12, '120,200,255', s * .7);
    }
  };

  /* ---------------------------------------------------------------- beasts */

  const fur = (c, p, n, len, seed, dir = Math.PI / 2, t = 0) => { // hanging hair along a line of points
    const m = p.length / 2 - 1;
    for (let i = 0; i < n; i++) { const u = (i + hash(seed + i) * .8) / n * m, k = Math.min(m - 1, Math.floor(u)), f = u - k, x = lerp(p[k * 2], p[k * 2 + 2], f), y = lerp(p[k * 2 + 1], p[k * 2 + 3], f), l = len * (.55 + hash(seed + i * 3) * .6); at(c, x, y, dir + (hash(seed + i * 7) - .5) * .5 + sway(t * .8, i * .13) * .10, () => poly(c, [-.03, -len * .16, l, 0, -.03, len * .16])); }
  };

  const BEAST = {
    cat(c, { t }) { // stalking along its rock, head lower than the shoulders
      const b = Math.sin(t * 1.3) * .008, w = sway(t * .55) * .20;
      tube(c, [.80, -.70, .062, 1.02, -.62, .046, 1.20, -.36, .038, 1.42, -.20 - w * .2, .036, 1.62, -.34 - w * .6, .038, 1.66 + w * .2, -.54 - w, .044]);
      const leg = (x, y, r, kx, ky, ax, ay, fx) => { tube(c, [x, y, r, kx, ky, r * .56, ax, ay, r * .36, fx, -.045, r * .34]); blob(c, [fx + .045, -.07, fx - .03, -.085, fx - .115, -.045, fx - .125, 0, fx + .05, 0], .8); };
      leg(-.30, -.58, .150, -.16, -.34, -.10, -.18, -.16); leg(.60, -.58, .190, .44, -.32, .62, -.20, .50);
      blob(c, [-.66, -.64, -.52, -.80, -.36, -.885 - b, -.20, -.80 - b, .02, -.70, .30, -.70, .56, -.785, .76, -.74, .88, -.60, .84, -.44, .62, -.38, .34, -.44, .06, -.39 + b, -.22, -.34 + b, -.44, -.36, -.60, -.46]);
      leg(-.44, -.58, .165, -.54, -.32, -.44, -.17, -.60); leg(.72, -.58, .215, .58, -.32, .80, -.21, .72);
      tube(c, [-.36, -.66, .200, -.60, -.655, .165, -.80, -.640, .140], 5);
      blob(c, [-.72, -.790, -.84, -.800, -.945, -.765, -1.015, -.700, -1.085, -.655, -1.105, -.600, -1.085, -.545, -1.010, -.520, -.94, -.475, -.84, -.480, -.74, -.52, -.68, -.64], .95);
      blob(c, [-.80, -.775, -.800, -.850, -.758, -.880, -.710, -.850, -.700, -.760], .95); blob(c, [-.895, -.770, -.900, -.838, -.862, -.862, -.825, -.832, -.820, -.770], .95);
      fur(c, [-.80, -.50, -.62, -.46, -.46, -.38], 14, .085, 4, 1.9, t); fur(c, [-.66, -.66, -.52, -.80, -.36, -.88], 12, .055, 14, -.7, t);
      for (const [y, l] of [[-.580, .15], [-.565, .13]]) line(c, .004, -1.05, y, -1.05 - l, y + .04 + sway(t, y) * .01);
    },
    mammoth(c, { t, walk = 0 }) {
      const s = sway(t * .4) * .10, b = Math.sin(t * .9) * .008, L = i => Math.sin(walk * TAU + i * 1.6) * .10 * (walk ? 1 : 0);
      const leg = (x, y, w, i) => { const d = L(i); tube(c, [x, y, w * 1.25, x + d * .4, y * .52, w, x + d, -.09, w * .86, x + d, -.035, w * .98]); };
      leg(-.12, -.62, .115, 0); leg(.42, -.56, .115, 2);
      blob(c, [-.86, -1.40, -.70, -1.50 - b, -.54, -1.42, -.42, -1.30, -.26, -1.42, -.08, -1.50 - b, .16, -1.40, .42, -1.20, .64, -1.02, .80, -.78, .82, -.52, .62, -.42, .30, -.44, .0, -.40, -.30, -.46, -.56, -.60, -.74, -.68, -.90, -.72, -1.00, -.92, -.99, -1.18]);
      leg(-.36, -.66, .130, 1); leg(.64, -.62, .130, 3);
      tube(c, [-.92, -.92, .150, -1.06, -.66, .110, -1.10 - s * .3, -.42, .082, -1.06 - s, -.20, .062, -.92 - s * 1.2, -.12, .048, -.84 - s, -.20, .034]);
      tube(c, [-.86, -.72, .050, -1.06, -.42, .056, -1.36, -.28, .052, -1.66, -.40, .040, -1.78, -.68, .026, -1.66, -.92, .008]); tube(c, [-.80, -.70, .046, -.96, -.36, .052, -1.22, -.18, .048, -1.52, -.24, .038, -1.68, -.48, .024, -1.62, -.70, .008]);
      blob(c, [-.60, -1.18, -.50, -1.10, -.50, -.92, -.60, -.84, -.68, -.98], .9);
      tube(c, [.79, -.80, .030, .90, -.62, .022, .90 + s * .4, -.42, .016]);
      fur(c, [-.92, -.78, -.72, -.69, -.54, -.60, -.30, -.47, -.05, -.42, .30, -.44, .62, -.44, .80, -.56], 70, .20, 9, Math.PI / 2, t); fur(c, [-.88, -1.42, -.72, -1.52, -.58, -1.44], 14, .10, 30, -1.9, t); fur(c, [-.22, -1.44, -.06, -1.52, .14, -1.42, .44, -1.18, .70, -.96, .82, -.74], 34, .085, 44, -.35, t);
      fur(c, [-.46, -.36, -.26, -.36], 10, .16, 60, Math.PI / 2, t); fur(c, [.52, -.34, .74, -.34], 10, .16, 70, Math.PI / 2, t);
    },
    snake(c, { t }) { // up out of the sand, hood open
      const s = sway(t * .5) * .06, y = Math.sin(t * .9) * .012;
      tube(c, [.36, .06, .15, .52, -.16, .150, .76, -.20, .145, .94, .06, .140], 8); tube(c, [1.10, .06, .115, 1.24, -.10, .110, 1.42, -.12, .100, 1.56, .06, .090], 8); tube(c, [1.72, .05, .060, 1.84, -.04, .045, 1.98, -.03, .026, 2.10, -.10, .004], 8);
      tube(c, [.06, .06, .205, .10, -.20, .185, .20, -.42, .158, .16, -.66, .140, .02 + s * .5, -.90, .130, -.06 + s, -1.12, .120], 8);
      blob(c, [-.10 + s, -1.50 + y, -.22 + s, -1.44, -.33 + s, -1.28, -.35 + s, -1.08, -.24 + s, -.88, -.06 + s * .7, -.70, .12 + s * .6, -.74, .24 + s * .8, -.94, .28 + s, -1.16, .20 + s, -1.36, .06 + s, -1.49 + y]);
      blob(c, [.02 + s, -1.46 + y, .03 + s, -1.60 + y, -.06 + s, -1.685 + y, -.20 + s, -1.700 + y, -.34 + s, -1.650 + y, -.46 + s, -1.600 + y, -.480 + s, -1.565 + y, -.36 + s, -1.555 + y, -.22 + s, -1.530 + y, -.20 + s, -1.480 + y]);
      blob(c, [-.12 + s, -1.50 + y, -.24 + s, -1.485 + y, -.35 + s, -1.430 + y, -.415 + s, -1.385 + y, -.38 + s, -1.365 + y, -.24 + s, -1.395 + y, -.10 + s, -1.42 + y]);
      for (const x of [-.415, -.375]) poly(c, [x + s - .012, -1.572 + y, x + s + .016, -1.570 + y, x + s + .006, -1.480 + y]);
      const k = Math.max(0, Math.sin(t * 2.2)) * .10; line(c, .012, -.28 + s, -1.47 + y, -.44 + s - k, -1.475 + y); line(c, .008, -.44 + s - k, -1.475 + y, -.52 + s - k * 1.5, -1.505 + y); line(c, .008, -.44 + s - k, -1.475 + y, -.52 + s - k * 1.5, -1.450 + y);
    },
    cerberus(c, { t }) { // three heads, one body
      const b = Math.sin(t * 1.4) * .012;
      const leg = (x, y, w, kx, ky, ax, ay, fx) => { tube(c, [x, y, w * 1.35, kx, ky, w, ax, ay, w * .62, fx, -.05, w * .56]); blob(c, [fx + .07, -.06, fx - .03, -.10, fx - .13, -.05, fx - .15, 0, fx + .08, 0], .8); for (const i of [0, 1, 2]) poly(c, [fx - .10 - i * .022, -.02, fx - .19 - i * .012, .004, fx - .10 - i * .022, .006]); };
      leg(-.22, -.62, .115, -.16, -.36, -.20, -.20, -.24); leg(.52, -.62, .130, .40, -.38, .64, -.22, .54);
      tube(c, [.70, -.82, .070, .96, -.92, .050, 1.12, -.76, .040, 1.30, -.80 + sway(t * .6) * .08, .034, 1.40, -.98 + sway(t * .6) * .1, .030]); blob(c, [1.36, -.94, 1.42, -1.04, 1.36, -1.13, 1.26, -1.12, 1.22, -1.06, 1.32, -1.03]);
      blob(c, [-.62, -.98, -.40, -1.10 - b, -.14, -1.06 - b, .14, -.94, .42, -.94, .66, -.88, .78, -.66, .64, -.46, .34, -.50, .06, -.42 + b, -.24, -.38, -.50, -.48, -.66, -.70]);
      leg(-.42, -.64, .130, -.50, -.36, -.42, -.20, -.50); leg(.64, -.66, .150, .52, -.40, .78, -.24, .70);
      const head = (x, y, a, s, jaw, seed) => at(c, x, y, a + sway(t * .7, seed) * .06, () => {
        c.scale(s * .86, s * 1.08); jaw += Math.max(0, sway(t * .9, seed + 5)) * .10;
        blob(c, [.16, -.16, .04, -.215, -.10, -.200, -.18, -.140, -.32, -.115, -.46, -.095, -.505, -.050, -.48, -.010, -.32, .0, -.16, .015, .0, .09, .16, .12], .9);
        at(c, -.06, .035, -jaw, () => { blob(c, [.12, -.03, -.08, .0, -.26, .012, -.38, .018, -.405, .048, -.35, .078, -.18, .086, .0, .085, .12, .06], .9); for (let i = 0; i < 6; i++) poly(c, [-.12 - i * .042, .015, -.142 - i * .042, i === 5 ? -.075 : -.036, -.160 - i * .042, .016]); });
        for (let i = 0; i < 7; i++) poly(c, [-.16 - i * .044, -.012, -.182 - i * .044, i === 5 ? .085 : .036, -.200 - i * .044, -.012]);
        poly(c, [.02, -.19, .10, -.36, .15, -.17]); poly(c, [-.06, -.19, -.01, -.33, .05, -.18]);
      });
      tube(c, [-.38, -.92, .20, -.52, -1.14, .155, -.62, -1.34, .135]); tube(c, [-.46, -.84, .22, -.72, -.96, .165, -.92, -1.02, .140]); tube(c, [-.46, -.70, .20, -.72, -.66, .145, -.92, -.56, .125]);
      head(-.62, -1.40, .16, 1.02, .34, 1); head(-.96, -1.04, .02, 1.14, .46, 2); head(-.94, -.52, -.16, 1.0, .26, 3);
      fur(c, [-.50, -1.40, -.34, -1.16, -.10, -1.06, .16, -.94, .46, -.94, .70, -.84], 44, .13, 5, -.75, t); fur(c, [-.74, -1.10, -.60, -1.02], 7, .12, 25, -.9, t);
    },
    dragon(c, { t }) { // on the highest tower, wings open
      const f = Math.sin(t * .8) * .10, wing = d => {
        const X = x => x * d, a = [X(.10), -.62], e = [X(.52), -1.02 - f], w = [X(.80), -1.42 - f * 1.4], tips = [[1.62, -1.20 - f * 1.8], [1.56, -.72 - f * 1.3], [1.24, -.34 - f * .8], [.78, -.16 - f * .3]].map(p => [X(p[0]), p[1]]);
        tube(c, [...a, .060, ...e, .045, ...w, .030]); for (const p of tips) tube(c, [...w, .024, lerp(w[0], p[0], .55) + X(.05), lerp(w[1], p[1], .5) - .05, .016, ...p, .004]);
        c.beginPath(); c.moveTo(...a); c.lineTo(...e); c.lineTo(...w); let q = w; for (const p of tips) { if (q === w) c.quadraticCurveTo(lerp(w[0], p[0], .6), Math.min(w[1], p[1]) - .02, ...p); else c.quadraticCurveTo(lerp(q[0], p[0], .5) - X(.20), lerp(q[1], p[1], .5) - .10, ...p); q = p; } c.quadraticCurveTo(X(.46), -.40, X(.10), -.20); c.closePath(); c.fill(); poly(c, [w[0] - .02, w[1], w[0] + X(.02), w[1] - .11, w[0] + .02, w[1]]);
      };
      wing(1); wing(-.86);
      tube(c, [.10, -.16, .150, .34, -.02, .105, .50, .24, .075, .42, .52, .055, .56, .78, .036, .74, .86, .014], 7); poly(c, [.70, .80, .84, .84, .74, .94]);
      tube(c, [.10, -.12, .19, .02, -.40, .200, -.08, -.62, .140, -.10, -.86, .095, -.24, -1.08, .080, -.42, -1.14, .070], 7);
      tube(c, [.16, -.22, .12, .02, -.06, .07, .12, .02, .045, -.02, .05, .035]); tube(c, [-.06, -.50, .07, -.24, -.34, .045, -.20, -.18, .03, -.30, -.12, .022]);
      const j = .28 + Math.max(0, sway(t * .5)) * .3;
      at(c, -.44, -1.15, -.12, () => { blob(c, [.10, -.08, -.02, -.115, -.12, -.085, -.26, -.066, -.38, -.058, -.40, -.015, -.24, .0, -.08, .015, .06, .06]); at(c, -.02, .025, -j, () => { blob(c, [.06, -.02, -.12, .0, -.30, .010, -.33, .035, -.20, .052, .0, .05]); for (let i = 0; i < 4; i++) poly(c, [-.12 - i * .05, .008, -.14 - i * .05, -.036, -.16 - i * .05, .010]); }); for (let i = 0; i < 5; i++) poly(c, [-.14 - i * .05, -.012, -.16 - i * .05, .034, -.18 - i * .05, -.012]); tube(c, [.02, -.09, .026, .16, -.17, .018, .30, -.16, .003]); tube(c, [.05, -.05, .020, .18, -.09, .013, .28, -.06, .003]); });
      for (let i = 0; i < 13; i++) { const p = along([.18, -.24, 0, .16, -.46, 0, .06, -.70, 0, .0, -.90, 0, -.16, -1.12, 0, -.34, -1.20, 0], i / 12); at(c, p[0], p[1], -.35 - i * .06, () => poly(c, [-.02, -.035, .085 - i * .003, -.02, -.02, .03])); }
    },
    worm(c, { t }) { // the mother worm, out of the ground and over
      const s = sway(t * .45) * .05, P = [.62, .10, .235, .60, -.32, .230, .46, -.80, .220, .10, -1.12 + s, .205, -.34, -1.12 + s, .190, -.66, -.86 + s, .175];
      tube(c, P, 9);
      for (let i = 0; i < 30; i++) { const u = i / 30, a = along(P, u), b = along(P, u + .01), r = Math.atan2(b[1] - a[1], b[0] - a[0]), w = a[2]; at(c, a[0], a[1], r, () => { poly(c, [-.034, -w * .96, .010, -w * 1.10, .030, -w * .96]); poly(c, [-.034, w * .96, .010, w * 1.08, .030, w * .96]); if (i % 3 === 0) poly(c, [-.02, -w, .09, -w * 1.55, .06, -w * .9]); }); }
      const m = along(P, 1), l = along(P, .97), r = Math.atan2(m[1] - l[1], m[0] - l[0]), o = .5 + Math.max(0, sway(t * .7)) * .22;
      at(c, m[0], m[1], r, () => { // two long jaws, crooked teeth along both, small ones down the throat
        for (const d of [-1, 1]) at(c, -.02, d * .055, d * o * 1.05, () => {
          blob(c, [-.16, d * .12, .04, d * .135, .22, d * .085, .37, -d * .005, .40, -d * .055, .33, -d * .030, .20, -d * .005, .04, -d * .020, -.14, -d * .06], .9);
          for (let i = 0; i < 8; i++) { const l = (.105 - i * .007) * (.62 + hash(i * 3 + d) * .55); at(c, .035 + i * .041, -d * .004, -d * (1.72 - i * .05 + hash(i + 4) * .22), () => poly(c, [-.01, -.0155, l, 0, -.01, .0155])); }
        });
        for (let i = 0; i < 5; i++) at(c, .0, (i - 2) * .032, (i - 2) * -.12, () => poly(c, [-.05, -.016, .055 + hash(i) * .035, 0, -.05, .016]));
      });
      tube(c, [1.12, .06, .10, 1.26, -.12, .10, 1.46, -.12, .09, 1.58, .06, .08], 7);
      for (let i = 0; i < 26; i++) { const a = hash(i + 3), x = .62 + (a - .5) * .95; poly(c, [x - .05, .02, x - .02 + hash(i) * .03, -.03 - hash(i + 9) * .10 * (1 - Math.abs(a - .5)), x + .05, .02]); }
    },
    tall(c, { t }) { // it stands between the towers and does not move much
      const s = sway(t * .22) * .035, k = sway(t * .3, 4) * .05;
      tube(c, [-.07, -.98, .055, -.12, -.72, .036, -.09, -.48, .042, -.12, -.22, .027, -.12, .02, .034]); tube(c, [.07, -.98, .055, .12, -.70, .036, .10, -.46, .042, .15, -.22, .027, .16, .02, .034]);
      tube(c, [0, -.96, .075, s * .5, -1.16, .062, s, -1.36, .095, s, -1.48, .085], 6); tube(c, [s - .12, -1.47, .040, s, -1.51, .046, s + .12, -1.47, .040], 5);
      tube(c, [s - .13, -1.47, .044, -.23 + s, -1.20, .028, -.20 + k, -.92, .024, -.25 + k, -.62, .017, -.26 + k, -.52, .010]); tube(c, [s + .13, -1.47, .044, .25 + s, -1.18, .028, .22 - k, -.88, .024, .24 - k, -.60, .017, .23 - k, -.48, .010]);
      for (const [x, y] of [[-.26 + k, -.54], [.23 - k, -.50]]) for (let i = -2; i < 3; i++) tube(c, [x, y, .009, x + i * .016, y + .07, .007, x + i * .026, y + .15, .002], 3);
      tube(c, [s, -1.50, .030, s * 1.3, -1.58, .026], 3); blob(c, [s * 1.4 - .055, -1.66, s * 1.4 - .040, -1.735, s * 1.4 + .012, -1.755, s * 1.4 + .055, -1.72, s * 1.4 + .050, -1.65, s * 1.4 + .015, -1.585, s * 1.4 - .025, -1.590]);
    },
    visitor(c, { t }) { // it came from far away
      const b = Math.sin(t * .4) * .012;
      for (let i = 0; i < 9; i++) { const a = [2.35, 2.75, 3.10, 3.45, 3.85, 4.4, .35, 1.0, 1.65][i], l = [.95, 1.35, 1.10, 1.45, 1.0, .62, .55, .62, .72][i], q = sway(t * .25, i) * .28; const p = []; for (let j = 0; j < 6; j++) { const u = j / 5, r = .34 + u * l, z = a + Math.sin(u * 2.6 + i) * .26 + q * u * u; p.push(Math.cos(z) * r, -Math.sin(z) * r * .92, lerp(.105, .004, Math.pow(u, .7))); } tube(c, p, 7); }
      blob(c, [-.50, .02, -.46, -.26 - b, -.28, -.46, -.02, -.54 - b, .26, -.48, .48, -.28, .56, .0, .46, .28, .22, .46 + b, -.06, .50, -.32, .38, -.46, .20]);
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, r = .47 + noise(i * 1.7) * .06; at(c, Math.cos(a) * r, Math.sin(a) * r * .96, a, () => poly(c, [-.02, -.035, .07 + hash(i) * .08, 0, -.02, .035])); }
    },
  };
  F.beast = BEAST;
  F.beastGlow = {
    cat(g, { t }) { const o = Math.min(1, Math.abs(Math.sin(t * .37)) * 14); for (const [x, y] of [[-1.000, -.655], [-.925, -.668]]) { glow(g, x, y, .13, '255,196,92', .55 * o); g.fillStyle = `rgba(255,236,176,${o})`; at(g, x, y, .5, () => { g.beginPath(); g.ellipse(0, 0, .021, .011 * o, 0, 0, TAU); g.fill(); }); } },
    snake(g, { t }) { const s = sway(t * .5) * .06, y = Math.sin(t * .9) * .012; glow(g, -.20 + s, -1.625 + y, .10, '255,140,70', .8); g.fillStyle = '#FFE0A8'; disc(g, -.20 + s, -1.625 + y, .014, .7); },
    cerberus(g, { t }) { for (const [x, y, a, s, i] of [[-.62, -1.40, .16, 1.02, 1], [-.96, -1.04, .02, 1.14, 2], [-.94, -.52, -.16, 1, 3]]) at(g, x, y, a + sway(t * .7, i) * .06, () => { g.scale(s, s); glow(g, -.135, -.115, .13, '255,84,40', .9); g.fillStyle = '#FFD9A0'; at(g, -.135, -.115, .35, () => { g.beginPath(); g.ellipse(0, 0, .024, .010, 0, 0, TAU); g.fill(); }); glow(g, -.26, .045, .15, '255,90,30', .30); }); },
    dragon(g, { t }) { const j = Math.max(0, sway(t * .5)); at(g, -.44, -1.15, -.12, () => { glow(g, -.10, -.045, .07, '255,190,90', .95); if (j > .12) { const k = smooth(.12, .5, j); for (let i = 0; i < 16; i++) { const u = ((t * 1.5 + i / 16) % 1), x = -.34 - u * 1.25, y = .06 + u * .42 + sway(t * 3, i) * .10 * u; glow(g, x, y, .10 + u * .30, u < .3 ? '255,226,150' : u < .6 ? '255,150,50' : '220,70,24', k * (1 - u) * .62); } } }); },
    worm(g) { glow(g, -.72, -.76, .26, '255,120,40', .22); },
    tall(g, { t }) { const s = sway(t * .22) * .035 * 1.4, o = .5 + .5 * noise(t * .8); for (const x of [-.014, .022]) { glow(g, x + s, -1.690, .05, '214,240,226', .8 * o); g.fillStyle = `rgba(240,255,248,${o})`; disc(g, x + s, -1.690, .0055); } },
    visitor(g, { t }) { const o = .6 + .4 * Math.sin(t * .6); for (let i = 0; i < 7; i++) { const a = 2.1 + i * .32, r = .24 + hash(i) * .12; glow(g, Math.cos(a) * r, -Math.sin(a) * r, .06 + hash(i + 4) * .06, '255,92,70', o * (.35 + hash(i + 2) * .5)); g.fillStyle = `rgba(255,214,190,${o * .9})`; disc(g, Math.cos(a) * r, -Math.sin(a) * r, .008 + hash(i + 7) * .008); } },
  };
})();
