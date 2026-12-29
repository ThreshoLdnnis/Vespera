import * as THREE from 'three'
import { MeshoptEncoder as enc } from 'meshoptimizer'
import sharp from 'sharp'
import fs from 'node:fs'
const path = 'assets/'
const { abs, sin, cos, sqrt, min, max, exp, PI, pow, floor, hypot } = Math,
  tau = 2 * PI
let seed = 1811
const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
const s = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x)),
  gauss = (x) => exp(-x * x),
  cl = (x) => min(255, max(0, x)),
  sp = (x, n) => Math.sign(x) * pow(abs(x), n)
const encode = (p, w, h) =>
  sharp(p, { raw: { width: w, height: h, channels: 3 } })
    .webp({ quality: 95, smartSubsample: true })
    .toBuffer()
// Generate the seamless embossed maps in tangent space
async function atlas(type, N) {
  const head = type === 'head',
    metal = type === 'metal',
    p = Buffer.alloc(N * N * 3),
    n = Buffer.alloc(p.length),
    h = new Float32Array(N * N)
  const seeds = []
  if (head)
    for (let j = -1; j <= 12; j++) {
      const v = (j + 0.24) / 11.5,
        m = [21, 21, 20, 19, 17, 15, 13, 13, 15, 16, 16, 13, 9, 6][j + 1]
      for (let i = -1; i <= m; i++)
        seeds.push([(i + 0.5 * (j & 1) + 0.37 * (rnd() - 0.5)) / m, v + 0.029 * (rnd() - 0.5), rnd()])
    }
  let rows = Array.from({ length: N }, (_, y) => seeds.filter((a) => abs(a[1] - y / N) < 0.22))
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let u = x / N,
        v = y / N,
        i = y * N + x,
        l = i * 3,
        f,
        light,
        grain = rnd() - 0.5 + (rnd() - 0.5) * 0.45
      if (head) {
        let a = 1e3,
          b = 1e3,
          id
        let X = u + 0.0013 * sin(120 * v + sin(90 * u)) + 0.002 * cos(69 * u + 37 * v),
          Y = v + 0.003 * sin(u * 87 + 34 * v) + 0.0007 * sin(289 * u + 68 * v)
        for (let [px, py, j] of rows[y]) {
          let d = ((X - px) * 16) ** 2 + ((Y - py) * 11) ** 2
          if (d < a) {
            b = a
            a = d
            id = j
          } else if (d < b) b = d
        }
        const edge = sqrt(b) - sqrt(a)
        let mask = 1 - s((v - 0.91) * 11)
        f =
          (0.52 * s(edge / 0.114) + 0.29 * s(edge / 0.43) + 0.22 * (1 - a) + 0.12 * id) * mask +
          0.014 * grain
        light =
          (0.58 + 0.31 * id + 0.1 * sin(u * 125 + v * 61)) * (0.2 + 0.8 * s(edge / 0.09)) * mask +
          0.5 * (1 - mask) +
          0.075 * grain
      } else {
        let U = u * (metal ? 9 : 5),
          V = v * (metal ? 12 : 8)
        let a = 4,
          b = 4,
          dx,
          dy,
          id
        for (let k = -1; k <= 1; k++) {
          let j = floor(V + 0.5) + k,
            X = U + 0.5 * (j & 1),
            x1 = X - Math.round(X),
            y1 = V - j
          let d = metal ? hypot(x1, 0.022) * 2 + hypot(y1, 0.035) : hypot(x1 * 2, y1 * 0.86) + y1 * 0.37
          if (d < a) {
            b = a
            a = d
            dx = x1
            dy = y1
            id = sin(576 * (Math.round(X) % 5) + ((j + 8) % 8) * 45)
          } else if (d < b) b = d
          b = min(
            b,
            metal ? (1 - abs(x1)) * 2 + abs(y1) : hypot((1 - abs(x1)) * 2, y1 * 0.86) + y1 * 0.37,
          )
        }
        let e = b - a
        if (metal) {
          f = 0.04 + 0.46 * s(e / 0.21) + 0.5 * (1 - min(1, a) ** 1.55)
          light = 0.07 + 0.93 * s(e / 0.135)
        } else {
          f =
            0.32 * s(e / 0.17) +
            0.32 * (1 - a) +
            0.24 * (dy + 0.5) +
            0.1 * gauss(dx * 7) +
            0.012 * grain +
            0.005 * sin(180 * dx + 22 * dy)
          light =
            (0.64 + 0.13 * id + 0.07 * sin(38 * dx + dy * 2) + 0.08 * dy) * (0.27 + 0.73 * s(e / 0.18)) +
            0.085 * grain
        }
      }
      h[i] = f
      p[l] = cl(light * 241)
      p[l + 1] = cl(light * 248)
      p[l + 2] = cl(light * 255)
    }
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let i = y * N + x,
        l = i * 3,
        r = metal ? 3.7 : head ? 3.4 : 6.5
      let dx = r * (h[y * N + ((x + N - 1) % N)] - h[y * N + ((x + 1) % N)]),
        dy = r * (h[((y + N - 1) % N) * N + x] - h[((y + 1) % N) * N + x]),
        k = 127 / hypot(dx, dy, 1)
      n[l] = 128 + dx * k
      n[l + 1] = 128 + dy * k
      n[l + 2] = 128 + k
    }
  let col = await encode(p, N, N),
    normal = await encode(n, N, N)
  if (head) return [col, normal]
  fs.writeFileSync(path + type + (metal ? '-height.webp' : '-color.webp'), col)
  fs.writeFileSync(path + type + '-normal.webp', normal)
}
await enc.ready
const X = 320,
  Y = 232,
  verts = [],
  uv = [],
  indices = []
