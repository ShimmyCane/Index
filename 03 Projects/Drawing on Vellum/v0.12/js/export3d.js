/* Drawing on Vellum: the model as a file. DXF (R12 3-D faces, z up, for CAD), GLB (glTF 2.0, for most 3-D programs)
   and JSON (the parts themselves). It is handed plain triangles, so it needs no three.js and Node can test it.
   meshes: [{ id, name, color: 'red', rgb: [0..1], opacity, tris: [x, y, z, ...] }], inches, z up, 9 numbers a triangle. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const ACI = { wood: 33, darkwood: 34, metal: 9, black: 250, red: 1, green: 3, blue: 5, yellow: 2, white: 7, glass: 4 };   // AutoCAD colour numbers

  const layerOf = (m) => (String(m.name || m.id).toUpperCase().normalize('NFD').replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'PART').slice(0, 31);
  const num = (n) => { const s = (Math.round(n * 1e4) / 1e4).toString(); return s === '-0' ? '0' : s; };
  // One layer for each part name, coloured like the part.
  function dxf(meshes) {
    const layers = new Map();
    for (const m of meshes) if (!layers.has(layerOf(m))) layers.set(layerOf(m), ACI[m.color] || 7);
    const out = [];
    const put = (code, value) => out.push(code, value);
    put(0, 'SECTION'); put(2, 'HEADER'); put(9, '$ACADVER'); put(1, 'AC1009'); put(9, '$INSUNITS'); put(70, 1); put(0, 'ENDSEC');
    put(0, 'SECTION'); put(2, 'TABLES');
    put(0, 'TABLE'); put(2, 'LTYPE'); put(70, 1); put(0, 'LTYPE'); put(2, 'CONTINUOUS'); put(70, 0); put(3, 'Solid line'); put(72, 65); put(73, 0); put(40, 0); put(0, 'ENDTAB');
    put(0, 'TABLE'); put(2, 'LAYER'); put(70, layers.size + 1);
    for (const [name, color] of [['0', 7], ...layers]) { put(0, 'LAYER'); put(2, name); put(70, 0); put(62, color); put(6, 'CONTINUOUS'); }
    put(0, 'ENDTAB'); put(0, 'ENDSEC');
    put(0, 'SECTION'); put(2, 'ENTITIES');
    for (const m of meshes) {
      const layer = layerOf(m), t = m.tris;
      for (let i = 0; i + 8 < t.length; i += 9) {
        put(0, '3DFACE'); put(8, layer);
        [0, 3, 6, 6].forEach((k, n) => { for (let a = 0; a < 3; a++) put(10 * (a + 1) + n, num(t[i + k + a])); });   // the fourth corner repeats the third
      }
    }
    put(0, 'ENDSEC'); put(0, 'EOF');
    return `${out.join('\r\n')}\r\n`;
  }

  const INCH = 0.0254;                             // glTF is in metres, y up
  function glb(meshes) {
    const used = meshes.filter((m) => m.tris.length);
    const bin = [], doc = { asset: { version: '2.0', generator: 'Drawing on Vellum' }, scene: 0, scenes: [{ nodes: used.map((m, i) => i) }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] };
    const palette = new Map();
    let at = 0;
    const store = (data, extra) => {
      doc.bufferViews.push({ buffer: 0, byteOffset: at, byteLength: data.byteLength, target: 34962 });
      doc.accessors.push(Object.assign({ bufferView: doc.bufferViews.length - 1, componentType: 5126, count: data.length / 3, type: 'VEC3' }, extra));
      bin.push(new Uint8Array(data.buffer));
      at += data.byteLength;
      return doc.accessors.length - 1;
    };
    for (const m of used) {
      const n = m.tris.length, pos = new Float32Array(n), nor = new Float32Array(n), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < n; i += 3) {
        pos[i] = m.tris[i] * INCH; pos[i + 1] = m.tris[i + 2] * INCH; pos[i + 2] = -m.tris[i + 1] * INCH;
        for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], pos[i + a]); max[a] = Math.max(max[a], pos[i + a]); }
      }
      for (let i = 0; i < n; i += 9) {             // each face is flat
        const u = [0, 1, 2].map((a) => pos[i + 3 + a] - pos[i + a]), v = [0, 1, 2].map((a) => pos[i + 6 + a] - pos[i + a]);
        const c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...c);
        for (let k = 0; k < 9; k += 3) for (let a = 0; a < 3; a++) nor[i + k + a] = len ? c[a] / len : a === 1 ? 1 : 0;
      }
      const look = `${m.rgb}|${m.opacity}`;
      if (!palette.has(look)) {
        palette.set(look, doc.materials.length);
        const linear = m.rgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
        doc.materials.push(Object.assign({ name: m.color, pbrMetallicRoughness: { baseColorFactor: [...linear, m.opacity], metallicFactor: 0, roughnessFactor: 0.8 }, doubleSided: true }, m.opacity < 1 ? { alphaMode: 'BLEND' } : {}));
      }
      const attributes = { POSITION: store(pos, { min, max }), NORMAL: store(nor) };
      doc.nodes.push({ name: m.name || m.id, mesh: doc.meshes.length });
      doc.meshes.push({ name: m.id, primitives: [{ attributes, material: palette.get(look) }] });
    }
    if (at) doc.buffers.push({ byteLength: at });
    for (const k of ['meshes', 'materials', 'accessors', 'bufferViews', 'buffers']) if (!doc[k].length) delete doc[k];
    let json = new TextEncoder().encode(JSON.stringify(doc));
    const padded = new Uint8Array(Math.ceil(json.length / 4) * 4).fill(32);
    padded.set(json);
    json = padded;
    const total = 12 + 8 + json.length + (at ? 8 + at : 0), out = new Uint8Array(total), view = new DataView(out.buffer);
    view.setUint32(0, 0x46546c67, true); view.setUint32(4, 2, true); view.setUint32(8, total, true);
    view.setUint32(12, json.length, true); view.setUint32(16, 0x4e4f534a, true);
    out.set(json, 20);
    if (at) {
      let to = 20 + json.length;
      view.setUint32(to, at, true); view.setUint32(to + 4, 0x004e4942, true);
      to += 8;
      for (const b of bin) { out.set(b, to); to += b.length; }
    }
    return out;
  }
  const json = (parts, about) => `${JSON.stringify(Object.assign({ format: 'drawing-on-vellum-parts', format_version: 1 }, about, { units: 'inches', axes: 'x width, y depth (front to back), z up', parts }), null, 2)}\n`;
  const fileName = (project, version, kind) => `${String(project).normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'model'}-v${version}.${kind}`;

  V.export3d = { dxf, glb, json, fileName, layerOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
