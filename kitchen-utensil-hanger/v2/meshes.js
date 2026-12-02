// Three.js models for the utensils, rail, pegs and the kitchen wall.
// Scene axes: X = along the wall, Y = up, Z = out from the wall.
'use strict';
(function () {
  const M = window.HangerModel;

  const mat = (color, roughness, metalness) => new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide });

  // Triangles in model coordinates (x, y out, z up) to a Three geometry. Swapping y and z mirrors
  // the mesh, so the winding is reversed to keep faces pointing outwards.
  function trisGeometry(tris) {
    const pos = new Float32Array(tris.length * 9);
    let i = 0;
    for (const [a, b, c] of tris) for (const v of [a, c, b]) { pos[i++] = v[0]; pos[i++] = v[2]; pos[i++] = v[1]; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  }

  // A utensil model, centred on its centre of mass like the simulator's rigid body.
  function utensil(def, body) {
    const group = new THREE.Group();
    const steel = mat(0xd5dde8, 0.32, 0.45), wood = mat(0xb9804a, 0.7, 0.05), black = mat(0x262f3d, 0.55, 0.1);
    const own = mat(def.color, 0.5, 0.15);
    const mats = [steel, wood, black, own];
    const c = body.c, cy = body.cy;
    // u = distance below the hole, d = distance out from the hole plane.
    const at = (x, u, d) => new THREE.Vector3(x, c - u, d - cy);
    const add = (geo, m, x, u, d) => { const o = new THREE.Mesh(geo, m); o.position.copy(at(x, u, d || 0)); group.add(o); return o; };
    const box = (m, w, u0, u1, t, d, x) => add(new THREE.BoxGeometry(w, u1 - u0, t), m, x || 0, (u0 + u1) / 2, d);
    const rod = (m, w, t, u0, u1, d, x) => { const o = add(new THREE.CylinderGeometry(0.5, 0.5, u1 - u0, 14), m, x || 0, (u0 + u1) / 2, d); o.scale.set(w, 1, t); return o; };
    const blob = (m, w, u0, u1, t, d) => { const o = add(new THREE.SphereGeometry(0.5, 20, 14), m, 0, (u0 + u1) / 2, d); o.scale.set(w, u1 - u0, t); return o; };
    const torus = (m, r, tube, u, d) => add(new THREE.TorusGeometry(r, tube, 8, 40), m, 0, u, d);
    const wire = (m, pts, r) => { const curve = new THREE.CatmullRomCurve3(pts.map(p => at(p[0], p[1], p[2]))); const o = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, r || 1, 6), m); group.add(o); return o; };
    // A rounded flat blade facing the viewer.
    const plate = (m, wTop, wBot, u0, u1, t, d) => {
      const s = new THREE.Shape(), r = Math.min(10, wBot / 4);
      s.moveTo(-wTop / 2, -u0); s.lineTo(wTop / 2, -u0); s.lineTo(wBot / 2, -u1 + r);
      s.quadraticCurveTo(wBot / 2, -u1, wBot / 2 - r, -u1); s.lineTo(-wBot / 2 + r, -u1);
      s.quadraticCurveTo(-wBot / 2, -u1, -wBot / 2, -u1 + r); s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
      geo.translate(0, 0, -t / 2);
      return add(geo, m, 0, 0, d);
    };

    const parts = def.parts, head = parts[parts.length - 1], L = head.u1, hu = head.u0, W = head.w, T = head.t, D = head.off;
    const R = def.hole / 2;
    // The hanging ring around the hole.
    const loopMat = def.hole >= 20 && def.kind !== 'tongs' ? mat(0xe8dcc0, 0.9, 0) : steel;
    torus(loopMat, R + 1.6, 1.6, 0, 0);
    const handle = (m, to, w, t) => rod(m, w || parts[0].w * 0.8, t || parts[0].t * 0.8, R + 1.5, to);

    switch (def.kind) {
      case 'tongs': {
        const spread = parts[1].w / 2 - 7, tipStart = parts[1].u0 - 20;
        for (const s of [-1, 1]) {
          wire(steel, [[s * 3, R + 2, 0], [s * 12, L * 0.35, 0], [s * 15, parts[1].u0 * 0.75, 0], [s * spread * 0.8, tipStart, 0]], 4.5);
          wire(mat(0xdc2626, 0.6, 0), [[s * spread * 0.8, tipStart, 0], [s * spread, L - 35, 0], [s * spread * 0.85, L - 6, 0]], 7);
        }
        mats.push(group.children[group.children.length - 1].material);
        break;
      }
      case 'turner':
        handle(wood, parts[0].u1 * 0.72, 24, 15);
        box(steel, 11, parts[0].u1 * 0.72, hu + 4, 3, 0);
        for (const u of [parts[0].u1 * 0.4, parts[0].u1 * 0.58]) add(new THREE.SphereGeometry(3.2, 10, 8), mat(0xd4a017, 0.4, 0.5), 0, u, 7.5);
        plate(steel, W * 0.55, W, hu, L, 2.5, D);
        break;
      case 'slotturner':
        handle(own, hu * 0.62, 25, 17);
        rod(steel, 9, 7, hu * 0.62, hu + 6, 0);
        plate(steel, W * 0.62, W, hu, L, 3, D);
        for (const x of [-0.27, -0.09, 0.09, 0.27]) box(black, W * 0.07, hu + 22, L - 14, 4, D, x * W);
        break;
      case 'spatula':
        handle(black, hu + 6);
        plate(own, W * 0.8, W, hu, L, Math.max(6, T * 0.6), D);
        break;
      case 'spoon': case 'slotspoon':
        handle(def.kind === 'spoon' ? steel : own, hu + 8, 17, 6);
        blob(steel, W, hu, L, T * 0.55, D);
        if (def.kind === 'slotspoon') for (let i = 0; i < 9; i++) add(new THREE.SphereGeometry(4, 8, 6), black, ((i % 3) - 1) * W * 0.18, hu + (L - hu) * (0.35 + 0.17 * Math.floor(i / 3)), D + T * 0.27);
        break;
      case 'ladle': {
        wire(steel, [[0, R + 2, 0], [0, hu * 0.55, 0], [0, hu, D * 0.1], [0, hu + 18, D * 0.3]], 5.5);
        const bowl = add(new THREE.SphereGeometry(0.5, 28, 18, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), steel, 0, (hu + L) / 2, D);
        bowl.rotation.x = Math.PI / 2;
        bowl.scale.set(W, T * 1.6, L - hu);
        const rim = torus(steel, 0.5, 0.012, (hu + L) / 2, D);
        rim.scale.set(W, L - hu, W);
        break;
      }
      case 'whisk': {
        rod(steel, 22, 22, R + 1.5, parts[0].u1);
        rod(wood, 23.5, 23.5, R + 14, R + 30);
        const u0 = parts[0].u1, r = W / 2;
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 6, ex = Math.cos(a), ez = Math.sin(a);
          const p = (f, rr) => [ex * rr, u0 + (L - u0) * f, ez * rr];
          wire(steel, [p(0, 5), p(0.3, r * 0.55), p(0.68, r * 0.96), p(0.92, r * 0.62), p(1, 0), p(0.92, -r * 0.62), p(0.68, -r * 0.96), p(0.3, -r * 0.55), p(0, -5)], 0.9);
        }
        break;
      }
      case 'wspoon':
        handle(own, hu + 6, 14, 13);
        blob(own, W, hu - 4, L, T * 0.8, D);
        break;
      case 'wflat':
        handle(own, hu + 6, 16, 10);
        plate(own, W * 0.4, W, hu - 8, L, 7, D);
        break;
      case 'pasta': {
        handle(own, hu + 8, 17, 7);
        const dish = blob(own, W * 0.82, hu + 6, L - 6, T * 0.4, D - T * 0.2);
        dish.position.z -= 1;
        for (let i = 0; i < 9; i++) {
          const a = Math.PI * (0.05 + (i / 8) * 0.9), x = Math.cos(a) * W * 0.42, u = (hu + L) / 2 + Math.sin(a) * (L - hu) * 0.42;
          wire(own, [[x, u, D - T * 0.2], [x, u, D + T * 0.35]], 3);
        }
        break;
      }
      case 'masher': {
        rod(black, 27, 23, R + 1.5, parts[0].u1);
        for (const s of [-1, 1]) wire(steel, [[s * 5, parts[0].u1, 0], [s * 13, parts[1].u1 - 40, 0], [s * 16, hu, 0]], 3.5);
        for (let i = 0; i < 4; i++) { const o = add(new THREE.BoxGeometry(W, 4, 8), steel, 0, L - 3, -T / 2 + 8 + (i * (T - 16)) / 3); o.rotation.y = 0; }
        for (const x of [-W / 2 + 3, 0, W / 2 - 3]) add(new THREE.BoxGeometry(6, 4, T - 8), steel, x, L - 3, 0);
        break;
      }
      case 'strainer': {
        handle(wood, hu * 0.65, 20, 14);
        rod(steel, 8, 5, hu * 0.65, hu + 4, 0);
        const r = (L - hu) / 2, cu = (hu + L) / 2;
        const rim = torus(steel, 1, 0.045, cu, D + T * 0.35); rim.scale.set(W / 2, r, r);
        const mesh = add(new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9fb0c6, wireframe: true, transparent: true, opacity: 0.55 }), 0, cu, D + T * 0.35);
        mesh.rotation.x = Math.PI / 2; mesh.scale.set(W / 2, T * 0.8, r);
        break;
      }
      case 'spider': {
        handle(own, hu + 6, 18, 12);
        const cu = (hu + L) / 2, rx = W / 2, ry = (L - hu) / 2;
        for (let i = 1; i <= 7; i++) {
          const k = i / 7, ring = torus(own, 1, i === 7 ? 0.025 : 0.012 / k, cu, D + T * 0.4 * (k * k - 0.5));
          ring.scale.set(rx * k, ry * k, 40 * k);
        }
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6;
          wire(own, [0, 0.35, 0.7, 1].map(k => [Math.cos(a) * rx * k, cu + Math.sin(a) * ry * k, D + T * 0.4 * (k * k - 0.5)]), 1);
        }
        break;
      }
      case 'screen': {
        box(black, W * 0.1, R + 1.5, parts[1].u0, 7, 0);
        const top = parts[1].u0, r = (L - top) / 2, cu = (top + L) / 2, rx = Math.max(...parts.map(p => p.w)) / 2;
        const rim = torus(steel, 1, 0.022, cu, 0); rim.scale.set(rx, r, 140);
        const disc = add(new THREE.CircleGeometry(1, 40), new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.35, side: THREE.DoubleSide }), 0, cu, 0);
        disc.scale.set(rx, r, 1);
        break;
      }
      default:
        parts.forEach(p => box(own, p.w, p.u0, p.u1, p.t, p.off));
    }

    // The boxes the simulator actually collides.
    const boxes = new THREE.Group();
    for (const p of body.parts) {
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(p.h[0] * 2, p.h[2] * 2, p.h[1] * 2)), new THREE.LineBasicMaterial({ color: 0x7dd3fc }));
      e.position.set(p.c[0], p.c[2], p.c[1]);
      boxes.add(e);
    }
    group.add(boxes);
    const tinted = [];
    group.traverse(o => { if (o.isMesh && o.material.emissive && !tinted.includes(o.material)) tinted.push(o.material); });
    return { group, boxes, materials: tinted };
  }

  // The wall space: open edge on the left, cabinet on the right, tiles and the light switch below.
  function kitchen(mount, toScene) {
    const S = M.SITE, g = new THREE.Group();
    const left = -S.sideGap, right = M.RACK_W + S.sideGap;
    const switchTop = -mount, tileTop = switchTop + S.tileAboveSwitch, cabZ = switchTop + S.cabinetAboveSwitch;
    const bottom = switchTop - 340, top = 520, farRight = right + 190;
    const slab = (x0, x1, z0, z1, y0, y1, material) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0), material);
      o.position.copy(toScene((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
      g.add(o);
      return o;
    };
    slab(left, farRight, tileTop, top, -40, -0.6, mat(0x566178, 0.95, 0));
    slab(left, farRight, bottom, tileTop, -40, -0.6, mat(0x6b768d, 0.5, 0));
    const pts = [];
    for (let z = tileTop; z >= bottom; z -= 108) pts.push(toScene(left, 0, z), toScene(farRight, 0, z));
    for (let x = left + 70; x < farRight; x += 108) pts.push(toScene(x, 0, tileTop), toScene(x, 0, bottom));
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x39445a })));
    const ivory = mat(0xd9d4c7, 0.7, 0);
    slab(S.switchX0, S.switchX1, switchTop - S.switchH, switchTop, 0, 6, ivory);
    slab(S.switchX0 + 18, S.switchX1 - 18, switchTop - S.switchH + 26, switchTop - 26, 6, 11, mat(0xf1ede2, 0.5, 0));
    const cab = new THREE.MeshStandardMaterial({ color: 0xcfc9bb, roughness: 0.8, transparent: true, opacity: 0.42, depthWrite: false });
    slab(right, farRight, cabZ, top, 0, 300, cab);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(farRight - right, top - cabZ, 300)), new THREE.LineBasicMaterial({ color: 0xa8a294 }));
    edges.position.copy(toScene((right + farRight) / 2, 150, (cabZ + top) / 2));
    g.add(edges);
    return g;
  }

  window.HangerMeshes = { trisGeometry, utensil, kitchen };
})();