// width, depth and jaw position along the skull
const section = new THREE.CatmullRomCurve3(
  [
    [-0.52, 1.09, 0.72],
    [-0.14, 1.185, 0.82],
    [0.21, 1.29, 0.865],
    [0.55, 1.31, 0.865],
    [0.87, 1.215, 0.842],
    [1.12, 1.08, 0.794],
    [1.35, 0.935, 0.724],
    [1.6, 0.82, 0.635],
    [1.8, 0.735, 0.56],
    [1.98, 0.6, 0.467],
    [2.09, 0.426, 0.338],
    [2.155, 0.22, 0.174],
    [2.18, 0.0001, 0.0001],
  ].map((p) => new THREE.Vector3(...p)),
  false,
  'catmullrom',
  0.49,
)
for (let j = 0; j <= Y; j++)
  for (let i = 0; i <= X; i++) {
    const t = j / Y,
      a = (i / X - 0.5) * tau,
      A = abs(a),
      q = section.getPoint(t),
      z = q.x,
      fade = s((z + 0.38) / 0.63) * s((2.179 - z) / 0.04)
    let x = q.y * sp(sin(a), 0.84),
      y = q.z * sp(cos(a), 0.75)
    const orbit = hypot((z - 1.28) / 0.366, (A - 1.365) / 0.401),
      brow = gauss((z - 1.22) / 0.52) * gauss((A - 1.01 + 0.19 * (z - 1.2)) / 0.215)
    const nost = hypot((A - 0.91 - 0.95 * (z - 1.94)) / 0.152, (z - 1.965) / 0.083)
    let lip = A - (1.96 + 0.14 * sin(z * 2.12) - 0.08 * gauss((z - 0.42) * 3))
    let L = gauss(lip / 0.036) * s((z - 0.008) / 0.39)
    let sculpt =
      fade *
      (0.069 * brow -
        0.16 * gauss(orbit * 1.37) +
        0.031 * gauss((orbit - 1) * 6) -
        0.105 * gauss(nost * 1.48) +
        0.022 * gauss((nost - 1) * 4) -
        0.078 * L +
        0.02 * gauss((lip + 0.1) / 0.082) +
        0.014 * gauss((lip - 0.11) / 0.072))
    x += sculpt * sin(a)
    y += sculpt * cos(a) + 0.054 * brow - 0.16 * s((z - 0.63) / 1.5) - 0.09 * s((z - 1.85) / 0.34)
    verts.push(x, y, z + sculpt * s((z - 1.63) / 0.5))
    uv.push(i / X, t)
    if (j && i) {
      let k = j * (X + 1) + i
      indices.push(k - X - 2, k - X - 1, k, k - X - 2, k, k - 1)
    }
  }
