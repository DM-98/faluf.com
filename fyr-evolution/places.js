// The eight ages. For each one: its sky and light, and what stands in it.
// 0,0 is the ground under the boss. e.L, e.R and e.T are the picture's edges, e.me is where the
// traveller stands, e.back is how far the far things have fallen behind, e.t is time.
(() => {
  const F = window.FYR, { TAU, lerp, hash, noise, sway, clamp } = F.math, { blob, poly, disc, tube, line, at, hole, glow } = F.shape, B = F.beast, G = F.beastGlow;

  /* ----------------------------------------------------------------- light */

  // sun: [place across the picture, height above the ground]. ridge: height, roughness, table tops, width.
  const sky = o => ({ glow: .8, rays: .5, cloud: .5, stars: 0, mist: .6, drift: .010, orbit: 0, sunR: .04, ridge: [.1, .5, 0, 2], ...o });
  F.SKY = [
    sky({ top: '#16233F', mid: '#6A5068', low: '#E58A4E', sun: '#FFBE78', fog: '#7C4E50', dark: '#0C0910', at: [.60, .085], sunR: .150, glow: .62, rays: .34, cloud: .54, mist: .55, ridge: [.085, .35, 0, 1.6] }),
    sky({ top: '#0F1F1C', mid: '#33564A', low: '#B99B58', sun: '#FFD88E', fog: '#4C6A54', dark: '#050D0A', at: [.72, .50], sunR: .001, glow: .62, rays: .95, cloud: .2, mist: .95, ridge: [.20, .2, 0, 1.5] }),
    sky({ top: '#1D3450', mid: '#4F7391', low: '#B9CCD4', sun: '#FFEFD6', fog: '#7F9BAC', dark: '#0A1522', at: [.70, .47], sunR: .030, glow: .52, rays: .42, cloud: .60, mist: .95, ridge: [.40, .95, 0, 1.25] }),
    sky({ top: '#3B4655', mid: '#96704A', low: '#EDBD74', sun: '#FFDC96', fog: '#B28450', dark: '#1A1009', at: [.665, .36], sunR: .050, glow: .60, rays: .50, cloud: .24, mist: .75, ridge: [.055, .1, 0, 1.1] }),
    sky({ top: '#0E0911', mid: '#36151D', low: '#A83A18', sun: '#FF8438', fog: '#5C2218', dark: '#090406', at: [.80, .13], sunR: 0, glow: .74, rays: .85, cloud: .50, mist: .80, ridge: [.05, .2, 0, 2] }),
    sky({ top: '#0A1020', mid: '#26344F', low: '#5D6D8C', sun: '#C6D6FF', fog: '#36435E', dark: '#04060C', at: [.63, .66], sunR: .042, glow: .42, rays: .34, cloud: .86, mist: .85, drift: .035, ridge: [.16, .6, 0, 1.6] }),
    sky({ top: '#26162F', mid: '#86302F', low: '#F0743A', sun: '#FFB057', fog: '#9C4234', dark: '#120709', at: [.62, .13], sunR: .105, glow: .66, rays: .50, cloud: .46, mist: .50, ridge: [.34, .15, 1, 1.35] }),
    sky({ top: '#081014', mid: '#1B2E33', low: '#577A74', sun: '#BDE4D4', fog: '#33504E', dark: '#030709', at: [.72, .60], sunR: .030, glow: .42, rays: .50, cloud: .76, mist: .95, drift: .02, ridge: [.0, .1, 1, 3] }),
    sky({ top: '#010207', mid: '#02050D', low: '#040A16', sun: '#FFF3DE', fog: '#071124', dark: '#030409', at: [.70, 0], sunR: .012, glow: .07, rays: .04, cloud: 0, stars: 1, mist: 0, orbit: 1, ridge: [0, .1, 1, 3] }),
  ];

  /* --------------------------------------------------------------- scenery */

  const cache = {};
  const leaves = (c, key, x, y, rx, ry, n, s, seed) => { // a crown of single leaves
    let p = cache[key];
    if (!p) {
      p = cache[key] = new Path2D();
      for (let i = 0; i < n; i++) {
        const a = hash(seed + i) * TAU, r = Math.sqrt(hash(seed + i * 2.3)), X = Math.cos(a) * r * rx, Y = Math.sin(a) * r * ry, q = hash(seed + i * 3.7) * TAU, l = s * (.6 + hash(seed + i * 5.1) * .9), u = Math.cos(q), v = Math.sin(q);
        p.moveTo(X - u * l, Y - v * l); p.quadraticCurveTo(X - v * l * .5, Y + u * l * .5, X + u * l, Y + v * l); p.quadraticCurveTo(X + v * l * .5, Y - u * l * .5, X - u * l, Y - v * l);
      }
    }
    c.save(); c.translate(x, y); c.fill(p); c.restore();
  };
  const tuft = (c, x, n, h, seed, t, lean = 0) => { for (let i = 0; i < n; i++) { const a = (hash(seed + i) - .5) * .9 + lean + sway(t * 1.1, seed + i * .3) * .10, l = h * (.45 + hash(seed + i * 2) * .7), X = x + (hash(seed + i * 3) - .5) * h * 1.6; c.beginPath(); c.moveTo(X - .0035, .01); c.quadraticCurveTo(X + a * l * .25, -l * .6, X + a * l, -l); c.quadraticCurveTo(X + a * l * .3 + .004, -l * .5, X + .0045, .01); c.fill(); } };
  const fern = (c, x, y, l, a, seed, t) => { const q = a + sway(t * .7, seed) * .05; let X = x, Y = y, r = q; for (let i = 0; i < 22; i++) { const u = i / 22, k = l / 22, w = l * .30 * Math.sin(Math.PI * (.12 + u * .86)) + .002; at(c, X, Y, r, () => { poly(c, [0, -.002, k * 1.2, -.0014, k * 1.2, .0014, 0, .002]); for (const d of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(w * .30, d * w * .30, w * .62, d * w * .86); c.quadraticCurveTo(w * .52, d * w * .34, k * .95, 0); c.fill(); } }); X += Math.cos(r) * k; Y += Math.sin(r) * k; r += (a < -Math.PI / 2 ? -1 : 1) * .052; } };
  const rock = (c, x, w, h, seed) => { const p = [x - w, .02]; for (let i = 0; i <= 9; i++) { const u = i / 9; p.push(x - w + u * w * 2, -h * Math.pow(Math.sin(Math.PI * (.012 + u * .976)), .55) * (.80 + hash(seed + i) * .34)); } p.push(x + w, .02); poly(c, p); };
  const puff = (c, x, y, r, a) => { const col = c.fillStyle, n = parseInt(String(col).slice(1), 16), k = `${n >> 16 & 255},${n >> 8 & 255},${n & 255}`, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${k},${a})`); g.addColorStop(.5, `rgba(${k},${a * .55})`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.fillStyle = col; };

  const trunk = (c, x, w, h, seed, roots = 1) => { // a rainforest giant with its board roots
    const b = (hash(seed) - .5) * w * .8; tube(c, [x + b, -h, w * .62, x + b * .5, -h * .66, w * .66, x, -h * .34, w * .74, x, -.10, w * .92, x, .02, w * 1.1], 5);
    if (roots) for (let i = 0; i < 6; i++) { const d = i % 2 ? 1 : -1, l = w * (1.5 + hash(seed + i) * 2.0) * d, H = w * (2.0 + hash(seed + i * 2) * 2.6); c.beginPath(); c.moveTo(x + d * w * .45, -H); c.quadraticCurveTo(x + d * w * .82, -H * .24, x + l, .012); c.lineTo(x, .012); c.fill(); }
  };
  const liana = (c, x0, y0, x1, y1, d, w) => { c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + d, x1, y1); c.stroke(); };

  const arches = (c, e) => { // the arena from outside, one side fallen
    const cx = -.02, R = .92, top = q => q < .12 ? .60 : q < .30 ? .565 : q < .46 ? .455 : q < .60 ? .44 : q < .74 ? .315 : .30;
    const p = [cx - R, .02]; for (let i = 0; i <= 60; i++) { const q = lerp(-1.5, 1.5, i / 60); p.push(cx + Math.sin(q) * R, -top(q) + (1 - Math.cos(q)) * .045 - (q > .1 ? hash(i) * .016 : 0)); } p.push(cx + R, .02); poly(c, p);
    hole(c, () => { for (let f = 0; f < 3; f++) for (let i = -10; i <= 10; i++) { const q = i * .142, x = cx + Math.sin(q) * R, w = R * .142 * .30 * Math.cos(q), y = -.03 - f * .148 + (1 - Math.cos(q)) * .04, h = .098; if (h - y + .02 > top(q) || w < .004) continue; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w, y - h * .66); c.ellipse(x, y - h * .66, w, h * .34, 0, Math.PI, TAU); c.lineTo(x + w, y); c.closePath(); c.fill(); } for (let i = -10; i <= 0; i++) { const q = i * .142 + .07, x = cx + Math.sin(q) * R, w = .010 * Math.cos(q); c.fillRect(x - w, -.535 + (1 - Math.cos(q)) * .045, w * 2, .026); } });
    c.lineWidth = .006; for (const y of [.165, .313, .461]) { c.beginPath(); for (let i = 0; i <= 40; i++) { const q = lerp(-1.5, 1.5, i / 40); if (top(q) > y) c.lineTo(cx + Math.sin(q) * R * 1.008, -y + (1 - Math.cos(q)) * .042); } c.stroke(); }
  };
  const battlement = (c, x, w, y, n, h = .022) => { for (let i = 0; i < n; i++) c.fillRect(x - w + i * w * 2 / (n - .45), y - h, w * 2 / (n - .45) * .55, h + .002); };
  const tower = (c, x, w, h, y0, n = 4, roof = 0) => { c.fillRect(x - w, -y0 - h, w * 2, h + .05); poly(c, [x - w, -y0 - h + .05, x - w * 1.22, -y0 - h + .022, x - w * 1.22, -y0 - h - .012, x + w * 1.22, -y0 - h - .012, x + w * 1.22, -y0 - h + .022, x + w, -y0 - h + .05]); battlement(c, x, w * 1.22, -y0 - h - .010, n); if (roof) poly(c, [x - w * .92, -y0 - h - .012, x, -y0 - h - roof, x + w * .92, -y0 - h - .012]); };
  const flag = (c, x, y, l, t, s) => { line(c, .004, x, y + .01, x, y - .10); c.beginPath(); c.moveTo(x, y - .10); for (let i = 0; i <= 8; i++) c.lineTo(x - i / 8 * l, y - .10 + Math.sin(t * 5 + s - i * .9) * .007 * i / 8 + i / 8 * .008); for (let i = 8; i >= 0; i--) c.lineTo(x - i / 8 * l, y - .062 + Math.sin(t * 5 + s - i * .9) * .007 * i / 8 - i / 8 * .010); c.fill(); };
  const castle = (c, { t }) => {
    blob(c, [-.66, .03, -.56, -.05, -.47, -.07, -.40, -.155, -.24, -.185, -.02, -.215, .26, -.225, .56, -.20, .80, -.16, .98, -.05, 1.1, .03], .7); for (let i = 0; i < 12; i++) poly(c, [-.60 + i * .13, .02, -.56 + i * .13 + hash(i) * .05, -.06 - hash(i + 4) * .10, -.48 + i * .13, .02]);
    c.fillRect(-.36, -.30, 1.10, .16); battlement(c, .19, .55, -.298, 25, .018);
    tower(c, -.36, .052, .19, .15, 4); tower(c, -.12, .044, .17, .18, 4, .12); tower(c, .13, .082, .40, .20, 6); tower(c, .36, .050, .27, .20, 4, .15); tower(c, .54, .062, .19, .18, 5); tower(c, .76, .050, .16, .13, 4, .11); c.fillRect(-.05, -.42, .42, .22); battlement(c, .16, .21, -.418, 9, .018);
    flag(c, -.36, -.37, .085, t, 0); flag(c, .36, -.64, .095, t, 2); flag(c, .76, -.42, .080, t, 4);
    hole(c, () => { for (const [x, y, h] of [[.10, -.50, .030], [.16, -.50, .030], [.13, -.40, .030], [-.36, -.27, .024], [.54, -.30, .024], [.36, -.40, .024]]) { c.fillRect(x - .0035, y - h, .007, h); } });
  };

  const bridge = (c, L, R, y) => { // timber trestle
    c.fillRect(L, -y, R - L, .013); c.fillRect(L, -y + .026, R - L, .006);
    for (let x = Math.floor(L / .13) * .13; x < R; x += .13) { c.lineWidth = .007; for (const d of [-.030, -.012, .012, .030]) line(c, .006, x + d * .55, -y, x + d * 1.5, .02); c.lineWidth = .0042; for (let i = 0; i < 4; i++) { const a = -y + .03 + i * (y / 4), b = a + y / 4, w = .034 + i * .008; line(c, .0042, x - w, a, x + w, b); line(c, .0042, x + w, a, x - w, b); line(c, .005, x - w, a, x + w, a); } }
  };
  const train = (c, x, y, t) => at(c, x, -y, 0, () => { // runs to the left
    const car = (X, w) => { c.fillRect(X, -.062, w, .046); poly(c, [X - .004, -.060, X + .008, -.072, X + w - .008, -.072, X + w + .004, -.060]); for (const k of [.02, w - .034]) { disc(c, X + k, -.008, .009); disc(c, X + k + .018, -.008, .009); } hole(c, () => { for (let i = 0; i < 6; i++) c.fillRect(X + .014 + i * (w - .02) / 6, -.050, .011, .014); }); };
    car(.215, .15); car(.385, .15); car(.555, .15);
    c.fillRect(.0, -.050, .115, .030); disc(c, .0, -.035, .015); poly(c, [.110, -.078, .172, -.078, .176, -.070, .164, -.070, .164, -.014, .104, -.014, .104, -.050, .114, -.050]); hole(c, () => c.fillRect(.128, -.064, .022, .020));
    poly(c, [.012, -.050, .010, -.078, .000, -.090, .034, -.090, .024, -.078, .022, -.050]); disc(c, .052, -.052, .009); disc(c, .080, -.052, .010); c.fillRect(-.022, -.050, .012, .013); poly(c, [-.014, -.018, -.050, .0, -.012, .0]); c.fillRect(-.012, -.020, .180, .007);
    for (const X of [.044, .074, .104]) disc(c, X, -.013, .0135); disc(c, .004, -.007, .008); disc(c, .144, -.010, .010); c.fillRect(.176, -.046, .034, .032); for (const X of [.184, .202]) disc(c, X, -.007, .008);
    for (let i = 0; i < 16; i++) { const u = ((t * .16 + i / 16) % 1); puff(c, .016 + u * .85 + sway(i * 3) * .01, -.10 - Math.pow(u, .6) * .15 - sway(t * .4, i) * .012, .014 + u * .085, .50 * (1 - u)); }
  });
  const trainAt = e => e.R + .10 - ((.10 + Math.max(0, e.since) * .017) % 1) * (e.R - e.L + 1.0);
  const cactus = (c, x, h) => { tube(c, [x, .01, h * .085, x, -h * .5, h * .095, x, -h, h * .075], 4); tube(c, [x, -h * .38, h * .06, x - h * .26, -h * .42, h * .062, x - h * .28, -h * .74, h * .055], 5); tube(c, [x, -h * .52, h * .055, x + h * .22, -h * .55, h * .055, x + h * .24, -h * .84, h * .048], 5); };

  const block = (c, x, w, h, s) => { const k = Math.floor(hash(s) * 5); c.fillRect(x - w, -h, w * 2, h + .02); if (k === 0) { c.fillRect(x - w * .7, -h - .035, w * 1.4, .04); line(c, .004, x, -h, x, -h - .15); } if (k === 1) { c.fillRect(x - w * .6, -h - .05, w * 1.2, .06); c.fillRect(x - w * .3, -h - .10, w * .6, .06); line(c, .004, x + w * .1, -h - .1, x + w * .1, -h - .21); } if (k === 2) poly(c, [x - w, -h + .002, x + w, -h - .075, x + w, -h + .01]); if (k === 3) { const p = [x - w, -h + .01]; for (let i = 0; i <= 8; i++) p.push(x - w + w * 2 * i / 8, -h - hash(s + i) * .07); p.push(x + w, -h + .01); poly(c, p); for (let i = 0; i < 4; i++) line(c, .0022, x - w + hash(s + i * 5) * w * 2, -h, x - w + hash(s + i * 5) * w * 2 + .01, -h - .07 - hash(s + i) * .05); } if (k === 4) { c.fillRect(x - w * .85, -h - .014, w * .5, .02); disc(c, x + w * .4, -h - .026, .017, .8); c.fillRect(x + w * .4 - .010, -h - .02, .004, .02); c.fillRect(x + w * .4 + .006, -h - .02, .004, .02); } };
  const row = (c, e, y, w, h, s) => { for (let i = Math.floor(e.L / w) - 1; i < e.R / w + 1; i++) block(c, (i + .5 + (hash(s + i) - .5) * .3) * w, w * (.34 + hash(s + i * 3) * .16), y + hash(s + i * 7) * h, s + i * 11); };
  const panes = (g, e, y, w, h, s, n, t) => { for (let i = Math.floor(e.L / w) - 1; i < e.R / w + 1; i++) { const x = (i + .5 + (hash(s + i) - .5) * .3) * w, W = w * (.34 + hash(s + i * 3) * .16), H = y + hash(s + i * 7) * h; for (let j = 0; j < n; j++) { if (hash(s * 3 + i * 31 + j) > .5) continue; const on = noise(t * .35 + j * 9 + i * 5) > .18, a = Math.floor(hash(j + i * 13) * 6) / 6, b = Math.floor(hash(j * 5 + i * 3) * 16) / 16; if (on && x > e.L + (e.R - e.L) * e.clear && (x + W + e.off < -.05 || x - W + e.off > .25)) { // none behind the words, none through the giant
         g.fillStyle = hash(j + i) > .72 ? 'rgba(190,226,255,.75)' : 'rgba(255,206,132,.8)'; g.fillRect(x - W * .84 + a * W * 1.72, -H * (.12 + b * .84), W * .15, .0085); } } } };

  const station = (c, { t }) => { // a ring, a hub and two pairs of wings
    at(c, 0, 0, -.34, () => {
      const r = t * .10; c.lineWidth = .030; c.beginPath(); c.ellipse(0, 0, .34, .115, 0, 0, TAU); c.stroke(); c.lineWidth = .008; c.beginPath(); c.ellipse(0, 0, .375, .128, 0, 0, TAU); c.stroke();
      for (let i = 0; i < 4; i++) { const a = r + i * TAU / 4; line(c, .013, 0, 0, Math.cos(a) * .34, Math.sin(a) * .115); } for (let i = 0; i < 16; i++) { const a = r + i * TAU / 16; at(c, Math.cos(a) * .345, Math.sin(a) * .117, 0, () => c.fillRect(-.016, -.023, .032, .046)); }
      tube(c, [0, -.30, .020, 0, -.17, .032, 0, .0, .040, 0, .17, .032, 0, .27, .018], 4); c.fillRect(-.050, -.075, .100, .040); c.fillRect(-.046, .060, .092, .034); line(c, .006, 0, -.30, 0, -.40); line(c, .004, -.030, -.36, .030, -.36);
      for (const y of [-.235, .225]) { line(c, .007, -.44, y, .44, y); for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const x = d * (.13 + i * .085); c.fillRect(x - .036, y - .066, .072, .058); c.fillRect(x - .036, y + .008, .072, .058); } }
    });
  };

  /* --------------------------------------------------------------- the ages */

  F.PLACE = [
    { // the first screen: open grass
      near(c, e) { for (let i = 0; i < 46; i++) { const w = e.R - e.L + .4, x = e.L - .2 + hash(i) * w; tuft(c, x, 5, .016 + hash(i + 5) * .020, i * 3, e.t, -.1); } },
    },
    { // the first people: rainforest
      far(c, e) { const up = Math.max(0, e.T - .83); for (let i = -9; i < 6; i++) trunk(c, i * .27 + hash(i + 20) * .16, .020 + hash(i + 9) * .022, 1.3 + up, i + 50, 0); for (let i = -5; i < 5; i++) leaves(c, 'f' + i, i * .42, -.98 - up + hash(i + 8) * .14, .34, .15, 420, .011, i * 77 + 900); for (let i = 0; i < 5; i++) leaves(c, 'u' + i, -1.5 + i * .52, -.03, .32, .070, 330, .010, i * 31 + 400); },
      mid(c, e) {
        const up = Math.max(0, e.T - .83); trunk(c, .46, .115, 1.4 + up, 3); trunk(c, -.60, .050, 1.4 + up, 8);
        c.save(); c.translate(0, -up); for (let i = 0; i < 6; i++) leaves(c, 'm' + i, -.86 + i * .36, -1.0 + hash(i) * .08, .32, .135, 520, .0125, i * 91 + 10); leaves(c, 'mb', .60, -.86, .26, .15, 460, .013, 700);
        liana(c, -.60, -1.0, .36, -1.0, .24, .007); liana(c, -.44, -1.0, .10, -1.0, .40, .005); for (let i = 0; i < 6; i++) { const x = -.42 + i * .17, l = .16 + hash(i + 3) * .30; line(c, .0045, x, -1.0, x + sway(e.t * .5, i) * .012, -1.0 + l); } c.restore();
        rock(c, .12, .40, .200, 12); rock(c, .44, .26, .150, 31); at(c, .13, -.178, .02, () => { c.scale(.265, .265); B.cat(c, e); }); for (let i = 0; i < 5; i++) fern(c, -.30 + i * .15, .01, .17 + hash(i) * .06, i % 2 ? -2.2 : -.95, i, e.t); leaves(c, 'mg', .40, -.01, .36, .05, 300, .010, 320);
      },
      near(c, e) { for (let i = 0; i < 9; i++) { const x = e.R - .02 - i * .055; fern(c, x, .04, .20 + hash(i) * .09, i % 2 ? -2.25 : -.90, i + 20, e.t); } for (let i = 0; i < 26; i++) tuft(c, e.L + hash(i * 3) * (e.R - e.L), 5, .024, i, e.t); leaves(c, 'nt', e.R - .02, -.90, .30, .11, 420, .017, 555); leaves(c, 'nl', e.L + .02, -.90, .40, .10, 460, .017, 655); },
      glow(g, e) { at(g, .13, -.178, .02, () => { g.scale(.265, .265); G.cat(g, e); }); },
    },
    { // the first hunters: ice
      far(c, e) { for (let i = 0; i < 4; i++) at(c, -.92 + i * .27 + ((e.t * .004) % .02), -.018 - hash(i) * .01, 0, () => { const s = .100 - (i % 2) * .026; c.scale(s, s); B.mammoth(c, { t: e.t + i * 5, walk: e.t * .16 + i * .4 }); }); },
      mid(c, e) { at(c, .17, .012, 0, () => { c.scale(.335, .335); B.mammoth(c, e); }); rock(c, .62, .20, .070, 3); rock(c, -.50, .14, .040, 8); },
      near(c, e) { for (let i = 0; i < 7; i++) rock(c, e.L + (i + hash(i)) * .30, .05 + hash(i + 2) * .06, .010 + hash(i + 4) * .016, i * 5); for (let i = 0; i < 14; i++) tuft(c, e.L + hash(i * 9 + 1) * (e.R - e.L), 4, .024, i + 60, e.t, -.35); },
      glow(g, e) { for (let i = 0; i < 6; i++) { const u = (e.t * .22 + i * .11) % 1; if (u < .7) glow(g, -.17 - u * .16, -.23 + u * .015, .04 + u * .10, '235,242,248', .16 * (1 - u / .7) * Math.max(0, Math.sin(e.t * .7))); } },
    },
    { // the pyramids
      far(c, e) { for (const [x, h] of [[-.14, .47], [.44, .39], [-.60, .20]]) { const w = h * .82, n = 34, p = [x - w, .02]; for (let i = 0; i <= n; i++) { const u = i / n; p.push(x - w + u * w, -h * u - (i % 2 ? .0022 : 0)); } p.push(x + w, .02); poly(c, p); } for (let i = 0; i < 5; i++) { const x = -1.18 + i * .10; line(c, .006, x, .01, x + .010, -.075 - hash(i) * .03); for (let j = 0; j < 7; j++) fernless(c, x + .010, -.075 - hash(i) * .03, j, e.t); } },
      mid(c, e) { at(c, .06, .0, 0, () => { c.scale(.36, .36); B.snake(c, e); }); at(c, e.me - .06, 0, 0, () => { poly(c, [-.031, .01, -.014, -.36, 0, -.388, .014, -.36, .031, .01]); c.fillRect(-.046, -.022, .092, .03); }); poly(c, [.60, .01, .615, -.20, .602, -.214, .640, -.226, .655, -.212, .648, -.20, .664, .01]); c.fillRect(.585, -.020, .094, .03); poly(c, [.70, .01, .712, -.105, .745, -.082, .756, .01]); },
      near(c, e) { for (let i = 0; i < 6; i++) { const x = e.L + (i + hash(i + 3)) * .36; blob(c, [x - .22, .02, x - .06, -.010, x + .05, -.016, x + .20, .02], .8); } at(c, e.R - .16, .012, .12, () => { c.fillRect(-.075, -.050, .150, .055); c.fillRect(-.086, -.064, .172, .018); }); },
      glow(g, e) { at(g, .06, 0, 0, () => { g.scale(.36, .36); G.snake(g, e); }); },
    },
    { // Rome
      far: arches,
      mid(c, e) { at(c, .15, .006, 0, () => { c.scale(.350, .350); B.cerberus(c, e); }); for (const [x, h] of [[e.me - .15, .19], [.66, .30]]) { c.fillRect(x - .020, -h, .040, h + .01); c.fillRect(x - .032, -h - .014, .064, .018); c.fillRect(x - .032, -.020, .064, .03); } },
      near(c, e) { at(c, e.R - .13, .008, -.10, () => { c.fillRect(-.13, -.042, .24, .046); c.fillRect(-.150, -.052, .030, .062); }); for (let i = 0; i < 16; i++) rock(c, e.L + hash(i * 5) * (e.R - e.L), .010 + hash(i) * .016, .006 + hash(i + 1) * .010, i); },
      glow(g, e) { at(g, .15, .006, 0, () => { g.scale(.350, .350); G.cerberus(g, e); }); for (const [x, h, s] of [[e.me - .15, .205, 1], [.66, .315, 6]]) F.flame(g, x, -h, .085, e.t, s); },
    },
    { // the castle
      far(c, e) { at(c, .04, 0, 0, () => { c.scale(.72, .72); castle(c, e); }); },
      mid(c, e) { at(c, .135, -.440, 0, () => { c.scale(.265, .265); B.dragon(c, e); }); },
      near(c, e) { for (let i = 0; i < 30; i++) tuft(c, e.L + hash(i * 3 + 2) * (e.R - e.L), 5, .026, i + 9, e.t, -.4); for (const x of [e.R - .10, e.R - .24]) for (const d of [-1, 1]) at(c, x, -.03, d * .7, () => c.fillRect(-.006, -.075, .012, .12)); at(c, e.R - .17, -.045, 0, () => c.fillRect(-.12, -.005, .24, .010)); },
      glow(g, e) { for (const [x, y, h] of [[.10, -.53, .030], [.16, -.53, .030], [-.36, -.294, .024], [.54, -.324, .024]]) { const X = .04 + x * .72 + e.back, Y = y * .72; g.fillStyle = 'rgba(255,190,104,.9)'; g.fillRect(X - .0025, Y, .005, h * .72); glow(g, X, Y + .01, .035, '255,170,80', .35); } at(g, .135, -.440, 0, () => { g.scale(.265, .265); G.dragon(g, e); }); },
    },
    { // the canyon railway
      far(c, e) { bridge(c, e.L - .1, e.R + .1, .225); train(c, trainAt(e), .225, e.t); },
      mid(c, e) { at(c, .14, .0, 0, () => { c.scale(.40, .40); B.worm(c, e); }); for (let i = 0; i < 9; i++) { const u = (e.t * .12 + i / 9) % 1; puff(c, .39 + sway(i * 7) * .30, -.02 - u * .07, .05 + u * .11, .30 * (1 - u)); } },
      near(c, e) { cactus(c, e.R - .10, .150); for (let i = 0; i < 12; i++) tuft(c, e.L + hash(i * 3 + 5) * (e.R - e.L), 6, .022, i + 30, e.t); at(c, e.R - .33, .004, .06, () => { c.fillRect(-.10, -.010, .20, .008); for (let i = 0; i < 6; i++) c.fillRect(-.094 + i * .034, -.004, .012, .010); }); },
      glow(g, e) { const x = trainAt(e) + e.back; g.save(); g.translate(0, .075); const hid = X => (X > .23 && X < .50) || (X > -.25 && X < -.06), lamp = hid(x) ? 0 : 1; if (lamp) glow(g, x - .022, -.344, .13, '255,226,160', .85); g.fillStyle = 'rgba(255,214,140,.55)'; g.beginPath(); g.moveTo(x - .022, -.346); g.lineTo(x - .42, -.375); g.lineTo(x - .42, -.285); g.closePath(); const k = g.createLinearGradient(x, 0, x - .42, 0); k.addColorStop(0, `rgba(255,226,160,${lamp * (x < -.25 ? .42 : .10)})`); k.addColorStop(1, 'rgba(255,226,160,0)'); g.fillStyle = k; g.fill(); for (const X of [.215, .385, .555]) for (let i = 0; i < 6; i++) { const w = x + X + .014 + i * .13 / 6; if (hid(w)) continue; g.fillStyle = 'rgba(255,206,130,.8)'; g.fillRect(w, -.350, .011, .014); } g.restore(); at(g, .14, 0, 0, () => { g.scale(.40, .40); G.worm(g, e); }); },
    },
    { // the empty city
      far(c, e) { row(c, e, .30, .165, .36, 70); at(c, -.44, -.60, 0, () => { line(c, .006, 0, .3, 0, -.14); line(c, .005, -.20, -.10, .09, -.10); line(c, .0025, 0, -.14, -.19, -.10); line(c, .0025, 0, -.14, .08, -.10); line(c, .002, -.15, -.10, -.15, .02); }); },
      mid(c, e) { at(c, .10, .0, 0, () => { c.scale(.425, .425); B.tall(c, e); }); row(c, { L: e.L, R: -.36 }, .05, .115, .07, 21); row(c, { L: -.30, R: .30 }, .055, .12, .045, 44); block(c, .52, .098, .62, 2); block(c, .74, .082, .46, 13); block(c, -.42, .055, .24, 5); },
      near(c, e) { at(c, e.R - .20, .004, 0, () => { blob(c, [-.150, -.012, -.146, -.044, -.092, -.054, -.056, -.090, .040, -.092, .082, -.056, .136, -.046, .142, -.012], .7); disc(c, -.088, -.010, .022); disc(c, .084, -.010, .022); hole(c, () => { poly(c, [-.070, -.056, -.046, -.080, -.010, -.081, -.010, -.056]); poly(c, [.002, -.056, .002, -.081, .034, -.081, .062, -.056]); }); }); line(c, .007, e.R - .045, .01, e.R - .050, -.36); line(c, .006, e.R - .050, -.36, e.R - .15, -.375); for (let i = 0; i < 16; i++) tuft(c, e.L + hash(i * 4 + 8) * (e.R - e.L), 4, .020, i + 80, e.t); },
      glow(g, e) { g.save(); g.translate(e.back, 0); panes(g, { ...e, L: e.L - e.back, R: e.R - e.back, off: e.back }, .30, .165, .36, 70, 7, e.t); g.restore(); at(g, .10, 0, 0, () => { g.scale(.425, .425); G.tall(g, e); }); const o = Math.sin(e.t * 2.2) > .2 ? 1 : .12; for (const [x, y] of [[-.44 + e.back, -.745], [.52, -.70]]) { glow(g, x, y, .034, '255,70,50', o); } },
    },
    { // the space station
      far(c, e) { at(c, .02, -.60, 0, () => { c.scale(.40, .40); B.visitor(c, e); }); },
      mid(c, e) { at(c, .15, -.235 + Math.sin(e.t * .3) * .006, 0, () => { c.scale(.58, .58); station(c, e); }); },
      near(c, e) { for (let i = 0; i < 9; i++) at(c, -.75 + hash(i) * 1.5 + sway(e.t * .06, i) * .04, -.92 + hash(i + 5) * .72, e.t * (.1 + hash(i) * .2) + i, () => { const s = .005 + hash(i + 2) * .010; poly(c, [-s, -s * .6, s * .3, -s, s, .1 * s, .2 * s, s * .8, -s * .8, s * .5]); }); },
      glow(g, e) { at(g, .02 + e.back, -.60, 0, () => { g.scale(.40, .40); G.visitor(g, e); }); at(g, .15, -.235 + Math.sin(e.t * .3) * .006, 0, () => { g.scale(.58, .58); g.rotate(-.34); const r = e.t * .10; for (let i = 0; i < 16; i++) { const a = r + i * TAU / 16; g.fillStyle = 'rgba(255,220,160,.85)'; g.fillRect(Math.cos(a) * .345 - .007, Math.sin(a) * .117 - .005, .014, .008); } const o = Math.sin(e.t * 2.6) > .3 ? 1 : 0; glow(g, 0, -.40, .07, '255,80,60', o); }); },
    },
  ];
  function fernless(c, x, y, j, t) { const a = -Math.PI / 2 + (j - 3) * .52 + sway(t * .8, j) * .06, l = .042; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * .7, y + Math.sin(a) * l * .9 - .008, x + Math.cos(a) * l, y + Math.sin(a) * l + .014); c.quadraticCurveTo(x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .6 + .002, x, y); c.fill(); }

  /* ------------------------------------------------------------- open fire */

  F.flame = (g, x, y, h, t, seed = 0) => {
    g.save(); g.globalCompositeOperation = 'lighter';
    glow(g, x, y - h * .4, h * 3.2, '255,130,50', .22 + noise(t * 5 + seed) * .08);
    for (let i = 0; i < 26; i++) {
      const u = (t * (1.15 + hash(seed + i) * .5) + i / 26 + hash(i)) % 1, w = (1 - u) * (1 - u * .35), X = x + (hash(seed + i * 3) - .5) * h * .42 * w + sway(t * 1.8 + u * 1.6, seed) * h * .26 * u, Y = y - u * h * 1.1, r = h * (.11 + .20 * w) * (u < .12 ? u / .12 : 1);
      glow(g, X, Y, r, u < .28 ? '255,206,120' : u < .6 ? '255,136,44' : '214,58,18', .50 * (1 - u * .8));
    }
    g.restore();
  };
  F.puff = puff; F.tuft = tuft; F.rock = rock; F.trunk = trunk;
})();
