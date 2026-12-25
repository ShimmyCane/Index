/* Drawing on Vellum: what a model does when it is not a skate (three.js r160). A feeder gets two visiting birds; a
   bike with cranks gets turning pedals and a spinning flywheel. Picked from the parts' names. Everything is drawn in
   the model's own coordinates (z up, the front is -y). Nothing here writes the model. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const TAU = Math.PI * 2;
  const clamp01 = (n) => Math.min(Math.max(n, 0), 1);
  const smooth = (u) => u * u * (3 - 2 * u);
  const named = (p, re) => re.test(`${p.id} ${p.name || ''}`);

  // 'pedals', 'birds' or 'skate', from what the model is made of.
  V.animMode = function (parts) {
    if (!parts) return 'skate';
    if (parts.some((p) => named(p, /pedal|crank/i))) return 'pedals';
    if (parts.some((p) => named(p, /perch|feeder|bird/i))) return 'birds';
    return 'skate';
  };

  function solid(THREE, geo, color, metalness) {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: metalness || 0 }));
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  function partSolid(THREE, part) {
    const m = V.partMesh(part);
    m.material = new THREE.MeshStandardMaterial({ color: (V.COLOR && V.COLOR[part.color]) || 0xdcbd86, roughness: 0.55, metalness: part.color === 'metal' ? 0.4 : 0 });
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  const mid = (p) => p.center || [0, 1, 2].map((i) => (p.from[i] + p.to[i]) / 2);
  // A group that turns about a point of the model: returns [the group to turn, the group to fill].
  function pivot(THREE, parent, at) {
    const turn = new THREE.Group(), hold = new THREE.Group();
    turn.position.set(at[0], at[1], at[2]);
    hold.position.set(-at[0], -at[1], -at[2]);
    turn.add(hold);
    parent.add(turn);
    return [turn, hold];
  }
  // z up to the screen's y up
  function upright(THREE) {
    const g = new THREE.Group();
    g.rotation.x = -Math.PI / 2;
    return g;
  }

  function pedals(THREE, parts) {
    const group = upright(THREE);
    const axlePart = parts.find((p) => named(p, /crank.?axle/i));
    const cranks = parts.filter((p) => named(p, /crank/i) && !named(p, /axle/i));
    const feet = parts.filter((p) => named(p, /pedal/i));
    const chain = parts.find((p) => named(p, /chain/i) && p.shape === 'disc');
    const wheel = parts.find((p) => named(p, /flywheel|wheel/i) && p.shape === 'disc' && p !== chain);
    const small = parts.find((p) => named(p, /sprocket/i));
    const axle = axlePart ? mid(axlePart) : (cranks[0] && cranks[0].from) || (chain && chain.center) || [0, 0, 12];
    const hub = wheel ? wheel.center : null;
    const ratio = chain && small ? chain.d / small.d : 2.3;   // the flywheel turns this many times for each pedal turn
    const [crankTurn, crankHold] = pivot(THREE, group, axle);
    const [wheelTurn, wheelHold] = pivot(THREE, group, hub || axle);
    const moving = [];
    for (const part of parts) {
      const mesh = partSolid(THREE, part);
      if (feet.includes(part)) { group.add(mesh); moving.push({ mesh, at: mid(part), base: mesh.position.clone() }); }
      else if (cranks.includes(part) || part === chain) crankHold.add(mesh);
      else if (hub && (part === wheel || part === small || (part.shape === 'ring' && Math.hypot(...[0, 1, 2].map((i) => mid(part)[i] - hub[i])) < 1))) wheelHold.add(mesh);
      else group.add(mesh);
    }
    // Spokes: a plain disc looks still when it turns.
    const spokes = (hold, disc, n) => {
      for (let i = 0; i < n; i++) {
        const bar = solid(THREE, new THREE.BoxGeometry((disc.t || 0.5) + 0.2, disc.d * 0.9, disc.d * 0.05), 0x3a3631);
        bar.position.set(disc.center[0], disc.center[1], disc.center[2]);
        bar.rotation.x = Math.PI * i / n;
        hold.add(bar);
      }
    };
    if (wheel) spokes(wheelHold, wheel, 3);
    if (chain) spokes(crankHold, chain, 2);
    return {
      group, period: 8, turns: 6, floor: 0, view: { theta: Math.PI / 2, phi: 1.35, pad: 3 },
      label: (u) => `Pedal turn ${Math.floor(u * 6) + 1} of 6`,
      note: 'The cranks and pedals go round (the pedals stay level) and the flywheel spins faster, by the size of the chain wheel over the sprocket. Spokes are drawn on so the spin shows; they are not part of the model.',
      update(u) {
        const a = -u * 6 * TAU;          // negative: riding forward, toward the handlebar
        crankTurn.rotation.x = a;
        wheelTurn.rotation.x = a * ratio;
        for (const f of moving) {
          const y = f.at[1] - axle[1], z = f.at[2] - axle[2];
          f.mesh.position.set(f.base.x, f.base.y + y * Math.cos(a) - z * Math.sin(a) - y, f.base.z + y * Math.sin(a) + z * Math.cos(a) - z);
        }
      },
    };
  }

  // A bird facing +y with its feet at the origin. It can flap, fold its wings and peck.
  function makeBird(THREE, color) {
    const g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
    const add = (parent, mesh, x, y, z) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
    const trunk = add(body, solid(THREE, new THREE.SphereGeometry(1.2, 24, 16), color), 0, 0, 0);
    trunk.scale.set(1, 1.4, 1);
    add(body, solid(THREE, new THREE.BoxGeometry(0.9, 2, 0.25), color), 0, -2.1, 0.3);
    head.position.set(0, 0.8, 0.5);
    add(head, solid(THREE, new THREE.SphereGeometry(0.8, 20, 14), color), 0, 0.7, 0.8);
    add(head, solid(THREE, new THREE.ConeGeometry(0.28, 0.9, 10), 0xe0a020), 0, 1.75, 0.75);
    for (const x of [-0.45, 0.45]) add(head, solid(THREE, new THREE.SphereGeometry(0.14, 8, 8), 0x222222), x, 1.3, 1.05);
    body.add(head);
    const wings = [-1, 1].map((side) => {
      const w = new THREE.Group();
      w.position.set(side * 0.9, 0, 0.4);
      add(w, solid(THREE, new THREE.BoxGeometry(2.8, 1.5, 0.18), color), side * 1.4, -0.2, 0);
      body.add(w);
      return w;
    });
    body.position.z = 1.7;
    for (const x of [-0.4, 0.4]) add(g, solid(THREE, new THREE.CylinderGeometry(0.1, 0.1, 1, 6), 0x6b4a22), x, 0, 0.5).rotation.x = Math.PI / 2;
    g.add(body);
    g.scale.setScalar(1.15);
    g.userData = {
      pose(flap, peck) {   // flap: null when folded, else -1..1
        wings.forEach((w, i) => {
          const side = i ? 1 : -1;
          w.scale.x = flap === null ? 0.3 : 1;
          w.rotation.y = flap === null ? side * 0.5 : -side * flap * 0.9;
        });
        head.rotation.x = -peck * 1.1;
        body.rotation.x = -peck * 0.4;
      },
    };
    return g;
  }

  function birds(THREE, parts) {
    const group = upright(THREE);
    for (const part of parts) if (!/^bird/i.test(part.name || part.id)) group.add(partSolid(THREE, part));
    const perch = parts.find((p) => named(p, /perch/i) && !named(p, /arm/i));
    const tray = parts.find((p) => named(p, /tray/i));
    const at = perch ? mid(perch) : [0, -7, 10.5];
    const top = at[2] + (perch && perch.d ? perch.d / 2 : 0.4);
    const seedZ = tray && tray.size ? tray.center[2] + tray.size[2] / 2 + 0.2 : top + 0.5;
    const seeds = [-4.4, -3.4, -2.4, 2.4, 3.4, 4.4].map((x, i) => {
      const s = solid(THREE, new THREE.SphereGeometry(0.3, 10, 8), 0xd9a521);
      s.position.set(x, at[1] + 2.2, seedZ);
      group.add(s);
      // the first bird's three go while it pecks, the second bird's while that one does
      return { mesh: s, gone: x < 0 ? 4.2 + (i % 3) * 1.6 : 8.6 + (i % 3) * 0.6 };
    });
    // each visitor: where it comes from and goes to, its place on the perch, and when it comes
    const visitors = [
      { bird: makeBird(THREE, 0xc0392b), from: [-30, -16, 30], to: [-28, -20, 34], x: -3.4, yaw: -0.6, come: 0 },
      { bird: makeBird(THREE, 0x2d6fb0), from: [30, -14, 26], to: [28, -20, 36], x: 3.4, yaw: 0.6, come: 4.4 },
    ];
    visitors.forEach((v) => group.add(v.bird));
    const FLY = 3, LEAVE = 10.6, PERIOD = 14;
    const bez = (a, b, c, u) => [0, 1, 2].map((i) => (1 - u) * (1 - u) * a[i] + 2 * (1 - u) * u * b[i] + u * u * c[i]);
    function visit(v, t) {
      const seat = [v.x, at[1], top], b = v.bird;
      b.visible = t >= v.come && t < LEAVE + FLY;
      if (!b.visible) return;
      const inU = (t - v.come) / FLY, outU = (t - LEAVE) / FLY;
      const flap = Math.sin(t * TAU * 3.2);
      if (inU < 1 || outU > 0) {
        const landing = outU <= 0;
        const u = landing ? 1 - Math.pow(1 - clamp01(inU), 2) : Math.pow(clamp01(outU), 1.6);
        const a = landing ? v.from : seat, c = landing ? seat : v.to;
        const bend = landing ? [(v.from[0] + v.x) / 2, at[1] - 9, top + 14] : [(v.to[0] + v.x) / 2, at[1] - 5, top + 14];
        const p = bez(a, bend, c, u), q = bez(a, bend, c, Math.min(u + 0.01, 1)), o = bez(a, bend, c, Math.max(u - 0.01, 0));
        const way = Math.atan2(-(q[0] - o[0]), q[1] - o[1]);
        const turn = landing ? smooth(clamp01((inU - 0.75) / 0.25)) : 1 - smooth(clamp01(outU / 0.2));
        b.position.set(p[0], p[1], p[2]);
        b.rotation.z = way + Math.atan2(Math.sin(v.yaw - way), Math.cos(v.yaw - way)) * turn;
        b.userData.pose(flap, 0);
      } else {
        b.position.set(seat[0], seat[1], seat[2]);
        b.rotation.z = v.yaw;
        const eating = t > v.come + FLY + 0.3 && t < LEAVE - 0.3;
        const beat = eating ? Math.max(0, Math.sin((t - v.come) * TAU * 1.1)) : 0;
        b.userData.pose(null, beat * beat);
      }
    }
    return {
      group, period: PERIOD, floor: 0, view: { theta: 0, phi: 1.4, halfW: 22, halfH: 19, mid: 17 },
      label: (u) => { const t = u * PERIOD; return t < FLY ? 'A bird flies in' : t < 4.4 ? 'It pecks up the food' : t < 7.4 ? 'A second bird flies in' : t < LEAVE ? 'Both eat' : 'Both leave together'; },
      note: 'A red bird flies in and pecks up the seed, a blue one joins it, and they leave together. The birds and seeds are only in the animation; the model is not changed. Drag to turn the view; pinch or scroll to zoom.',
      update(u) {
        const t = u * PERIOD;
        visitors.forEach((v) => visit(v, t));
        for (const s of seeds) s.mesh.visible = t < s.gone;
      },
    };
  }

  V.animScene = function (THREE, mode, parts) { return mode === 'pedals' ? pedals(THREE, parts) : birds(THREE, parts); };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
