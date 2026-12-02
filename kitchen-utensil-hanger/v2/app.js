// Kitchen Utensil Hanger v2 — packing and knock-off lab (UI).
'use strict';
(function () {
  const M = window.HangerModel, S = window.HangerSim, V = window.HangerMeshes;
  const STORE = 'utensil-hanger-v2.1';
  const CX = M.RACK_W / 2, CZ = 40;
  const toScene = (x, y, z) => new THREE.Vector3(x - CX, z - CZ, y);
  const clone = o => JSON.parse(JSON.stringify(o));
  const $ = id => document.getElementById(id);

  const SLIDERS = [
    ['ridge', 'Ridge out from wall', 30, 62, 1, 'mm', 8],
    ['drop', 'Top peg above ridge', 70, 125, 1, 'mm', 12],
    ['rowGap', 'Ridge above bottom peg', 45, 90, 1, 'mm', 10],
    ['tiltTop', 'Top peg tilt', 10, 55, 1, '°', 8],
    ['tiltBot', 'Bottom peg tilt', 0, 35, 1, '°', 8],
    ['pegLen', 'Peg length', 24, 44, 1, 'mm', 5],
    ['lip', 'Knob height', 0, 2.4, 0.1, 'mm', 0.6],
    ['friction', 'Grip between loop and peg', 0.1, 0.6, 0.01, '', 0.08],
    ['mount', 'Rail bottom above switch', 200, 420, 5, 'mm', 40]
  ];
  const ITEM_SLIDERS = [
    ['length', 'Length below hole', 180, 460, 1, 'mm'],
    ['width', 'Widest part', 24, 270, 1, 'mm'],
    ['hole', 'Hole or loop inside', 8, 26, 0.5, 'mm'],
    ['mass', 'Weight', 30, 400, 5, 'g']
  ];

  // ---------------------------------------------------------------- state
  const state = {
    params: { ...M.DEFAULT_PARAMS }, layout: clone(M.DEFAULT_LAYOUT), utensils: clone(M.UTENSILS),
    selected: 'turner', rest: null, restPose: null, summary: null, progress: 0, gen: 0,
    world: null, replay: null, playing: false, frame: 0, speed: 0.25,
    showBoxes: false, searching: false, undo: null, drag: null, dirty: true, queuedFrame: false
  };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (saved && saved.version === 1) {
      Object.assign(state.params, saved.params);
      const ids = new Set(M.UTENSILS.map(u => u.id));
      if (Array.isArray(saved.layout) && saved.layout.length && saved.layout.every(e => ids.has(e.id))) state.layout = saved.layout;
      for (const u of state.utensils) Object.assign(u, (saved.edits || {})[u.id] || {});
    }
  } catch (e) { /* storage unavailable: start from the defaults */ }

  function save() {
    try {
      const edits = {};
      state.utensils.forEach((u, i) => {
        const base = M.UTENSILS[i];
        if (JSON.stringify(u) !== JSON.stringify(base)) edits[u.id] = { parts: u.parts, hole: u.hole, mass: u.mass };
      });
      localStorage.setItem(STORE, JSON.stringify({ version: 1, params: state.params, layout: state.layout, edits }));
    } catch (e) { /* ignore */ }
  }

  const defOf = id => state.utensils.find(u => u.id === id);
  const config = () => ({
    params: { ...state.params }, layout: clone(state.layout),
    utensils: clone(state.utensils.filter(u => state.layout.some(e => e.id === u.id)))
  });

  // ---------------------------------------------------------------- worker pool
  // Kept deliberately small so testing never takes over the computer: at most two background
  // threads, which are shut down (freeing their memory) once there has been nothing to do.
  const MAX_WORKERS = 2, IDLE_MS = 15000;
  const CANCELLED = { cancelled: true };
  const pool = (function () {
    let workers = [], queue = [], inlineBusy = false, unavailable = false, idleTimer = 0;
    const count = Math.max(1, Math.min(MAX_WORKERS, (navigator.hardwareConcurrency || 2) - 1));
    const long = job => job.tag === 'search' || job.tag === 'compare';
    const take = () => { const i = queue.findIndex(j => !(document.hidden && long(j))); return i < 0 ? null : queue.splice(i, 1)[0]; };
    function stop(w) { w.terminate(); workers = workers.filter(v => v !== w); }
    function fallBack() {
      unavailable = true;
      const running = workers.map(w => w.job).filter(Boolean);
      workers.slice().forEach(stop);
      queue.unshift(...running); pump();
    }
    function spawn() {
      const w = new Worker('worker.js');
      w.job = null;
      w.onmessage = e => {
        const job = w.job; w.job = null;
        if (job) { if (e.data.error) job.reject(new Error(e.data.error)); else job.resolve(e.data.result); }
        pump();
      };
      w.onerror = e => { e.preventDefault(); fallBack(); };
      workers.push(w);
    }
    function pump() {
      clearTimeout(idleTimer);
      if (queue.length && !unavailable) {
        try { while (workers.length < count) spawn(); } catch (e) { unavailable = true; }
      }
      if (unavailable) {
        // No workers (for example opened as a local file): run on the page, one task at a time.
        if (inlineBusy || !queue.length) return;
        inlineBusy = true;
        setTimeout(() => {
          const job = take(); inlineBusy = false;
          if (job) { try { job.resolve(S.runTask(job.config, job.task)); } catch (err) { job.reject(err); } pump(); }
        }, 0);
        return;
      }
      for (const w of workers) {
        if (w.job) continue;
        const job = take();
        if (!job) break;
        w.job = job;
        w.postMessage({ config: job.config, task: job.task });
      }
      if (workers.every(w => !w.job)) idleTimer = setTimeout(() => workers.slice().forEach(stop), IDLE_MS);
    }
    document.addEventListener('visibilitychange', pump);
    return {
      get size() { return unavailable ? 1 : count; },
      run(cfg, task, tag, urgent) {
        return new Promise((resolve, reject) => {
          queue[urgent ? 'unshift' : 'push']({ config: cfg, task, tag, resolve, reject });
          pump();
        });
      },
      // Drop waiting jobs; with `now`, also stop the ones already running.
      cancel(tag, now) {
        queue = queue.filter(j => { if (j.tag !== tag) return true; j.reject(CANCELLED); return false; });
        if (now) workers.filter(w => w.job && w.job.tag === tag).forEach(w => { w.job.reject(CANCELLED); stop(w); });
        pump();
      }
    };
  })();
  const report = err => { if (err !== CANCELLED) { console.error(err); toast('Simulator error: see the console'); } };

  // Nothing is drawn unless something changed, so an idle page uses no CPU or GPU.
  let last = 0;
  function request() { if (!state.queuedFrame) { state.queuedFrame = true; requestAnimationFrame(animate); } }
  function redraw() { state.dirty = true; request(); }

  // ---------------------------------------------------------------- page
  const slider = ([key, label, min, max, step], prefix) =>
    `<div><div class="slider-label"><span>${label}</span><span id="${prefix}Val_${key}" class="mono slider-val"></span></div>
     <input id="${prefix}_${key}" type="range" min="${min}" max="${max}" step="${step}" aria-label="${label}" /></div>`;

  $('app').innerHTML = `
    <header class="header">
      <div class="brand">
        <div class="badge-logo mono">v2</div>
        <div>
          <div class="title">Utensil Hanger v2 — Packing &amp; Knock-off Lab</div>
          <div class="subtitle">Two staggered peg rows on a 52 cm wall &bull; Does taking one off knock another off?</div>
        </div>
      </div>
      <div class="toolbar">
        <div class="seg" id="designSeg">${Object.entries(M.DESIGNS).map(([k, d]) => `<button data-design="${k}" title="${d.note}">${d.name}</button>`).join('')}</div>
        <button id="btnBoxes" class="btn" aria-pressed="false">Collision boxes</button>
        <button id="btnReset" class="btn">Reset all</button>
      </div>
    </header>

    <main class="main-grid">
      <section class="col">
        <div id="threeViewportBox" class="viewport-box">
          <div id="threeContainer"></div>
          <div class="overlay-tl">
            <button data-cam="iso" class="btn btn-sm btn-primary cam-btn">3/4</button>
            <button data-cam="front" class="btn btn-sm cam-btn">Front</button>
            <button data-cam="side" class="btn btn-sm cam-btn">Side</button>
            <button data-cam="top" class="btn btn-sm cam-btn">Top</button>
            <button id="btnZoomOut" class="btn btn-sm" aria-label="Zoom out">&minus;</button>
            <button id="btnZoomIn" class="btn btn-sm" aria-label="Zoom in">+</button>
          </div>
          <div class="overlay-tr mono" aria-live="polite">
            <div id="statusTitle" class="status-title">Settling the rack…</div>
            <div id="statusSub" class="status-sub"></div>
          </div>
          <div class="overlay-bl">
            <span><span class="dot" style="background:#38bdf8;"></span>Held</span>
            <span><span class="dot" style="background:#f59e0b;"></span>Bumped</span>
            <span><span class="dot" style="background:#fb7185;"></span>Knocked off</span>
            <span><span class="dot" style="background:#c084fc;"></span>Riding knob</span>
          </div>
        </div>

        <div class="card">
          <div class="playback-row">
            <div class="row">
              <button id="btnPlay" class="btn btn-primary btn-sm" style="min-width:64px;" disabled>Play</button>
              <button id="btnRestart" class="btn btn-sm" disabled>Restart</button>
              <button id="btnRest" class="btn btn-sm" disabled>Back to rest</button>
              <div class="speed-group">
                ${[0.1, 0.25, 0.5, 1].map(v => `<button data-speed="${v}" class="speed-btn${v === 0.25 ? ' active' : ''}">${v}&times;</button>`).join('')}
              </div>
            </div>
            <span id="playLabel" class="mono note">Click any cell below to watch that pull</span>
          </div>
          <input id="scrub" type="range" min="0" max="1000" value="0" aria-label="Replay position" disabled />
        </div>

        <div class="card">
          <div class="card-head">
            <span class="card-title">Knock-off test: every utensil, six ways</span>
            <span id="score" class="pill mono">…</span>
          </div>
          <div class="progress"><div id="progressBar"></div></div>
          <div class="table-wrap">
            <table class="matrix mono">
              <thead>
                <tr><th></th><th colspan="3">Careful</th><th colspan="3">Quick one-hand</th></tr>
                <tr><th>Utensil</th><th>Hole</th><th>Middle</th><th>End</th><th>Hole</th><th>Middle</th><th>End</th></tr>
              </thead>
              <tbody id="matrixBody"></tbody>
            </table>
          </div>
          <div class="note"><strong>&check;</strong> nothing came off &bull; <strong>!</strong> another loop reached its knob &bull; <strong>&times;2</strong> two utensils knocked off.
            Columns say where you grab. Careful tries up to four ways out and keeps the best; quick must be clean drifting left and right.</div>
        </div>
      </section>

      <section class="col">
        <div class="card">
          <div class="card-head"><span class="card-title">This rack</span><span id="designNote" class="note"></span></div>
          <div class="stat-grid mono" id="stats"></div>
          <div id="warnings" class="note"></div>
        </div>

        <div class="card">
          <div class="card-head">
            <span class="card-title">Layout (drag a utensil to move its peg)</span>
            <span id="searchNote" class="note mono"></span>
          </div>
          <div class="canvas-box" id="frontBox"><canvas id="frontCanvas" aria-label="Front view of the rack"></canvas></div>
          <div class="row">
            <button id="btnSearch" class="btn btn-primary btn-sm">Search for a better layout</button>
            <button id="btnUndo" class="btn btn-sm" disabled>Undo search</button>
            <button id="btnDefaultLayout" class="btn btn-sm">Default layout</button>
          </div>
          <div class="note">Testing uses at most two CPU cores. A search tries up to 100 layouts (a few minutes); stop it any time to keep the best so far.</div>
        </div>

        <div class="card">
          <div class="card-head"><span class="card-title">Utensils</span><span id="rackCount" class="pill mono"></span></div>
          <div class="chips" id="chips"></div>
          <div class="card-head">
            <strong id="itemName" style="font-size:12px;"></strong>
            <div class="row">
              <button id="btnMoveLeft" class="btn btn-sm" aria-label="Move peg left">&larr;</button>
              <button id="btnMoveRight" class="btn btn-sm" aria-label="Move peg right">&rarr;</button>
              <button id="btnRow" class="btn btn-sm">Other row</button>
              <button id="btnToggle" class="btn btn-sm"></button>
            </div>
          </div>
          <div class="slider-grid">${ITEM_SLIDERS.map(s => slider(s, 'item')).join('')}</div>
          <div class="note">Sizes are estimates from your photo. Measure your own and set them here.</div>
        </div>

        <div class="card">
          <div class="card-head"><span class="card-title">Side view of the selected utensil</span><span id="sideNote" class="note mono"></span></div>
          <div class="canvas-box" style="height:440px;"><canvas id="sideCanvas" aria-label="Side view of the selected utensil"></canvas></div>
        </div>

        <div class="card">
          <div class="card-head"><span class="card-title">Hanger dimensions</span><span id="fitNote" class="note mono"></span></div>
          <div class="slider-grid">${SLIDERS.map(s => slider(s, 'param')).join('')}</div>
        </div>

        <div class="card">
          <div class="card-head"><span class="card-title">Compare</span></div>
          <div class="row">
            <button id="btnCompare" class="btn btn-sm">Compare designs A, B, C</button>
            <select id="sweepParam" aria-label="Setting to sweep">${SLIDERS.filter(s => s[0] !== 'mount').map(s => `<option value="${s[0]}">${s[1]}</option>`).join('')}</select>
            <button id="btnSweep" class="btn btn-sm">Try 5 values</button>
          </div>
          <div class="table-wrap"><table class="mono" id="compareTable"></table></div>
        </div>

        <div class="card">
          <div class="card-head"><span class="card-title">3D print files</span></div>
          <div class="row">
            <button id="btnRailSTL" class="btn btn-sm">Rail module (print 3)</button>
            <button id="btnPegSTL" class="btn btn-sm">Peg plate</button>
            <button id="btnPinSTL" class="btn btn-sm">Joining pins</button>
          </div>
          <div class="note">Stand each rail module on its end (no supports; rotate 45&deg; on the bed if the note above says diagonal). Pegs lie flat on their sides.
            Sockets are ${M.SOCKET.w} &times; ${M.SOCKET.h} mm for a ${M.PLUG.w} &times; ${M.PLUG.h} mm plug, so print one peg first to check the fit.</div>
        </div>
      </section>
    </main>
    <div id="toast" class="toast" role="status"></div>
  `;

  let toastTimer = 0;
  function toast(text) {
    const el = $('toast');
    el.textContent = text; el.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.style.opacity = '0'; }, 2800);
  }

  // ---------------------------------------------------------------- 3D scene
  const container = $('threeContainer'), viewportBox = $('threeViewportBox');
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b1220);
  const camera = new THREE.PerspectiveCamera(34, 1, 5, 8000);
  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    container.appendChild(renderer.domElement);
  } catch (e) {
    container.innerHTML = '<p class="note" style="padding:60px 16px;">The 3D view needs WebGL. The tests and 2D views still work.</p>';
  }
  scene.add(new THREE.AmbientLight(0xdbeafe, 0.62));
  const key = new THREE.DirectionalLight(0xffffff, 0.8); key.position.set(-300, 420, 600); scene.add(key);
  const fill = new THREE.DirectionalLight(0x93c5fd, 0.4); fill.position.set(500, 100, 250); scene.add(fill);

  const railMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6, metalness: 0.1 });
  const pegMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45, metalness: 0.1 });
  const groups = { kitchen: new THREE.Group(), rail: new THREE.Group(), pegs: new THREE.Group(), items: new THREE.Group() };
  Object.values(groups).forEach(g => scene.add(g));
  let models = [];

  function emptyGroup(g) {
    g.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material && o.material !== railMat && o.material !== pegMat) o.material.dispose();
    });
    while (g.children.length) g.remove(g.children[0]);
  }

  function rebuildScene() {
    const p = state.params;
    state.world = S.createWorld(config());
    const geom = state.world.geom;
    emptyGroup(groups.kitchen); groups.kitchen.add(V.kitchen(p.mount, toScene));
    emptyGroup(groups.rail);
    const railGeo = V.trisGeometry(M.buildRailMesh(p)), edgeGeo = new THREE.EdgesGeometry(railGeo, 25);
    for (let i = 0; i < M.MODULES; i++) {
      const mesh = new THREE.Mesh(railGeo, railMat), edges = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: 0x1e293b }));
      for (const o of [mesh, edges]) { o.position.set(i * M.MODULE_W - CX, -CZ, 0); groups.rail.add(o); }
    }
    emptyGroup(groups.pegs);
    const pegGeo = { top: V.trisGeometry(M.buildPegMesh(p, 'top')), bot: V.trisGeometry(M.buildPegMesh(p, 'bot')) };
    for (const b of state.world.bodies) {
      const mesh = new THREE.Mesh(pegGeo[b.row], pegMat);
      mesh.position.copy(toScene(b.peg.A[0], b.peg.A[1], b.peg.A[2]));
      groups.pegs.add(mesh);
    }
    emptyGroup(groups.items);
    models = state.world.bodies.map(b => {
      const m = V.utensil(defOf(b.id), b);
      m.boxes.visible = state.showBoxes;
      m.group.visible = false;
      groups.items.add(m.group);
      return m;
    });
    $('fitNote').textContent = (() => {
      const f = M.printFit(geom), size = `Rail ${geom.height.toFixed(0)} × ${geom.depth.toFixed(0)} mm`;
      return `${size} · ${f.straight ? 'fits a 180 mm bed' : f.diagonal ? 'fits 180 mm bed diagonally' : 'too big for a 180 mm bed'}`;
    })();
  }

  const rotation = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  function sceneQuat(s, out) {
    const [w, x, y, z] = [s[3], s[4], s[5], s[6]];
    const r = [
      [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
      [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
      [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]
    ];
    const k = [0, 2, 1];
    rotation.set(
      r[k[0]][k[0]], r[k[0]][k[1]], r[k[0]][k[2]], 0,
      r[k[1]][k[0]], r[k[1]][k[1]], r[k[1]][k[2]], 0,
      r[k[2]][k[0]], r[k[2]][k[1]], r[k[2]][k[2]], 0,
      0, 0, 0, 1);
    return out.setFromRotationMatrix(rotation);
  }

  // The poses currently on screen: a replay frame, or the resting rack.
  function currentPose() {
    if (state.replay) {
      const f = state.replay.frames, i = Math.min(f.length - 1, Math.floor(state.frame)), j = Math.min(f.length - 1, i + 1);
      return { a: f[i], b: f[j], u: Math.min(1, state.frame - i) };
    }
    return state.restPose ? { a: state.restPose, b: state.restPose, u: 0 } : null;
  }
  function statusOf(index, s) {
    if (state.replay) {
      if (s[10]) return 'held';
      if (!s[7]) return 'off';
      if (s[9]) return 'bumped';
    }
    const r = state.rest && state.rest[index];
    if (r && r.off) return 'off';
    if (r && r.riding) return 'riding';
    return null;
  }
  const TINT = { held: [0x0ea5e9, 0.55], off: [0xf43f5e, 0.65], bumped: [0xf59e0b, 0.45], riding: [0xa855f7, 0.45], selected: [0x38bdf8, 0.3] };

  function applyPose() {
    const pose = currentPose();
    models.forEach((m, i) => {
      const a = pose && pose.a[i], b = pose && pose.b[i];
      if (!a) { m.group.visible = false; return; }
      m.group.visible = !b[8];
      if (!m.group.visible) return;
      m.group.position.copy(toScene(a[0], a[1], a[2])).lerp(toScene(b[0], b[1], b[2]), pose.u);
      sceneQuat(a, qa); sceneQuat(b, qb);
      m.group.quaternion.copy(qa).slerp(qb, pose.u);
      const status = statusOf(i, a) || (!state.replay && state.world.bodies[i].id === state.selected ? 'selected' : null);
      const [color, power] = status ? TINT[status] : [0x000000, 0];
      m.materials.forEach(mt => { mt.emissive.setHex(color); mt.emissiveIntensity = power; });
    });
  }

  // Camera
  const cam = { target: new THREE.Vector3(0, -150, 40), radius: 1250, theta: 0.55, phi: 1.36, preset: 'iso', pointers: new Map(), pinch: 0, last: null };
  function updateCamera() {
    cam.phi = Math.max(0.08, Math.min(Math.PI - 0.15, cam.phi));
    cam.radius = Math.max(180, Math.min(3600, cam.radius));
    camera.position.set(
      cam.target.x + cam.radius * Math.sin(cam.phi) * Math.sin(cam.theta),
      cam.target.y + cam.radius * Math.cos(cam.phi),
      cam.target.z + cam.radius * Math.sin(cam.phi) * Math.cos(cam.theta));
    camera.lookAt(cam.target);
    request();
  }
  function setCamera(name) {
    cam.preset = name;
    const aspect = (container.clientWidth || 800) / (container.clientHeight || 500);
    const f = aspect < 1.15 ? Math.min(2, 1.15 / Math.max(0.45, aspect)) : 1;
    const views = {
      iso: [0, -130, 40, 1270, 0.55, 1.33], front: [0, -120, 0, 1220, 0, Math.PI / 2],
      side: [0, -120, 80, 1230, -Math.PI / 2, Math.PI / 2], top: [0, 0, 60, 1180, 0, 0.1]
    };
    const [x, y, z, r, theta, phi] = views[name];
    cam.target.set(x, y, z); cam.radius = r * f; cam.theta = theta; cam.phi = phi;
    updateCamera();
  }
  if (renderer) {
    const el = renderer.domElement;
    el.addEventListener('pointerdown', e => {
      cam.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey });
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', e => {
      const prev = cam.pointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      prev.x = e.clientX; prev.y = e.clientY;
      if (cam.pointers.size === 2) {
        const [a, b] = Array.from(cam.pointers.values()), d = Math.hypot(a.x - b.x, a.y - b.y);
        if (cam.pinch > 0 && d > 0) cam.radius *= cam.pinch / d;
        cam.pinch = d;
      } else if (prev.pan) {
        const k = cam.radius * 0.0008;
        cam.target.x -= dx * k * Math.cos(cam.theta); cam.target.z += dx * k * Math.sin(cam.theta); cam.target.y += dy * k;
      } else { cam.theta -= dx * 0.006; cam.phi -= dy * 0.006; }
      updateCamera();
    });
    const end = e => { cam.pointers.delete(e.pointerId); if (cam.pointers.size < 2) cam.pinch = 0; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('wheel', e => { e.preventDefault(); cam.radius *= e.deltaY > 0 ? 1.08 : 0.92; updateCamera(); }, { passive: false });
  }
  function resize() {
    const h = Math.max(300, Math.min(700, Math.round((window.innerHeight || 800) * 0.56)));
    viewportBox.style.height = h + 'px';
    const w = viewportBox.clientWidth;
    if (renderer && w > 0) { camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, true); }
    redraw();
  }

  // ---------------------------------------------------------------- 2D views
  function prepare(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return null;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }
  function hull(points) {
    const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = list => { const out = []; for (const q of list) { while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop(); out.push(q); } out.pop(); return out; };
    return half(p).concat(half(p.slice().reverse()));
  }
  // Outline of each collision box of body `index` in the pose, projected onto two axes.
  function outlines(index, s, u, v) {
    const b = state.world.bodies[index];
    const probe = { p: [s[0], s[1], s[2]], R: null };
    const [w, x, y, z] = [s[3], s[4], s[5], s[6]];
    probe.R = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
    return b.parts.map(p => {
      const pts = [];
      for (let m = 0; m < 8; m++) {
        const q = S.toWorld(probe, p.c[0] + (m & 1 ? p.h[0] : -p.h[0]), p.c[1] + (m & 2 ? p.h[1] : -p.h[1]), p.c[2] + (m & 4 ? p.h[2] : -p.h[2]));
        pts.push([q[u], q[v]]);
      }
      return hull(pts);
    });
  }
  const FILL = { held: '56,189,248', off: '251,113,133', bumped: '245,158,11', riding: '192,132,252', selected: '56,189,248' };
  function polygon(ctx, pts, map) {
    ctx.beginPath();
    pts.forEach((q, i) => { const [X, Y] = map(q[0], q[1]); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
    ctx.closePath();
  }

  let frontMap = null, frontHits = [];
  function drawFront() {
    if (!state.world) return;
    const geom = state.world.geom, mount = state.params.mount;
    const x0 = -45, x1 = 565, z0 = -480, z1 = geom.height + 25;
    const box = $('frontBox'), wanted = Math.round(box.clientWidth * (z1 - z0) / (x1 - x0));
    if (box.clientWidth && Math.abs(box.clientHeight - wanted) > 2) box.style.height = wanted + 'px';
    const c = prepare($('frontCanvas'));
    if (!c) return;
    const { ctx, w, h } = c, k = Math.min(w / (x1 - x0), h / (z1 - z0));
    const map = (x, z) => [(x - x0) * k, h - (z - z0) * k];
    frontMap = { k, h, x0, z0 };
    const rect = (a, b, d, e, fillStyle) => { const [X, Y] = map(a, e); ctx.fillStyle = fillStyle; ctx.fillRect(X, Y, (b - a) * k, (e - d) * k); };
    const S0 = M.SITE, left = -S0.sideGap, right = M.RACK_W + S0.sideGap, switchTop = -mount;
    rect(left, x1, z0, z1, '#111c33');
    rect(left, x1, z0, switchTop + S0.tileAboveSwitch, '#16223c');
    rect(right, x1, switchTop + S0.cabinetAboveSwitch, z1, '#4b4a45');
    rect(S0.switchX0, S0.switchX1, switchTop - S0.switchH, switchTop, '#8d897e');
    rect(0, M.RACK_W, 0, geom.height, '#26354d');
    ctx.strokeStyle = '#3b4c69'; ctx.lineWidth = 1;
    for (let i = 1; i < M.MODULES; i++) { ctx.beginPath(); ctx.moveTo(...map(i * M.MODULE_W, 0)); ctx.lineTo(...map(i * M.MODULE_W, geom.height)); ctx.stroke(); }
    ctx.fillStyle = '#506283';
    for (const z of [geom.zBot, geom.zPegTop]) for (let i = 0; i < M.NUM_SOCKETS; i++) { const [X, Y] = map(M.socketX(i), z); ctx.fillRect(X - 1.5, Y - 1.5, 3, 3); }
    ctx.font = '10px ui-monospace, Menlo, monospace'; ctx.fillStyle = '#94a3b8'; ctx.textAlign = 'left';
    ctx.fillText('switch', ...map(S0.switchX0, switchTop - S0.switchH - 16));
    ctx.save(); ctx.fillStyle = '#d6d3c9'; ctx.fillText('cab.', ...map(right + 4, z1 - 20)); ctx.restore();
    ctx.setLineDash([4, 4]); ctx.strokeStyle = '#94a3b8';
    ctx.beginPath(); ctx.moveTo(...map(left, z0)); ctx.lineTo(...map(left, z1)); ctx.moveTo(...map(right, z0)); ctx.lineTo(...map(right, z1)); ctx.stroke();
    ctx.setLineDash([]);

    frontHits = [];
    const pose = currentPose();
    const order = state.world.bodies.map((b, i) => i).sort((a, b) => (state.world.bodies[a].row === 'bot' ? 0 : 1) - (state.world.bodies[b].row === 'bot' ? 0 : 1));
    const labels = [];
    for (const i of order) {
      const b = state.world.bodies[i], s = pose && pose.a[i];
      const peg = map(b.peg.A[0], b.peg.A[2]);
      if (s && !s[8]) {
        const sel = b.id === state.selected, status = statusOf(i, s);
        const rgb = FILL[status] || (sel ? FILL.selected : b.row === 'top' ? '251,146,120' : '45,212,170');
        const shapes = outlines(i, s, 0, 2);
        for (const pts of shapes) {
          polygon(ctx, pts, map);
          ctx.fillStyle = `rgba(${rgb},${sel || status ? 0.5 : 0.24})`; ctx.fill();
          ctx.strokeStyle = `rgba(${rgb},${sel ? 1 : 0.8})`; ctx.lineWidth = sel ? 2 : 1; ctx.stroke();
          frontHits.push({ id: b.id, pts: pts.map(q => map(q[0], q[1])) });
        }
        const tip = shapes[shapes.length - 1];
        labels.push([b, tip.reduce((a, q) => a + q[0], 0) / tip.length, Math.min(...tip.map(q => q[1]))]);
      }
      ctx.beginPath(); ctx.arc(peg[0], peg[1], b.id === state.selected ? 6 : 4, 0, Math.PI * 2);
      ctx.fillStyle = b.row === 'top' ? '#fb9278' : '#2dd4aa'; ctx.fill();
      frontHits.push({ id: b.id, peg });
    }
    ctx.textAlign = 'center';
    labels.forEach(([b, x, z], i) => {
      const [X, Y] = map(x, z);
      ctx.fillStyle = b.id === state.selected ? '#e0f2fe' : '#cbd5e1';
      ctx.fillText(defOf(b.id).short, X, Math.min(h - 3, Y + 11 + (i % 2) * 10));
    });
    if (state.drag && state.drag.target) {
      const t = state.drag.target, [X, Y] = map(M.socketX(t.socket), t.row === 'top' ? geom.zPegTop : geom.zBot);
      ctx.beginPath(); ctx.arc(X, Y, 9, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.strokeStyle = t.ok ? '#34d399' : '#fb7185'; ctx.stroke();
    }
  }

  function drawSide() {
    if (!state.world) return;
    const c = prepare($('sideCanvas'));
    if (!c) return;
    const { ctx, w, h } = c, geom = state.world.geom;
    const y0 = -30, y1 = 340, z0 = -480, z1 = geom.height + 20;
    const k = Math.min(w / (y1 - y0), h / (z1 - z0)), ox = (w - (y1 - y0) * k) / 2;
    const map = (y, z) => [ox + (y - y0) * k, h - (z - z0) * k];
    ctx.strokeStyle = 'rgba(71,85,105,0.35)'; ctx.lineWidth = 1;
    for (let y = 0; y <= 300; y += 50) { ctx.beginPath(); ctx.moveTo(...map(y, z0)); ctx.lineTo(...map(y, z1)); ctx.stroke(); }
    ctx.fillStyle = '#64748b'; ctx.fillRect(map(-12, z1)[0], 0, 12 * k, h);
    polygon(ctx, [[0, 0], ...geom.profile.map(v => [v[1], v[0]]), [0, geom.height]], map);
    ctx.fillStyle = '#334155'; ctx.fill(); ctx.strokeStyle = '#94a3b8'; ctx.stroke();
    const index = state.replay ? state.replay.item : state.world.bodies.findIndex(b => b.id === state.selected);
    const pose = currentPose();
    const draw = (i, rgb, alpha) => {
      const s = pose && pose.a[i];
      if (!s || s[8]) return;
      for (const pts of outlines(i, s, 1, 2)) {
        polygon(ctx, pts, map);
        ctx.fillStyle = `rgba(${rgb},${alpha})`; ctx.fill(); ctx.strokeStyle = `rgba(${rgb},${Math.min(1, alpha * 3)})`; ctx.stroke();
      }
    };
    if (state.replay && pose) state.world.bodies.forEach((b, i) => { const st = statusOf(i, pose.a[i]); if (i !== index && (st === 'off' || st === 'bumped')) draw(i, FILL[st], 0.22); });
    if (index >= 0) draw(index, FILL.selected, 0.34);
    const b = state.world.bodies[index];
    if (b) {
      const peg = b.peg, tip = [peg.A[1] + peg.d[1] * peg.L, peg.A[2] + peg.d[2] * peg.L];
      ctx.strokeStyle = '#38bdf8'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2, peg.r * 2 * k);
      ctx.beginPath(); ctx.moveTo(...map(peg.A[1], peg.A[2])); ctx.lineTo(...map(tip[0], tip[1])); ctx.stroke();
      ctx.beginPath(); ctx.arc(...map(tip[0] + peg.up[1] * peg.lip / 2, tip[1] + peg.up[2] * peg.lip / 2), Math.max(2.5, (peg.r + peg.lip / 2) * k), 0, Math.PI * 2); ctx.fillStyle = '#7dd3fc'; ctx.fill();
      const r = state.rest && state.rest[index];
      $('sideNote').textContent = state.replay ? 'Replaying' : r ? (r.off ? 'Slides off by itself' : `Leans ${r.lean.toFixed(0)}° · ${r.stickOut.toFixed(0)} mm out`) : '';
      if (r && !r.off && !state.replay) {
        ctx.setLineDash([4, 3]); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(...map(r.stickOut, z0)); ctx.lineTo(...map(r.stickOut, z1)); ctx.stroke(); ctx.setLineDash([]);
      }
    } else $('sideNote').textContent = 'Not on the rack';
    ctx.fillStyle = '#94a3b8'; ctx.font = '10px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center';
    for (let y = 0; y <= 300; y += 100) ctx.fillText(`${y}`, map(y, z0)[0], h - 3);
    ctx.textAlign = 'right'; ctx.fillText('mm out from wall', w - 6, 12);
  }

  // ---------------------------------------------------------------- panels
  const rowName = r => (r === 'top' ? 'top' : 'bottom');
  function cellInfo(c, approach, name) {
    const where = `${name}, grabbed at ${approach.label.toLowerCase()}, ${approach.speed}`;
    if (c.impossible) return ['cell-fail', '&times;', `${where}: it cannot come off (loop too small or it is not hanging)`];
    const names = ids => ids.map(id => defOf(id).name).join(', ');
    if (c.knocked.length) return ['cell-fail', `&times;${c.knocked.length}`, `${where}: knocks off ${names(c.knocked)}`];
    if (c.near.length) return ['cell-near', '!', `${where}: nothing falls, but ${names(c.near)} reached the knob`];
    return ['cell-ok', '&check;', `${where}: nothing comes off`];
  }
  function renderMatrix() {
    const sum = state.summary;
    const rows = state.layout.map((e, i) => ({ e, i })).sort((a, b) => (a.e.row === b.e.row ? a.e.socket - b.e.socket : a.e.row === 'top' ? -1 : 1));
    $('matrixBody').innerHTML = rows.map(({ e, i }) => {
      const def = defOf(e.id), r = state.rest && state.rest[i];
      const tags = [`<span class="tag">${rowName(e.row)}</span>`];
      if (r && r.off) tags.push('<span class="tag tag-bad">falls off</span>');
      else if (r && r.riding) tags.push('<span class="tag tag-warn">on knob</span>');
      const cells = S.APPROACHES.map(a => {
        const c = sum && sum.cells[i + '|' + a.id];
        if (!c) return '<td><button class="cell cell-wait" disabled aria-label="Still testing">·</button></td>';
        const [cls, text, title] = cellInfo(c, a, def.name);
        const playing = state.replay && state.replay.item === i && state.replay.approach === a.id ? ' playing' : '';
        return `<td><button class="cell ${cls}${playing}" data-item="${i}" data-approach="${a.id}" title="${title}" aria-label="${title}">${text}</button></td>`;
      }).join('');
      return `<tr class="${e.id === state.selected ? 'row-active' : ''}"><td><button class="name" data-select="${e.id}">${def.short}</button>${tags.join('')}</td>${cells}</tr>`;
    }).join('');
  }
  function renderStats() {
    const sum = state.summary, done = state.progress >= 1;
    const tile = (num, label, cls) => `<div class="stat"><div class="stat-num ${cls || ''}">${num}</div><div class="stat-label">${label}</div></div>`;
    if (!sum) { $('stats').innerHTML = tile('…', 'Testing'); $('warnings').textContent = ''; $('score').textContent = '…'; $('score').className = 'pill mono'; return; }
    const frac = o => `${o.clean}/${o.total}`;
    $('stats').innerHTML =
      tile(frac(sum.careful), 'careful pulls clean', sum.careful.clean === sum.careful.total ? 'text-pass' : '') +
      tile(frac(sum.quick), 'quick pulls clean', sum.quick.clean === sum.quick.total ? 'text-pass' : '') +
      tile(sum.knocks, 'knock-offs in total', sum.knocks ? 'text-fail' : 'text-pass') +
      tile(sum.riding + sum.offAtRest, 'on the knob or falling off at rest', sum.riding + sum.offAtRest ? 'text-fail' : 'text-pass') +
      tile(`${sum.stickOut.toFixed(0)}`, 'mm the furthest utensil sticks out') +
      tile(sum.onSwitch, 'utensils hanging over the switch', sum.onSwitch ? 'text-fail' : 'text-pass');
    $('score').textContent = done ? `${sum.clean}/${sum.total} clean` : `testing ${Math.round(state.progress * 100)}%`;
    $('score').className = `pill mono ${done && sum.failed ? 'pill-fail' : ''}`;
    const warn = [];
    if (state.rest) {
      const over = state.rest.filter(r => r.coversSwitch).map(r => defOf(r.id).name);
      if (over.length) warn.push(`Over the light switch: ${over.join(', ')}. Mount higher or move them.`);
      if (sum.overhang > 1) warn.push(`Sticks ${sum.overhang.toFixed(0)} mm past the open wall edge, into the doorway.`);
    }
    $('warnings').textContent = warn.join(' ');
  }
  function renderChips() {
    $('chips').innerHTML = state.utensils.map(u => {
      const on = state.layout.some(e => e.id === u.id);
      return `<button class="chip${on ? ' on' : ''}${u.id === state.selected ? ' sel' : ''}" data-select="${u.id}">${u.name}${on ? '' : ' (off)'}</button>`;
    }).join('');
    $('rackCount').textContent = `${state.layout.length} on rack`;
  }
  const measure = def => ({
    length: Math.max(...def.parts.map(p => p.u1)), width: Math.max(...def.parts.map(p => p.w)), hole: def.hole, mass: def.mass
  });
  function renderItem() {
    const def = defOf(state.selected), entry = state.layout.find(e => e.id === state.selected), m = measure(def);
    $('itemName').textContent = entry ? `${def.name} · ${rowName(entry.row)} row, socket ${entry.socket + 1} of ${M.NUM_SOCKETS}` : `${def.name} · not on the rack`;
    for (const [key, , , , , unit] of ITEM_SLIDERS) { $(`item_${key}`).value = m[key]; $(`itemVal_${key}`).textContent = `${m[key]} ${unit}`; }
    for (const id of ['btnMoveLeft', 'btnMoveRight', 'btnRow']) $(id).disabled = !entry;
    $('btnToggle').textContent = entry ? 'Take off rack' : 'Add to rack';
    $('btnToggle').disabled = !!entry && state.layout.length <= 1;
  }
  function renderControls() {
    for (const [key, , , , step, unit] of SLIDERS) {
      $(`param_${key}`).value = state.params[key];
      $(`paramVal_${key}`).textContent = `${step < 1 ? state.params[key].toFixed(step < 0.1 ? 2 : 1) : state.params[key]} ${unit}`;
    }
    document.querySelectorAll('[data-design]').forEach(b => b.classList.toggle('active', b.dataset.design === state.params.design));
    $('designNote').textContent = M.DESIGNS[state.params.design].note;
    const has = !!state.replay;
    for (const id of ['btnPlay', 'btnRestart', 'btnRest', 'scrub']) $(id).disabled = !has;
    $('btnPlay').textContent = state.playing ? 'Pause' : 'Play';
    $('btnUndo').disabled = !state.undo || state.searching;
    $('btnSearch').textContent = state.searching ? 'Stop searching' : 'Search for a better layout';
  }
  function renderAll() { renderControls(); renderChips(); renderItem(); renderStats(); renderMatrix(); redraw(); }

  function setStatus(title, sub, cls) {
    $('statusTitle').textContent = title; $('statusTitle').className = `status-title ${cls || ''}`;
    $('statusSub').textContent = sub || '';
  }
  function restStatus() {
    if (!state.rest) return setStatus('Settling the rack…');
    const off = state.rest.filter(r => r.off).length, riding = state.rest.filter(r => r.riding).length;
    setStatus(`At rest · ${state.layout.length - off} of ${state.layout.length} hanging`,
      off ? `${off} slide off by themselves` : riding ? `${riding} resting against the knob` : 'All seated on their pegs', off ? 'text-fail' : riding ? '' : 'text-pass');
  }

  // ---------------------------------------------------------------- testing
  let timer = 0, queued = false;
  function changed(fromSearch) {
    if (!fromSearch && state.searching) { state.searching = false; pool.cancel('search', true); }
    state.gen++;
    state.rest = null; state.restPose = null; state.summary = null; state.progress = 0;
    state.replay = null; state.playing = false;
    pool.cancel('matrix'); pool.cancel('replay');
    if (!fromSearch) $('searchNote').textContent = '';
    save();
    $('playLabel').textContent = 'Click any cell below to watch that pull';
    $('progressBar').style.width = '0';
    if (!queued) {
      queued = true;
      requestAnimationFrame(() => { queued = false; rebuildScene(); renderAll(); });
    }
    restStatus();
    clearTimeout(timer);
    timer = setTimeout(() => recompute().catch(report), 350);
  }
  async function recompute() {
    const gen = state.gen, cfg = config();
    const rest = await pool.run(cfg, { type: 'rest' }, 'matrix', true);
    if (gen !== state.gen) return;
    state.rest = rest.report; state.restPose = rest.pose;
    restStatus(); renderStats(); renderMatrix(); redraw();
    const tasks = S.pullTasks(cfg.layout.length);
    const need = {}, got = {};
    tasks.forEach(t => { const k = t.item + '|' + t.approach; need[k] = (need[k] || 0) + 1; });
    const done = [], results = [];
    let shown = 0;
    await Promise.all(tasks.map(task => pool.run(cfg, task, 'matrix').then(r => {
      if (gen !== state.gen) return;
      done.push(task); results.push(r);
      const k = task.item + '|' + task.approach; got[k] = (got[k] || 0) + 1;
      state.progress = done.length / tasks.length;
      $('progressBar').style.width = `${state.progress * 100}%`;
      if (performance.now() - shown < 250 && done.length < tasks.length) return;
      shown = performance.now();
      // Count only cells whose pulls have all finished, so partial totals are not misleading.
      const ready = done.map((t, i) => i).filter(i => { const key = done[i].item + '|' + done[i].approach; return got[key] === need[key]; });
      state.summary = S.summarize(state.rest, ready.map(i => done[i]), ready.map(i => results[i]));
      renderStats(); renderMatrix();
    })));
  }

  // ---------------------------------------------------------------- replay
  async function play(item, approachId) {
    const cell = state.summary && state.summary.cells[item + '|' + approachId];
    if (!cell) return;
    const gen = state.gen, approach = S.APPROACHES.find(a => a.id === approachId);
    const name = defOf(state.layout[item].id).name;
    $('playLabel').textContent = `Preparing ${name}…`;
    pool.cancel('replay');
    const r = await pool.run(config(), { type: 'replay', item, approach: approachId, route: cell.route }, 'replay', true);
    if (gen !== state.gen) return;
    state.selected = state.layout[item].id;
    state.replay = { ...r, item, approach: approachId, label: `${name} · ${approach.label.toLowerCase()} · ${approach.speed} · ${r.route}` };
    state.frame = 0; state.playing = true;
    $('playLabel').textContent = state.replay.label;
    renderControls(); renderChips(); renderItem(); renderMatrix(); redraw();
    if (window.innerWidth < 1024) viewportBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function replayStatus() {
    const r = state.replay, pose = currentPose();
    const off = state.world.bodies.filter((b, i) => !pose.a[i][10] && !pose.a[i][7] && state.rest && !state.rest[i].off).map(b => defOf(b.id).name);
    if (off.length) setStatus(`Knocked off: ${off.join(', ')}`, r.label, 'text-fail');
    else setStatus(state.frame >= r.frames.length - 1 ? 'Clean pull' : `Taking off ${defOf(state.world.bodies[r.item].id).name}`, r.label, state.frame >= r.frames.length - 1 ? 'text-pass' : '');
  }
  function backToRest() { state.replay = null; state.playing = false; $('playLabel').textContent = 'Click any cell below to watch that pull'; restStatus(); renderControls(); renderMatrix(); redraw(); }

  // ---------------------------------------------------------------- layout editing
  const library = () => new Map(state.utensils.map(u => [u.id, u]));
  function tryMove(id, row, socket) {
    const layout = clone(state.layout), i = layout.findIndex(e => e.id === id);
    if (i < 0 || (layout[i].row === row && layout[i].socket === socket)) return { ok: false, same: true };
    const j = layout.findIndex((e, n) => n !== i && e.row === row && e.socket === socket);
    if (j >= 0) { layout[j].row = layout[i].row; layout[j].socket = layout[i].socket; }
    layout[i].row = row; layout[i].socket = socket;
    const lib = library(), ok = S.fits(layout, i, lib) && (j < 0 || S.fits(layout, j, lib));
    return { ok, layout };
  }
  function move(id, row, socket) {
    const r = tryMove(id, row, socket);
    if (r.same) return;
    if (!r.ok) return toast('No room there: too close to another peg, or it would hit the cabinet');
    state.layout = r.layout; changed();
  }
  function nudge(dir) {
    const e = state.layout.find(v => v.id === state.selected);
    if (!e) return;
    // Skip over blocked sockets in the chosen direction.
    for (let s = e.socket + dir; s >= 0 && s < M.NUM_SOCKETS; s += dir) if (tryMove(e.id, e.row, s).ok) return move(e.id, e.row, s);
    toast('No free socket that way');
  }
  function freeSocket(id, row, near) {
    const lib = library();
    const order = Array.from({ length: M.NUM_SOCKETS }, (_, s) => s).sort((a, b) => Math.abs(a - near) - Math.abs(b - near));
    for (const socket of order) {
      const layout = state.layout.filter(e => e.id !== id).concat({ id, row, socket });
      if (S.fits(layout, layout.length - 1, lib)) return socket;
    }
    return -1;
  }
  function otherRow() {
    const e = state.layout.find(v => v.id === state.selected);
    if (!e) return;
    const row = e.row === 'top' ? 'bot' : 'top', socket = freeSocket(e.id, row, e.socket);
    if (socket < 0) return toast('The other row is full');
    e.row = row; e.socket = socket; changed();
  }
  function toggleItem() {
    const i = state.layout.findIndex(e => e.id === state.selected);
    if (i >= 0) { if (state.layout.length > 1) { state.layout.splice(i, 1); changed(); } return; }
    for (const row of ['top', 'bot']) {
      const socket = freeSocket(state.selected, row, M.NUM_SOCKETS / 2);
      if (socket >= 0) { state.layout.push({ id: state.selected, row, socket }); return changed(); }
    }
    toast('No room left on either row');
  }
  function editItem(key, value) {
    const def = defOf(state.selected), m = measure(def);
    if (key === 'length') { const f = value / m.length; def.parts.forEach((p, i) => { if (i) p.u0 = Math.round(p.u0 * f * 10) / 10; p.u1 = Math.round(p.u1 * f * 10) / 10; }); def.parts[def.parts.length - 1].u1 = value; }
    else if (key === 'width') { const f = value / m.width; def.parts.forEach((p, i) => { if (i) p.w = Math.round(p.w * f * 10) / 10; }); def.parts.reduce((a, p) => (p.w > a.w ? p : a)).w = value; }
    else def[key] = value;
    changed();
  }

  const frontCanvas = $('frontCanvas');
  const pointerAt = e => { const r = frontCanvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function inside(pts, x, y) {
    let hit = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  }
  frontCanvas.addEventListener('pointerdown', e => {
    const [x, y] = pointerAt(e);
    let found = null, best = 14;
    for (const h of frontHits) if (h.peg) { const d = Math.hypot(h.peg[0] - x, h.peg[1] - y); if (d < best) { best = d; found = h.id; } }
    if (!found) for (let i = frontHits.length - 1; i >= 0 && !found; i--) if (frontHits[i].pts && inside(frontHits[i].pts, x, y)) found = frontHits[i].id;
    if (!found) return;
    state.selected = found;
    state.drag = { id: found, x, y, entry: { ...state.layout.find(v => v.id === found) }, target: null };
    frontCanvas.setPointerCapture(e.pointerId);
    renderChips(); renderItem(); renderMatrix(); redraw();
  });
  frontCanvas.addEventListener('pointermove', e => {
    const d = state.drag;
    if (!d || !frontMap) return;
    const [x, y] = pointerAt(e);
    if (Math.hypot(x - d.x, y - d.y) < 6 && !d.target) return;
    const geom = state.world.geom;
    const socket = Math.max(0, Math.min(M.NUM_SOCKETS - 1, d.entry.socket + Math.round((x - d.x) / frontMap.k / M.SOCKET_PITCH)));
    const z = (d.entry.row === 'top' ? geom.zPegTop : geom.zBot) - (y - d.y) / frontMap.k;
    const row = Math.abs(z - geom.zPegTop) < Math.abs(z - geom.zBot) ? 'top' : 'bot';
    const r = tryMove(d.id, row, socket);
    d.target = { row, socket, ok: r.ok || r.same };
    redraw();
  });
  const endDrag = () => {
    const d = state.drag; state.drag = null; redraw();
    if (d && d.target) move(d.id, d.target.row, d.target.socket);
  };
  frontCanvas.addEventListener('pointerup', endDrag);
  frontCanvas.addEventListener('pointercancel', () => { state.drag = null; redraw(); });

  // ---------------------------------------------------------------- search, compare, sweep
  const SEARCH_LIMIT = 100;
  const brief = s => `careful ${s.careful.clean}/${s.careful.total}, quick ${s.quick.clean}/${s.quick.total}`;
  async function search() {
    if (state.searching) { state.searching = false; pool.cancel('search', true); return; }
    state.searching = true; renderControls();
    const gen = state.gen, random = S.rng(Math.floor(Math.random() * 1e9));
    let best = config(), tried = 0;
    const note = $('searchNote');
    note.textContent = 'scoring this layout…';
    try {
      let bestSum = (await pool.run(best, { type: 'evaluate' }, 'search')).summary;
      const first = bestSum;
      while (state.searching && gen === state.gen && tried < SEARCH_LIMIT) {
        const n = pool.size, trouble = S.troubleOf(best, bestSum);
        const options = Array.from({ length: n }, () => {
          let c = { ...best, layout: S.mutate(best, trouble, random) };
          if (random() < 0.35) c = { ...c, layout: S.mutate(c, trouble, random) };
          return c;
        });
        const out = await Promise.allSettled(options.map(c => pool.run(c, { type: 'evaluate', limit: bestSum.cost }, 'search')));
        out.forEach((o, i) => {
          if (o.status !== 'fulfilled') return;
          tried++;
          const r = o.value;
          if (r && r.summary.cost <= bestSum.cost) { bestSum = r.summary; best = options[i]; }
        });
        const failure = out.find(o => o.status === 'rejected' && o.reason !== CANCELLED);
        if (failure) throw failure.reason;
        note.textContent = `${tried} tried · best ${bestSum.clean}/${bestSum.total}`;
      }
      if (gen !== state.gen) { note.textContent = 'search stopped: the rack changed'; return; }
      state.searching = false;
      if (bestSum.cost < first.cost) {
        state.undo = clone(state.layout); state.layout = best.layout;
        note.textContent = `${tried} tried · ${first.clean} → ${bestSum.clean} clean`;
        toast(`Better layout found: ${brief(bestSum)}`);
        changed(true);
      } else { note.textContent = `${tried} tried · nothing better`; renderControls(); }
    } catch (err) {
      state.searching = false;
      if (err === CANCELLED) note.textContent = 'search stopped';
      else report(err);
      renderControls();
    }
  }

  async function table(title, rows) {
    const el = $('compareTable'), results = rows.map(() => null), gen = state.gen;
    const draw = () => {
      el.innerHTML = `<thead><tr><th>${title}</th><th>Careful</th><th>Quick</th><th title="Utensils knocked off, over all pulls">Knocks</th><th title="Resting on the knob or sliding off by themselves">On knob</th><th title="Furthest distance out from the wall, mm">Out</th><th class="bar-cell">Clean</th></tr></thead><tbody>` +
        rows.map((row, i) => {
          const s = results[i];
          if (!s) return `<tr><td>${row.label}</td><td colspan="6" class="note">testing…</td></tr>`;
          return `<tr class="${row.current ? 'row-active' : ''}"><td>${row.label}</td><td>${s.careful.clean}/${s.careful.total}</td><td>${s.quick.clean}/${s.quick.total}</td><td>${s.knocks}</td><td>${s.riding + s.offAtRest}</td><td>${s.stickOut.toFixed(0)}</td><td class="bar-cell"><div class="bar" style="width:${(100 * s.clean) / s.total}%"></div></td></tr>`;
        }).join('') + '</tbody>';
    };
    pool.cancel('compare', true); draw();
    await Promise.all(rows.map((row, i) => pool.run(row.config, { type: 'evaluate' }, 'compare').then(r => { results[i] = r.summary; draw(); })));
    if (gen !== state.gen) toast('The rack changed while comparing: run it again');
  }
  function compareDesigns() {
    const base = config();
    table('Design', Object.keys(M.DESIGNS).map(d => ({ label: M.DESIGNS[d].name, current: d === base.params.design, config: { ...base, params: { ...base.params, design: d } } }))).catch(report);
  }
  function sweep() {
    const key = $('sweepParam').value, [, label, min, max, step, unit, spread] = SLIDERS.find(s => s[0] === key), base = config();
    const centre = Math.max(min + 2 * spread, Math.min(max - 2 * spread, base.params[key]));
    const values = [-2, -1, 0, 1, 2].map(i => Math.round((centre + i * spread) / step) * step).map(v => Math.round(v * 100) / 100);
    if (!values.includes(base.params[key])) values.push(base.params[key]);
    values.sort((a, b) => a - b);
    table(label, values.map(v => ({ label: `${v} ${unit}`, current: v === base.params[key], config: { ...base, params: { ...base.params, [key]: v } } }))).catch(report);
  }

  // ---------------------------------------------------------------- files
  function download(tris, name) {
    const url = URL.createObjectURL(new Blob([M.toSTL(tris, name)], { type: 'model/stl' }));
    const a = document.createElement('a');
    a.href = url; a.download = `${name}.stl`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast(`Saved ${name}.stl (${tris.length.toLocaleString()} triangles)`);
  }

  // ---------------------------------------------------------------- events
  document.querySelectorAll('[data-design]').forEach(b => b.addEventListener('click', () => { state.params.design = b.dataset.design; changed(); }));
  $('btnBoxes').addEventListener('click', e => {
    state.showBoxes = !state.showBoxes;
    models.forEach(m => { m.boxes.visible = state.showBoxes; });
    redraw();
    e.target.classList.toggle('btn-primary', state.showBoxes); e.target.setAttribute('aria-pressed', state.showBoxes);
  });
  $('btnReset').addEventListener('click', () => {
    state.params = { ...M.DEFAULT_PARAMS }; state.layout = clone(M.DEFAULT_LAYOUT); state.utensils = clone(M.UTENSILS); state.selected = 'turner'; state.undo = null;
    changed(); toast('Back to the starting rack');
  });
  document.querySelectorAll('.cam-btn').forEach(b => b.addEventListener('click', () => {
    setCamera(b.dataset.cam);
    document.querySelectorAll('.cam-btn').forEach(x => x.classList.toggle('btn-primary', x === b));
  }));
  $('btnZoomOut').addEventListener('click', () => { cam.radius *= 1.18; updateCamera(); });
  $('btnZoomIn').addEventListener('click', () => { cam.radius *= 0.85; updateCamera(); });
  $('btnPlay').addEventListener('click', () => {
    state.playing = !state.playing;
    if (state.playing && state.replay && state.frame >= state.replay.frames.length - 1) state.frame = 0;
    renderControls(); redraw();
  });
  $('btnRestart').addEventListener('click', () => { state.frame = 0; state.playing = true; renderControls(); redraw(); });
  $('btnRest').addEventListener('click', backToRest);
  $('scrub').addEventListener('input', e => {
    if (!state.replay) return;
    state.playing = false; state.frame = (Number(e.target.value) / 1000) * (state.replay.frames.length - 1); redraw(); renderControls();
  });
  document.querySelectorAll('.speed-btn').forEach(b => b.addEventListener('click', () => {
    state.speed = Number(b.dataset.speed);
    document.querySelectorAll('.speed-btn').forEach(x => x.classList.toggle('active', x === b));
  }));
  $('matrixBody').addEventListener('click', e => {
    const cell = e.target.closest('[data-approach]'), name = e.target.closest('[data-select]');
    if (cell) play(Number(cell.dataset.item), cell.dataset.approach).catch(report);
    else if (name) { state.selected = name.dataset.select; renderChips(); renderItem(); renderMatrix(); redraw(); }
  });
  $('chips').addEventListener('click', e => {
    const chip = e.target.closest('[data-select]');
    if (chip) { state.selected = chip.dataset.select; renderChips(); renderItem(); renderMatrix(); redraw(); }
  });
  $('btnMoveLeft').addEventListener('click', () => nudge(-1));
  $('btnMoveRight').addEventListener('click', () => nudge(1));
  $('btnRow').addEventListener('click', otherRow);
  $('btnToggle').addEventListener('click', toggleItem);
  ITEM_SLIDERS.forEach(([key, , , , , unit]) => {
    $(`item_${key}`).addEventListener('input', e => { $(`itemVal_${key}`).textContent = `${e.target.value} ${unit}`; });
    $(`item_${key}`).addEventListener('change', e => editItem(key, Number(e.target.value)));
  });
  SLIDERS.forEach(([key]) => $(`param_${key}`).addEventListener('input', e => { state.params[key] = Number(e.target.value); renderControls(); changed(); }));
  $('btnSearch').addEventListener('click', () => search());
  $('btnUndo').addEventListener('click', () => { if (state.undo) { state.layout = state.undo; state.undo = null; changed(); } });
  $('btnDefaultLayout').addEventListener('click', () => { state.undo = clone(state.layout); state.layout = clone(M.DEFAULT_LAYOUT); changed(); });
  $('btnCompare').addEventListener('click', compareDesigns);
  $('btnSweep').addEventListener('click', sweep);
  $('btnRailSTL').addEventListener('click', () => download(M.printRail(state.params), `hanger-v2-rail-${state.params.design}`));
  $('btnPegSTL').addEventListener('click', () => {
    const top = state.layout.filter(e => e.row === 'top').length;
    download(M.printPegs(state.params, top + 1, state.layout.length - top + 1), `hanger-v2-pegs-${state.params.tiltTop}-${state.params.tiltBot}deg`);
  });
  $('btnPinSTL').addEventListener('click', () => download(M.printPins(6), 'hanger-v2-pins'));
  window.addEventListener('resize', () => { resize(); setCamera(cam.preset); });

  // ---------------------------------------------------------------- drawing
  function animate(now) {
    state.queuedFrame = false;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!state.world) return;
    if (state.replay) {
      const end = state.replay.frames.length - 1;
      if (state.playing) {
        state.frame = Math.min(end, state.frame + dt * 60 * state.speed);
        if (state.frame >= end) { state.playing = false; renderControls(); }
        redraw();
      }
      if (state.dirty) { $('scrub').value = Math.round((state.frame / end) * 1000); replayStatus(); }
    }
    applyPose();
    if (renderer) renderer.render(scene, camera);
    if (state.dirty) { drawFront(); drawSide(); state.dirty = false; }
    if (state.playing) request();
  }

  rebuildScene();
  resize();
  setCamera('iso');
  changed();
})();