const geom = new THREE.BufferGeometry()
geom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
geom.setIndex(indices)
geom.computeVertexNormals()
geom.computeBoundingBox()
let norm = geom.attributes.normal.array
// increasing angle moves right at the crown. Cross with +Z points inward.
for (let i = 0; i < indices.length; i += 3) [indices[i], indices[i + 1]] = [indices[i + 1], indices[i]]
for (let i = 0; i < norm.length; i++) norm[i] *= -1
let views = [],
  accessors = [],
  parts = [],
  offset = 0,
  raw = 0
function add(b, ext) {
  let id = views.length
  views.push(
    ext
      ? {
          buffer: 1,
          byteOffset: raw,
          byteLength: ext.count * ext.byteStride,
          extensions: {
            EXT_meshopt_compression: { ...ext, buffer: 0, byteOffset: offset, byteLength: b.length },
          },
        }
      : { buffer: 0, byteOffset: offset, byteLength: b.length },
  )
  if (ext) raw += ext.count * ext.byteStride
  parts.push(b, Buffer.alloc((4 - (b.length % 4)) % 4))
  offset += (b.length + 3) & ~3
  return id
}
function att(arr, size, type, meta = {}) {
  const count = arr.length / size,
    mode = size === 1 ? 'TRIANGLES' : 'ATTRIBUTES',
    byteStride = 4 * size
  const b = enc.encodeGltfBuffer(new Uint8Array(arr.buffer), count, byteStride, mode, 0)
  accessors.push({
    bufferView: add(b, { count, mode, byteStride }),
    componentType: size === 1 ? 5125 : 5126,
    type,
    count,
    ...meta,
  })
}
att(geom.attributes.position.array, 3, 'VEC3', {
  min: geom.boundingBox.min.toArray(),
  max: geom.boundingBox.max.toArray(),
})
att(norm, 3, 'VEC3')
att(new Float32Array(uv), 2, 'VEC2')
att(new Uint32Array(indices), 1, 'SCALAR')
let images = (await atlas('head', 1536)).map((b) => ({ bufferView: add(b), mimeType: 'image/webp' }))
let extensionsUsed = ['EXT_meshopt_compression', 'EXT_texture_webp']
let doc = {
  asset: { version: '2.0', generator: 'Vespera parametric sculpture' },
  extensionsRequired: extensionsUsed,
  extensionsUsed,
  buffers: [
    { byteLength: offset },
    { byteLength: raw, extensions: { EXT_meshopt_compression: { fallback: true } } },
  ],
  bufferViews: views,
  accessors,
  images,
  textures: images.map((_, source) => ({ extensions: { EXT_texture_webp: { source } } })),
  materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } }, normalTexture: { index: 1 } }],
  meshes: [
    { primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] },
  ],
  nodes: [{ mesh: 0, name: 'Crown' }],
  scenes: [{ nodes: [0] }],
  scene: 0,
}
let json = JSON.stringify(doc)
json = Buffer.from(json.padEnd((json.length + 3) & ~3, ' '))
const ints = (...a) => Buffer.from(new Uint32Array(a).buffer)
fs.writeFileSync(
  path + 'snake-head.glb',
  Buffer.concat([
    ints(0x46546c67, 2, json.length + offset + 28, json.length, 0x4e4f534a),
    json,
    ints(offset, 0x004e4942),
    ...parts,
  ]),
)
await atlas('skin', 1024)
await atlas('metal', 1024)
for (let i = 0; i < 3; i++)
  for (let round of [0, 1]) {
    let w = round ? 256 : 384,
      h = round ? 256 : 512
    let img = sharp(path + 'gems.webp')
      .extract({
        left: [341, 1024, 1706][i] - (round ? 235 : 204),
        top: round ? 780 : 59,
        width: round ? 470 : 408,
        height: round ? 470 : 562,
      })
      .resize(w, h, { fit: 'fill' })
    const mask = Buffer.from(
      '<svg width="' +
        w +
        '" height="' +
        h +
        '"><ellipse cx="50%" cy="50%" rx="49.7%" ry="49.7%"/></svg>',
    )
    await img
      .composite([{ input: mask, blend: 'dest-in' }])
      .webp({ quality: 96 })
      .toFile(path + (round ? 'round' : 'oval') + i + '.webp')
  }
