import {
  AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color,
  ConeGeometry, CylinderGeometry, DirectionalLight, DodecahedronGeometry, Euler, Fog, Group,
  HemisphereLight, IcosahedronGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  PerspectiveCamera, PlaneGeometry, PointLight, Points, PointsMaterial, Quaternion, Scene, Shape,
  ShapeGeometry, SRGBColorSpace, SphereGeometry, TorusGeometry, Vector3, WebGLRenderer, PCFSoftShadowMap,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// The road is an ellipse. +x is east, +z is south (toward the camera).
const A = 34
const B = 19
const rad = (d) => (d * Math.PI) / 180
const onRoad = (t) => [A * Math.cos(t), B * Math.sin(t)]

// Where the tricycle stops, and where that stop's sign stands.
export const STOPS = {
  lab: { t: rad(-124), sign: [-21, 9.2, -23.4], w: 11 },
  campus: { t: rad(-90), sign: [0, 11.4, -27.6], w: 12 },
  plaza: { t: rad(-56), sign: [21, 10.1, -24.4], w: 12.5 },
  farm: { t: rad(0), sign: [46, 6.6, -9], w: 10 },
  store: { t: rad(90), sign: [0, 6.7, 12.6], w: 9 },
  terminal: { t: rad(180), sign: [-46, 6.9, -0.4], w: 10 },
}

const LIGHT = {
  day: { fog: '#cfeef5', hemi: 1.5, sky: '#eaf7ff', ground: '#8fae5a', sun: 2.6, sunColor: '#fff1cf', amb: 0.35, glow: 0 },
  night: { fog: '#22365f', hemi: 0.75, sky: '#7f9be0', ground: '#1c2c4a', sun: 0.7, sunColor: '#a9c1ff', amb: 0.25, glow: 1 },
}

// Small seeded random, so the town looks the same on every visit.
function seeded(seed) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

// Collects many small coloured shapes and merges them into one mesh, so the
// whole town costs only a few draw calls.
function bag() {
  const parts = []
  const m = new Matrix4()
  const q = new Quaternion()
  const c = new Color()
  const add = (geo, color, [x, y, z], rot = [0, 0, 0], scale = 1) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    g.deleteAttribute('uv')
    const s = Array.isArray(scale) ? scale : [scale, scale, scale]
    m.compose(new Vector3(x, y, z), q.setFromEuler(new Euler(...rot)), new Vector3(...s))
    g.applyMatrix4(m)
    c.set(color)
    const n = g.attributes.position.count
    const col = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3)
    g.setAttribute('color', new BufferAttribute(col, 3))
    parts.push(g)
  }
  const box = (w, h, d, color, pos, rot) => add(new BoxGeometry(w, h, d), color, pos, rot)
  const cyl = (r1, r2, h, color, pos, rot, seg = 8) => add(new CylinderGeometry(r1, r2, h, seg), color, pos, rot)
  const build = (material) => new Mesh(mergeGeometries(parts), material)
  return { add, box, cyl, build }
}

// A four-sided hip roof.
function roof(b, w, d, h, color, [x, y, z]) {
  const g = new CylinderGeometry(0.5, 1, 1, 4, 1)
  g.rotateY(Math.PI / 4)
  b.add(g, color, [x, y + h / 2, z], [0, 0, 0], [w / Math.SQRT2, h, d / Math.SQRT2])
}

function palm(b, x, z, h, lean, turn) {
  // The trunk bends a little more with every segment.
  const step = h / 5
  let px = x
  let py = 0
  for (let i = 0; i < 5; i++) {
    const bend = lean * 0.03 * (i + 1)
    const cx = px + (Math.sin(bend) * step) / 2
    b.cyl(0.17, 0.21, step + 0.12, '#a58a63', [cx, py + (Math.cos(bend) * step) / 2, z], [0, 0, -bend], 6)
    px += Math.sin(bend) * step
    py += Math.cos(bend) * step
  }
  const leaf = new BufferGeometry()
  leaf.setAttribute('position', new BufferAttribute(new Float32Array([
    0, 0, 0, 1.5, 0.55, -0.42, 1.5, 0.7, 0, 0, 0, 0, 1.5, 0.7, 0, 1.5, 0.55, 0.42,
    1.5, 0.55, -0.42, 3.1, -0.7, 0, 1.5, 0.7, 0, 1.5, 0.7, 0, 3.1, -0.7, 0, 1.5, 0.55, 0.42,
  ]), 3))
  leaf.computeVertexNormals()
  for (let i = 0; i < 8; i++) b.add(leaf, i % 2 ? '#3f9a4d' : '#2f8344', [px, py, z], [0, turn + (i * Math.PI) / 4, 0])
  b.add(new IcosahedronGeometry(0.28, 0), '#7a5a2c', [px + 0.25, py - 0.3, z + 0.2])
}

function tree(b, x, z, s, tone) {
  b.cyl(0.22 * s, 0.32 * s, 2 * s, '#77573a', [x, s, z], undefined, 6)
  b.add(new DodecahedronGeometry(1.7 * s, 0), tone, [x, 3 * s, z], [0.3, x, 0], [1, 0.85, 1])
  b.add(new DodecahedronGeometry(1.1 * s, 0), tone, [x + 1.1 * s, 2.5 * s, z + 0.4 * s], [0, z, 0.4])
}

function house(b, glow, x, z, wall, top) {
  b.box(5, 2.8, 4, wall, [x, 1.4, z])
  roof(b, 6.4, 5.4, 1.8, top, [x, 2.8, z])
  b.box(1, 1.9, 0.1, '#6b4a2f', [x - 1, 0.95, z + 2.04])
  glow.box(1.3, 1, 0.1, '#ffd98a', [x + 1.1, 1.7, z + 2.05])
}

function signTexture(text, board, ink, ratio) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = Math.round(1024 / ratio)
  const g = c.getContext('2d')
  g.fillStyle = ink
  g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = board
  g.fillRect(14, 14, c.width - 28, c.height - 28)
  let size = 130
  do {
    size -= 4
    g.font = `${size}px "Bowlby One", sans-serif`
  } while (g.measureText(text).width > c.width - 110)
  g.fillStyle = ink
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, c.width / 2, c.height / 2 + size * 0.04)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

