// The light. Everything on the stage is drawn as plain shapes into a mask (red = far,
// green = middle, blue = near). This shader puts the sky, sun, haze and shafts of light
// around them. WebGL 2, no library.
(() => {
  const F = window.FYR = window.FYR || {};

  const VERT = `#version 300 es
  void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

  const FRAG = `#version 300 es
  precision highp float;
  uniform sampler2D uMask;
  uniform vec2 uRes, uSunAt;
  uniform vec3 uTop, uMid, uLow, uSun, uFog, uDark;
  uniform vec4 uRidge;                       // height, roughness, table tops, width
  uniform float uS, uTime, uShift, uGround, uSunR, uGlow, uRays, uCloud, uStars, uMist, uFlash, uOrbit, uLimb, uDrift;
  out vec4 frag;

  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n2(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s; }
  float fbm3(vec2 p){ float a = .55, s = 0.; for (int i = 0; i < 3; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= .5; } return s; }

  float ridge(float x, float seed){
    x = x * uRidge.w + seed;
    float soft = n2(vec2(x, seed)) * .7 + n2(vec2(x * 2.3, seed + 4.)) * .3;
    float peak = 1. - abs(2. * n2(vec2(x * 1.4, seed + 9.)) - 1.);
    peak = peak * .62 + (1. - abs(2. * n2(vec2(x * 3.7, seed + 2.)) - 1.)) * .26 + n2(vec2(x * 13., seed)) * .12;
    float h = mix(soft, peak, uRidge.y);
    float table = smoothstep(.42, .50, h) * .62 + smoothstep(.60, .66, h) * .3 + h * .12 + n2(vec2(x * 21., seed)) * .025;
    return mix(h, table, uRidge.z) * uRidge.x;
  }

  void main(){
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y), uv = px / uRes;
    vec2 q = vec2(px.x, px.y - uGround) / uS;           // in heights of the picture, 0 = the ground line
    vec2 sq = vec2(uSunAt.x, uSunAt.y - uGround) / uS;
    float h = max(-q.y, 0.), wide = uRes.x / uS;
    vec2 toSun = q - sq; float r = length(toSun);

    // sky
    vec3 col = mix(uLow, uMid, smoothstep(0., .34, h)); col = mix(col, uTop, smoothstep(.22, .98, h));
    float halo = exp(-r * r * 11.) * .5 + exp(-r * 2.7) * .5;
    vec3 air = uFog + uSun * halo * uGlow * .75;
    if (uStars > .01) {
      vec2 g = (q + vec2(uShift * .02, 0.)) * 46., id = floor(g); float k = h21(id);
      vec2 o = vec2(h21(id + 3.1), h21(id + 7.7)) * .7 + .15;
      float s = smoothstep(.10, .0, length(fract(g) - o)) * step(.86, k) * (.35 + .65 * h21(id + 1.7)) * (.75 + .25 * sin(uTime * (1. + k * 3.) + k * 40.));
      col += vec3(.86, .92, 1.) * s * uStars * smoothstep(.05, .5, h + uOrbit);
    }
    col += uSun * halo * uGlow;
    float disc = smoothstep(uSunR + .0035, uSunR - .0035, r) * step(.001, uSunR);
    vec3 face = uSun * 1.12 + .10; float moon = smoothstep(.0, .2, uSun.b - uSun.r);
    face *= 1. - moon * smoothstep(.42, .62, fbm3(toSun / max(uSunR, .001) * 1.7 + 5.)) * .22;

    // clouds, on a plane over our heads
    float dens = 0.;
    if (uCloud > .01) {
      float d = 1. / (h + .16);
      vec2 cp = vec2((q.x - wide * .5) * d * .62, d * .85) + vec2(uShift * .22 - uTime * uDrift, uTime * uDrift * .25);
      float a = fbm(cp + fbm3(cp * 1.7) * .55), b = fbm(cp + normalize(vec2(sq.x - q.x, .7)) * .16 + fbm3(cp * 1.7) * .55);
      dens = smoothstep(.80 - uCloud * .52, 1.06 - uCloud * .40, a) * smoothstep(.02, .20, h);
      float side = clamp((a - b) * 3.4 + .42, 0., 1.);
      vec3 cl = mix(mix(uTop, uDark, .45) * .9, mix(uLow, uMid, .30) * (.72 + .5 * side) + uSun * halo * uGlow * 1.1, side);
      cl += vec3(.62, .70, 1.) * uFlash * (.25 + a * .7);
      col = mix(col, cl, dens * .9);
    }
    col = mix(col, face, disc * (1. - dens * .75));
    col += vec3(.45, .52, .8) * uFlash * .30 * exp(-h * 1.2);

    // hills behind hills
    float land = 1. - uOrbit;
    if (uRidge.x > .002 && uOrbit < .98) {
      float a = ridge(q.x + uShift * .16, 11.3) * 1.25 + .03 * land, b = ridge(q.x * 1.25 + uShift * .30, 47.1) * .8 + .012;
      float ma = smoothstep(-.002, .002, a - h), mb = smoothstep(-.002, .002, b - h);
      col = mix(col, mix(uDark, mix(air, col, .35), .74), ma);
      col = mix(col, air, ma * .45 * exp(-h * 9.));
      col = mix(col, mix(uDark, air, .54), mb);
    }

    // the shapes, back to front, with haze between them
    vec3 m = texture(uMask, uv).rgb;
    vec2 dir = normalize(uSunAt - px + .001);
    float dpx = uS / 900.;
    vec3 m1 = texture(uMask, uv + dir * 1.8 * dpx / uRes).rgb, m2 = textureLod(uMask, uv + dir * 13. * dpx / uRes, 2.5).rgb;
    float near = exp(-r * 1.15);
    vec3 edge = clamp(m - m1, 0., 1.) * vec3(.42, .66, 1.05) + clamp(m - m2, 0., 1.) * m * vec3(.16, .22, .11);
    vec3 rimCol = (uSun + uLow * .25) * (.18 + near * 1.15) * min(uGlow * 1.5 + .25 + uOrbit * .95, 1.25);

    float wisps = fbm3(vec2(q.x * 1.9 + uShift * .7 - uTime * .035, h * 6. + uTime * .012));
    float fog = clamp(exp(-h * 7.) * uMist * (.35 + wisps * 1.15), 0., 1.) * land;
    col = mix(col, air, fog * .8);
    col = mix(col, mix(uDark, air, .50) + rimCol * edge.r + vec3(.5, .56, .8) * uFlash * .06, m.r);
    col = mix(col, air, fog * .62);
    col = mix(col, mix(uDark, air, .20) + rimCol * edge.g, m.g);
    col = mix(col, air, fog * .34 * step(0., -q.y));

    // the ground we walk on
    vec3 soil = mix(uDark, air, .045);
    if (q.y > 0.) {
      float z = q.y, d = 1. / (z + .07);
      vec2 gp = vec2((q.x - wide * .5) * d * .8 + uShift * d * .8, d * 1.7);
      float t = fbm(gp * 1.3);
      float shine = exp(-abs(q.x - sq.x) * (1.4 + z * 1.5)) * exp(-z * 7.);
      soil = mix(uDark * .55, uDark * 1.15 + air * .06, t) + uSun * uGlow * shine * pow(t, 2.2) * 1.5;
      soil *= mix(1., .38, smoothstep(.02, .5, z));
    }
    soil += vec3(.020, .040, .080) * uOrbit; // the earth shines back from below
    col = mix(col, soil + rimCol * edge.b, m.b);

    // shafts of light: walk towards the sun and count what stands in the way
    if (uRays > .01) {
      const int N = 26; float open = 0., j = h21(gl_FragCoord.xy + fract(uTime) * 61.);
      for (int i = 0; i < N; i++) {
        vec2 s = mix(px, uSunAt, (float(i) + j) / float(N)) / uRes;
        vec3 k = textureLod(uMask, s, 2.).rgb;
        open += 1. - clamp(k.r * .72 + k.g * .92 + k.b, 0., 1.) * step(abs(s.x - .5), .5) * step(abs(s.y - .5), .5);
      }
      open /= float(N);
      float reach = exp(-r * 1.5) * (1. - uOrbit * .6);
      col += uSun * uRays * reach * open * open * (.55 + .6 * n2(vec2(q.x * 3. - uTime * .1, h * 4.))) * (1. - m.b * .62);
    }

    // the last age: the ground is far below, and round
    if (uOrbit > .001) {
      float R = 2.9; vec2 c = vec2(wide * .60, (uRes.y - uGround) / uS - uLimb + R);
      vec2 e = q - c; float d = length(e) - R;
      float day = exp(-length(vec2(q.x - sq.x, (q.y - sq.y) * .8)) * 2.1);
      vec3 blue = vec3(.24, .52, 1.);
      float body = smoothstep(.0015, -.0015, d);
      vec2 sp = vec2(atan(e.x, -e.y) * 3.2 + uTime * .006, d * 3.4);
      float cloud = smoothstep(.46, .82, fbm(sp * vec2(3., 5.) + fbm3(sp * 6.)));
      float sea = smoothstep(.42, .52, fbm(sp * 2.1 + 9.));
      float towns = pow(n2(sp * 60.), 9.) * smoothstep(.45, .7, n2(sp * 7. + 3.)) * sea;
      vec3 globe = vec3(.006, .014, .034) + vec3(.05, .10, .19) * day * (1. + sea * .6) + vec3(.5, .56, .66) * cloud * (day * .85 + .018);
      globe += vec3(1., .72, .38) * towns * 1.6 * (1. - cloud) * (1. - smoothstep(.05, .5, day));
      globe += blue * exp(d * 26.) * (.16 + day * 1.5);
      vec3 out1 = col + blue * exp(-max(d, 0.) * 30.) * (.14 + day * 1.7) + vec3(1., .82, .62) * exp(-max(d, 0.) * 75.) * day * day * 2.2;
      vec3 e1 = mix(out1, globe, body);
      float shape = max(m.r, max(m.g, m.b));
      col = mix(col, mix(e1, col, shape), uOrbit);
      col += uSun * uOrbit * (exp(-r * 26.) * 1.3 + exp(-abs(toSun.y) * 170.) * exp(-abs(toSun.x) * 5.) * .55) * (1. - shape * .8);
    }

    // finish: shoulder, corners, grain
    vec2 v = uv - .5; col *= 1. - dot(v, v) * .55;
    float top = max(col.r, max(col.g, col.b)), soft = top > .62 ? .62 + .38 * (1. - exp(-(top - .62) / .38)) : top;
    col = mix(min(col, 1.), col * soft / max(top, .001), .78);
    col += (h21(gl_FragCoord.xy * .7 + fract(uTime * 7.) * 91.) - .5) * .022;
    frag = vec4(col, 1.);
  }`;

  F.light = (canvas, mask) => {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const make = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray());
    const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i); at[u.name] = [gl.getUniformLocation(p, u.name), u.type]; }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    return u => {
      if (gl.isContextLost()) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask); gl.generateMipmap(gl.TEXTURE_2D);
      for (const k in u) {
        if (!at[k]) continue;
        const [loc, type] = at[k], v = u[k];
        if (type === gl.FLOAT) gl.uniform1f(loc, v);
        else if (type === gl.FLOAT_VEC2) gl.uniform2fv(loc, v);
        else if (type === gl.FLOAT_VEC3) gl.uniform3fv(loc, v);
        else if (type === gl.FLOAT_VEC4) gl.uniform4fv(loc, v);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  };
})();
