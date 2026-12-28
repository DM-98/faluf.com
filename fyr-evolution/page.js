// The walk: scrolling moves the camera from one age to the next.
(() => {
  const F = window.FYR, { TAU, clamp, lerp, smooth, hash, noise, sway } = F.math, { tube, blob, disc, poly, at, line, glow } = F.shape;
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement;
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

  const walk = $('.walk'), stage = $('.stage'), hero = $('.hero'), bar = $('.bar'), nav = $('.line'), ages = $$('.age'), links = $$('.line a'), done = $('.line-done');
  const SKY = F.SKY.map(s => ({ ...s, ...Object.fromEntries(['top', 'mid', 'low', 'sun', 'fog', 'dark'].map(k => [k, hex(s[k])])) }));
  const CHANNEL = { far: ['#ff0000', '#00ffff', .72], mid: ['#00ff00', '#ff00ff', .90], near: ['#0000ff', '#ffff00', 1.0] };

  /* One picture: a mask, the light over it, and the things that shine by themselves. */
  const picture = (light, spark) => {
    const mask = document.createElement('canvas'), spare = document.createElement('canvas'), m = mask.getContext('2d', { alpha: false }), s = spare.getContext('2d', { alpha: false }), g = spark.getContext('2d');
    let shine = null;
    try { shine = F.light(light, mask); } catch (e) { console.error(e); }
    if (!shine) root.classList.add('flat');
    return {
      mask, m, g, shine, W: 1, H: 1, q: 1,
      fit(W, H, quality) {
        const cap = Math.sqrt(3.2e6 / (W * H)), q = Math.max(.6, Math.min(devicePixelRatio || 1, 2, cap) * quality);
        this.W = W; this.H = H; this.q = q;
        for (const c of [light, mask, spare, spark]) { c.width = Math.round(W * q); c.height = Math.round(H * q); }
        for (const c of [m, s]) c.lineJoin = c.lineCap = 'round'; g.lineCap = 'round';
      },
      begin() { m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'source-over'; m.globalAlpha = 1; m.fillStyle = '#000'; m.fillRect(0, 0, mask.width, mask.height); m.globalCompositeOperation = 'lighter'; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, spark.width, spark.height); },
      layer(name, c = m) { const [on, cut] = CHANNEL[name]; c.fillStyle = c.strokeStyle = on; c.canvas.cut = cut; },
      // draw something whole on a spare sheet, then lay it in at half strength: one picture fades, not its parts
      faded(a, x, y, w, h, draw) {
        const q = this.q, X = Math.max(0, Math.floor(x * q)), Y = Math.max(0, Math.floor(y * q)), R = Math.min(mask.width, Math.ceil((x + w) * q)), B = Math.min(mask.height, Math.ceil((y + h) * q)); if (R <= X || B <= Y) return;
        s.save(); s.setTransform(1, 0, 0, 1, 0, 0); s.beginPath(); s.rect(X, Y, R - X, B - Y); s.clip(); s.globalCompositeOperation = 'source-over'; s.fillStyle = '#000'; s.fillRect(X, Y, R - X, B - Y); s.globalCompositeOperation = 'lighter';
        draw(s); s.restore();
        m.setTransform(1, 0, 0, 1, 0, 0); m.globalAlpha = a; m.drawImage(spare, X, Y, R - X, B - Y, X, Y, R - X, B - Y); m.globalAlpha = 1;
      },
      put(c, x, y, s) { c.setTransform(s * this.q, 0, 0, s * this.q, x * this.q, y * this.q); },
    };
  };

  /* ----------------------------------------------------------------- stage */

  const P = picture($('#light'), $('#spark'));
  let W = 1, H = 1, S = 1, small = false, fx = .5, bx = .77, base = .8, k = 1, step = 1, quality = 1;
  let cam = 0, target = 0, phase = 0, gait = 0, now = 0, mx = 0, my = 0, px = 0, py = 0, bolt = 0, nextBolt = 3;
  const came = Array(9).fill(0);

  const resize = () => {
    W = stage.clientWidth; H = stage.clientHeight; small = W < 860 && W < H * 1.15;
    S = small ? Math.min(H * .70, W * 1.45) : Math.min(H, W * .72);
    base = small ? .545 : .815; fx = small ? .30 : .515; bx = small ? .70 : .785;
    k = clamp(W / S / 1.6, .50, 1.12) * (small ? 1.12 : 1);
    step = ($('.stop').offsetHeight) || innerHeight;
    P.fit(W, H, quality);
    readScroll();
  };

  const readScroll = () => {
    const raw = clamp((scrollY - walk.offsetTop) / step, 0, 8), i = Math.min(7, Math.floor(raw)), f = raw - i;
    target = i + lerp(f, f * f * f * (f * (f * 6 - 15) + 10), .80); // stay a while at each age, hurry in between
  };

  const drops = Array.from({ length: 220 }, (_, i) => ({ x: hash(i * 3), y: hash(i * 5 + 1), z: .4 + hash(i * 7) * .9, s: i }));
  const weather = (g, dt, moved) => {
    g.setTransform(P.q, 0, 0, P.q, 0, 0);
    const on = i => clamp(1.25 - Math.abs(cam - i) * 1.7), u = S / 900;
    const each = (n, fn) => { for (let i = 0; i < n; i++) fn(drops[i], i); };
    const drift = (d, vx, vy) => { d.x = (d.x + vx * dt * d.z - moved * .9 * d.z + 4) % 1; d.y = (d.y + vy * dt * d.z + 4) % 1; };
    let a;
    if ((a = Math.max(on(0), on(1))) > 0) each(60, d => { drift(d, .006 + sway(now * .3, d.s) * .012, -.008 + sway(now * .25, d.s + 9) * .012); g.fillStyle = `rgba(255,226,164,${a * (.10 + .34 * noise(now * .9 + d.s))})`; disc(g, d.x * W, d.y * H * base, d.z * 1.5 * u); });
    if ((a = on(2)) > 0) each(220, d => { drift(d, -.055 - .03 * noise(now * .4), .085); g.fillStyle = `rgba(240,247,252,${a * .62 * d.z})`; disc(g, d.x * W + Math.sin(now + d.s) * 6, d.y * H, d.z * 2.1 * u); });
    if ((a = on(3)) > 0) { g.lineWidth = 1; each(90, d => { drift(d, -.26, .004); g.strokeStyle = `rgba(255,224,170,${a * .20 * d.z})`; const y = H * base - Math.pow(d.y, 2.2) * H * .30 + H * .02, l = 26 * d.z * u; g.beginPath(); g.moveTo(d.x * W, y); g.lineTo(d.x * W + l, y + sway(now, d.s) * 2); g.stroke(); }); }
    if ((a = Math.max(on(4), on(6) * .5)) > 0) each(80, d => { drift(d, .012 + sway(now * .5, d.s) * .03, -.075); const f = d.y / base; g.fillStyle = `rgba(255,${120 + 90 * f | 0},50,${a * clamp(f * 1.3) * (.35 + .65 * noise(now * 4 + d.s))})`; disc(g, d.x * W, d.y * H, d.z * 1.5 * u); });
    if ((a = Math.max(on(5), on(7) * .45)) > 0) { g.lineWidth = 1.1 * u; g.strokeStyle = `rgba(196,212,240,${a * .30})`; g.beginPath(); each(220, d => { drift(d, -.30, 1.65); const x = d.x * W * 1.1, y = d.y * H, l = 30 * d.z * u; g.moveTo(x, y); g.lineTo(x - l * .19, y + l); }); g.stroke(); }
  };

  const traveller = (m, g, X, Y, size, kit, o, a) => { // the traveller in the clothes of one age
    if (a <= .01) return;
    let j; const draw = c => { P.layer('near', c); P.put(c, X, Y, size); c.rotate(o.turn); j = F.man(c, kit, o); };
    if (a > .99) draw(m); else P.faded(a, X - size * 1.3, Y - size * 1.7, size * 2.9, size * 2.2, draw);
    if (!j) return;
    g.globalAlpha = a; P.put(g, X, Y, size); g.rotate(o.turn); F.manGlow(g, kit, o, j); g.globalAlpha = 1;
  };

  // what a place needs to know, in its own measure: the picture's edges, the traveller, and how much slower its far things move
  const around = (n, z, y, span) => ({ t: now, since: now - came[n], clear: small ? 0 : .46, L: -W * bx / z, R: W * (1 - bx) / z, T: y / z, me: W * (fx - bx) / z, back: (CHANNEL.far[2] - .90) * ((n - cam) * span - px * S * .014) / z });

  function frame(dt) {
    const before = cam;
    cam = Math.abs(target - cam) < .0004 ? target : lerp(cam, target, 1 - Math.exp(-dt * 5.2));
    px = lerp(px, mx, 1 - Math.exp(-dt * 3)); py = lerp(py, my, 1 - Math.exp(-dt * 3));
    const d = cam - before, i = Math.min(7, Math.floor(cam)), f = cam - i, A = SKY[i], B = SKY[i + 1], t = now;
    const opening = 1 - smooth(.10, .85, cam), far = smooth(7.12, 7.62, cam), span = Math.max(W * 1.18, S * 1.55);
    const shift = cam * span / S;
    for (let n = 0; n < 9; n++) if (Math.abs(n - cam) > .9) came[n] = t; // when the walk last came near a place
    const speed = clamp(Math.abs(d) / Math.max(dt, .001) * 1.6);
    gait = lerp(gait, clamp(speed * 1.4), 1 - Math.exp(-dt * 7)); phase += Math.abs(d) * 5.2;

    const rise = far * far * H * 1.1, ground = H * base + rise + py * S * .004;
    const e = c => f < c ? 0 : smooth(c, 1 - c, f), mixK = smooth(.12, .88, f), v = key => lerp(A[key], B[key], mixK), c3 = key => mix(A[key], B[key], mixK);
    const orbit = smooth(7.40, 7.72, cam), limb = lerp(-.12, small ? .10 : .235, smooth(7.45, 8, cam)) + (small ? .30 : 0) * smooth(7.45, 8, cam);
    let sun = [lerp(A.at[0], B.at[0], mixK) * W, H * base - lerp(A.at[1], B.at[1], mixK) * S];
    if (cam > 7) sun = [lerp(SKY[7].at[0], SKY[8].at[0], f) * W, lerp(H * base - SKY[7].at[1] * S, H - (limb - .004) * S, smooth(.45, 1, f))];
    if (small) sun[0] = lerp(W * .5, sun[0], .9);
    sun[0] -= px * S * .006;

    // lightning belongs to the castle
    const storm = clamp(1.2 - Math.abs(cam - 5) * 2.4);
    if (t > nextBolt) { bolt = 1; nextBolt = t + 2.8 + hash(Math.floor(t * 10)) * 5; }
    bolt = Math.max(0, bolt - dt * 2.3); const flash = storm * bolt * (.45 + .55 * noise(t * 26));

    /* shapes */
    P.begin(); const { m, g } = P;
    g.globalCompositeOperation = 'source-over';
    for (let n = i; n <= i + 1; n++) {
      const place = F.PLACE[n], seen = smooth(.92, .42, Math.abs(n - cam)); if (!place || seen < .01) continue;
      const draw = c => {
        for (const name of ['far', 'mid', 'near']) {
          if (!place[name]) continue;
          const z = name === 'near' ? S : S * k, X = W * bx + ((n - cam) * span - px * S * .014) * CHANNEL[name][2]; if (X > W * 2.1 || X < -W * 1.5) continue;
          const y = n === 8 ? H * (small ? .56 : .80) + (1 - smooth(7.35, 8, cam)) * -H * .5 : ground;
          P.layer(name, c); P.put(c, X, y, z); place[name](c, around(n, z, y, span));
        }
      };
      if (seen > .99) draw(m); else P.faded(seen, 0, 0, W, H, draw); // places come out of the mist
    }
    // the ground itself: a low swell, so the horizon is never a ruler
    P.layer('near'); m.setTransform(P.q, 0, 0, P.q, 0, 0); m.beginPath(); m.moveTo(-4, H + 40);
    const swell = x => (noise(x * 1.7 + shift * 1.7) - .5) * .012 * S + (noise(x * 9 + shift * 9) - .5) * .003 * S;
    for (let x = -4; x <= W + 12; x += 8) m.lineTo(x, ground + 1 + swell(x / S)); m.lineTo(W + 12, H + 40); m.fill();

    /* the traveller. Waits on the first screen, large; walks and changes clothes only when the page is scrolled */
    const man = small ? .185 : .205, big = small ? .235 : .33, foot = x => ground + 2 + swell(x / S), fl = smooth(7.18, 7.7, cam);
    const X = lerp(W * fx, W * (small ? .5 : .605), opening) - px * S * .014, size = lerp(man, big, opening) * S, o = { t, phase, gait: gait * (1 - fl), float: fl, turn: fl * -.16, wind: 1 - fl };
    const Y = cam > 7 ? lerp(foot(X), H * (small ? .30 : .60) + size * .5 + Math.sin(t * .5) * S * .008, fl) : foot(X), kit = clamp(cam - 1, 0, 7), j = Math.floor(kit), q = smooth(.40, .60, kit - j), drift = Math.sin(t * .4) * fl * S * .006;
    traveller(m, g, X + drift, Y, size, j, o, 1 - q); if (j < 7) traveller(m, g, X + drift, Y, size, j + 1, o, q);

    /* what shines */
    for (let n = i; n <= i + 1; n++) {
      const place = F.PLACE[n]; if (!place || !place.glow || Math.abs(n - cam) > .82) continue;
      const z = S * k, X = W * bx + (n - cam) * span * .9 - px * S * .013, y = n === 8 ? H * (small ? .56 : .80) + (1 - smooth(7.35, 8, cam)) * -H * .5 : ground;
      g.globalAlpha = smooth(.82, .40, Math.abs(n - cam)); P.put(g, X, y, z); place.glow(g, around(n, z, y, span)); g.globalAlpha = 1;
    }
    weather(g, dt, d);

    if (P.shine) P.shine({
      uRes: [P.mask.width, P.mask.height], uSunAt: sun.map(x => x * P.q), uTop: c3('top'), uMid: c3('mid'), uLow: c3('low'), uSun: c3('sun'), uFog: c3('fog'), uDark: c3('dark'), uRidge: mix(A.ridge, B.ridge, mixK),
      uS: S * P.q, uTime: t % 1000, uShift: shift, uGround: ground * P.q, uSunR: v('sunR'), uGlow: v('glow') * (1 + (i === 3 || i === 4 ? (noise(t * 6) - .5) * .16 * clamp(1 - Math.abs(cam - 4)) : 0)), uRays: v('rays'), uCloud: v('cloud') * (1 - orbit), uStars: v('stars'), uMist: v('mist'), uDrift: v('drift'), uFlash: flash, uOrbit: orbit, uLimb: limb,
    });
    layout();
  }

  let shown = -1;
  const layout = () => {
    const h = 1 - smooth(.06, .34, cam); hero.style.opacity = h; hero.style.visibility = h > .01 ? '' : 'hidden'; hero.style.transform = `translate3d(0,${-(1 - h) * 40}px,0)`;
    const b = smooth(.3, .6, cam); bar.style.opacity = b; bar.style.visibility = b > .01 ? '' : 'hidden';
    ages.forEach((el, i) => { const d = cam - i - 1, a = smooth(.40, .20, Math.abs(d)); el.style.opacity = a; el.style.visibility = a > .01 ? '' : 'hidden'; el.style.transform = `translate3d(${-d * 90}px,0,0)`; });
    done.style.transform = `scaleX(${clamp((cam - 1) / 7)})`;
    const n = Math.round(cam) - 1; if (n !== shown) { shown = n; links.forEach((a, i) => { a.classList.toggle('been', i <= n); if (i === n) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); }); }
  };

  /* ------------------------------------------------------------------ camp */

  const C = picture($('#camp-light'), $('#camp-spark')), camp = $('.camp-picture');
  let cw = 1, ch = 1;
  const fitCamp = () => { cw = camp.clientWidth; ch = camp.clientHeight; C.fit(cw, ch, quality); };
  const night = { uTop: hex('#070B18'), uMid: hex('#101A30'), uLow: hex('#23304A'), uSun: hex('#FF9A48'), uFog: hex('#1A2236'), uDark: hex('#04050A'), uRidge: [.20, .75, 0, 1.4] };

  const sitter = (c, n, t) => { // on a log, elbows on the knees; faces right
    const b = Math.sin(t * 1.3 + n) * .004, a = n % 2 * .02;
    tube(c, [-.02, -.235, .085, .13, -.255 - a, .066, .245, -.262 - a, .046]); tube(c, [.245, -.262 - a, .044, .235, -.14, .042, .215, -.05, .027]); blob(c, [.18, -.055, .175, 0, .30, 0, .31, -.018, .25, -.045]);
    tube(c, [-.03, -.225, .080, .10, -.225, .062, .19, -.225, .042]); tube(c, [.19, -.225, .042, .165, -.12, .038, .135, -.045, .026]); blob(c, [.10, -.05, .095, 0, .22, 0, .23, -.018, .17, -.04]);
    blob(c, [-.105, -.20, -.120, -.36, -.075, -.50 - b, .0, -.565 - b, .075, -.545 - b, .105, -.46, .075, -.33, .055, -.19]);
    tube(c, [.055, -.50, .042, .13, -.39, .036, .185, -.31, .028]); tube(c, [.185, -.31, .028, .265, -.335, .025, .335, -.365, .019]); disc(c, .345, -.368, .025);
    tube(c, [.045, -.54, .036, .080, -.61 - b, .034], 3); at(c, .100, -.655 - b, .06 + sway(t * .3, n) * .05, () => blob(c, [-.052, -.014, -.040, -.056, .004, -.070, .042, -.050, .052, -.014, .062, .004, .052, .014, .046, .040, .022, .054, -.020, .040, -.046, .022]));
  };

  function drawCamp(dt) {
    const t = now, tight = cw < 720, U = tight ? Math.min(ch * .60, cw * .92) : Math.min(ch * .62, cw * .40), gy = ch * .80, X = cw * (tight ? .5 : .66), h = U * .30;
    C.begin(); const { m, g } = C;
    C.layer('far'); C.put(m, X, gy, U); for (let i = -14; i < 15; i++) { const x = i * .21 + hash(i + 40) * .13, H = .34 + hash(i + 7) * .34; for (let j = 0; j < 6; j++) { const u = j / 6, w = .085 * (1 - u) + .012; poly(m, [x - w, -H * (.10 + u * .78), x, -H * (.30 + u * .80), x + w, -H * (.10 + u * .78)]); } m.fillRect(x - .007, -H * .2, .014, H * .22); }
    C.layer('near'); m.setTransform(C.q, 0, 0, C.q, 0, 0); m.beginPath(); m.moveTo(-4, ch + 9); for (let x = -4; x <= cw + 12; x += 8) m.lineTo(x, gy + (noise(x / U * 2.3) - .5) * U * .016); m.lineTo(cw + 12, ch + 9); m.fill();
    const man = (x, flip, draw) => { m.setTransform(h * C.q * flip, 0, 0, h * C.q, (X + x * U) * C.q, (gy + 2) * C.q); draw(); };
    const w = tight ? .74 : 1;
    man(-.29 * w, 1, () => { m.scale(1.12, 1.12); sitter(m, 0, t); tube(m, [-.20, -.10, .085, .10, -.09, .085]); });
    man(.29 * w, -1, () => tube(m, [-.26, -.10, .090, .16, -.09, .085]));
    C.put(m, X, gy + 2, U); for (const a of [-.5, .5, -1.2, 1.2]) at(m, 0, -.012, a * .5, () => m.fillRect(-.062, -.008, .124, .016));
    for (let i = 0; i < 30; i++) F.tuft(m, (hash(i * 3) - .5) * cw / U * 1.2, 5, .034, i, t);
    C.put(g, X, gy, U); F.flame(g, 0, -.012, .155, t, 3);
    g.setTransform(C.q, 0, 0, C.q, 0, 0); for (let i = 0; i < 34; i++) { const u = (t * (.12 + hash(i) * .10) + hash(i * 3)) % 1, x = X + (hash(i * 5) - .5) * U * .08 + sway(t * .5 + u * 2, i) * U * .16 * u; g.fillStyle = `rgba(255,${200 - 110 * u | 0},${110 - 80 * u | 0},${(1 - u) * .9})`; disc(g, x, gy - U * .10 - u * U * .85, (1.1 + hash(i + 2)) * (1 - u * .6) * U / 560); }
    const fl = .9 + noise(t * 7) * .22;
    if (C.shine) C.shine({ ...night, uRes: [C.mask.width, C.mask.height], uSunAt: [X * C.q, (gy - U * .085) * C.q], uS: U * 1.15 * C.q, uTime: t % 1000, uShift: 2, uGround: gy * C.q, uSunR: 0, uGlow: .62 * fl, uRays: .62 * fl, uCloud: .16, uStars: .85, uMist: .55, uDrift: .006, uFlash: 0, uOrbit: 0, uLimb: 0 });
  }

  /* ------------------------------------------------------------------ time */

  let last = 0, seen = true, seenCamp = false, slow = .012, start = 0;
  const tick = ms => {
    requestAnimationFrame(tick);
    if (!last) last = start = ms;
    const raw = (ms - last) / 1000, dt = Math.min(raw, .05); last = ms; now += dt;
    if (seen) { readScroll(); frame(dt); }
    if (seenCamp) drawCamp(dt);
    // a slower machine gets a slightly softer picture instead of a jerky one
    if (ms - start > 2500 && raw < .2 && !document.hidden && (seen || seenCamp)) { slow = lerp(slow, raw, .04); if (slow > .024 && quality > .5) { quality -= .12; slow = .012; start = ms; resize(); fitCamp(); } }
  };

  // Links walk there instead of jumping. Done by hand because browsers skip smooth
  // scrolling when the system has animations turned off, and this page always animates.
  let trip = 0;
  const halt = () => { cancelAnimationFrame(trip); trip = 0; };
  const travel = to => {
    halt(); const from = scrollY, t0 = performance.now(), ms = clamp(800 + Math.abs(to - from) / step * 420, 800, 4200);
    const run = t => { const q = clamp((t - t0) / ms), z = q < .5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2; scrollTo(0, from + (to - from) * z); trip = q < 1 ? requestAnimationFrame(run) : 0; };
    trip = requestAnimationFrame(run);
  };
  document.addEventListener('click', ev => {
    const a = ev.target.closest('a[href^="#"]'), el = a && document.getElementById(a.hash.slice(1));
    if (!el || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    ev.preventDefault(); history.pushState(null, '', a.hash); travel(el.getBoundingClientRect().top + scrollY);
  });
  for (const type of ['wheel', 'touchstart', 'keydown']) addEventListener(type, halt, { passive: true });
  addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse') { mx = ev.clientX / innerWidth * 2 - 1; my = ev.clientY / innerHeight * 2 - 1; } }, { passive: true });

  resize(); fitCamp();
  let timer; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { resize(); fitCamp(); }, 60); });
  new IntersectionObserver(([x]) => { seen = x.isIntersecting; }).observe(stage);
  new IntersectionObserver(([x]) => { seenCamp = x.isIntersecting; }).observe(camp);
  cam = target; requestAnimationFrame(tick);
})();