function buildLand(b) {
  const R = seeded(7)
  // Rice paddies: a loose grid of greens stretching toward the mountain.
  const greens = ['#8cc152', '#a3cf5c', '#77b34d', '#bcd968', '#93c755', '#d3dc74']
  for (let i = -9; i < 9; i++) {
    for (let j = -7; j < 0; j++) {
      const x = i * 21 + 10 + R() * 2
      const z = j * 14 - 38
      b.box(19.6, 0.3, 12.6, greens[Math.floor(R() * greens.length)], [x, -0.12, z])
    }
  }
  // Mt. Isarog: a broad volcano with an open crater, plus its foothills.
  const cone = (x, z, r, h, color, seg, seed) => {
    const g = new ConeGeometry(r, h, seg, 7)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const up = (p.getY(i) + h / 2) / h
      const a = Math.atan2(p.getZ(i), p.getX(i))
      const wob = 1 + 0.13 * Math.sin(a * 5 + seed) * (1 - up) + 0.07 * Math.sin(a * 11 + seed * 2)
      const flare = 1 + 0.35 * (1 - up) * (1 - up)
      p.setXYZ(i, p.getX(i) * wob * flare, up > 0.98 ? h / 2 - h * 0.11 : p.getY(i) + Math.sin(a * 3 + seed) * h * 0.02, p.getZ(i) * wob * flare)
    }
    g.computeVertexNormals()
    b.add(g, color, [x, h / 2 - 1, z])
  }
  cone(48, -205, 88, 54, '#3f8a68', 34, 1.4)
  cone(-62, -190, 62, 22, '#5aa06a', 20, 3)
  cone(140, -190, 62, 24, '#559c68', 20, 5)
}

function buildRoad(b) {
  const ring = (inner, outer, color, y) => {
    const s = new Shape()
    s.absellipse(0, 0, A + outer, B + outer, 0, Math.PI * 2)
    const h = new Shape()
    h.absellipse(0, 0, A - inner, B - inner, 0, Math.PI * 2, true)
    s.holes.push(h)
    b.add(new ShapeGeometry(s, 72), color, [0, y, 0], [-Math.PI / 2, 0, 0])
  }
  ring(3.5, 3.5, '#d9c79c', 0.03)
  ring(2.7, 2.7, '#7d8794', 0.06)
  for (let i = 0; i < 60; i += 1) {
    const t = (i / 60) * Math.PI * 2
    const [x, z] = onRoad(t)
    b.box(1.5, 0.02, 0.2, '#fff3c4', [x, 0.09, z], [0, Math.atan2(-B * Math.cos(t), -A * Math.sin(t)), 0])
  }
}

function buildFarm(b) {
  const X = 50
  b.box(21, 0.2, 19, '#8a5f3c', [X, 0.02, 1])
  const R = seeded(21)
  for (let r = 0; r < 5; r++) {
    const z = -6 + r * 3.6
    b.box(19, 0.45, 1.7, '#6f4a2e', [X, 0.25, z])
    for (let i = 0; i < 11; i++) {
      const x = X - 8.6 + i * 1.72
      const j = (R() - 0.5) * 0.25
      if (r === 0 || r === 4) {
        // Sitaw and ampalaya climb a trellis.
        const h = r === 0 ? 2.9 : 1.9
        b.cyl(0.05, 0.05, h, '#c9a66b', [x, h / 2 + 0.3, z], undefined, 4)
        b.add(new IcosahedronGeometry(0.62, 0), r === 0 ? '#3d9a4b' : '#5aa93c', [x, h * 0.62, z + j], [j, i, 0], [1, r === 0 ? 1.7 : 1.1, 0.7])
        b.box(0.1, r === 0 ? 1.1 : 0.5, 0.1, r === 0 ? '#a7d65a' : '#86c440', [x + 0.4, h * 0.5, z + 0.55])
      } else if (r === 1) {
        b.cyl(0.05, 0.07, 1.5, '#5d8a3a', [x, 1.1, z], undefined, 4)
        b.add(new ConeGeometry(0.75, 0.6, 5), '#57a849', [x, 1.75, z + j], [0.1, i, 0])
        b.add(new ConeGeometry(0.1, 0.55, 5), '#b5dd6b', [x + 0.3, 2.1, z + 0.2])
      } else if (r === 2) {
        b.add(new DodecahedronGeometry(0.68, 0), '#2f8a45', [x, 0.95, z + j], [j, i, 0])
        for (let k = 0; k < 4; k++) b.add(new ConeGeometry(0.09, 0.46, 4), '#e0322b', [x + Math.cos(k * 1.7) * 0.6, 0.95 + (k % 2) * 0.25, z + 0.25 + Math.sin(k) * 0.4], [Math.PI, 0, 0.3])
      } else {
        b.add(new IcosahedronGeometry(0.5, 0), '#4b9a41', [x - 0.4, 0.6, z - 0.2], [0, i, 0], [1.3, 0.5, 1.2])
        if (i % 2 === 0) b.add(new SphereGeometry(0.52, 7, 5), '#f08a24', [x + 0.2, 0.82, z + 0.3], [0, i, 0], [1, 0.7, 1])
      }
    }
    if (r === 0 || r === 4) b.box(17.6, 0.06, 0.06, '#c9a66b', [X, r === 0 ? 3.1 : 2.1, z])
  }
  // Nipa hut beside the field.
  for (const [dx, dz] of [[-1.7, -1.3], [1.7, -1.3], [-1.7, 1.3], [1.7, 1.3]]) b.cyl(0.13, 0.13, 1.4, '#8b6b43', [57 + dx, 0.7, -14 + dz], undefined, 5)
  b.box(4.4, 2, 3.4, '#d1ab6d', [57, 2.3, -14])
  b.box(1.4, 1, 0.1, '#7b5733', [57, 2.5, -12.27])
  roof(b, 6.4, 5.4, 2.4, '#a9834a', [57, 3.2, -14])
}

function buildLab(b, glow) {
  const X = -21
  const Z = -28
  b.box(13, 5, 7, '#f4f7f8', [X, 2.5, Z])
  b.box(13.6, 0.5, 7.6, '#2a8fa8', [X, 5.1, Z])
  b.box(13.1, 0.5, 7.1, '#2a8fa8', [X, 0.3, Z])
  for (const dx of [-4.6, -2.4, 2.4, 4.6]) glow.box(1.5, 1.7, 0.1, '#a9e6f0', [X + dx, 2.9, Z + 3.56])
  b.box(2.2, 3.1, 0.12, '#1b4e5e', [X, 1.6, Z + 3.56])
  b.box(3.6, 0.25, 1.8, '#2a8fa8', [X, 3.4, Z + 4.3])
  // The flask on the roof.
  const f = [X + 4, 5.3, Z - 0.6]
  glow.add(new ConeGeometry(2.1, 3.2, 14), '#54d68a', [f[0], f[1] + 1.6, f[2]])
  b.cyl(0.55, 0.62, 2.2, '#dff5f7', [f[0], f[1] + 3.3, f[2]], undefined, 12)
  b.cyl(0.8, 0.8, 0.3, '#ffffff', [f[0], f[1] + 4.4, f[2]], undefined, 12)
  for (const [dx, dy, s] of [[0.3, 5.3, 0.32], [-0.3, 6.1, 0.24], [0.2, 6.8, 0.17]]) glow.add(new IcosahedronGeometry(s, 1), '#8ff0b4', [f[0] + dx, f[1] + dy, f[2]])
}

