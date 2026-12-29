/* SPDX-License-Identifier: GPL-3.0-or-later */
/* A closed trefoil sweep. A moving studio light and narrow ridges pick up the rotation. */
(() => {
  const canvas = document.querySelector("#knot");
  const stage = canvas.parentElement;
  const control = document.querySelector("#motion");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true, powerPreference: "low-power" });
  if (!gl) return;

  const vertex = `
  attribute vec3 aPosition, aNormal, aTangent;
  attribute vec2 aUV;
  uniform vec3 angles;
  uniform vec2 scale;
  varying vec3 N, T, P;
  varying vec2 UV;
  void main() {
    vec3 c = cos(angles), s = sin(angles);
    mat3 rx = mat3(1.,0.,0., 0.,c.x,s.x, 0.,-s.x,c.x);
    mat3 ry = mat3(c.y,0.,-s.y, 0.,1.,0., s.y,0.,c.y);
    mat3 rz = mat3(c.z,s.z,0., -s.z,c.z,0., 0.,0.,1.);
    mat3 rot = rz * ry * rx;
    P = rot * aPosition;
    N = rot * aNormal;
    T = rot * aTangent;
    UV = aUV;
    gl_Position = vec4(P.xy*scale,-P.z*.15,1.-P.z*.025);
  }`;
  const fragment = `
  precision highp float;
  uniform float time;
  varying vec3 N, T, P;
  varying vec2 UV;
  float band(float x, float w) { return exp(-x*x/(w*w)); }
  void main() {
    vec3 V=normalize(vec3(0.,0.,32.)-P);
    vec3 n=normalize(N), t=normalize(T);
    float v=dot(n,V);
    float groove=UV.x*6.283185*264.;
    float rib=cos(groove);
    float detail=smoothstep(.0,.36,v);
    vec3 b=normalize(n+.035*t*sin(groove)*detail);
    vec3 r=reflect(-V,b);
    float edge=1.-abs(dot(b,V));
    float a = r.y-.32*r.x+.17*r.z+.14*sin(P.x+time*.24);
    float wave = .36*sin(r.x*3.1+r.z*1.5+time*.25)+.24*P.y;
    float shine = r.x + r.z*.5 + .13*P.x;
    vec3 deep=vec3(.041,.028,.096);
    vec3 purple=vec3(.32,.17,.87);
    vec3 ice=vec3(.65,.75,1.);
    vec3 lilac=vec3(.67,.54,1.);
    vec3 silver=vec3(1.,.97,1.);
    vec3 color=deep+vec3(.07,.05,.14)*(.5+.5*r.y);
    color+=mix(purple,lilac,.5+.5*r.x)*(.50*band(a+.48,.49)+.18);
    color+=ice*band(a-.69,.48)*.8;
    color+=silver*band(a-.78,.14)*.57;
    color+=mix(ice,lilac,smoothstep(-.8,.9,P.x))*.46*band(shine-.63+wave*.32,.37);
    color+=silver*band(shine-.73+wave*.32,.054)*.63;
    color+=purple*.63*band(a+.89,.25);
    color+=ice*.95*band(a+.96,.075);
    color+=lilac*.50*band(shine+1.06,.14);
    color+=silver*.35*band(shine+1.06,.031);
    color*=1.-.78*band(a-.25,.20);
    color*=.65+.35*smoothstep(-1.,1.,P.z);
    color+=vec3(.70,.44,1.)*pow(edge,3.)*.89;
    color+=vec3(.78,.84,1.)*pow(edge,7.)*.8;
    color+=silver*pow(max(0.,dot(r,normalize(vec3(.42,.6,.56)))),16.)*.92;
    color+=vec3(.27,.52,.94)*band(shine+wave+.45,.34)*(.5-.5*r.y);
    color+=vec3(.33,.14,.45)*band(a-wave-.33,.38)*smoothstep(.0,1.4,P.x);
    color*=.87+.098*rib*detail;
    color+=vec3(.16,.14,.21)*pow(max(0.,sin(groove)),6.)*detail;
    color*=pow(UV.y,1.05);
    color=pow(max(color,vec3(.0)),vec3(1.46));
    color*=vec3(.71,.68,.61);
    color+=vec3(.18,.23,.34)*band(a+.01,.15)*abs(r.x);
    color=mix(color,vec3(dot(color,vec3(.26,.46,.28))),.15);
    color+=vec3(.055,.34,.52)*band(shine-.63,.4)*smoothstep(0.,2.3,-P.x+P.y*.4);
    color+=vec3(.38,.10,.155)*band(a+.52,.39)*smoothstep(.0,2.5,P.x-P.y*.4);
    gl_FragColor=vec4(color,1.);
  }`;
  const program = gl.createProgram();
  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program, sh);
  }
  compile(gl.VERTEX_SHADER, vertex);
  compile(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  const { cos, sin, hypot, PI } = Math,
    TAU = 2 * PI;
  const mul = (v, k) => v.map((x) => x * k),
    plus = (a, b) => a.map((x, i) => x + b[i]),
    sub = (a, b) => a.map((x, i) => x - b[i]);
  const unit = (v) => mul(v, 1 / hypot(...v));
  const cross = ([x, y, z], [u, v, w]) => [y * w - z * v, z * u - x * w, x * v - y * u];
  function curve(a) {
    return [sin(a) + 2 * sin(2 * a), cos(a) - 2 * cos(2 * a), -1.18 * sin(3 * a)];
  }
  // Resample by arc length to keep the ribs evenly spaced.
  const lengths = [0],
    count = 2400;
  for (let i = 1; i <= count; i++)
    lengths.push(
      lengths[i - 1] + hypot(...sub(curve((i * TAU) / count), curve(((i - 1) * TAU) / count))),
    );
  const points = 230,
    sides = 64,
    rings = [],
    data = [],
    indices = [];
  for (let i = 0, k = 1; i <= points; i++) {
    const s = (i / points) * lengths[count];
    while (k < count && lengths[k] < s) k++;
    const a = ((k - 1 + (s - lengths[k - 1]) / (lengths[k] - lengths[k - 1])) * TAU) / count;
    const p = curve(a),
      t = unit(sub(curve(a + 0.001), curve(a - 0.001)));
    const x = unit(cross(t, [0, 0, 1])),
      y = cross(t, x);
    const twist = sin(3 * a + 0.3) * 1.09 + 0.6;
    const u = plus(mul(x, cos(twist)), mul(y, sin(twist)));
    rings.push({ p, t, u, w: cross(t, u), a });
  }
  for (let i = 0; i <= points; i++) {
    const { p, t, u, w, a } = rings[i];
    const width = 1.18 + 0.12 * cos(a * 3 - 0.35),
      depth = 0.48 + 0.036 * sin(a * 3);
    for (let j = 0; j < sides; j++) {
      const angle = (j * TAU) / sides,
        c = cos(angle),
        s = sin(angle);
      const pos = plus(p, plus(mul(u, c * width), mul(w, s * depth)));
      const n = unit(plus(mul(u, c / width), mul(w, s / depth)));
      let occ = 0;
      for (let l = 0; l < points; l += 5) {
        const other = rings[l].p,
          dx = other[0] - pos[0],
          dy = other[1] - pos[1],
          dz = other[2] - pos[2];
        const d2 = dx * dx + dy * dy + dz * dz;
        const face = dx * n[0] + dy * n[1] + dz * n[2];
        if (face > 0.0) occ += face / (d2 * d2);
      }
      data.push(...pos, ...n, ...t, i / points, Math.exp(-0.32 * occ));
      if (i < points) {
        const f = i * sides + j,
          g = i * sides + ((j + 1) % sides);
        indices.push(f, g, f + sides, g, g + sides, f + sides);
      }
    }
  }
  function buffer(target, values) {
    gl.bindBuffer(target, gl.createBuffer());
    gl.bufferData(target, values, gl.STATIC_DRAW);
  }
  buffer(gl.ARRAY_BUFFER, new Float32Array(data));
  buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices));
  for (const [name, size, index] of [
    ["aPosition", 3, 0],
    ["aNormal", 3, 3],
    ["aTangent", 3, 6],
    ["aUV", 2, 9],
  ]) {
    const loc = gl.getAttribLocation(program, name);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 44, 4 * index);
    gl.enableVertexAttribArray(loc);
  }
  const rot = gl.getUniformLocation(program, "angles"),
    scale = gl.getUniformLocation(program, "scale"),
    clock = gl.getUniformLocation(program, "time");
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.clearColor(0, 0, 0, 0);
  let covered = false;
  document.addEventListener("previewstate", (e) => {
    covered = e.detail;
    last = 0;
    wake();
  });
  let time = 0,
    last = 0,
    id,
    visible = true,
    playing = !reduce.matches,
    dragging = false,
    x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    mx = 0,
    my = 0;
  function draw() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(clock, time);
    gl.uniform3f(
      rot,
      0.3 + x + 0.27 * sin(time * 0.48),
      -0.31 + y + 0.31 * sin(time * 0.35),
      0.24 + 0.27 * sin(time * 0.31),
    );
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  }
  let budget = 1080,
    slowFrames = 0;
  function size() {
    const dpr = Math.min(2, Math.max(devicePixelRatio, 1.35), budget / canvas.clientWidth);
    if (
      canvas.width === Math.round(canvas.clientWidth * dpr) &&
      canvas.height === Math.round(canvas.clientHeight * dpr)
    )
      return;
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const amount = Math.min(canvas.width / 9.88, canvas.height / 8.95);
    gl.uniform2f(scale, (amount * 2.32) / canvas.width, (amount * 2) / canvas.height);
    draw();
  }
  function step(now) {
    const elapsed = last ? now - last : 0;
    if (elapsed > 0 && elapsed < 15) {
      id = 0;
      wake();
      return;
    }
    if (elapsed > 52 && playing) {
      if (++slowFrames >= 5 && budget > 620) {
        budget = Math.max(620, Math.floor(budget * 0.78));
        slowFrames = 0;
        size();
      }
    } else slowFrames = 0;
    const dt = Math.min(elapsed * 0.001, 0.115);
    last = now;
    if (playing) time += dt;
    const ease = 1 - Math.exp(-dt * 10);
    x += (tx + mx - x) * ease;
    y += (ty + my - y) * ease;
    draw();
    id = 0;
    if (playing || Math.abs(tx + mx - x) + Math.abs(ty + my - y) > 0.001) wake();
  }
  function wake() {
    if (!id && !covered && !document.hidden && visible) id = requestAnimationFrame(step);
  }
  size();
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = 0;
    wake();
  }).observe(canvas);
  document.addEventListener("visibilitychange", () => {
    last = 0;
    wake();
  });
  function toggle(value) {
    playing = value;
    last = 0;
    control.setAttribute("aria-label", playing ? "Pause animation" : "Play animation");
    control.dataset.mode = playing ? "playing" : "paused";
    wake();
  }
  control.addEventListener("click", () => toggle(!playing));
  reduce.addEventListener("change", () => {
    mx = my = 0;
    toggle(!reduce.matches);
  });
  let start;
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
    start = [e.clientX, e.clientY, tx, ty];
    mx = my = 0;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (dragging) {
      tx = start[2] + (e.clientY - start[1]) * 0.009;
      ty = start[3] + (e.clientX - start[0]) * 0.009;
    } else if (playing && e.pointerType === "mouse") {
      mx = (e.offsetY / canvas.clientHeight - 0.5) * 0.4;
      my = (e.offsetX / canvas.clientWidth - 0.5) * 0.58;
    }
    wake();
  });
  canvas.addEventListener("lostpointercapture", () => {
    dragging = false;
  });
  canvas.addEventListener("pointerleave", () => {
    mx = my = 0;
    wake();
  });
  canvas.addEventListener("keydown", (e) => {
    if (!["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    tx += e.key === "ArrowUp" ? -0.25 : e.key === "ArrowDown" ? 0.25 : 0;
    ty += e.key === "ArrowLeft" ? -0.25 : e.key === "ArrowRight" ? 0.25 : 0;
    wake();
  });
  canvas.addEventListener("webglcontextlost", () => {
    covered = true;
    toggle(false);
    canvas.tabIndex = -1;
    stage.classList.remove("ready");
  });
  stage.classList.add("ready");
  canvas.tabIndex = 0;
  toggle(playing);
})();
