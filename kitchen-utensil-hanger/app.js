// Kitchen Utensil Hanger — 3D CAD & Handle Clearance Test Lab
(function () {
  const CAD = {
    NUM_FINS: 20, FIN_HUB_W: 6.4, FIN_TIP_W: 3.4, FIN_CLEARANCE: 0.8,
    FIN_PITCH: 7.2, CAVITY_W: 144.0, CHEEK_W: 12.0, TOTAL_W: 168.0,
    BACK_T: 6.0, HOUSING_H: 62.0, STOP_H: 10.0, STOP_D: 26.0, CHEEK_D: 32.0,
    PIVOT_Y: 18.0, PIVOT_Z: 20.0, AXLE_HEX_F2F: 8.0, FIN_BORE_R: 4.9
  };

  function makeV1Profile() {
    const pts = [];
    for (let i = 0; i <= 18; i++) {
      const a = ((115 + (155 * i) / 18) * Math.PI) / 180;
      pts.push([CAD.PIVOT_Y + 8.0 * Math.cos(a), CAD.PIVOT_Z + 8.0 * Math.sin(a)]);
    }
    pts.push([18.5, 10.2], [25.8, 10.2], [28.5, 11.8], [34.0, 15.5], [39.5, 20.5], [43.8, 27.0], [45.2, 31.5]);
    for (let i = 0; i <= 10; i++) {
      const a = ((-25 + (170 * i) / 10) * Math.PI) / 180;
      pts.push([43.2 + 2.2 * Math.cos(a), 33.0 + 2.2 * Math.sin(a)]);
    }
    pts.push([39.2, 31.8], [36.0, 27.5], [33.2, 25.0], [30.2, 25.2], [27.0, 27.2], [22.5, 28.0]);
    return {
      id: 'v1', pts, cradleY: 33.2, cradleZ: 25.0, tipY: 45.4, nibStartY: 42.2,
      pushedFrontY: 31.0, maxSwing: 54.0, tongueZMin: 21.0, tipZMax: 35.2
    };
  }

  function makeV2Profile(reachMm, tongueH, nibBump) {
    const tipCenterY = 31.0 + reachMm;
    const zBot = 24.5 - tongueH;
    const zTop = 24.5;
    const nibR = Math.min(2.2, (tongueH + nibBump) * 0.45);
    const nibCenterZ = zTop + nibBump - nibR;
    const pts = [];
    for (let i = 0; i <= 18; i++) {
      const a = ((115 + (155 * i) / 18) * Math.PI) / 180;
      pts.push([CAD.PIVOT_Y + 8.0 * Math.cos(a), CAD.PIVOT_Z + 8.0 * Math.sin(a)]);
    }
    pts.push(
      [18.5, 10.2], [25.8, 10.2], [27.8, 12.0], [29.2, zBot - 1.4],
      [31.0, zBot], [31.0 + reachMm * 0.5, zBot], [tipCenterY - 2.3, zBot + 0.2], [tipCenterY + 0.8, zBot + 1.1]
    );
    for (let i = 0; i <= 10; i++) {
      const a = ((-40 + (185 * i) / 10) * Math.PI) / 180;
      pts.push([tipCenterY + nibR * Math.cos(a), nibCenterZ + nibR * Math.sin(a)]);
    }
    pts.push(
      [tipCenterY - 2.6, zTop + 0.3],
      [tipCenterY - 6.8, zTop],
      [38.0, zTop],
      [31.0, zTop + 0.3],
      [28.0, 26.8],
      [23.5, 28.0]
    );
    return {
      id: 'v2', pts, cradleY: 31.0 + reachMm * 0.48, cradleZ: zTop,
      tipY: tipCenterY + nibR, nibStartY: tipCenterY - 1.2,
      pushedFrontY: 30.5, maxSwing: 56.0, tongueZMin: zBot, tipZMax: nibCenterZ + nibR
    };
  }

  const PRESETS = {
    flat:      { name: 'Flat Metal Spatula',    shape: 'flat', width: 28, thick: 3.2,  holeW: 14.0, holeH: 14.0, color: 0xe2e8f0 },
    thin_cyl:  { name: 'Thin Round Wood Spoon', shape: 'cyl',  width: 14, thick: 14.0, holeW: 6.5,  holeH: 6.5,  color: 0xd6a77a },
    std_cyl:   { name: 'Std Round Wood Spoon',  shape: 'cyl',  width: 18, thick: 18.0, holeW: 7.5,  holeH: 7.5,  color: 0xc89566 },
    thick_cyl: { name: 'Thick Bamboo Handle',   shape: 'cyl',  width: 22, thick: 22.0, holeW: 9.0,  holeH: 9.0,  color: 0xd4b483 },
    oval:      { name: 'Oval Silicone Spatula', shape: 'oval', width: 24, thick: 15.0, holeW: 10.0, holeH: 10.0, color: 0x64748b },
    ergo:      { name: 'Ergonomic OXO Handle',  shape: 'ergo', width: 28, thick: 22.0, holeW: 11.0, holeH: 12.0, color: 0x334155 }
  };

  const state = {
    hookId: 'v2',
    v2Reach: 27.8,
    v2TongueH: 4.1,
    v2NibBump: 1.2,
    preset: 'ergo',
    playing: true,
    speed: 1.0,
    t: 0.0,
    shape: 'ergo',
    handleW: 28.0,
    handleThick: 22.0,
    holeW: 11.0,
    holeH: 12.0,
    posX: 84.0,
    xray: false,
    utensilY: 88.0,
    utensilZ: 26.0,
    utensilTilt: 0.0,
    finAngles: new Array(CAD.NUM_FINS).fill(0),
    finStates: new Array(CAD.NUM_FINS).fill('idle'),
    reachMargin: 4.1,
    tunnelMargin: 6.7,
    passAll: true,
    phaseName: '1. Approach'
  };

  let currentHook = makeV2Profile(state.v2Reach, state.v2TongueH, state.v2NibBump);
  const v1Hook = makeV1Profile();

  function getActiveHook() {
    return state.hookId === 'v1' ? v1Hook : currentHook;
  }

  // Build UI Shell
  const app = document.getElementById('app');
  app.innerHTML = `
    <header class="header">
      <div class="brand">
        <div class="badge-logo mono">LAB</div>
        <div>
          <div class="title">Kitchen Utensil Hanger — 3D CAD &amp; Handle Clearance Lab</div>
          <div class="subtitle">Test flat, cylindrical, oval &amp; ergonomic handles &bull; Live zero-intersection sweep</div>
        </div>
      </div>
      <div class="toolbar">
        <button id="btnHookV2" class="btn btn-pass">v2 Slim-Tongue</button>
        <button id="btnHookV1" class="btn">v1 Short J</button>
        <button id="btnXray" class="btn">X-Ray</button>
        <button id="btnExportSTL" class="btn btn-primary">Export STL</button>
      </div>
    </header>

    <main class="main-grid">
      <section class="col">
        <div id="threeViewportBox" class="viewport-box">
          <div id="threeContainer"></div>
          <div class="overlay-tl">
            <button data-cam="iso" class="btn btn-sm btn-primary cam-btn">3/4 Iso</button>
            <button data-cam="hole" class="btn btn-sm cam-btn">Hole</button>
            <button data-cam="side" class="btn btn-sm cam-btn">Side</button>
            <button data-cam="front" class="btn btn-sm cam-btn">Front</button>
            <button id="btnZoomOut" class="btn btn-sm">&minus;</button>
            <button id="btnZoomIn" class="btn btn-sm">+</button>
          </div>
          <div class="overlay-tr">
            <div id="clearanceBadge" class="mono text-pass" style="font-size:11px;font-weight:700;">PASS: ZERO INTERSECTION</div>
            <div id="phaseLabel" class="mono" style="font-size:10px;color:#cbd5e1;">1. Approach</div>
          </div>
          <div class="overlay-bl">
            <span><span class="dot" style="background:#34d399;"></span>Engaged</span>
            <span><span class="dot" style="background:#f59e0b;"></span>Pushed Up</span>
            <span><span class="dot" style="background:#fb7185;"></span>Collision</span>
          </div>
        </div>

        <div class="card">
          <div class="playback-row">
            <div style="display:flex;align-items:center;gap:6px;">
              <button id="btnPlayPause" class="btn btn-primary btn-sm" style="min-width:64px;">Pause</button>
              <button id="btnReplay" class="btn btn-sm">Restart</button>
              <div class="speed-group">
                <button data-speed="0.25" class="speed-btn">0.25&times;</button>
                <button data-speed="0.5" class="speed-btn">0.5&times;</button>
                <button data-speed="1" class="speed-btn active">1&times;</button>
              </div>
            </div>
            <div class="mono" style="font-size:11px;display:flex;gap:12px;">
              <span>Reach: <strong id="reachReadout" class="text-pass">+4.1 mm</strong></span>
              <span>Tunnel: <strong id="tunnelReadout" class="text-pass">+6.7 mm</strong></span>
            </div>
          </div>
          <input id="phaseSlider" type="range" min="0" max="1000" value="0" />
        </div>

        <div class="card">
          <div class="card-head">
            <span class="card-title">Automated 6-Handle Clearance Test Matrix</span>
            <span id="suiteScore" class="pill mono">6/6 PASS</span>
          </div>
          <div class="table-wrap">
            <table class="mono">
              <thead>
                <tr>
                  <th>Handle Profile</th><th>Depth/Dia</th><th>Hole (W&times;H)</th>
                  <th>Nib Reach</th><th>Tunnel Clr</th><th style="text-align:right;">Status</th>
                </tr>
              </thead>
              <tbody id="suiteTableBody"></tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="col">
        <div class="card">
          <div class="card-head">
            <span class="card-title">Handle Shapes &amp; Dimensions</span>
            <span id="engagedBadge" class="pill mono">2 fins</span>
          </div>
          <div class="preset-grid">
            <button data-preset="flat" class="preset-btn"><div class="preset-name">Flat Metal</div><div class="preset-sub mono">3.2mm &bull; 14mm</div></button>
            <button data-preset="thin_cyl" class="preset-btn"><div class="preset-name">Thin Wood Cyl</div><div class="preset-sub mono">&Oslash;14mm &bull; 6.5mm</div></button>
            <button data-preset="std_cyl" class="preset-btn"><div class="preset-name">Std Wood Cyl</div><div class="preset-sub mono">&Oslash;18mm &bull; 7.5mm</div></button>
            <button data-preset="thick_cyl" class="preset-btn"><div class="preset-name">Thick Bamboo</div><div class="preset-sub mono">&Oslash;22mm &bull; 9mm</div></button>
            <button data-preset="oval" class="preset-btn"><div class="preset-name">Oval Silicone</div><div class="preset-sub mono">24&times;15 &bull; 10mm</div></button>
            <button data-preset="ergo" class="preset-btn active"><div class="preset-name">Ergonomic OXO</div><div class="preset-sub mono">28&times;22 &bull; 11&times;12</div></button>
          </div>
          <div class="slider-grid">
            <div><div class="slider-label"><span>Handle Depth/Dia</span><span id="thickVal" class="mono slider-val">22.0 mm</span></div><input id="thickSlider" type="range" min="3" max="26" step="0.5" value="22" /></div>
            <div><div class="slider-label"><span>Hole Width</span><span id="holeWVal" class="mono slider-val">11.0 mm</span></div><input id="holeWSlider" type="range" min="5" max="26" step="0.5" value="11" /></div>
            <div><div class="slider-label"><span>Hole Height</span><span id="holeHVal" class="mono slider-val">12.0 mm</span></div><input id="holeHSlider" type="range" min="6" max="20" step="0.5" value="12" /></div>
            <div><div class="slider-label"><span>Position X</span><span id="posXVal" class="mono slider-val">84.0 mm</span></div><input id="posXSlider" type="range" min="36" max="132" step="0.5" value="84" /></div>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <span class="card-title">v2 Hook Geometry Tuning (Live CAD)</span>
            <span class="mono" style="font-size:10px;color:#94a3b8;">Updates 3D + Matrix</span>
          </div>
          <div class="slider-grid">
            <div><div class="slider-label"><span>Tongue Reach</span><span id="reachTuneVal" class="mono slider-val">27.8 mm</span></div><input id="reachTuneSlider" type="range" min="14" max="34" step="0.5" value="27.8" /></div>
            <div><div class="slider-label"><span>Tongue Height</span><span id="heightTuneVal" class="mono slider-val">4.1 mm</span></div><input id="heightTuneSlider" type="range" min="3.2" max="7.5" step="0.1" value="4.1" /></div>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <span class="card-title">2D Side Cross-Section (Tunnel Clearance)</span>
            <span id="sideNote" class="mono text-pass" style="font-size:11px;">Full Tunnel Clearance</span>
          </div>
          <div class="canvas-box" style="height:205px;"><canvas id="sideCanvas"></canvas></div>
        </div>

        <div class="card">
          <div class="card-head">
            <span class="card-title">2D Front Elevation (X-Z Fin Alignment)</span>
            <span class="mono" style="font-size:11px;color:#94a3b8;">Tip: 3.4mm &bull; Pitch: 7.2mm</span>
          </div>
          <div class="canvas-box" style="height:130px;"><canvas id="frontCanvas"></canvas></div>
        </div>
      </section>
    </main>
    <div id="toast" class="toast">Exported STL!</div>
  `;

  // =========================================================================
  // Geometric Sweep & Intersection Engine
  // =========================================================================
  function zBoundsInYRange(pts, yMin, yMax) {
    let zMin = Infinity, zMax = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const [y1, z1] = pts[i], [y2, z2] = pts[(i + 1) % pts.length];
      if (y1 >= yMin && y1 <= yMax) { zMin = Math.min(zMin, z1); zMax = Math.max(zMax, z1); }
      if (Math.abs(y2 - y1) > 1e-6) {
        for (const yc of [yMin, yMax]) {
          const u = (yc - y1) / (y2 - y1);
          if (u >= 0 && u <= 1) { const zc = z1 + u * (z2 - z1); zMin = Math.min(zMin, zc); zMax = Math.max(zMax, zc); }
        }
      }
    }
    return zMin <= zMax ? [zMin, zMax] : null;
  }

  function testSingleHandle(hk, thick, holeW, holeH) {
    const backSeated = hk.pushedFrontY + 1.0;
    const frontSeated = backSeated + thick;
    const reachMargin = hk.nibStartY - frontSeated;

    let maxReqZ = 0;
    const yStart = hk.tipY + thick * 0.5 - 0.5;
    const yEnd = backSeated + thick * 0.5;
    for (let s = 0; s <= 40; s++) {
      const yc = yStart + (yEnd - yStart) * (s / 40);
      const b = zBoundsInYRange(hk.pts, yc - thick * 0.5, yc + thick * 0.5);
      if (b) maxReqZ = Math.max(maxReqZ, b[1] - b[0]);
    }
    const tunnelMargin = holeH - maxReqZ;
    const widthOk = holeW >= CAD.FIN_TIP_W + 0.6;
    return { reachMargin, tunnelMargin, pass: widthOk && reachMargin >= 0.0 && tunnelMargin >= 0.4 };
  }

  function renderSuiteMatrix() {
    const hk = getActiveHook();
    const tbody = document.getElementById('suiteTableBody');
    let passed = 0;
    tbody.innerHTML = Object.entries(PRESETS).map(([k, p]) => {
      const r = testSingleHandle(hk, p.thick, p.holeW, p.holeH);
      if (r.pass) passed++;
      return `<tr class="${k === state.preset ? 'row-active' : ''}" data-row="${k}">
        <td>${p.name}</td>
        <td>${p.thick.toFixed(1)}mm</td>
        <td>${p.holeW.toFixed(1)}&times;${p.holeH.toFixed(1)}</td>
        <td class="${r.reachMargin >= 0 ? 'text-pass' : 'text-fail'}">${r.reachMargin >= 0 ? '+' : ''}${r.reachMargin.toFixed(1)}mm</td>
        <td class="${r.tunnelMargin >= 0.4 ? 'text-pass' : 'text-fail'}">${r.tunnelMargin >= 0 ? '+' : ''}${r.tunnelMargin.toFixed(1)}mm</td>
        <td style="text-align:right;"><span class="pill ${r.pass ? '' : 'pill-fail'}">${r.pass ? 'PASS' : 'FAIL'}</span></td>
      </tr>`;
    }).join('');
    tbody.querySelectorAll('tr').forEach(tr => tr.addEventListener('click', () => selectPreset(tr.dataset.row)));
    const sc = document.getElementById('suiteScore');
    sc.textContent = `${passed}/6 PASS`;
    sc.className = `pill mono ${passed === 6 ? '' : 'pill-fail'}`;
  }

  function evaluateClearance() {
    const hk = getActiveHook();
    const res = testSingleHandle(hk, state.handleThick, state.holeW, state.holeH);
    state.reachMargin = res.reachMargin;
    state.tunnelMargin = res.tunnelMargin;
    state.passAll = res.pass;

    const rEl = document.getElementById('reachReadout'), tEl = document.getElementById('tunnelReadout');
    rEl.textContent = `${res.reachMargin >= 0 ? '+' : ''}${res.reachMargin.toFixed(1)} mm`;
    rEl.className = res.reachMargin >= 0 ? 'text-pass' : 'text-fail';
    tEl.textContent = `${res.tunnelMargin >= 0 ? '+' : ''}${res.tunnelMargin.toFixed(1)} mm`;
    tEl.className = res.tunnelMargin >= 0.4 ? 'text-pass' : 'text-fail';

    const badge = document.getElementById('clearanceBadge'), note = document.getElementById('sideNote');
    if (res.pass) {
      badge.textContent = 'PASS: ZERO INTERSECTION'; badge.className = 'mono text-pass';
      note.textContent = 'Full Tunnel & Nib Clearance'; note.className = 'mono text-pass';
    } else {
      badge.textContent = res.reachMargin < 0 ? 'FAIL: HOOK TOO SHORT' : 'FAIL: TUNNEL COLLISION';
      badge.className = 'mono text-fail';
      note.textContent = res.reachMargin < 0 ? `Short by ${(-res.reachMargin).toFixed(1)}mm` : `Intersects ${(-res.tunnelMargin).toFixed(1)}mm`;
      note.className = 'mono text-fail';
    }
    renderSuiteMatrix();
  }

  function smoothstep(a, b, x) { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); }

  function solveKinematics() {
    const hk = getActiveHook(), t = state.t;
    const halfH = Math.max(state.handleW * 0.5, state.holeW * 0.5 + 4.0);
    const handleLeft = state.posX - halfH, handleRight = state.posX + halfH;
    const holeLeft = state.posX - state.holeW * 0.5, holeRight = state.posX + state.holeW * 0.5;

    const yStart = hk.tipY + state.handleThick * 0.5 + 24.0;
    const ySeated = hk.pushedFrontY + 1.0 + state.handleThick * 0.5;
    const zEntry = hk.tipZMax + 0.5 + Math.max(0, (state.holeH - (hk.tipZMax - hk.tongueZMin)) * 0.45);
    const zSeated = hk.cradleZ;

    let yPos = yStart, zPos = zEntry, tilt = 0;
    if (t < 0.18) {
      const u = smoothstep(0, 0.18, t);
      yPos = yStart + (hk.tipY + state.handleThick * 0.5 + 3.0 - yStart) * u;
      state.phaseName = '1. Approach';
    } else if (t < 0.52) {
      const u = smoothstep(0.18, 0.52, t);
      yPos = (hk.tipY + state.handleThick * 0.5 + 3.0) + (ySeated - (hk.tipY + state.handleThick * 0.5 + 3.0)) * u;
      state.phaseName = '2. Push-In Through Hole';
    } else if (t < 0.68) {
      const u = smoothstep(0.52, 0.68, t);
      yPos = ySeated; zPos = zEntry + (zSeated - zEntry) * u;
      state.phaseName = '3. Seat onto Cradle';
    } else if (t < 0.84) {
      const u = (t - 0.68) / 0.16;
      yPos = ySeated; zPos = zSeated;
      tilt = 0.035 * Math.sin(u * Math.PI * 3) * Math.exp(-u * 3);
      state.phaseName = state.passAll ? '4. Hanging Locked' : '4. Collision Detected!';
    } else {
      const uLift = smoothstep(0.84, 0.90, t), uPull = smoothstep(0.88, 1.00, t);
      yPos = ySeated + (yStart - ySeated) * uPull; zPos = zSeated + (zEntry - zSeated) * uLift;
      state.phaseName = '5. Lift-Off & Return';
    }

    state.utensilY = yPos; state.utensilZ = zPos; state.utensilTilt = tilt;
    const handleBackY = yPos - state.handleThick * 0.5;
    let engaged = 0;
    for (let i = 0; i < CAD.NUM_FINS; i++) {
      const fx = CAD.CHEEK_W + (i + 0.5) * CAD.FIN_PITCH;
      const fL = fx - CAD.FIN_TIP_W * 0.5, fR = fx + CAD.FIN_TIP_W * 0.5;
      const overlaps = (fR > handleLeft + 0.4) && (fL < handleRight - 0.4);
      const fitsHole = (fL >= holeLeft - 0.35) && (fR <= holeRight + 0.35);

      if (fitsHole) {
        state.finAngles[i] = 0;
        if (handleBackY < hk.tipY - 1.0) { state.finStates[i] = state.passAll ? 'engaged' : 'collision'; engaged++; }
        else state.finStates[i] = 'idle';
      } else if (overlaps && handleBackY < hk.tipY) {
        const d = Math.max(0, Math.min(1, (hk.tipY - handleBackY) / (hk.tipY - hk.pushedFrontY)));
        state.finAngles[i] = Math.min(hk.maxSwing, Math.asin(Math.min(1, d * 0.93)) * (180 / Math.PI) * 0.85);
        state.finStates[i] = state.finAngles[i] > 2 ? 'pushed' : 'idle';
      } else {
        state.finAngles[i] = 0; state.finStates[i] = 'idle';
      }
    }
    document.getElementById('phaseLabel').textContent = state.phaseName;
    document.getElementById('engagedBadge').textContent = `${engaged} fin${engaged === 1 ? '' : 's'} in hole`;
  }

  // =========================================================================
  // Three.js 3D CAD Scene
  // =========================================================================
  const container = document.getElementById('threeContainer');
  const viewportBox = document.getElementById('threeViewportBox');
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b1220);
  const camera = new THREE.PerspectiveCamera(38, 1, 1, 1500);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xdbeafe, 0.6));
  const kLight = new THREE.DirectionalLight(0xffffff, 0.95); kLight.position.set(140, 180, 220); scene.add(kLight);
  const fLight = new THREE.DirectionalLight(0x93c5fd, 0.45); fLight.position.set(-160, 80, 120); scene.add(fLight);

  const assemblyGroup = new THREE.Group(); scene.add(assemblyGroup);
  const wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(420, 320), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }));
  wallMesh.position.set(0, -15, -0.5); assemblyGroup.add(wallMesh);

  const housingMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.15, transparent: true, opacity: 1 });
  const axleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.65 });
  const finIdleMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.42 });
  const finEngagedMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.38 });
  const finPushedMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });
  const finCollisionMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35 });

  const housingGroup = new THREE.Group(); assemblyGroup.add(housingGroup);
  (function buildHousing() {
    const back = new THREE.Shape();
    back.moveTo(0, 0); back.lineTo(CAD.TOTAL_W, 0); back.lineTo(CAD.TOTAL_W, CAD.HOUSING_H); back.lineTo(0, CAD.HOUSING_H); back.closePath();
    const backGeo = new THREE.ExtrudeGeometry(back, { depth: CAD.BACK_T, bevelEnabled: false });
    backGeo.translate(-CAD.TOTAL_W / 2, -31, 0); housingGroup.add(new THREE.Mesh(backGeo, housingMat));

    const stop = new THREE.Shape();
    stop.moveTo(CAD.BACK_T, 0); stop.lineTo(CAD.STOP_D, 0); stop.lineTo(CAD.STOP_D, CAD.STOP_H - 1.5); stop.lineTo(CAD.STOP_D - 1.5, CAD.STOP_H); stop.lineTo(CAD.BACK_T, CAD.STOP_H); stop.closePath();
    const stopGeo = new THREE.ExtrudeGeometry(stop, { depth: CAD.CAVITY_W, bevelEnabled: false });
    stopGeo.rotateY(-Math.PI / 2); stopGeo.translate(CAD.CAVITY_W / 2, -31, 0); housingGroup.add(new THREE.Mesh(stopGeo, housingMat));

    const cheek = new THREE.Shape();
    cheek.moveTo(CAD.BACK_T, 0); cheek.lineTo(CAD.CHEEK_D - 2, 0); cheek.lineTo(CAD.CHEEK_D, 2); cheek.lineTo(CAD.CHEEK_D, 30); cheek.lineTo(24, 42); cheek.lineTo(14, CAD.HOUSING_H); cheek.lineTo(CAD.BACK_T, CAD.HOUSING_H); cheek.closePath();
    const hexH = new THREE.Path(), R = 8.4 / Math.sqrt(3);
    for (let k = 0; k < 6; k++) {
      const a = ((30 + 60 * k) * Math.PI) / 180;
      const px = CAD.PIVOT_Y + R * Math.cos(a), py = CAD.PIVOT_Z + R * Math.sin(a);
      if (k === 0) hexH.moveTo(px, py); else hexH.lineTo(px, py);
    }
    hexH.closePath(); cheek.holes.push(hexH);
    [-CAD.TOTAL_W / 2 + CAD.CHEEK_W, CAD.TOTAL_W / 2].forEach(tx => {
      const cg = new THREE.ExtrudeGeometry(cheek, { depth: CAD.CHEEK_W, bevelEnabled: false });
      cg.rotateY(-Math.PI / 2); cg.translate(tx, -31, 0); housingGroup.add(new THREE.Mesh(cg, housingMat));
    });

    const rodS = new THREE.Shape(), Rr = CAD.AXLE_HEX_F2F / Math.sqrt(3);
    for (let k = 0; k < 6; k++) {
      const a = ((30 + 60 * k) * Math.PI) / 180;
      const px = Rr * Math.cos(a), py = Rr * Math.sin(a);
      if (k === 0) rodS.moveTo(px, py); else rodS.lineTo(px, py);
    }
    rodS.closePath();
    const rodG = new THREE.ExtrudeGeometry(rodS, { depth: CAD.TOTAL_W, bevelEnabled: false });
    rodG.rotateY(-Math.PI / 2); rodG.translate(CAD.TOTAL_W / 2, CAD.PIVOT_Z - 31, CAD.PIVOT_Y);
    assemblyGroup.add(new THREE.Mesh(rodG, axleMat));
  })();

  function createFinGeo(hk) {
    const s = new THREE.Shape();
    hk.pts.forEach(([y, z], i) => { if (i === 0) s.moveTo(y - CAD.PIVOT_Y, z - CAD.PIVOT_Z); else s.lineTo(y - CAD.PIVOT_Y, z - CAD.PIVOT_Z); });
    s.closePath();
    const bore = new THREE.Path(); bore.absarc(0, 0, CAD.FIN_BORE_R, 0, Math.PI * 2, true); s.holes.push(bore);
    const geo = new THREE.ExtrudeGeometry(s, { depth: CAD.FIN_HUB_W, bevelEnabled: false, curveSegments: 14 });
    geo.translate(0, 0, -CAD.FIN_HUB_W / 2); geo.rotateY(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i), cadY = pos.getZ(i) + CAD.PIVOT_Y;
      const u = Math.max(0, Math.min(1, (cadY - 25.0) / 10.0)), us = u * u * (3 - 2 * u);
      pos.setX(i, lx * (1 - (1 - CAD.FIN_TIP_W / CAD.FIN_HUB_W) * us));
    }
    geo.computeVertexNormals(); return geo;
  }

  let activeFinGeo = createFinGeo(getActiveHook());
  const finMeshes = [];
  for (let i = 0; i < CAD.NUM_FINS; i++) {
    const fx = CAD.CHEEK_W + (i + 0.5) * CAD.FIN_PITCH - CAD.TOTAL_W / 2;
    const grp = new THREE.Group(); grp.position.set(fx, CAD.PIVOT_Z - 31, CAD.PIVOT_Y);
    const m = new THREE.Mesh(activeFinGeo, finIdleMat); grp.add(m); assemblyGroup.add(grp);
    finMeshes.push({ group: grp, mesh: m });
  }

  function rebuildFinMeshes() {
    const oldGeo = activeFinGeo;
    activeFinGeo = createFinGeo(getActiveHook());
    finMeshes.forEach(f => { f.mesh.geometry = activeFinGeo; });
    if (oldGeo) oldGeo.dispose();
  }

  const utensilGroup = new THREE.Group(); assemblyGroup.add(utensilGroup);
  function rebuildUtensilMesh() {
    while (utensilGroup.children.length > 0) {
      const ch = utensilGroup.children[0];
      if (ch.geometry) ch.geometry.dispose(); if (ch.material) ch.material.dispose();
      utensilGroup.remove(ch);
    }
    const p = PRESETS[state.preset] || PRESETS.ergo;
    const mat = new THREE.MeshStandardMaterial({
      color: p.color, roughness: state.shape === 'flat' ? 0.25 : 0.62, metalness: state.shape === 'flat' ? 0.8 : 0.08, side: THREE.DoubleSide
    });
    const hw = Math.max(state.handleW * 0.5, state.holeW * 0.5 + 4.0);
    const holeHW = state.holeW * 0.5, holeH = state.holeH, topM = 7.5, len = 112.0;

    const s = new THREE.Shape(), rTop = Math.min(hw, topM);
    s.moveTo(-hw, -len); s.lineTo(-hw, topM - rTop); s.quadraticCurveTo(-hw, topM, -hw + rTop, topM);
    s.lineTo(hw - rTop, topM); s.quadraticCurveTo(hw, topM, hw, topM - rTop); s.lineTo(hw, -len); s.closePath();

    const hole = new THREE.Path(), hr = Math.min(holeHW * 0.9, holeH * 0.48);
    hole.moveTo(-holeHW + hr, 0); hole.lineTo(holeHW - hr, 0); hole.quadraticCurveTo(holeHW, 0, holeHW, -hr);
    hole.lineTo(holeHW, -holeH + hr); hole.quadraticCurveTo(holeHW, -holeH, holeHW - hr, -holeH);
    hole.lineTo(-holeHW + hr, -holeH); hole.quadraticCurveTo(-holeHW, -holeH, -holeHW, -holeH + hr);
    hole.lineTo(-holeHW, -hr); hole.quadraticCurveTo(-holeHW, 0, -holeHW + hr, 0);
    s.holes.push(hole);

    const isRounded = state.shape !== 'flat';
    const bevelT = isRounded ? Math.min(state.handleThick * 0.32, 4.5) : 0.4;
    const coreDepth = Math.max(1.0, state.handleThick - 2 * bevelT);

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: coreDepth, bevelEnabled: true, bevelThickness: bevelT,
      bevelSize: isRounded ? Math.min(hw * 0.16, 2.2) : 0.3, bevelSegments: isRounded ? 4 : 1
    });
    geo.translate(0, 0, -coreDepth / 2);
    utensilGroup.add(new THREE.Mesh(geo, mat));

    const headMat = new THREE.MeshStandardMaterial({ color: state.shape === 'cyl' ? p.color : 0xdbeafe, roughness: 0.35, metalness: state.shape === 'cyl' ? 0.05 : 0.6 });
    const headMesh = new THREE.Mesh(new THREE.BoxGeometry(36, 48, 2.4), headMat);
    headMesh.position.set(0, -len - 24, 0); utensilGroup.add(headMesh);
  }
  rebuildUtensilMesh();

  // Camera & Controls
  const camCtrl = {
    target: new THREE.Vector3(0, -14, 30), radius: 300, theta: 0.58, phi: 1.28,
    dragging: false, panning: false, lastX: 0, lastY: 0,
    activePointers: new Map(), lastPinchDist: 0, currentPreset: 'iso'
  };
  function getAspectZoomFactor() {
    const w = container.clientWidth || window.innerWidth || 800, h = container.clientHeight || 380;
    const aspect = w / Math.max(1, h);
    return aspect < 1.35 ? Math.min(2.15, 1.38 / Math.max(0.5, aspect)) : 1.0;
  }
  function updateCamera() {
    camCtrl.phi = Math.max(0.18, Math.min(Math.PI - 0.18, camCtrl.phi));
    camCtrl.radius = Math.max(75, Math.min(780, camCtrl.radius));
    camera.position.set(
      camCtrl.target.x + camCtrl.radius * Math.sin(camCtrl.phi) * Math.sin(camCtrl.theta),
      camCtrl.target.y + camCtrl.radius * Math.cos(camCtrl.phi),
      camCtrl.target.z + camCtrl.radius * Math.sin(camCtrl.phi) * Math.cos(camCtrl.theta)
    );
    camera.lookAt(camCtrl.target);
  }
  function setCameraPreset(name) {
    camCtrl.currentPreset = name;
    const f = getAspectZoomFactor(), ux = state.posX - CAD.TOTAL_W / 2;
    if (name === 'iso') { camCtrl.target.set(0, -14, 30); camCtrl.radius = 295 * f; camCtrl.theta = 0.58; camCtrl.phi = 1.28; }
    else if (name === 'hole') { camCtrl.target.set(ux, -4, 42); camCtrl.radius = 120 * f; camCtrl.theta = 0.48; camCtrl.phi = 1.35; }
    else if (name === 'side') { camCtrl.target.set(ux, -8, 38); camCtrl.radius = 160 * f; camCtrl.theta = Math.PI / 2 - 0.04; camCtrl.phi = Math.PI / 2 - 0.02; }
    else if (name === 'front') { camCtrl.target.set(0, -14, 30); camCtrl.radius = 285 * f; camCtrl.theta = 0; camCtrl.phi = Math.PI / 2 - 0.05; }
    updateCamera();
  }
  renderer.domElement.addEventListener('pointerdown', e => {
    camCtrl.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    camCtrl.lastX = e.clientX; camCtrl.lastY = e.clientY;
    if (camCtrl.activePointers.size === 2) {
      const pts = Array.from(camCtrl.activePointers.values());
      camCtrl.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      camCtrl.dragging = false; camCtrl.panning = false;
    } else if (e.button === 2 || e.shiftKey) camCtrl.panning = true; else camCtrl.dragging = true;
    renderer.domElement.setPointerCapture(e.pointerId);
  });
  renderer.domElement.addEventListener('pointermove', e => {
    if (camCtrl.activePointers.has(e.pointerId)) camCtrl.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (camCtrl.activePointers.size === 2) {
      const pts = Array.from(camCtrl.activePointers.values()), d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (camCtrl.lastPinchDist > 0 && d > 0) { camCtrl.radius *= camCtrl.lastPinchDist / d; updateCamera(); }
      camCtrl.lastPinchDist = d; return;
    }
    if (!camCtrl.dragging && !camCtrl.panning) return;
    const dx = e.clientX - camCtrl.lastX, dy = e.clientY - camCtrl.lastY;
    camCtrl.lastX = e.clientX; camCtrl.lastY = e.clientY;
    if (camCtrl.dragging) { camCtrl.theta -= dx * 0.007; camCtrl.phi -= dy * 0.007; }
    else { camCtrl.target.x -= dx * 0.25; camCtrl.target.y += dy * 0.25; }
    updateCamera();
  });
  function endPtr(e) {
    camCtrl.activePointers.delete(e.pointerId);
    if (camCtrl.activePointers.size < 2) camCtrl.lastPinchDist = 0;
    if (camCtrl.activePointers.size === 0) { camCtrl.dragging = false; camCtrl.panning = false; }
  }
  renderer.domElement.addEventListener('pointerup', endPtr);
  renderer.domElement.addEventListener('pointercancel', endPtr);
  renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
  renderer.domElement.addEventListener('wheel', e => { e.preventDefault(); camCtrl.radius *= e.deltaY > 0 ? 1.08 : 0.92; updateCamera(); }, { passive: false });

  function resizeThree() {
    const winH = window.innerHeight || 700, isWide = (window.innerWidth || 800) >= 1024;
    const targetH = Math.max(220, Math.min(560, Math.round(winH * (isWide ? 0.50 : 0.42))));
    viewportBox.style.height = targetH + 'px';
    const w = container.clientWidth;
    if (w > 0 && targetH > 0) { camera.aspect = w / targetH; camera.updateProjectionMatrix(); renderer.setSize(w, targetH, true); }
  }

  // 2D Schematics
  const sideCanvas = document.getElementById('sideCanvas'), sideCtx = sideCanvas.getContext('2d');
  const frontCanvas = document.getElementById('frontCanvas'), frontCtx = frontCanvas.getContext('2d');

  function drawSideSchematic() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = sideCanvas.clientWidth, h = sideCanvas.clientHeight;
    if (!w || !h) return;
    if (sideCanvas.width !== Math.round(w * dpr) || sideCanvas.height !== Math.round(h * dpr)) {
      sideCanvas.width = Math.round(w * dpr); sideCanvas.height = Math.round(h * dpr);
    }
    const ctx = sideCtx; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    const hk = getActiveHook(), scale = Math.min((w - 24) / 102, (h - 20) / 72);
    const ox = 16, oy = h - 14, toX = y => ox + y * scale, toY = z => oy - z * scale;

    ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)'; ctx.lineWidth = 1;
    for (let y = 0; y <= 95; y += 10) { ctx.beginPath(); ctx.moveTo(toX(y), toY(-4)); ctx.lineTo(toX(y), toY(64)); ctx.stroke(); }
    for (let z = 0; z <= 60; z += 10) { ctx.beginPath(); ctx.moveTo(toX(-2), toY(z)); ctx.lineTo(toX(96), toY(z)); ctx.stroke(); }

    ctx.fillStyle = '#334155'; ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.2;
    ctx.fillRect(toX(0), toY(CAD.HOUSING_H), CAD.BACK_T * scale, CAD.HOUSING_H * scale);
    ctx.fillRect(toX(CAD.BACK_T), toY(CAD.STOP_H), (CAD.STOP_D - CAD.BACK_T) * scale, CAD.STOP_H * scale);

    function drawFin(deg, fill, stroke, dashed) {
      const rad = (deg * Math.PI) / 180, c = Math.cos(rad), s = Math.sin(rad);
      ctx.save(); if (dashed) ctx.setLineDash([4, 3]);
      ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = 1.4; ctx.beginPath();
      hk.pts.forEach(([y, z], i) => {
        const ry = CAD.PIVOT_Y + c * (y - CAD.PIVOT_Y) - s * (z - CAD.PIVOT_Z);
        const rz = CAD.PIVOT_Z + s * (y - CAD.PIVOT_Y) + c * (z - CAD.PIVOT_Z);
        if (i === 0) ctx.moveTo(toX(ry), toY(rz)); else ctx.lineTo(toX(ry), toY(rz));
      });
      ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }

    const maxP = Math.max(...state.finAngles);
    if (maxP > 1) drawFin(maxP, 'rgba(245, 158, 11, 0.28)', '#f59e0b', true);
    drawFin(0, state.passAll ? 'rgba(16, 185, 129, 0.38)' : 'rgba(244, 63, 94, 0.35)', state.passAll ? '#10b981' : '#f43f5e', false);

    const uy = state.utensilY, uz = state.utensilZ, ht = state.handleThick;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1;
    ctx.fillRect(toX(uy - ht / 2), toY(uz + 7.5), ht * scale, 7.5 * scale);
    ctx.strokeRect(toX(uy - ht / 2), toY(uz + 7.5), ht * scale, 7.5 * scale);
    ctx.save(); ctx.setLineDash([3, 2]); ctx.strokeStyle = state.passAll ? '#34d399' : '#fb7185'; ctx.lineWidth = 1.6;
    ctx.strokeRect(toX(uy - ht / 2), toY(uz), ht * scale, state.holeH * scale); ctx.restore();
    ctx.fillRect(toX(uy - ht / 2), toY(uz - state.holeH), ht * scale, 22 * scale);

    ctx.fillStyle = '#cbd5e1'; ctx.font = '600 9.5px monospace';
    ctx.fillText(`Depth: ${ht.toFixed(1)}mm`, toX(uy - ht / 2), toY(uz + 10));
  }

  function drawFrontSchematic() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = frontCanvas.clientWidth, h = frontCanvas.clientHeight;
    if (!w || !h) return;
    if (frontCanvas.width !== Math.round(w * dpr) || frontCanvas.height !== Math.round(h * dpr)) {
      frontCanvas.width = Math.round(w * dpr); frontCanvas.height = Math.round(h * dpr);
    }
    const ctx = frontCtx; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    const scale = Math.min((w - 20) / (CAD.TOTAL_W + 8), (h - 18) / (CAD.HOUSING_H + 8));
    const ox = (w - CAD.TOTAL_W * scale) / 2, oy = h - 8, toX = x => ox + x * scale, toY = z => oy - z * scale;

    ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#475569';
    ctx.fillRect(toX(0), toY(CAD.HOUSING_H), CAD.TOTAL_W * scale, CAD.HOUSING_H * scale);
    ctx.strokeRect(toX(0), toY(CAD.HOUSING_H), CAD.TOTAL_W * scale, CAD.HOUSING_H * scale);

    for (let i = 0; i < CAD.NUM_FINS; i++) {
      const fx = CAD.CHEEK_W + (i + 0.5) * CAD.FIN_PITCH, st = state.finStates[i], ang = state.finAngles[i];
      const topZ = 28 + (ang / 56) * 24, botZ = 10.5 + (ang / 56) * 4;
      ctx.fillStyle = st === 'engaged' ? '#10b981' : (st === 'collision' ? '#f43f5e' : (st === 'pushed' ? '#f59e0b' : '#0ea5e9'));
      ctx.fillRect(toX(fx - CAD.FIN_TIP_W / 2), toY(topZ), CAD.FIN_TIP_W * scale, (topZ - botZ) * scale);
    }

    const hw = Math.max(state.handleW * 0.5, state.holeW * 0.5 + 4.0), holeHW = state.holeW * 0.5, uz = state.utensilZ;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.28)'; ctx.beginPath();
    ctx.rect(toX(state.posX - hw), toY(uz + 7.5), 2 * hw * scale, 54 * scale);
    ctx.rect(toX(state.posX - holeHW), toY(uz), 2 * holeHW * scale, state.holeH * scale);
    ctx.fill('evenodd');
    ctx.strokeStyle = state.passAll ? '#34d399' : '#fb7185'; ctx.lineWidth = 1.6;
    ctx.strokeRect(toX(state.posX - holeHW), toY(uz), 2 * holeHW * scale, state.holeH * scale);
  }

  // Binary STL Exporter
  function exportSTL() {
    const tris = [], vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3(), cb = new THREE.Vector3(), ab = new THREE.Vector3();
    assemblyGroup.updateMatrixWorld(true);
    [housingGroup, ...finMeshes.map(f => f.mesh)].forEach(obj => {
      obj.traverse(ch => {
        if (!ch.isMesh || !ch.geometry) return;
        const pos = ch.geometry.attributes.position, idx = ch.geometry.index, mat = ch.matrixWorld, cnt = idx ? idx.count : pos.count;
        for (let i = 0; i < cnt; i += 3) {
          const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
          vA.fromBufferAttribute(pos, i0).applyMatrix4(mat); vB.fromBufferAttribute(pos, i1).applyMatrix4(mat); vC.fromBufferAttribute(pos, i2).applyMatrix4(mat);
          cb.subVectors(vC, vB); ab.subVectors(vA, vB); cb.cross(ab).normalize();
          tris.push([cb.x, cb.y, cb.z, vA.x, vA.y, vA.z, vB.x, vB.y, vB.z, vC.x, vC.y, vC.z]);
        }
      });
    });
    const buf = new ArrayBuffer(84 + tris.length * 50), view = new DataView(buf);
    const hdr = `Kitchen Utensil Hanger ${state.hookId} CAD`;
    for (let i = 0; i < 80; i++) view.setUint8(i, i < hdr.length ? hdr.charCodeAt(i) : 32);
    view.setUint32(80, tris.length, true);
    let off = 84;
    for (const t of tris) { for (let j = 0; j < 12; j++) { view.setFloat32(off, t[j], true); off += 4; } view.setUint16(off, 0, true); off += 2; }
    const url = URL.createObjectURL(new Blob([buf], { type: 'application/octet-stream' }));
    const a = document.createElement('a'); a.href = url; a.download = `kitchen_utensil_hanger_${state.hookId}.stl`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    const toast = document.getElementById('toast');
    toast.textContent = `Exported ${state.hookId.toUpperCase()} CAD (${tris.length.toLocaleString()} tris)`;
    toast.style.opacity = '1'; setTimeout(() => { toast.style.opacity = '0'; }, 2500);
  }

  // Event Wiring
  function setHookVersion(id) {
    state.hookId = id;
    document.getElementById('btnHookV2').className = id === 'v2' ? 'btn btn-pass' : 'btn';
    document.getElementById('btnHookV1').className = id === 'v1' ? 'btn btn-fail' : 'btn';
    rebuildFinMeshes();
    evaluateClearance();
  }

  function selectPreset(k) {
    const p = PRESETS[k]; if (!p) return;
    state.preset = k; state.shape = p.shape; state.handleW = p.width; state.handleThick = p.thick; state.holeW = p.holeW; state.holeH = p.holeH;
    document.getElementById('thickSlider').value = p.thick; document.getElementById('thickVal').textContent = `${p.thick.toFixed(1)} mm`;
    document.getElementById('holeWSlider').value = p.holeW; document.getElementById('holeWVal').textContent = `${p.holeW.toFixed(1)} mm`;
    document.getElementById('holeHSlider').value = p.holeH; document.getElementById('holeHVal').textContent = `${p.holeH.toFixed(1)} mm`;
    document.querySelectorAll('.preset-btn').forEach(x => x.classList.toggle('active', x.dataset.preset === k));
    rebuildUtensilMesh(); evaluateClearance();
  }

  document.getElementById('btnHookV2').addEventListener('click', () => setHookVersion('v2'));
  document.getElementById('btnHookV1').addEventListener('click', () => setHookVersion('v1'));
  document.getElementById('btnXray').addEventListener('click', e => {
    state.xray = !state.xray; housingMat.opacity = state.xray ? 0.25 : 1; housingMat.depthWrite = !state.xray;
    e.target.textContent = state.xray ? 'X-Ray: ON' : 'X-Ray';
  });
  document.getElementById('btnExportSTL').addEventListener('click', exportSTL);
  document.getElementById('btnZoomOut').addEventListener('click', () => { camCtrl.radius *= 1.18; updateCamera(); });
  document.getElementById('btnZoomIn').addEventListener('click', () => { camCtrl.radius *= 0.85; updateCamera(); });

  const btnPlayPause = document.getElementById('btnPlayPause'), phaseSlider = document.getElementById('phaseSlider');
  btnPlayPause.addEventListener('click', () => { state.playing = !state.playing; btnPlayPause.textContent = state.playing ? 'Pause' : 'Play'; });
  document.getElementById('btnReplay').addEventListener('click', () => { state.t = 0; state.playing = true; btnPlayPause.textContent = 'Pause'; });
  phaseSlider.addEventListener('input', e => { state.playing = false; btnPlayPause.textContent = 'Play'; state.t = Number(e.target.value) / 1000; });

  document.querySelectorAll('.speed-btn').forEach(b => b.addEventListener('click', () => {
    state.speed = Number(b.dataset.speed);
    document.querySelectorAll('.speed-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
  }));
  document.querySelectorAll('.cam-btn').forEach(b => b.addEventListener('click', () => {
    setCameraPreset(b.dataset.cam);
    document.querySelectorAll('.cam-btn').forEach(x => x.classList.remove('btn-primary'));
    b.classList.add('btn-primary');
  }));
  document.querySelectorAll('.preset-btn').forEach(b => b.addEventListener('click', () => selectPreset(b.dataset.preset)));

  document.getElementById('thickSlider').addEventListener('input', e => { state.handleThick = Number(e.target.value); document.getElementById('thickVal').textContent = `${state.handleThick.toFixed(1)} mm`; rebuildUtensilMesh(); evaluateClearance(); });
  document.getElementById('holeWSlider').addEventListener('input', e => { state.holeW = Number(e.target.value); document.getElementById('holeWVal').textContent = `${state.holeW.toFixed(1)} mm`; rebuildUtensilMesh(); evaluateClearance(); });
  document.getElementById('holeHSlider').addEventListener('input', e => { state.holeH = Number(e.target.value); document.getElementById('holeHVal').textContent = `${state.holeH.toFixed(1)} mm`; rebuildUtensilMesh(); evaluateClearance(); });
  document.getElementById('posXSlider').addEventListener('input', e => { state.posX = Number(e.target.value); document.getElementById('posXVal').textContent = `${state.posX.toFixed(1)} mm`; });

  document.getElementById('reachTuneSlider').addEventListener('input', e => {
    state.v2Reach = Number(e.target.value);
    document.getElementById('reachTuneVal').textContent = `${state.v2Reach.toFixed(1)} mm`;
    currentHook = makeV2Profile(state.v2Reach, state.v2TongueH, state.v2NibBump);
    if (state.hookId !== 'v2') setHookVersion('v2');
    else { rebuildFinMeshes(); evaluateClearance(); }
  });
  document.getElementById('heightTuneSlider').addEventListener('input', e => {
    state.v2TongueH = Number(e.target.value);
    document.getElementById('heightTuneVal').textContent = `${state.v2TongueH.toFixed(1)} mm`;
    currentHook = makeV2Profile(state.v2Reach, state.v2TongueH, state.v2NibBump);
    if (state.hookId !== 'v2') setHookVersion('v2');
    else { rebuildFinMeshes(); evaluateClearance(); }
  });

  window.addEventListener('resize', () => { resizeThree(); setCameraPreset(camCtrl.currentPreset); });
  window.addEventListener('orientationchange', () => setTimeout(() => { resizeThree(); setCameraPreset(camCtrl.currentPreset); }, 120));

  let lastTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000); lastTime = now;
    if (state.playing) { state.t = (state.t + dt * 0.14 * state.speed) % 1.0; phaseSlider.value = Math.round(state.t * 1000); }
    solveKinematics();
    for (let i = 0; i < CAD.NUM_FINS; i++) {
      finMeshes[i].group.rotation.x = -(state.finAngles[i] * Math.PI) / 180;
      const st = state.finStates[i];
      finMeshes[i].mesh.material = st === 'engaged' ? finEngagedMat : (st === 'collision' ? finCollisionMat : (st === 'pushed' ? finPushedMat : finIdleMat));
    }
    utensilGroup.position.set(state.posX - CAD.TOTAL_W / 2, state.utensilZ - 31, state.utensilY);
    utensilGroup.rotation.x = state.utensilTilt;
    renderer.render(scene, camera);
    drawSideSchematic();
    drawFrontSchematic();
  }

  resizeThree();
  setCameraPreset('iso');
  evaluateClearance();
  requestAnimationFrame(animate);
})();