function buildCampus(b, glow) {
  const Z = -33
  b.box(24, 7, 6.5, '#f3ead6', [0, 3.5, Z])
  b.box(25, 0.6, 7.6, '#1267d6', [0, 7.2, Z])
  b.box(25, 0.35, 7.4, '#1267d6', [0, 3.7, Z])
  b.box(7, 8.6, 7.2, '#fff8e8', [0, 4.3, Z])
  roof(b, 8.6, 8.8, 2, '#1267d6', [0, 8.6, Z])
  for (let i = 0; i < 9; i++) {
    const x = -11.4 + i * 2.85
    if (Math.abs(x) > 3.4) {
      b.box(0.45, 7, 0.45, '#ffffff', [x, 3.5, Z + 3.6])
      if (i < 8 && Math.abs(x + 1.42) > 3.6) for (const y of [1.9, 5.4]) glow.box(1.6, 1.4, 0.1, '#ffe3a3', [x + 1.42, y, Z + 3.3])
    }
  }
  b.box(2.6, 3.6, 0.2, '#7a4a28', [0, 1.8, Z + 3.65])
  b.box(6, 0.3, 2.4, '#d9ccb0', [0, 0.15, Z + 4.8])
  // Flag: blue above red, white triangle at the hoist.
  b.cyl(0.09, 0.09, 11, '#e8e8e8', [9.4, 5.5, -26], undefined, 6)
  b.box(3, 0.8, 0.06, '#1546a0', [11, 10.4, -26])
  b.box(3, 0.8, 0.06, '#ce1f2e', [11, 9.6, -26])
  const tri = new BufferGeometry()
  tri.setAttribute('position', new BufferAttribute(new Float32Array([0, 0.8, 0, 0, -0.8, 0, 1.3, 0, 0]), 3))
  tri.computeVertexNormals()
  b.add(tri, '#ffffff', [9.5, 10, -25.95])
  b.add(new CircleGeometry(0.2, 8), '#ffc91f', [9.92, 10, -25.93])
}

function buildPlaza(b, glow) {
  const X = 21
  const Z = -27
  b.add(new CircleGeometry(8.6, 28), '#e8d6b0', [X, 0.05, Z], [-Math.PI / 2, 0, 0])
  // Welcome arch.
  for (const s of [-1, 1]) {
    b.box(1.5, 8.6, 1.5, '#1e6b45', [X + s * 5.8, 4.3, Z + 2])
    b.box(2.1, 0.8, 2.1, '#ffc91f', [X + s * 5.8, 0.4, Z + 2])
    b.box(2, 0.5, 2, '#ffc91f', [X + s * 5.8, 8.8, Z + 2])
  }
  b.box(13.4, 0.5, 1.2, '#1e6b45', [X, 8.4, Z + 1.7])
  // Sunflower above the arch.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2
    b.add(new ConeGeometry(0.5, 1.9, 4), i % 2 ? '#ffc91f' : '#f7a81b', [X + Math.cos(a) * 1.9, 13 + Math.sin(a) * 1.9, Z + 2], [0, 0, a - Math.PI / 2], [1, 1, 0.35])
  }
  b.cyl(1.35, 1.35, 0.6, '#6a3f1f', [X, 13, Z + 2.1], [Math.PI / 2, 0, 0], 16)
  b.cyl(0.16, 0.16, 2.4, '#2f8344', [X, 11.3, Z + 1.7], undefined, 6)
  // Fountain.
  b.cyl(2.6, 2.8, 0.7, '#f4efe2', [X, 0.4, Z - 2.6], undefined, 16)
  glow.cyl(2.2, 2.2, 0.1, '#6cc9e6', [X, 0.78, Z - 2.6], undefined, 16)
  b.cyl(0.35, 0.5, 2, '#f4efe2', [X, 1.3, Z - 2.6])
  // Fiesta banderitas.
  const tones = ['#d8322a', '#ffc91f', '#1267d6', '#ffffff', '#1e9e5a', '#ec6fa8']
  const flag = new BufferGeometry()
  flag.setAttribute('position', new BufferAttribute(new Float32Array([-0.33, 0, 0, 0, -0.85, 0, 0.33, 0, 0, 0.33, 0, 0.01, 0, -0.85, 0.01, -0.33, 0, 0.01]), 3))
  flag.computeVertexNormals()
  const string = (p, q, sag, n) => {
    for (let i = 0; i <= n; i++) {
      const k = i / n
      b.add(flag, tones[i % tones.length], [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k - sag * 4 * k * (1 - k), p[2] + (q[2] - p[2]) * k])
    }
  }
  const poles = [[X - 9, Z + 6], [X + 9, Z + 6]]
  for (const [x, z] of poles) b.cyl(0.1, 0.1, 6.4, '#c9a66b', [x, 3.2, z], undefined, 5)
  string([X - 9, 6.3, Z + 6], [X - 5.8, 8.6, Z + 3], 0.5, 7)
  string([X + 9, 6.3, Z + 6], [X + 5.8, 8.6, Z + 3], 0.5, 7)
  string([X - 9, 6.3, Z + 6], [X + 9, 6.3, Z + 6], 1.3, 22)
}

function buildTerminal(b, glow) {
  const X = -46
  const Z = -4
  b.box(14, 0.2, 10, '#c7ccd1', [X, 0.05, Z + 1.5])
  for (const dx of [-6, 0, 6]) for (const dz of [-3, 2.5]) b.cyl(0.18, 0.18, 5, '#ffffff', [X + dx, 2.5, Z + dz], undefined, 6)
  b.box(14.4, 0.45, 8, '#0f5c6e', [X, 5.2, Z])
  b.box(14.6, 0.3, 8.2, '#19c08a', [X, 5, Z])
  b.box(13, 0.4, 1, '#19c08a', [X, 1, Z - 2.6])
  // A car and a scooter, ready to rent.
  b.box(4.2, 0.9, 2, '#ffffff', [X - 3, 0.95, Z + 0.6])
  b.box(2.3, 0.8, 1.8, '#2b3f52', [X - 3.1, 1.75, Z + 0.6])
  for (const dx of [-1.3, 1.3]) for (const dz of [-1, 1]) b.cyl(0.42, 0.42, 0.25, '#20262e', [X - 3 + dx, 0.5, Z + 0.6 + dz], [Math.PI / 2, 0, 0], 10)
  b.box(1.5, 0.5, 0.5, '#ff8b1f', [X + 3.4, 1, Z + 1])
  b.box(0.3, 1.2, 0.45, '#ff8b1f', [X + 4.2, 1.3, Z + 1], [0, 0, 0.25])
  b.box(0.8, 0.18, 0.5, '#20262e', [X + 3.1, 1.35, Z + 1])
  for (const dx of [2.6, 4.4]) b.cyl(0.4, 0.4, 0.2, '#20262e', [X + dx, 0.5, Z + 1], [Math.PI / 2, 0, 0], 10)
  // Map pin on the roof.
  glow.add(new SphereGeometry(1.25, 14, 10), '#19c08a', [X + 4.6, 9.4, Z])
  glow.add(new ConeGeometry(1.08, 2.4, 14), '#19c08a', [X + 4.6, 7.6, Z], [Math.PI, 0, 0])
  b.add(new SphereGeometry(0.55, 10, 8), '#ffffff', [X + 4.6, 9.5, Z + 0.95])
}

function buildStore(b, glow) {
  const Z = 9.2
  b.box(8, 4.4, 5, '#f7c9a0', [0, 2.2, Z])
  b.box(9.6, 0.25, 7.4, '#b8452f', [0, 4.9, Z + 0.6], [0.14, 0, 0])
  glow.box(6, 1.9, 0.1, '#ffdf95', [0, 2.6, Z + 2.5])
  b.box(6.8, 0.25, 1, '#8a5a34', [0, 1.55, Z + 2.8])
  for (let i = 0; i < 13; i++) b.box(0.06, 1.9, 0.06, '#ffffff', [-3 + i * 0.5, 2.6, Z + 2.62])
  // Strips of sachets hanging in the window.
  const tones = ['#d8322a', '#1267d6', '#1e9e5a', '#ec6fa8', '#7a3fb0', '#ff8b1f']
  for (let i = 0; i < 9; i++) for (let k = 0; k < 3 + (i % 2); k++) b.box(0.42, 0.34, 0.05, tones[(i + (k > 2)) % 6], [-2.8 + i * 0.7, 3.35 - k * 0.38, Z + 2.72])
  // Bench and soft-drink crates.
  b.box(3, 0.2, 0.8, '#a8743f', [-2.2, 0.8, Z + 4])
  for (const dx of [-3.4, -1]) b.box(0.2, 0.7, 0.7, '#8a5a34', [dx, 0.4, Z + 4])
  b.box(1.1, 0.7, 0.8, '#d8322a', [3, 0.35, Z + 3.6])
  b.box(1.1, 0.7, 0.8, '#ffc91f', [3.1, 1.05, Z + 3.6], [0, 0.2, 0])
}

function buildCourt(b) {
  b.box(15, 0.12, 9, '#3f8fb5', [-14, 0.03, -2])
  b.box(14.2, 0.03, 0.12, '#ffffff', [-14, 0.11, -6])
  b.box(14.2, 0.03, 0.12, '#ffffff', [-14, 0.11, 2])
  for (const dx of [-7.1, 0, 7.1]) b.box(0.12, 0.03, 8, '#ffffff', [-14 + dx, 0.11, -2])
  b.add(new TorusGeometry(1.5, 0.06, 4, 24), '#ffffff', [-14, 0.1, -2], [Math.PI / 2, 0, 0])
  for (const s of [-1, 1]) {
    b.cyl(0.14, 0.14, 4.4, '#5b6470', [-14 + s * 7.3, 2.2, -2], undefined, 6)
    b.box(0.15, 1.5, 2.3, '#ffffff', [-14 + s * 6.8, 4.3, -2])
    b.add(new TorusGeometry(0.42, 0.06, 5, 14), '#f0641e', [-14 + s * 6.25, 3.8, -2], [Math.PI / 2, 0, 0])
  }
}

function buildScatter(b, glow) {
  house(b, glow, 11, -4, '#f5e3bd', '#3f7fae')
  house(b, glow, -52, -20, '#d9e6c8', '#a24a36')
  house(b, glow, -40, 24, '#f2d7a8', '#3f7fae')
  house(b, glow, 40, 26, '#cfe3e8', '#a24a36')
  house(b, glow, 39, -30, '#f5e3bd', '#7f4a35')
  const R = seeded(1234)
  const keepOut = [[-21, -28, 10], [0, -32, 15], [21, -27, 11], [50, 0, 14], [57, -14, 6], [-46, -3, 11], [-45, 13, 9], [42, 17, 10], [0, 11, 8], [-14, -2, 10], [11, -4, 5], [-52, -20, 5], [-40, 24, 5], [40, 26, 5], [39, -30, 5]]
  const tones = ['#4fa04a', '#3d8f4a', '#69b04b', '#2f8344']
  tree(b, 25, -2, 0.8, tones[1])
  tree(b, -24, 5, 0.75, tones[2])
  palm(b, -6, -7, 6, 3, 1)
  palm(b, 15.5, 6.5, 5.6, -3, 2)
  let placed = 0
  while (placed < 105) {
    const x = (R() - 0.5) * 170
    const z = -62 + R() * 104
    const e = Math.hypot(x / A, z / B)
    // Keep the middle open, so nothing hides the tricycle from the camera.
    if (e < 1.26) continue
    if (z > 18 && Math.abs(x) < 36) continue
    if (keepOut.some(([a, c, r]) => Math.hypot(x - a, z - c) < r)) continue
    if (R() < 0.45) palm(b, x, z, 5.5 + R() * 3, (R() - 0.5) * 6, R() * 6)
    else tree(b, x, z, 0.7 + R() * 0.7, tones[Math.floor(R() * 4)])
    placed++
  }
}

const PEOPLE = [
  ['#ec6fa8', '#31456b', '#2a1c18'],
  ['#19c08a', '#6b4a2f', '#17181c'],
  ['#ffffff', '#1267d6', '#17181c'],
  ['#ff8b1f', '#3a3f4a', '#8d8f95'],
]

function buildPerson(material, [shirt, pants, hair]) {
  const b = bag()
  b.box(0.24, 0.8, 0.28, pants, [-0.17, 0.4, 0])
  b.box(0.24, 0.8, 0.28, pants, [0.17, 0.4, 0])
  b.box(0.72, 0.85, 0.42, shirt, [0, 1.2, 0])
  b.box(0.16, 0.8, 0.2, '#c98d62', [-0.46, 1.2, 0])
  // One arm up, calling the tricycle.
  b.box(0.16, 0.85, 0.2, '#c98d62', [0.5, 1.85, 0], [0, 0, -0.25])
  b.add(new SphereGeometry(0.32, 10, 8), '#c98d62', [0, 1.95, 0])
  b.add(new SphereGeometry(0.35, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), hair, [0, 2, -0.03])
  const m = b.build(material)
  m.castShadow = true
  m.visible = false
  return m
}

function buildTricycle(material) {
  const g = new Group()
  const b = bag()
  // Built facing +z. The sidecar rides on the rider's right (-x).
  b.box(0.42, 0.5, 1.7, '#d8322a', [0, 1.05, -0.1])
  b.box(0.5, 0.16, 1.2, '#20262e', [0, 1.38, -0.45])
  b.box(0.16, 1.1, 0.16, '#c9ced6', [0, 1.15, 0.95], [-0.35, 0, 0])
  b.box(1.1, 0.1, 0.1, '#20262e', [0, 1.75, 0.72])
  // Rider in a navy jacket.
  b.box(0.6, 0.85, 0.42, '#2b3468', [0, 1.95, -0.3])
  b.box(0.14, 0.14, 0.9, '#2b3468', [-0.36, 2.05, 0.15], [0.3, 0, 0])
  b.box(0.14, 0.14, 0.9, '#2b3468', [0.36, 2.05, 0.15], [0.3, 0, 0])
  b.box(0.2, 0.7, 0.26, '#20262e', [-0.3, 1.2, 0.05])
  b.box(0.2, 0.7, 0.26, '#20262e', [0.3, 1.2, 0.05])
  b.add(new SphereGeometry(0.3, 10, 8), '#c98d62', [0, 2.7, -0.28])
  b.add(new SphereGeometry(0.33, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#17181c', [0, 2.76, -0.32])
  // Sidecar and roof.
  b.box(1.55, 0.95, 2.1, '#d8322a', [-1.3, 0.98, -0.05])
  b.box(1.6, 0.2, 2.15, '#ffc91f', [-1.3, 0.9, -0.05])
  b.box(1.2, 0.2, 0.8, '#f4efe2', [-1.3, 1.5, -0.5])
  b.box(1.5, 0.9, 0.08, '#bfe6f2', [-1.3, 1.95, 0.98], [-0.12, 0, 0])
  for (const x of [-2, -0.58]) for (const z of [-1.05, 0.95]) b.cyl(0.05, 0.05, 1.75, '#f0f2f5', [x, 2.2, z], undefined, 5)
  b.box(2.75, 0.14, 2.75, '#ffc91f', [-0.8, 3.1, -0.05])
  b.box(2.85, 0.24, 0.1, '#1267d6', [-0.8, 3.08, 1.32])
  b.box(2.85, 0.24, 0.1, '#1267d6', [-0.8, 3.08, -1.42])
  const body = b.build(material)
  body.castShadow = true
  g.add(body)
  const w = bag()
  w.cyl(0.46, 0.46, 0.2, '#20262e', [0, 0, 0], [0, 0, Math.PI / 2], 14)
  w.cyl(0.2, 0.2, 0.24, '#e5e8ec', [0, 0, 0], [0, 0, Math.PI / 2], 6)
  w.box(0.22, 0.7, 0.1, '#e5e8ec', [0, 0, 0])
  const wheel = w.build(material)
  wheel.castShadow = true
  const wheels = [[0, 1.2], [0, -1], [-2.15, -0.1]].map(([x, z]) => {
    const k = wheel.clone()
    k.position.set(x, 0.46, z)
    g.add(k)
    return k
  })
  return { group: g, body, wheels }
}

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

export async function createTown(canvas, { projects, night, still, onArrive, onMode, onGame, onTick }) {
  await document.fonts.load('80px "Bowlby One"').catch(() => {})

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap

  const scene = new Scene()
  scene.fog = new Fog('#cfeef5', 95, 330)
  const camera = new PerspectiveCamera(38, 1, 1, 600)

  const solid = new MeshLambertMaterial({ vertexColors: true, flatShading: true })
  const twoSided = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: 2 })
  const lit = new MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0 })
  // Windows glow in their own colour, not in plain white.
  lit.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor;')
  }

  const land = bag()
  const town = bag()
  const glow = bag()
  land.box(700, 0.4, 460, '#9ccc5b', [0, -0.4, -80])
  buildLand(land)
  buildRoad(land)
  buildFarm(town)
  buildLab(town, glow)
  buildCampus(town, glow)
  buildPlaza(town, glow)
  buildTerminal(town, glow)
  buildStore(town, glow)
  buildCourt(land)
  buildScatter(town, glow)
  const landMesh = land.build(solid)
  landMesh.receiveShadow = true
  const townMesh = town.build(twoSided)
  townMesh.castShadow = true
  townMesh.receiveShadow = true
  scene.add(landMesh, townMesh, glow.build(lit))

  // Signs, drawn with the same lettering as the page.
  const pickable = []
  for (const p of projects) {
    const s = STOPS[p.id]
    const h = s.w / 5
    const sign = new Mesh(new PlaneGeometry(s.w, h), new MeshBasicMaterial({ map: signTexture(p.name, p.board, p.ink, 5), fog: false }))
    sign.position.set(...s.sign)
    sign.rotation.x = -0.12
    sign.userData.id = p.id
    scene.add(sign)
    pickable.push(sign)
  }

  const cloudBag = bag()
  const RC = seeded(99)
  for (let i = 0; i < 9; i++) {
    const x = -190 + i * 46 + RC() * 16
    const y = 50 + RC() * 24
    for (let k = 0; k < 4; k++) cloudBag.add(new IcosahedronGeometry(5 + RC() * 4, 1), '#ffffff', [x + k * 6 - 9, y + RC() * 2, -190 + RC() * 6], [0, k, 0], [1.3, 0.5, 0.8])
  }
  const cloudMat = new MeshLambertMaterial({ vertexColors: true, fog: false, emissive: '#ffffff', emissiveIntensity: 0.3, transparent: true, opacity: 0.95 })
  const clouds = cloudBag.build(cloudMat)
  scene.add(clouds)

  const starPos = new Float32Array(260 * 3)
  for (let i = 0; i < 260; i++) starPos.set([(RC() - 0.5) * 560, 45 + RC() * 170, -300], i * 3)
  const starGeo = new BufferGeometry()
  starGeo.setAttribute('position', new BufferAttribute(starPos, 3))
  const stars = new Points(starGeo, new PointsMaterial({ color: '#ffffff', size: 1.1, fog: false, transparent: true, opacity: 0 }))
  scene.add(stars)

  const hemi = new HemisphereLight()
  const amb = new AmbientLight('#ffffff')
  const sun = new DirectionalLight()
  sun.position.set(-48, 66, 42)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 60, bottom: -50, near: 1, far: 220 })
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.25
  const lamp = new PointLight('#ffd98a', 0, 26, 1.4)
  scene.add(hemi, amb, sun, lamp)

  const trike = buildTricycle(twoSided)
  scene.add(trike.group)

  // A basketball left on the court. Drive into it.
  const ball = new Mesh(new SphereGeometry(0.55, 12, 9), new MeshLambertMaterial({ color: '#e8701a', flatShading: true }))
  ball.castShadow = true
  ball.position.set(-11, 0.6, 0.5)
  scene.add(ball)
  const ballV = new Vector3()

  // --- Pasada, the passenger game ---
  const people = PEOPLE.map((p) => buildPerson(twoSided, p))
  people.forEach((p) => scene.add(p))
  const riders = PEOPLE.map((p) => {
    const m = buildPerson(twoSided, p)
    m.position.set(-1.3, 0.85, -0.45)
    m.scale.setScalar(0.72)
    trike.group.add(m)
    return m
  })
  const beamMat = new MeshBasicMaterial({ color: '#ffc91f', transparent: true, opacity: 0.32, side: 2, depthWrite: false, fog: false })
  const beam = new Mesh(new CylinderGeometry(3.4, 3.4, 7, 32, 1, true), beamMat)
  const ringMat = new MeshBasicMaterial({ color: '#ffc91f', fog: false })
  const ring = new Mesh(new TorusGeometry(3.4, 0.16, 6, 40), ringMat)
  ring.rotation.x = Math.PI / 2
  const arrow = new Group()
  const head = new Mesh(new ConeGeometry(0.62, 1.5, 4), ringMat)
  head.rotation.x = Math.PI / 2
  head.scale.set(1, 1, 0.45)
  arrow.add(head)
  arrow.scale.setScalar(1.5)
  const coinGeo = new CylinderGeometry(0.62, 0.62, 0.16, 18)
  coinGeo.rotateX(Math.PI / 2)
  const coinMat = new MeshLambertMaterial({ color: '#ffc91f', emissive: '#b37400', emissiveIntensity: 0.45 })
  const coins = Array.from({ length: 22 }, (_, i) => {
    const t = (i / 22) * Math.PI * 2 + 0.1
    const [x, z] = onRoad(t)
    const side = [-1.5, 0, 1.5][i % 3]
    const m = new Mesh(coinGeo, coinMat)
    m.position.set(x + Math.cos(t) * side, 1.1, z + Math.sin(t) * side)
    m.userData.back = 0
    scene.add(m)
    return m
  })
  const props = [beam, ring, arrow, ...coins]
  scene.add(beam, ring, arrow)
  props.forEach((o) => { o.visible = false })

  const game = { phase: 'off', count: 0, time: 0, pesos: 0, trips: 0, carrying: false, stop: null, who: 0, leg: 0, energy: 1, boost: false }
  const ids = Object.keys(STOPS)
  // `event` says what just happened, so the page can show it and play a sound.
  const tell = (event, extra) => onGame?.({ phase: game.phase, count: Math.ceil(game.count), pesos: game.pesos, trips: game.trips, carrying: game.carrying, stop: game.stop, event, ...extra })

  function aimAt(id) {
    game.stop = id
    const [x, z] = onRoad(STOPS[id].t)
    beam.position.set(x, 3.5, z)
    ring.position.set(x, 0.25, z)
    const color = game.carrying ? '#2fe08c' : '#ffc91f'
    beamMat.color.set(color)
    ringMat.color.set(color)
  }

  function nextPassenger() {
    const here = game.stop
    const choices = ids.filter((id) => id !== here)
    game.carrying = false
    game.who = (game.who + 1 + Math.floor(Math.random() * 3)) % people.length
    aimAt(choices[Math.floor(Math.random() * choices.length)])
    const s = STOPS[game.stop]
    const [x, z] = onRoad(s.t)
    const dx = s.sign[0] - x
    const dz = s.sign[2] - z
    const d = Math.hypot(dx, dz)
    people.forEach((p, i) => { p.visible = i === game.who })
    riders.forEach((p) => { p.visible = false })
    people[game.who].position.set(x + (dx / d) * 4.1, 0, z + (dz / d) * 4.1)
  }

  function startGame() {
    const [x, z] = onRoad(rad(105))
    Object.assign(state, { x, z, heading: Math.PI / 2, speed: 0, target: null })
    setNear(null)
    setMode('drive')
    keys.x = keys.z = 0
    Object.assign(game, { phase: 'count', count: 3, time: 40, pesos: 0, trips: 0, energy: 1, boost: false, stop: 'store' })
    props.forEach((o) => { o.visible = true })
    coins.forEach((c) => { c.userData.back = 0 })
    nextPassenger()
    cam.ready = false
    tell('count')
  }

  function clearGame() {
    game.boost = false
    for (const o of [...props, ...people, ...riders]) o.visible = false
  }

  function stopGame() {
    if (game.phase === 'off') return
    game.phase = 'off'
    clearGame()
    tell('stop')
  }

  function playGame(dt) {
    ring.scale.setScalar(1 + Math.sin(clock * 5) * 0.05)
    const [tx, tz] = onRoad(STOPS[game.stop].t)
    arrow.position.set(state.x, 5.6 + Math.sin(clock * 6) * 0.15, state.z)
    arrow.rotation.y = Math.atan2(tx - state.x, tz - state.z)
    people[game.who].position.y = Math.abs(Math.sin(clock * 6)) * 0.35
    if (game.phase === 'count') {
      const was = Math.ceil(game.count)
      game.count -= dt
      if (game.count <= 0) {
        game.phase = 'play'
        tell('go')
      } else if (Math.ceil(game.count) !== was) tell('count')
      return
    }
    game.time -= dt
    game.leg += dt
    const using = game.boost && (keys.x || keys.z) && game.energy > 0
    game.energy = Math.max(0, Math.min(1, game.energy + (using ? -0.5 : 0.13) * dt))

    for (const c of coins) {
      if (!c.visible) {
        c.userData.back -= dt
        if (c.userData.back <= 0) c.visible = true
        continue
      }
      c.rotation.y += dt * 4
      if (Math.hypot(c.position.x - state.x, c.position.z - state.z) < 1.9) {
        c.visible = false
        c.userData.back = 14
        game.pesos += 2
        game.energy = Math.min(1, game.energy + 0.12)
        tell('coin', { gain: 2 })
      }
    }

    if (Math.hypot(tx - state.x, tz - state.z) < 3.6) {
      if (!game.carrying) {
        game.carrying = true
        game.leg = 0
        people[game.who].visible = false
        riders[game.who].visible = true
        // Pick somewhere at least two stops away, so every trip is a drive.
        const far = ids.filter((id) => {
          const [x, z] = onRoad(STOPS[id].t)
          return Math.hypot(x - tx, z - tz) > 24
        })
        aimAt(far[Math.floor(Math.random() * far.length)])
        tell('pickup')
      } else {
        const tip = Math.max(0, Math.round(24 - game.leg * 2.4))
        const extra = Math.max(3, 9 - game.trips * 0.5)
        game.trips += 1
        game.pesos += 20 + tip
        game.time += extra
        nextPassenger()
        tell('drop', { gain: 20 + tip, tip, extra: Math.round(extra) })
      }
    }
    if (game.time <= 0) {
      game.time = 0
      game.phase = 'over'
      keys.x = keys.z = 0
      clearGame()
      tell('over')
    }
  }

  const solids = [[-24.5, -28, 5], [-17.5, -28, 5], [0, -33, 6], [-9, -33, 5], [9, -33, 5], [15.2, -25, 1.7], [26.8, -25, 1.7], [21, -29.6, 3.6], [-50, -4, 4.6], [-43, -4, 4.6], [-2, 9.4, 3.9], [2, 9.4, 3.9], [11, -4, 3.9], [57, -14, 4], [-21.3, -2, 0.9], [-6.7, -2, 0.9], [-52, -20, 4], [-40, 24, 4], [40, 26, 4], [39, -30, 4]]

  const START = rad(122)
  const [sx, sz] = onRoad(START)
  const state = { x: sx, z: sz, heading: Math.PI / 2, speed: 0, mode: 'map', target: null, dir: 1, time: 0, near: null }
  const keys = { x: 0, z: 0 }
  const cam = { pos: new Vector3(), look: new Vector3(), ready: false }
  let clock = 0
  let glowNow = night ? 1 : 0
  let glowTo = glowNow

  function setMode(m) {
    if (state.mode === m) return
    state.mode = m
    onMode?.(m)
  }

  function setNear(id) {
    if (state.near === id) return
    state.near = id
    onArrive?.(id)
  }

  function parkAt(id) {
    const s = STOPS[id]
    ;[state.x, state.z] = onRoad(s.t)
    state.heading = Math.atan2(A * Math.sin(s.t), -B * Math.cos(s.t))
    state.speed = 0
    state.target = null
    setNear(id)
  }

  function goTo(id) {
    if (!STOPS[id]) return
    stopGame()
    setMode('drive')
    if (still) {
      parkAt(id)
      cam.ready = false
      return
    }
    const here = Math.atan2(state.z / B, state.x / A)
    state.dir = wrap(STOPS[id].t - here) >= 0 ? 1 : -1
    state.target = id
    state.time = 0
  }

  function showMap() {
    stopGame()
    state.target = null
    keys.x = keys.z = 0
    setNear(null)
    setMode('map')
    if (still) cam.ready = false
  }

  function setKeys(x, z) {
    keys.x = x
    keys.z = z
    if (x || z) {
      state.target = null
      setMode('drive')
    }
  }

  function drive(dt) {
    let dx = keys.x
    let dz = keys.z
    const playing = game.phase === 'play'
    let top = playing ? (game.boost && game.energy > 0.01 ? 26 : 17) : 15
    if (game.phase === 'count' || game.phase === 'over') dx = dz = 0
    if (state.target) {
      const s = STOPS[state.target]
      const here = Math.atan2(state.z / B, state.x / A)
      const left = wrap(s.t - here)
      let aim = here + state.dir * 0.24
      if (Math.abs(left) < 0.24) aim = s.t
      const [ax, az] = onRoad(aim)
      dx = ax - state.x
      dz = az - state.z
      const d = Math.hypot(dx, dz)
      top = 19
      state.time += dt
      if (aim === s.t) {
        top = Math.max(3, Math.min(19, d * 2.6))
        if (d < 1) {
          state.target = null
          dx = dz = 0
          setNear(s === STOPS[state.near] ? state.near : Object.keys(STOPS).find((k) => STOPS[k] === s))
        }
      }
      if (state.time > 22) {
        parkAt(state.target)
        return
      }
    }
    const len = Math.hypot(dx, dz)
    if (len > 0.001) {
      const want = Math.atan2(dx, dz)
      const off = wrap(want - state.heading)
      state.heading = wrap(state.heading + Math.sign(off) * Math.min(Math.abs(off), (state.target || playing ? 4.6 : 3.8) * dt))
      state.speed = damp(state.speed, top * Math.max(0.35, Math.cos(off)), state.target ? 4 : playing ? 3 : 2.4, dt)
    } else {
      state.speed = damp(state.speed, 0, 4.5, dt)
    }
    state.x += Math.sin(state.heading) * state.speed * dt
    state.z += Math.cos(state.heading) * state.speed * dt
    for (const [cx, cz, r] of solids) {
      const ox = state.x - cx
      const oz = state.z - cz
      const d = Math.hypot(ox, oz)
      if (d < r + 1.1 && d > 0.001) {
        state.x = cx + (ox / d) * (r + 1.1)
        state.z = cz + (oz / d) * (r + 1.1)
        state.speed *= 0.94
      }
    }
    state.x = Math.max(-64, Math.min(64, state.x))
    state.z = Math.max(-46, Math.min(32, state.z))

    if (state.mode === 'map' || game.phase !== 'off') {
      setNear(null)
    } else if (!state.target) {
      let best = null
      for (const id in STOPS) {
        const [px, pz] = onRoad(STOPS[id].t)
        if (Math.hypot(state.x - px, state.z - pz) < (state.near === id ? 9 : 5.5)) best = id
      }
      setNear(best)
    } else if (state.near && state.near !== state.target) {
      setNear(null)
    }

    // Basketball.
    const bx = ball.position.x - state.x
    const bz = ball.position.z - state.z
    const bd = Math.hypot(bx, bz)
    if (bd < 1.9 && bd > 0.001) {
      ballV.set((bx / bd) * (4 + state.speed * 1.1), 3 + state.speed * 0.35, (bz / bd) * (4 + state.speed * 1.1))
    }
    ballV.y -= 18 * dt
    ball.position.addScaledVector(ballV, dt)
    ball.rotation.x += ballV.z * dt
    ball.rotation.z -= ballV.x * dt
    if (ball.position.y < 0.6) {
      ball.position.y = 0.6
      ballV.y = Math.abs(ballV.y) > 1.2 ? -ballV.y * 0.62 : 0
      ballV.x = damp(ballV.x, 0, 1.4, dt)
      ballV.z = damp(ballV.z, 0, 1.4, dt)
    }
    if (Math.abs(ball.position.x) > 60 || ball.position.z > 30 || ball.position.z < -44) {
      ball.position.set(-11, 3, 0.5)
      ballV.set(0, 0, 0)
    }
  }

  const wantPos = new Vector3()
  const wantLook = new Vector3()
  function placeCamera(dt) {
    const wide = camera.aspect > 1.1
    if (state.mode === 'map') {
      const half = Math.tan(rad(camera.fov / 2)) * camera.aspect
      const d = Math.max(78, Math.min(118, 59 / half))
      wantLook.set(0, wide ? 4 : -3, -8)
      wantPos.set(0, d * 0.36, d * 0.93)
    } else {
      const s = state.near && STOPS[state.near]
      // When parked, frame the building and leave room for the info panel.
      if (s && !state.target) {
        const [rx, rz] = onRoad(s.t)
        const cx = s.sign[0] * 0.7 + rx * 0.3
        const cz = Math.min(s.sign[2], rz)
        wantLook.set(cx, wide ? 0.4 : -3, cz + 4)
        wantPos.set(cx, wide ? 16 : 14.5, cz + (wide ? 43 : 52))
      } else {
        const back = wide ? 1 : 1.35
        // Look a little ahead, and pull back when going fast.
        const lead = state.target ? 0 : state.speed * 0.22
        const lx = state.x + Math.sin(state.heading) * lead
        const lz = state.z + Math.cos(state.heading) * lead
        const far = back + (game.phase === 'play' ? 0.16 + state.speed * 0.006 : 0)
        wantLook.set(lx, 1, lz - 4)
        wantPos.set(lx, 17 * far, lz + 27 * far)
      }
    }
    if (!cam.ready) {
      cam.pos.copy(wantPos)
      cam.look.copy(wantLook)
      cam.ready = true
    } else {
      const k = state.target || keys.x || keys.z ? 3.4 : 2.2
      cam.pos.lerp(wantPos, 1 - Math.exp(-k * dt))
      cam.look.lerp(wantLook, 1 - Math.exp(-k * dt))
    }
    camera.position.copy(cam.pos)
    camera.lookAt(cam.look)
    scene.fog.near = cam.pos.z + 45
    scene.fog.far = cam.pos.z + 330
  }

  const c1 = new Color()
  const c2 = new Color()
  function applyLight() {
    const mix = (key) => LIGHT.day[key] + (LIGHT.night[key] - LIGHT.day[key]) * glowNow
    const tint = (key, out) => out.copy(c1.set(LIGHT.day[key])).lerp(c2.set(LIGHT.night[key]), glowNow)
    tint('fog', scene.fog.color)
    tint('sky', hemi.color)
    tint('ground', hemi.groundColor)
    tint('sunColor', sun.color)
    hemi.intensity = mix('hemi')
    sun.intensity = mix('sun')
    amb.intensity = mix('amb')
    lit.emissiveIntensity = glowNow * 0.95
    lamp.intensity = glowNow * 42
    stars.material.opacity = glowNow * 0.9
    cloudMat.opacity = 0.95 - glowNow * 0.72
  }
  applyLight()

  function step(dt) {
    clock += dt
    drive(dt)
    if (game.phase === 'count' || game.phase === 'play') playGame(dt)
    if (game.phase !== 'off') onTick?.(state, game)
    const g = trike.group
    g.position.set(state.x, 0, state.z)
    g.rotation.y = state.heading
    trike.body.position.y = still ? 0 : Math.sin(clock * 24) * 0.018 * (0.6 + state.speed / 12)
    for (const w of trike.wheels) w.rotation.x += (state.speed * dt) / 0.46
    lamp.position.set(state.x + Math.sin(state.heading) * 4, 3.2, state.z + Math.cos(state.heading) * 4)
    if (!still) clouds.position.x = ((clock * 0.9 + 60) % 120) - 60
    if (glowNow !== glowTo) {
      glowNow = still || Math.abs(glowNow - glowTo) < 0.01 ? glowTo : damp(glowNow, glowTo, 3.5, dt)
      applyLight()
    }
    placeCamera(dt)
  }
  const draw = () => renderer.render(scene, camera)

  function resize() {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = w / h > 1.1 ? 38 : 46
    camera.updateProjectionMatrix()
    cam.ready = false
    if (!raf) {
      step(0)
      draw()
    }
  }

  // Signs are clickable: compare the pointer with each sign's box on screen.
  const v = new Vector3()
  function signAt(clientX, clientY) {
    const r = canvas.getBoundingClientRect()
    for (const s of pickable) {
      const { width, height } = s.geometry.parameters
      const corner = (sx2, sy) => {
        v.set((sx2 * width) / 2, (sy * height) / 2, 0).applyMatrix4(s.matrixWorld).project(camera)
        return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]
      }
      const [x1, y1] = corner(-1, 1)
      const [x2, y2] = corner(1, -1)
      if (v.z < 1 && clientX > x1 - 6 && clientX < x2 + 6 && clientY > y1 - 6 && clientY < y2 + 6) return s.userData.id
    }
    return null
  }

  let raf = 0
  let last = 0
  function loop(now) {
    raf = requestAnimationFrame(loop)
    const dt = Math.min(0.05, (now - last) / 1000 || 0)
    last = now
    step(dt)
    draw()
  }
  function play() {
    if (raf) return
    last = performance.now()
    raf = requestAnimationFrame(loop)
  }
  function pause() {
    cancelAnimationFrame(raf)
    raf = 0
  }

  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()

  return {
    startGame, setBoost: (on) => { game.boost = on }, game,
    goTo, showMap, setKeys, signAt, play, pause, step, draw, state,
    setNight: (on) => { glowTo = on ? 1 : 0 },
    dispose() {
      pause()
      ro.disconnect()
      scene.traverse((o) => {
        o.geometry?.dispose()
        o.material?.map?.dispose()
        o.material?.dispose()
      })
      renderer.dispose()
    },
  }
}
