import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
const $ = (s) => document.querySelector(s),
  $$ = (s) => Array.from(document.querySelectorAll(s))
const { sin, cos, PI, abs, min, max, exp, sqrt, hypot } = Math,
  TAU = PI * 2
const clamp = (v, a = 0, b = 1) => max(a, min(v, b)),
  mix = (a, b, f) => a + (b - a) * f
function smooth(a, b, v) {
  let t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
function smoother(a, b, v) {
  let t = clamp((v - a) / (b - a))
  return t * t * t * (10 + t * (6 * t - 15))
}
function monotone(x, y) {
  const d = x.slice(1).map((t, i) => (y[i + 1] - y[i]) / (t - x[i]))
  const m = x.map((_, i) =>
    i === 0 ? d[0] : i === d.length ? d[i - 1] : (2 * d[i] * d[i - 1]) / (d[i] + d[i - 1]),
  )
  return (v) => {
    const i = x.findIndex((t) => t > v) - 1
    if (i < 0) return i === -1 ? y[0] : y.at(-1)
    const h = x[i + 1] - x[i],
      t = (v - x[i]) / h
    return mix(y[i], y[i + 1], t * t * (3 - 2 * t)) + h * t * (1 - t) * ((1 - t) * m[i] - t * m[i + 1])
  }
}
const story = monotone(
  [0, 500, 2300, 4200, 5100, 6200, 7600, 8800, 10200, 11700, 12800, 13200],
  [7.2, 7.7, 9.2, 11.05, 12.2, 13.3, 14.3, 15.2, 16.35, 20.35, 21.05, 21.3],
)
const swim = monotone(
  [12.5, 13, 13.5, 14, 14.5, 15, 15.4, 15.8, 16.1, 16.35],
  [0, 0.07, 0.2, 0.37, 0.51, 0.65, 0.78, 0.905, 0.975, 1],
)
const V = (...a) => new THREE.Vector3(...a),
  Q = () => new THREE.Quaternion(),
  X = V(1),
  Y = V(0, 1),
  Z = V(0, 0, 1)
const rot = (yaw, pitch, roll = 0) => Q().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'))
function basis(f, b) {
  let x = b.clone().cross(f).normalize(),
    y = f.clone().cross(x)
  return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, f))
}
const gems = ['Sapphire', 'Amethyst', 'Diamond'],
  alloys = ['Bright platinum', 'Warm honey gold', 'Soft blush gold'],
  metals = ['platinum', 'honey gold', 'blush gold'],
  spans = [15, 17, 19],
  names = ['Umbra cuff', 'Sorra band', 'Tria band'],
  prices = [6400, 2200, 2800]
const hues = [V(0.8, 0.82, 0.86), V(1, 0.75, 0.38), V(1, 0.69, 0.57)],
  irises = [V(0.009, 0.215, 1), V(0.515, 0.049, 1), V(0.65, 0.82, 1)]
const bare = matchMedia('(prefers-reduced-motion: reduce)'),
  reduced = () => bare.matches
const s = { gem: 0, alloy: 0, size: 1, view: 0, zoom: 1, alone: false, filter: 0, sort: 0, hover: false }
const anim = { gem: 1, hue: 1, size: 1, zoom: 1, alone: 0, eye: 0, lift: 0, yaw: 0, pitch: 0 },
  tweens = new Map()
let W,
  H,
  A,
  u,
  mobile,
  low,
  T = 7.2,
  pixel,
  Vscroll = 0,
  velocity = 0,
  pending = false,
  loaded = false,
  previous = 0,
  moving = null,
  glint = -20,
  drag = null,
  lastRelease = -1,
  swiped = false
const now = () => performance.now() / 1000
const prevHue = hues[0].clone(),
  liveHue = prevHue.clone()
let prevGem = 0
const S = (a, b) => smooth(a, b, T),
  SS = (a, b) => smoother(a, b, T)
const cursor = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, manual: 0 }
function wake() {
  if (!pending && loaded) {
    pending = true
    requestAnimationFrame(tick)
  }
}
function tween(key, to, d = 0.3) {
  tweens.set(key, { from: anim[key], to, d: reduced() ? 0.01 : d, time: now() })
  wake()
}
const url = (name) => window.VESPERA_ASSETS?.[name] || 'assets/' + name
const originals = {
  'bag.webp':
    'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261226_121616_85e60b34-033d-4db3-aec0-296fca3dd15d.png&w=1500&q=85',
  'arm.webp':
    'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261226_163224_2aa1736d-1b13-4bef-9a2e-b84b59ab4837.png&w=2688&q=85',
  'gems.webp':
    'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261226_121614_b3827a3d-558b-4b2f-b687-cfcebab69789.png&w=2048&q=85',
  'cards.webp':
    'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261226_121615_5ca89cbb-0bd8-4a03-b973-4a73c812a9dc.png&w=2048&q=85',
}
async function decode(name) {
  const im = new Image()
  im.crossOrigin = 'anonymous'
  im.src = (!window.VESPERA_ASSETS && originals[name]) || url(name)
  try {
    await Promise.race([im.decode(), new Promise((_, reject) => setTimeout(reject, 4000))])
  } catch {
    im.src = url(name)
    await im.decode()
  }
  return im
}
const surface = (w, h = w) => {
  let c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')
}
const maps = {},
  photos = []
const resources = [
  'arm',
  'bag',
  'cards',
  'gems',
  'skin-normal',
  'skin-color',
  'metal-height',
  'metal-normal',
  'round0',
  'round1',
  'round2',
  'oval0',
  'oval1',
  'oval2',
]
const [model] = await Promise.all([
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url('snake-head.glb')),
  ...resources.map(async (name) => (maps[name] = await decode(name + '.webp'))),
  ...[
    '400 300px Playfair',
    'italic 400 86px Newsreader',
    '600 29px Cormorant',
    '400 17px Instrument',
  ].map((f) => document.fonts.load(f)),
])
await document.fonts.ready
const skull = model.scene.children[0]
for (let i = 0; i < 3; i++) {
  let c = surface(1016)
  c.drawImage(maps.cards, i === 1 ? 1028 : 4, i === 2 ? 1028 : 4, 1016, 1016, 0, 0, 1016, 1016)
  photos.push(c.canvas.toDataURL('image/webp', 0.96))
}
$('#arm').style.setProperty('--wrist', 'url("' + maps.arm.src + '")')
for (let svg of $$('svg')) svg.setAttribute('viewBox', '0 0 24 24')
const renderer = new THREE.WebGLRenderer({
  canvas: $('#jewel'),
  alpha: true,
  antialias: true,
  powerPreference: 'high-performance',
})
renderer.toneMapping = THREE.ACESFilmicToneMapping
const scene = new THREE.Scene(),
  D = 0.5 / Math.tan(PI / 18),
  camera = new THREE.PerspectiveCamera(20, 1, 0.02, 30)
camera.position.z = D
const U = (value) => ({ value })
function tex(img, wrap = true) {
  let t = new THREE.Texture(img)
  t.flipY = false
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}
const mark = surface(1024, 128)
mark.fillStyle = 'white'
mark.textAlign = 'center'
mark.font = '600 81px Cormorant'
mark.fillText('V E S P E R A      PT 950', 512, 94)
const gemMaps = gems.map((_, i) => tex(maps['oval' + i], false))
const shared = {
  skin: U(tex(maps['skin-color'])),
  skinN: U(tex(maps['skin-normal'])),
  plate: U(skull.material.map),
  plateN: U(skull.material.normalMap),
  metalN: U(tex(maps['metal-normal'])),
  heightMap: U(tex(maps['metal-height'])),
  stamp: U(tex(mark.canvas, false)),
}

// One material system for the engraved cuff, the living animal and both eyes.
const vertex = `
uniform sampler2D spine;
uniform float forge;
varying vec2 st;
varying vec3 pos,N,local;
varying float eyeSide;
varying float order;
void main(){
 eyeSide=modelMatrix[2].x;st=uv;local=position;order=0.;
 #ifdef BODY
 float t=(uv.y*255.+.5)/256.;
 vec4 p=texture2D(spine,vec2(t,.125));
 vec3 back=normalize(texture2D(spine,vec2(t,.375)).xyz);
 vec3 side=normalize(texture2D(spine,vec2(t,.625)).xyz);
 vec4 data=texture2D(spine,vec2(t,.875));
 float a=6.2831853*(uv.x-.5),b=cos(a),c=sin(a);
 float neck=1.-smoothstep(0.,.16,uv.y);
 float pressed=forge*smoothstep(.0,.14,uv.y);
 float h=mix(b,max(b,-.69),pressed);
 pos=p.xyz+p.w*(back*h*(1.-neck*.17)+side*c*(1.+neck*.18));
 N=normalize(back*b+side*c*(1.-pressed*(1.-smoothstep(-.81,-.61,b))));
 st.y=data.x;order=data.y;local=vec3(c,b,uv.y);
 #else
 pos=(modelMatrix*vec4(position,1.)).xyz;
 N=normalize(normalMatrix*normal);
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}`
const fragment = `
uniform float day,forge,front,shine,pulse,cut,fade,blendGem,scales,warm;
uniform vec3 hue,iris,armAxis;
uniform vec2 lead;
uniform sampler2D skin,skinN,plate,plateN,metalN,heightMap,stamp,gemA,gemB;
varying vec2 st;
varying vec3 pos,N,local;
varying float eyeSide;
varying float order;
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float sq(float x){return x*x;}
float panel(vec3 r,vec3 dir,vec3 w,float rough){
 vec3 n=normalize(dir),side=normalize(cross(vec3(0,1,0),n)),up=cross(n,side);
 vec2 uv=abs(vec2(dot(r,side),dot(r,up)))/max(.001,dot(n,r));
 float k=rough*w.z+.005;
 return (1.-smoothstep(w.x-k,w.x+k,uv.x))*(1.-smoothstep(w.y-k,w.y+k,uv.y))*step(.0,dot(n,r));
}
vec3 studio(vec3 r,float gloss){
 float top=panel(r,vec3(-.68,.91,.45),vec3(.91,.26,1.3),gloss);
 float rim=panel(r,vec3(.97,.19,-.48),vec3(.22,1.51,.88),gloss);
 float line=panel(r,vec3(.25,.37,-1),vec3(2.,.16,.6),gloss);
 float floorLight=panel(r,vec3(-.52,-.87,-.5),vec3(1.8,.18,1.),gloss);
 vec3 night=vec3(.019,.038,.103)*(.64+.51*r.y)+top*vec3(2.5,3.3,5.)+rim*vec3(.55,1.4,4.)+line*vec3(.48,.84,1.84)+floorLight*vec3(.28,.49,1.12);
 float grey=.08+.51*sq(.5+.5*r.y)+top*2.9+rim*2.3+line*1.5+floorLight*1.3;
 grey+=panel(r,vec3(.42,-.51,1.),vec3(.57,.34,.65),gloss)*1.18;
 grey*=1.-.97*panel(r,vec3(-.07,.81,.54),vec3(.09,1.62,.42),gloss);
 grey*=1.-.98*panel(r,vec3(.81,.15,.57),vec3(.073,1.3,.36),gloss);
 return mix(night,vec3(grey)*vec3(.96,.98,1.04),day);
}
vec3 bump(vec3 norm,vec2 uv,vec3 map,float strength){
 vec3 p=dFdx(pos),q=dFdy(pos);
 vec2 a=dFdx(uv),b=dFdy(uv);
 vec3 x=cross(q,norm),y=cross(norm,p);
 vec3 t=x*a.x+y*b.x,bt=x*a.y+y*b.y;
 return normalize(norm+strength*(t*map.x+bt*map.y)*inversesqrt(max(1.e-16,max(dot(t,t),dot(bt,bt)))));
}
void main(){
 vec3 v=normalize(cameraPosition-pos),n=normalize(N);
 vec3 color;
 #ifdef EYE
 vec2 p=local.xy-lead*(1.-cut)+vec2(sign(eyeSide)*.31,0.)*(1.-cut);
 float rad=length(p),a=atan(p.y,p.x);
 float fibres=noise(vec2(a*66.,rad*6.))*.64+.36*noise(vec2(a*142.,rad*11.));
 float pupil=smoothstep(.139,.169,abs(p.x)+pow(abs(p.y)*1.27,2.)*.21);
 vec3 life=mix(vec3(.001,.003,.008),iris*(.25+1.6*fibres*fibres+1.65*exp(-8.*abs(p.x)))*(.88-.65*p.y),pupil);
 life*=1.-.95*smoothstep(.7,1.04,rad);
 vec2 coord=vec2(local.x*.51+.5,.5-local.y*.51);
 vec3 gem=mix(texture2D(gemA,coord).rgb,texture2D(gemB,coord).rgb,blendGem);
 vec3 r=reflect(-v,n);
 color=mix(life,gem*gem*1.3,cut)+studio(r,.03)*(.03+.18*pow(1.-max(0.,dot(n,v)),4.));
 color+=vec3(.93,.98,1.)*(1.55*exp(-460.*dot(p-vec2(-.21,.35),p-vec2(-.21,.35)))+.27*exp(-72.*dot(p-vec2(.41,-.48),p-vec2(.41,-.48))));
 #else
 float f=order,seam=1.,skinTone=.7,ao=1.,inside=0.;
 vec3 ns=n,nm=n;
 #ifdef BODY
 vec2 a=st*vec2(scales/5.,1./8.),b=st*vec2(scales/9.,1./12.);
 seam=texture2D(heightMap,b).r;
 inside=(1.-smoothstep(-.79,-.59,local.y))*smoothstep(.04,.17,local.z);
 seam=mix(seam,1.,inside);
 skinTone=texture2D(skin,a).g;
 ns=bump(n,a,texture2D(skinN,a).rgb*2.-1.,1.14);
 nm=bump(n,b,texture2D(metalN,b).rgb*2.-1.,1.13*(1.-inside));
 vec2 sig=vec2((local.z-.52)*5.+.5,.5-local.x*2.35);
 float letters=texture2D(stamp,sig).a*inside;
 seam*=1.-.79*letters;
 nm=normalize(nm+n.xzy*.20*letters);
 ao*=.55+.45*smoothstep(.0,.08,local.z);
 #endif
 #ifdef HEAD
 f=-.10*smoothstep(0.,2.18,local.z);
 vec3 nr=texture2D(plateN,st).rgb*2.-1.;
 skinTone=texture2D(plate,st).g;
 seam=smoothstep(.09,.49,skinTone);
 ns=bump(n,st,nr,1.07);
 nm=bump(n,st,nr,.81);
 float theta=abs(st.x-.5)*6.283185,z=local.z;
 float tip=smoothstep(2.095,2.165,z);
 ns=normalize(mix(ns,n,tip));nm=normalize(mix(nm,n,tip));
 skinTone=mix(skinTone,.61,tip);seam=mix(seam,.95,tip);
 float nost=length(vec2((theta-.91-.95*(z-1.94))/.152,(z-1.965)/.083));
 float lip=abs(theta-1.96-.14*sin(z*2.12)+.08*exp(-sq((z-.42)*3.)));
 ao*=(.012+.988*smoothstep(.45,.95,nost))*(1.-.98*(1.-smoothstep(.012,.042,lip))*smoothstep(.02,.38,z));
 ao*=.23+.77*smoothstep(.24,.43,length(vec2((theta-1.365)*.88,z-1.28)));
 #endif
 #ifdef RIM
 f=-.066;skinTone=.34;
 #endif
 float wave=noise(st*31.)*.62+noise(st*66.)*.27+noise(st*130.)*.11;
 float metal=smoothstep(-.025,.025,f-front+.094*(wave-.5)+.043*(seam-.52));
 float flash=exp(-sq((f-shine)/.044))+exp(-sq((f-pulse)/.027));
 float rough=mix(.55,.30,skinTone);
 vec3 r=reflect(-v,ns);
 vec3 key=normalize(vec3(-.6,.9,.57)),right=normalize(vec3(.9,.46,-.76)),left=normalize(vec3(-.9,.18,-.63));
 vec3 irr=vec3(.042,.09,.27)+vec3(.74,.82,1.)*2.6*max(dot(ns,key),0.)+vec3(.2,.36,1.)*2.4*max(dot(ns,right),0.)+vec3(.17,.31,1.)*1.7*max(dot(ns,left),0.);
 float fr=pow(1.-clamp(dot(ns,v),0.,1.),4.);
 vec3 living=skinTone*skinTone*vec3(.20,.27,.46)*irr*.076+studio(r,rough)*(.026+fr*.083)*(.25+skinTone);
 living+=vec3(.32,.48,1.)*(.205*pow(max(0.,dot(r,key)),24.)+.37*pow(max(0.,dot(r,right)),32.)+.28*pow(max(0.,dot(r,left)),30.));
 vec3 mr=reflect(-v,nm);
 vec3 env=studio(mr,.14+.13*(1.-seam)+.18*(1.-smoothstep(.1,.6,seam)));
 env+=vec3(.11,.13,.16)*(.5+.5*mr.y)+.07*mr.x;
 env=mix(env,vec3(dot(env,vec3(.25,.5,.25))),.82);
 env=mix(env,vec3(.64,.29,.145)*(.58+.45*mr.x),warm*smoothstep(.25,.93,-mr.z)*.85);
 vec3 silver=(env+.049)*hue*(.17+.83*pow(seam,1.75))*mix(.72,1.,smoothstep(-.85,.12,nm.z)*warm+1.-warm);
 color=mix(living,silver,max(metal,min(1.,flash*.74)))+flash*vec3(.14,.19,.3);
 color*=ao;
 #endif
 gl_FragColor=vec4(color,fade);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
const rings = 420,
  sides = 56,
  grid = new THREE.PlaneGeometry(1, 1, sides, rings - 1)
const sphere = new THREE.SphereGeometry(1, 56, 36),
  bezel = new THREE.TorusGeometry(1, 0.132, 14, 64)
const eyeAt = (sign) => V(sign * 0.946, 0.168, 1.294)
const project = (p) => p.clone().multiplyScalar(D / (D - p.z))
function makeSnake(band = false) {
  const root = new THREE.Group(),
    head = new THREE.Group(),
    buffer = new Float32Array(4096)
  const data = new THREE.DataTexture(buffer, 256, 4, THREE.RGBAFormat, THREE.FloatType)
  data.magFilter = data.minFilter = THREE.LinearFilter
  const uniforms = {
    ...shared,
    spine: U(data),
    day: U(1),
    forge: U(1),
    front: U(-1),
    cut: U(1),
    fade: U(1),
    warm: U(0),
    shine: U(-1),
    pulse: U(-1),
    blendGem: U(1),
    scales: U(band ? 14 : 18),
    hue: U(hues[0]),
    iris: U(irises[0].clone()),
    lead: U(new THREE.Vector2()),
    gemA: U(gemMaps[0]),
    gemB: U(gemMaps[0]),
  }
  const mesh = (geometry, label, parent) => {
    let obj = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        defines: { [label]: 1 },
        uniforms,
        vertexShader: vertex,
        fragmentShader: fragment,
        side: THREE.DoubleSide,
        transparent: true,
        forceSinglePass: true,
      }),
    )
    obj.frustumCulled = false
    parent.add(obj)
    return obj
  }
  root.add(head)
  scene.add(root)
  const body = mesh(grid, 'BODY', root)
  mesh(skull.geometry, 'HEAD', head)
  const eyes = []
  for (let sign of [-1, 1]) {
    let pivot = new THREE.Group()
    pivot.position.copy(eyeAt(sign))
    pivot.quaternion.copy(rot(sign * 0.83, -0.235, 0))
    head.add(pivot)
    let eye = mesh(sphere, 'EYE', pivot),
      rim = mesh(bezel, 'RIM', pivot)
    eye.scale.set(0.254, 0.273, 0.168)
    rim.scale.set(0.266, 0.286, 0.25)
    rim.position.z = 0.014
    eyes.push(pivot)
  }
  function update(points, radii, q, rolls, rows) {
    head.position.copy(points[0])
    head.scale.setScalar(radii[0] * 1.025)
    head.quaternion.copy(q)
    let up = Y.clone().applyQuaternion(q),
      prev = Z.clone().applyQuaternion(q),
      total = 0
    for (let i = 0; i < 256; i++) {
      let p = points[i],
        r = radii[i],
        t = i / 255,
        j = i * 4
      let f = points[max(0, i - 1)]
        .clone()
        .sub(points[min(255, i + 1)])
        .normalize()
      if (!i) f.copy(prev)
      up.applyQuaternion(Q().setFromUnitVectors(prev, f))
      if (rolls) {
        let target = rolls[i].clone().addScaledVector(f, -rolls[i].dot(f)).normalize()
        if (target.lengthSq() > 0.5) up.lerp(target, smooth(0, 0.13, t)).normalize()
      }
      let side = up.clone().cross(f).normalize()
      up.crossVectors(f, side).normalize()
      if (i) total += p.distanceTo(points[i - 1])
      p.toArray(buffer, j)
      buffer[j + 3] = r
      up.toArray(buffer, j + 1024)
      side.toArray(buffer, j + 2048)
      buffer[j + 3072] = rows * t
      buffer[j + 3073] = t
      prev = f
    }
    data.needsUpdate = true
    return total
  }
  return { root, head, eyes, uniforms, update, body }
}
const snake = makeSnake(),
  tria = makeSnake(true)
const heroLine = new THREE.CatmullRomCurve3(
  [
    [0, 0.02, -0.02],
    [0.05, 0.045, -0.2],
    [0.2, 0.06, -0.4],
    [0.42, -0.02, -0.44],
    [0.56, -0.2, -0.28],
    [0.47, -0.33, 0],
    [0.18, -0.4, 0.13],
    [-0.18, -0.45, 0.14],
    [-0.52, -0.54, 0.1],
    [-0.85, -0.74, 0],
    [-1.1, -1.14, -0.15],
  ].map((p) => V(...p)),
)
const heroPoints = heroLine.getSpacedPoints(255)
function farCoils() {
  let far = new THREE.CatmullRomCurve3(
    [
      [-2, 0.15, -1.1],
      [-1.1, -0.014, -1.1],
      [-0.64, -0.16, -1.1],
      [0.02, 0.02, -1.1],
      [0.77, 0.04, -1.1],
      [1.26, -0.34, -1.1],
      [2, -0.24, -1.1],
    ].map((p) => V(...p)),
  ).getSpacedPoints(255)
  tria.root.visible = false
  snake.uniforms.front.value = 2
  snake.uniforms.day.value = 0
  snake.uniforms.forge.value = 0
  snake.update(
    far,
    far.map(() => 0.22),
    rot(-1.6, 0),
    null,
    48,
  )
  renderer.setSize(512, 288, false)
  camera.aspect = 512 / 288
  camera.updateProjectionMatrix()
  renderer.render(scene, camera)
  $('#far').src = renderer.domElement.toDataURL()
}
farCoils()
const along = V(0.62251, -0.78261),
  across = V(0.78261, 0.62251)
const widthAt = (t) =>
  0.1865 + 0.045 * abs(t + 0.052) + 0.048 * max(0, t - 0.1) + 0.105 * max(0, -t - 0.16)
const shiftAt = (t) => 0.002 + 0.016 * t - 0.18 * max(0, -t - 0.115)
const skinPoint = (t, a, r = 0) => {
  let w = widthAt(t)
  return along
    .clone()
    .multiplyScalar(t)
    .addScaledVector(across, shiftAt(t) - sin(a) * (w + r))
    .addScaledVector(Z, cos(a) * (0.74 * w + r) - 0.14)
}
const shell = new THREE.PlaneGeometry(1, 1, 100, 64)
for (let i = 0; i < shell.attributes.position.count; i++) {
  const uv = shell.attributes.uv
  let v = skinPoint((uv.getY(i) - 0.5) * 0.9, (uv.getX(i) - 0.5) * PI)
  shell.attributes.position.setXYZ(i, v.x, v.y, v.z)
}
const armPoints = shell.attributes.position.array.slice()
const mask = new THREE.Mesh(
  shell,
  new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }),
)
mask.renderOrder = -5
mask.frustumCulled = false
scene.add(mask)
const shadeCanvas = surface(768),
  shadeTex = tex(shadeCanvas.canvas, false)
const shade = new THREE.Mesh(
  shell,
  new THREE.MeshBasicMaterial({
    map: shadeTex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  }),
)
shade.frustumCulled = false
shade.renderOrder = -2
scene.add(shade)
let lastShadow = -1
function skinShadow(offset) {
  lastShadow = offset
  let c = shadeCanvas
  c.clearRect(0, 0, 768, 768)
  for (let n = 0; n < 2; n++) {
    c.save()
    c.filter = 'blur(' + (n ? 4 : 14) + 'px)'
    c.strokeStyle = n ? '#331006a6' : '#3e120c78'
    c.lineCap = 'round'
    for (let i = -5; i < 100; i++) {
      let t = i / 100 - offset,
        a = (15 + 361 * t) / 180,
        axis = -0.043 + 0.098 * t
      if ((t < 0 && offset > 0.018) || (Math.abs(a) > 0.58 && Math.abs(a - 2) > 0.58)) continue
      c.lineWidth = 768 * (0.071 - 0.041 * smooth(0.52, 1, i / 100))
      let x = (0.5 + a - (a > 1 ? 2 : 0)) * 768 + (n ? 1 : 17),
        y = (0.5 + axis / 0.9) * 768 + (n ? 1 : 8)
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + 16, y + 1)
      c.stroke()
    }
    c.restore()
  }
  shadeTex.needsUpdate = true
}
function wrist(t, r) {
  const a = ((15 + 361 * t) * PI) / 180,
    axis = -0.043 + 0.098 * t
  return {
    p: skinPoint(axis, a, r),
    up: across.clone().multiplyScalar(-sin(a)).addScaledVector(Z, cos(a)).normalize(),
  }
}
const taper = (t) =>
  1 - 0.078 * smooth(0.1, 0.7, t) - 0.48 * smooth(0.48, 0.99, t) - 0.439 * smooth(0.936, 1, t)
function ring(t, q, band, lift = 0) {
  const angle = (band ? 2.35 : 2.04) - (band ? 18.96 : 6.66) * t
  const r = 1 + (band ? 0 : 0.048 * cos(t * TAU)) + 0.045 * (1 - smooth(0, 0.17, t))
  let up = V(cos(angle), sin(angle), 0),
    p = up.clone().multiplyScalar(r)
  p.z = (band ? 0.488 : 0.228) * (1 - 2 * t) + 0.05 * cos(t * TAU)
  if (band) p.addScaledVector(up, lift * 0.2 * (1 - smooth(0, 0.11, t)))
  return { p: p.applyQuaternion(q), up: up.applyQuaternion(q) }
}
function headAngle(sample, roll = 0.62) {
  const a = sample(0),
    b = sample(0.004)
  return basis(a.p.clone().sub(b.p).normalize(), a.up).multiply(rot(0, 0, roll))
}
function composeRing(center, radius, q, band = false, lift = 0) {
  let points = [],
    radii = [],
    up = []
  for (let i = 0; i < 256; i++) {
    const t = i / 255,
      k = ring(t, q, band, lift)
    points.push(k.p.multiplyScalar(radius).add(center))
    up.push(k.up)
    radii.push(radius * (band ? 0.155 : 0.169) * (band ? 1 - 0.998 * smooth(0.88, 1, t) : taper(t)))
  }
  return { points, radii, up, q: headAngle((t) => ring(t, q, band, lift), -0.79) }
}
function bandPose(center, radius, lift) {
  let b = composeRing(center, radius, rot(0.23, -0.99, -0.24), true, lift)
  tria.update(b.points, b.radii, b.q, b.up, 167)
}
function setZoom(factor, anchor, target) {
  camera.updateProjectionMatrix()
  let m = new THREE.Matrix4().makeScale(factor, factor, 1)
  m.setPosition(((target.x - anchor.x * factor) * 2) / A, (target.y - anchor.y * factor) * 2, 0)
  camera.projectionMatrix.premultiply(m)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}
const viewAngles = [
  [0, 0],
  [-1.25, 0.06],
  [PI, 0.1],
  [0.18, 0.05],
]
let wristLoc
function pose() {
  const f = SS(7.5, 8.95),
    rear = SS(7.35, 8.25),
    dive = SS(7.58, 9.1),
    zoom = 10.4 ** (dive * (1 - SS(9.1, 11.05)))
  const transit = swim(T),
    flight = SS(20.42, 21.02),
    shop = S(15.5, 16.35) * (1 - flight)
  const k = mobile ? min(0.9, A * 1.1) : min(1.02, A / 1.72)
  const headQ = rot(cursor.x * (mobile ? 0.3 : 0.42), -cursor.y * 0.2 + 0.092, -0.05 * cursor.x)
  const heroCenter = V(
    -A * 0.01 + (mobile ? 0.062 : 0.115) * k * cursor.x,
    (mobile ? 0.048 : -0.055) + 0.075 * k * cursor.y,
    -0.045,
  )
  const photoH = mobile ? min(1.12, A * 1.79) : max(1.42, A / 1.74)
  const armC = V((mobile ? 0 : -0.075) * A, mobile ? 0.139 : low ? 0.102 : 0.053, 0)
  const pan = 2 * A * S(12.6, 15.1)
  const armOrigin = armC.clone().addScaledVector(X, -pan)
  const armRadius = 0.0354
  const onArm = (t, r = armRadius) => {
    const a = wrist(t, r)
    a.p.multiplyScalar(photoH)
    let fac = 1 - a.p.z / D
    a.p.add(armOrigin)
    a.p.x *= fac
    a.p.y *= fac
    return a
  }
  const wristQ = headAngle((t) => onArm(t), 0.62).premultiply(Q().setFromAxisAngle(along, -0.17))
  const eye = project(
    eyeAt(1)
      .multiplyScalar(armRadius * photoH * 1.025)
      .applyQuaternion(wristQ)
      .add(onArm(0).p),
  )
  const anchor = eye.clone().lerp(V(-0.04 * A, 0.025), dive * (1 - SS(9.1, 11.05)))
  if (T < 8.95) {
    const origin = heroCenter
      .clone()
      .addScaledVector(Y, 0.02 * k)
      .addScaledVector(Z, -0.02 * k)
      .lerp(onArm(0).p, f)
    let gaze = project(
      eyeAt(1)
        .multiplyScalar(1.025 * mix(k * 0.2, photoH * armRadius, f))
        .applyQuaternion(headQ.clone().slerp(wristQ, f))
        .add(origin),
    )
    anchor.addScaledVector(gaze.sub(eye), -zoom * SS(7.65, 8.58))
  }
  setZoom(zoom, eye, anchor)
  wristLoc = armOrigin
  mask.visible = shade.visible = T > 7.96 && T < 14.45
  if (mask.visible) {
    // Compensate perspective so the occluder stays registered to the photographed silhouette.
    for (let i = 0; i < armPoints.length; i += 3) {
      const z = armPoints[i + 2],
        fac = z / D
      shell.attributes.position.array[i] = armPoints[i] * (1 - fac * photoH) - fac * armOrigin.x
      shell.attributes.position.array[i + 1] = armPoints[i + 1] * (1 - fac * photoH) - fac * armOrigin.y
    }
    shell.attributes.position.needsUpdate = true
    for (let mesh of [mask, shade]) {
      mesh.position.copy(armOrigin)
      mesh.scale.setScalar(photoH)
    }
    mask.position.z -= 0.53 * (1 - S(7.96, 8.3))
    shade.material.opacity = S(8.85, 9.1) * (1 - S(14, 14.45))
  }
  let photo = $('#arm'),
    p = armOrigin.clone().sub(eye).multiplyScalar(zoom).add(anchor)
  let h = photoH * H * zoom,
    w = (h * 2688) / 1520
  photo.style.setProperty('--extension', 1 + max(0, (W * 0.5 + p.x * H - 0.2825 * w + 1) / (w * 0.12)))
  Object.assign(photo.style, {
    width: w + 'px',
    height: h + 'px',
    transform:
      'translate3d(' +
      (W * 0.5 + p.x * H - 0.2825 * w) +
      'px,' +
      (H * 0.5 - p.y * H - 0.5436 * h) +
      'px,0)',
  })
  const card = cardPosition(0),
    tr = cardPosition(2)
  const alone = anim.alone * shop
  const normalY = mobile ? 0.5 - ((max(44, 58 * u) + H - 406 * u) * 0.5) / H : 0.018
  const base = V((mobile ? 0 : 0.156 * A) * (1 - alone), mix(normalY, 0, alone), 0)
  let radius =
    (mobile ? min(0.335 * A, ((H - 406 * u - max(44, 58 * u)) / H) * 0.394) : min(0.305, 0.172 * A)) *
    (1 + 0.12 * alone)
  radius *= mix(1, anim.size * anim.zoom, shop)
  const target = base.clone().lerp(card.center, flight)
  radius = mix(radius, card.radius, flight)
  let orientation = rot(-0.68, -0.46).premultiply(rot(anim.yaw * shop, anim.pitch * shop))
  orientation.slerp(rot(-0.45, -0.68, 0.15), flight)

  let form = composeRing(target, radius, orientation)
  if (anim.eye * shop > 0) {
    let pupil = eyeAt(1)
      .multiplyScalar(form.radii[0] * 1.025)
      .applyQuaternion(form.q)
      .add(form.points[0])
    const m = anim.eye * shop
    for (let pt of form.points)
      pt.sub(target)
        .multiplyScalar(1 + 1.15 * m)
        .add(target)
        .addScaledVector(pupil.clone().sub(target), -m * (1 + 1.15 * m))
    form.radii = form.radii.map((r) => r * (1 + 1.15 * m))
  }
  let points = [],
    radii = [],
    rolls = [],
    heading
  if (T < 12.5) {
    for (let i = 0; i < 256; i++) {
      let t = i / 255,
        tapered = armRadius * taper(t),
        a = onArm(t, tapered)
      let src = heroPoints[i].clone().multiplyScalar(k).add(heroCenter)
      src.x -= (mobile ? 0.062 : 0.115) * k * cursor.x * smooth(0, 0.16, t)
      src.y -= 0.075 * k * cursor.y * smooth(0, 0.16, t)
      let g = mix(f, rear, smooth(0.11, 0.79, t))
      src.y += 0.071 * k * smooth(0.01, 0.19, t) * (1 - smooth(0.7, 0.97, t))
      src.y -= 0.66 * sin(g * PI) * smooth(0.2, 0.8, t)
      const dip = 0.86 * smooth(0.11, 0.37, t) * rear * (1 - SS(8.52, 8.94))
      a.p.y -= dip
      a.p.x -= dip * 0.44
      points.push(src.lerp(a.p, g))
      radii.push(mix(k * (0.2 + 0.015 * smooth(0.05, 0.56, t)), tapered * photoH, g))
      rolls.push(a.up)
    }
    heading = headQ.slerp(wristQ, f)
    if (T > 8.8 && lastShadow !== 0) skinShadow(0)
  } else if (transit < 1) {
    // Parameter along a continuous helix, travelling wave and final coil.
    const bridge = max(0.55, 1.12 * A),
      offset = transit * (1 + bridge)
    const coilQ = orientation
      .clone()
      .multiply(rot(0, 0, -2.8 * (1 - smoother(bridge - 0.05, bridge + 1, offset))))
    const exit = onArm(0).p,
      entry = ring(1, coilQ, false)
        .p.multiplyScalar(radius)
        .add(target)
        .addScaledVector(X, 2 * A - pan)
    const tangentA = exit.clone().sub(onArm(0.006).p).normalize()
    const tangentB = ring(0.996, coilQ, false)
      .p.sub(ring(1, coilQ, false).p)
      .normalize()
    const line = new THREE.CatmullRomCurve3([
      exit,
      exit.clone().addScaledVector(tangentA, 0.125),
      exit
        .clone()
        .lerp(entry, 0.205)
        .add(V(0, -0.155, 0.23)),
      exit
        .clone()
        .lerp(entry, 0.395)
        .add(V(0, 0.055, 0.24)),
      exit
        .clone()
        .lerp(entry, 0.62)
        .add(V(0, 0.3, 0.15)),
      entry.clone().add(V(-radius * 1.32, radius * 0.09, -0.11)),
      entry.clone().addScaledVector(tangentB, -radius * 0.58),
      entry,
    ])
    let thin = 1 - 0.26 * sin(PI * transit)
    for (let i = 0; i < 256; i++) {
      let t = i / 255,
        dist = offset - t,
        r = mix(armRadius * photoH, radius * 0.169, transit) * taper(t) * thin
      if (dist <= 0) {
        let a = onArm(-dist, r / photoH)
        points.push(a.p)
        rolls.push(a.up)
      } else if (dist < bridge) {
        let q = dist / bridge
        points.push(line.getPointAt(q))
        rolls.push(
          onArm(0)
            .up.lerp(Z, smooth(0, 0.36, q))
            .lerp(ring(1, coilQ, false).up, smooth(0.68, 1, q))
            .normalize(),
        )
      } else {
        let a = ring(clamp(1 + bridge - dist), coilQ, false)
        points.push(
          a.p
            .multiplyScalar(radius)
            .add(target)
            .addScaledVector(X, 2 * A - pan),
        )
        rolls.push(a.up)
      }
      radii.push(r)
    }
    heading = basis(points[0].clone().sub(points[1]).normalize(), rolls[0]).multiply(
      rot(0, 0, mix(0.62, -0.79, smooth(0, bridge, offset))),
    )
    heading.premultiply(Q().setFromAxisAngle(along, -0.17 * (1 - smooth(0, 0.11, offset))))
    if (offset < 1) skinShadow(offset)
    else shade.visible = false
  } else {
    points = form.points
    radii = form.radii
    rolls = form.up
    heading = form.q
  }
  snake.update(points, radii, heading, f > 0.98 ? rolls : null, mix(42, 72, f))
  const un = snake.uniforms
  un.day.value = S(14.2, 14.75)
  un.warm.value = S(8.9, 10) * (1 - S(12.5, 13.7))
  un.forge.value = S(7.55, 9.05)
  un.front.value = mix(1.12, -0.23, clamp((T - 7.55) / 1.5))
  un.shine.value = reduced() ? -1 : 1.14 - 1.43 * clamp((T - 7.2) / 0.75)
  un.pulse.value = reduced() || T > 7.55 ? -1 : 1.14 - 1.43 * clamp((now() - glint) / 1.05)
  un.cut.value = S(8.85, 9.25)
  un.hue.value = liveHue
  un.blendGem.value = anim.gem
  un.gemA.value = gemMaps[prevGem]
  un.gemB.value = gemMaps[s.gem]
  un.iris.value.copy(irises[prevGem]).lerp(irises[s.gem], anim.gem)
  un.lead.value.set(0.12 * cursor.tx * (1 - f), 0.12 * cursor.ty * (1 - f))
  un.fade.value = mix(1, card.opacity, flight)
  snake.root.visible = un.fade.value > 0.001
  tria.root.visible = tr.opacity > 0.001
  if (tria.root.visible) {
    bandPose(tr.center, tr.radius * 0.94, anim.lift)
    tria.uniforms.fade.value = tr.opacity
  }
  renderer.toneMappingExposure = mix(1.05 + 0.13 * un.forge.value, 1, un.day.value)
}
const money = (n) => '$' + n.toLocaleString('en-US')
const description = (gem = s.gem, alloy = s.alloy) => gems[gem] + ' in ' + metals[alloy]
function radios(id, label, items, selected, render, change) {
  const group = $(id)
  group.setAttribute('role', 'radiogroup')
  group.setAttribute('aria-label', label)
  const buttons = items.map((v, i) => {
    const b = document.createElement('button')
    b.setAttribute('role', 'radio')
    b.setAttribute('aria-label', v)
    b.innerHTML = render(v, i)
    b.onclick = () => {
      change(i)
      sync()
    }
    group.append(b)
    b.onkeydown = (e) => {
      const n = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key]
      if (n) {
        e.preventDefault()
        let next = buttons[(i + n + items.length) % items.length]
        next.focus({ preventScroll: true })
        next.click()
      }
    }
    return b
  })
  function sync() {
    buttons.forEach((b, i) => {
      const active = selected() === i
      b.tabIndex = active ? 0 : -1
      b.setAttribute('aria-checked', active)
    })
  }
  sync()
  return sync
}
const img = (v, i, shape) => '<img draggable="false" alt="" src="' + maps[shape + i].src + '">'
function gem(i) {
  if (i === s.gem) return
  prevGem = s.gem
  s.gem = i
  anim.gem = 0
  tween('gem', 1, 0.2)
  if (T < 7.55 && !reduced()) glint = now() + 0.7
  syncGems()
  syncEyes()
  labels()
  if (!reduced())
    $('#chosen').animate(
      [
        { transform: 'translateY(5px)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      400,
    )
}
function labels() {
  $('#chosen').textContent = $('#eyeName').textContent = gems[s.gem]
  $('#alloyName').textContent = alloys[s.alloy]
  $('#spec').textContent = description()
}
const syncGems = radios(
  '#gems',
  'Eye colour',
  gems,
  () => s.gem,
  (v, i) => img(v, i, 'oval'),
  gem,
)
const syncEyes = radios(
  '#eyes',
  'The eyes',
  gems,
  () => s.gem,
  (v, i) => img(v, i, 'round'),
  gem,
)
radios(
  '#alloys',
  'Alloy',
  alloys,
  () => s.alloy,
  () => '<span></span>',
  (i) => {
    prevHue.copy(liveHue)
    s.alloy = i
    anim.hue = 0
    tween('hue', 1)
    labels()
  },
)
function size(i) {
  s.size = i
  tween('size', 0.94 + 0.06 * i)
}
const syncSize = radios(
  '#sizes',
  'Span in centimetres',
  spans,
  () => s.size,
  (v) => v,
  size,
)
const syncView = radios(
  '#views',
  'View',
  ['Crown', 'Edge', 'Rear', 'Eye'],
  () => s.view,
  (v) => v,
  (i) => {
    s.view = i
    const [a, b] = viewAngles[i]
    tween('yaw', a, 0.7)
    tween('pitch', b, 0.7)
    tween('eye', +(i === 3), 0.7)
  },
)
labels()
function zoomBy(v) {
  s.zoom = clamp(Math.round((s.zoom + v) * 100) / 100, 0.7, 1.3)
  $('#minus').disabled = s.zoom <= 0.7
  $('#plus').disabled = s.zoom >= 1.3
  tween('zoom', s.zoom)
}
$('#minus').onclick = () => zoomBy(-0.15)
$('#plus').onclick = () => zoomBy(0.15)
$('#alone').onclick = () => {
  s.alone = !s.alone
  $('#alone').setAttribute('aria-pressed', s.alone)
  $('#alone').setAttribute('aria-label', s.alone ? 'Shrink' : 'Show alone')
  $('#alone path').setAttribute(
    'd',
    s.alone ? 'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5' : 'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  )
  tween('alone', +s.alone, 0.6)
}
let spin = [0, 0]
$('#drag').onpointerdown = (e) => {
  drag = { x: e.clientX, y: e.clientY, yaw: anim.yaw, pitch: anim.pitch }
  tweens.delete('yaw')
  tweens.delete('pitch')
  spin = [0, 0]
  e.currentTarget.setPointerCapture(e.pointerId)
}
$('#drag').onpointermove = (e) => {
  if (!drag) return
  let k = 3.6 / min(W, H)
  anim.yaw = drag.yaw + (e.clientX - drag.x) * k
  anim.pitch = clamp(drag.pitch + (e.clientY - drag.y) * k, -1.3, 1.3)
  wake()
}
$('#drag').onlostpointercapture = () => {
  drag = null
  lastRelease = now()
  wake()
}
let cw,
  ch,
  gap,
  railTop,
  cardState = [],
  layoutEnd = 0
const products = names.map((name, i) => {
  const b = document.createElement('button')
  b.className = 'product'
  b.innerHTML =
    '<span class="picture"><img draggable="false" alt="" src="' +
    photos[i] +
    '"></span><span class="caption">' +
    name +
    '<span>' +
    money(prices[i]) +
    '</span></span>'
  b.onclick = () => {
    if (i) details(i)
    else {
      go(10850, 1.1)
    }
  }
  if (i === 2) {
    b.onpointerenter = () => {
      if (!mobile) tween('lift', 1, 0.4)
    }
    b.onpointerleave = () => {
      if (!mobile) tween('lift', 0, 0.4)
    }
  }
  $('#cards').append(b)
  return b
})
function arrange(animate = true) {
  const indices = [0, 1, 2].filter((i) => s.filter === 0 || (s.filter === 1 ? i === 0 : i !== 0))
  if (s.sort) indices.sort((a, b) => (s.sort === 1 ? 1 : -1) * (prices[a] - prices[b]))
  $('#cards').style.width = mobile ? W + (indices.length - 1) * (cw + gap) + 'px' : '100%'
  const start = mobile ? (W - cw) / 2 : 0
  for (let i = 0; i < 3; i++) {
    let index = indices.indexOf(i),
      old = cardState[i],
      b = products[i]
    let x = index < 0 ? old?.x || 0 : start + index * (cw + gap),
      opacity = +(index >= 0)
    b.inert = !opacity
    b.style.scrollSnapAlign = opacity ? 'center' : 'none'
    cardState[i] = { x, opacity }
    b.style.transition = animate ? 'left .3s var(--ease), opacity .25s' : 'none'
    b.style.left = x + 'px'
    b.style.opacity = opacity
    if (!opacity && mobile) {
      b.style.left = '0px'
    }
  }
  $$('#filters>button')
    .slice(0, 3)
    .forEach((b, i) => b.classList.toggle('on', s.filter === i))
  $$('#sort button').forEach((b, i) => b.classList.toggle('on', i === s.sort))
  $('#rail').scrollLeft = 0
  $('#hint').style.opacity = swiped || indices.length < 3 ? 0 : 1
  layoutEnd = now() + 0.4
  wake()
}
function resetCollection() {
  s.sort = s.filter = 0
  arrange(false)
}
function cardPosition(i) {
  const b = products[i],
    rect = b.firstChild.getBoundingClientRect()
  let opacity =
    Number(getComputedStyle(b).opacity) *
    (i ? SS(20.75 + (i === 1 ? 0.06 : 0), 21.05 + (i === 1 ? 0.06 : 0)) : 1)
  return {
    center: V((rect.x + cw / 2 - W * 0.5) / H, (H * 0.5 - rect.y - ch * 0.5) / H),
    radius: (min(cw, ch) * 0.35) / H,
    opacity,
  }
}
$('#rail').onscroll = () => {
  if (mobile && T > 20.75) {
    if ($('#rail').scrollLeft > 10) {
      swiped = true
      $('#hint').style.opacity = 0
    }
    const v = +(abs(cardPosition(2).center.x) < A * 0.37)
    if (v !== +s.hover) {
      s.hover = !!v
      tween('lift', v, 0.4)
    }
    wake()
  }
}
function refine(open) {
  $('#sort').hidden = !open
  $('#refine').setAttribute('aria-expanded', open)
  $('#refine').textContent = open ? 'Refine −' : 'Refine +'
}
$('#refine').onclick = () => refine($('#sort').hidden)
$$('#sort button').forEach(
  (b, i) =>
    (b.onclick = () => {
      s.sort = i
      refine(false)
      arrange()
    }),
)
$$('#filters>button')
  .slice(0, 3)
  .forEach(
    (b, i) =>
      (b.onclick = () => {
        s.filter = i
        arrange()
      }),
  )
function menu(open) {
  $('#links').classList.toggle('open', open)
  $('#menu').setAttribute('aria-expanded', open)
}
$('#menu').onclick = () => menu(!$('#links').classList.contains('open'))
document.addEventListener('click', (e) => {
  if (!e.target.closest('#refine')) refine(false)
  if (!e.target.closest('#menu')) menu(false)
})
function jump(v) {
  Vscroll = v
  velocity = 0
  window.scrollTo(0, v * pixel)
  wake()
}
function go(to, duration, flight = false) {
  if (reduced()) {
    jump(to)
    return
  }
  moving = { to, duration, flight, from: scrollY / pixel, start: now() }
  wake()
}
function curtain(v, filter = 0) {
  moving = null
  $('#curtain').classList.add('on')
  setTimeout(
    () => {
      s.filter = filter
      s.sort = 0
      arrange(false)
      jump(v)
      requestAnimationFrame(() => requestAnimationFrame(() => $('#curtain').classList.remove('on')))
    },
    reduced() ? 10 : 280,
  )
}
$('nav .logo').onclick = () => curtain(0)
$$('#links button').forEach((b, i) => (b.onclick = () => (i < 3 ? curtain(13200, i) : house())))
$('#meet').onclick = () => go(4650, 2.6)
$('#shape').onclick = () => go(10850, 3)
function onWrist(x, y) {
  if (!wristLoc || T < 11.02 || T > 12.35) return false
  let p = V((x - W / 2) / H, (H / 2 - y) / H).sub(wristLoc)
  return abs(p.dot(along)) < 0.166 && abs(p.dot(across)) < 0.39
}
window.addEventListener('pointermove', (e) => {
  cursor.manual = e.pointerType === 'touch' ? now() + 2.5 : Infinity
  cursor.tx = clamp(((e.clientX / W) * 2 - 1) * 1.05, -1, 1)
  cursor.ty = clamp((1 - (e.clientY / H) * 2) * 1.05, -1, 1)
  $('#stage').style.cursor = onWrist(e.clientX, e.clientY) ? 'pointer' : ''
  if (T < 9) wake()
})
window.addEventListener('click', (e) => {
  if (e.target.closest('#stage') && !e.target.closest('button,dialog') && onWrist(e.clientX, e.clientY))
    go(10850, 3)
})
const cancel = () => {
  moving = null
}
for (let ev of ['wheel', 'touchstart']) window.addEventListener(ev, cancel, { passive: true })
window.addEventListener('keydown', (e) => {
  if (['PageUp', 'PageDown', 'Home', 'End', ' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) cancel()
  if (e.key === 'Escape') {
    menu(false)
    refine(false)
    if (s.alone && !$('dialog[open]') && T > 15.7 && T < 20.6) $('#alone').click()
  }
})
let thumbGrab = 0
function slide(e) {
  let h = $('#track div').offsetHeight
  jump(clamp((e.clientY - thumbGrab) / (H - h)) * 13200)
}
$('#track').onpointerdown = (e) => {
  cancel()
  const r = $('#track div').getBoundingClientRect()
  thumbGrab = e.target === $('#track') ? r.height / 2 : e.clientY - r.top
  $('#track').setPointerCapture(e.pointerId)
  slide(e)
}
$('#track').onpointermove = (e) => {
  if ($('#track').hasPointerCapture(e.pointerId)) slide(e)
}
window.addEventListener('scroll', wake, { passive: true })
function gift() {
  const r = $('#bag').getBoundingClientRect()
  if (!r.width) return
  const size = mobile ? r.height : min(r.width * 1.26, r.height)
  const c = surface(Math.ceil((1500 * r.width) / size), Math.ceil((1500 * r.height) / size))
  c.translate(c.canvas.width / 2, c.canvas.height / 2)
  for (let x = -2; x <= 2; x++)
    for (let y = -2; y <= 2; y++) {
      c.save()
      c.translate(x * 1500, y * 1500)
      c.scale(x % 2 ? -1 : 1, y % 2 ? -1 : 1)
      c.drawImage(maps.bag, -750, -750)
      c.restore()
    }
  $('#bag').style.setProperty('--gift', 'url(' + c.canvas.toDataURL('image/webp', 0.93) + ')')
  Object.assign($('#bag .logo').style, {
    top: r.height * 0.5 + 0.092 * size + 'px',
    fontSize: size * 0.032 + 'px',
  })
}
function resize() {
  W = innerWidth
  H = innerHeight
  A = W / H
  mobile = A < 0.8
  low = !mobile && H < 500
  pixel = max(520, H) / 810
  u = mobile ? min(W / 390, H / 800) : min(W / 1440, H / 808)
  document.documentElement.style.setProperty('--u', u + 'px')
  $('#spacer').style.height = Math.ceil(13200 * pixel + H) + 'px'
  renderer.setPixelRatio(min(1.5, devicePixelRatio))
  renderer.setSize(W, H, false)
  camera.aspect = A
  camera.updateProjectionMatrix()
  let h = $('h1')
  h.style.fontSize = '300px'
  const fontSize = min(0.56 * H, (W * 1378) / 1440 / 3.93)
  h.style.fontSize = fontSize + 'px'
  const base = mobile ? max(61, H * 0.117) : max((H * 80) / 808, low ? 44 : 48)
  h.style.top = base - 0.204 * fontSize + 'px'
  $('#headline').style.setProperty('--bottom', base + 0.592 * fontSize + 'px')
  gap = 16 * u
  cw = mobile ? 0.78 * W : (W - 62 * u - 2 * gap) / 3
  ch = min(1.3 * cw, mobile ? H - 305 * u : H - max(44, 58 * u) - max(low ? 103 : 130, 199 * u))
  $('#collection').style.setProperty('--cw', cw + 'px')
  $('#collection').style.setProperty('--image', ch + 'px')
  arrange(false)
  menu(false)
  $('#track div').style.height = max(46, (H * H) / (13200 * pixel + H)) + 'px'
  if (loaded) {
    cursor.manual = 0
    cursor.x = cursor.y = cursor.tx = cursor.ty = 0
    jump(Vscroll)
  }
  gift()
  wake()
}
function show(sel, opacity) {
  let el = $(sel)
  el.style.opacity = opacity
  el.inert = opacity < 0.48
  el.style.visibility = opacity <= 0 ? 'hidden' : ''
}
function paint() {
  const x = S(7.2, 7.75)
  $('#headline').style.opacity = 1 - x
  $('#headline').style.transform = 'scale(' + (1 + 0.08 * x) + ')'
  $('#far').style.opacity = 0.64 * (1 - S(7.6, 8.1))
  show('#hero', 1 - S(7.2, 7.55))
  show('#wrist', S(10.6, 11.05) * (1 - S(12.22, 12.68)))
  const wipe = clamp((T - 7.95) / 1.05) * 150 - 25
  $('#photo').style.maskImage =
    'linear-gradient(90deg,black ' + (wipe - 24) + '%,transparent ' + (wipe + 24) + '%)'
  $('#photo').style.opacity = 1 - S(14, 14.45)
  $('#photo').style.filter = 'blur(' + 12 * S(7.95, 8.8) * (1 - S(9.1, 11.05)) + 'px)'
  const sweep = clamp((T - 13.85) / 1.4) * 150 - 25
  for (let [el, j] of [
    [$('#sweep'), 0],
    [$('#sweep div'), -10],
  ])
    el.style.maskImage =
      'linear-gradient(39deg,black ' + (sweep + j - 12) + '%,transparent ' + (sweep + j + 12) + '%)'
  for (let [el, t, d] of [
    ['nav .logo', 14.72, 0.1],
    ['#links', 14.85, 0.12],
    ['#box', 15.02, 0.12],
    ['#menu', 15.02, 0.12],
  ]) {
    let a = S(t, t + d),
      n = $(el)
    n.style.color = 'color-mix(in srgb,var(--ink) ' + a * 100 + '%,var(--paper))'
    n.style.textShadow = '0 1px 8px rgba(2,11,35,' + 0.64 * (1 - a) + ')'
  }
  const appear = S(15.7, 16.35)
  show('#shop', appear * (1 - S(20.35, 20.58)))
  show('#panel', 1 - anim.alone)
  $('#panel').style.translate = '0 ' + 12 * (1 - appear) + 'px'
  $('#bar').style.left = (mobile ? 50 : 65.6 - 15.6 * anim.alone) + '%'
  if (mobile) $('#bar').style.bottom = mix(373, 42, anim.alone) * u + 'px'
  else $('#bar').style.bottom = ''
  const rect = mobile
    ? ['4%', '9%', '92%', H - 462 * u + 320 * u * anim.alone + 'px']
    : [35 - 23 * anim.alone + '%', '11%', 61 + 15 * anim.alone + '%', '77%']
  Object.assign($('#drag').style, { left: rect[0], top: rect[1], width: rect[2], height: rect[3] })
  show('#collection', +(T > 20.55))
  $('#collection').inert = T < 21
  $('#collection header').style.opacity = S(20.71, 21.05)
  products[0].firstChild.style.clipPath = 'inset(' + 100 * (1 - S(20.58, 20.82)) + '% 0 0)'
  products[0].lastChild.style.opacity = S(20.75, 21.05)
  for (let i of [1, 2]) {
    let delta = i === 1 ? 0.06 : 0,
      alpha = SS(20.75 + delta, 21.05 + delta)
    products[i].style.translate = '0 ' + H * 0.14 * (1 - alpha) + 'px'
    products[i].style.filter = 'opacity(' + alpha + ')'
  }
  $('#track div').style.transform =
    'translateY(' + ((H - $('#track div').offsetHeight) * Vscroll) / 13200 + 'px)'
  pose()
  const shadow = S(14.4, 15.2)
  const cutout = appear * (1 - S(20.35, 20.58)) * (1 - anim.alone)
  const edge = H - 379 * u
  $('#jewel').style.maskImage =
    mobile && cutout > 0.01
      ? 'linear-gradient(black ' +
        (H - (H - edge + 66 * u) * cutout) +
        'px,transparent ' +
        (H - (H - edge) * cutout) +
        'px)'
      : 'none'
  $('#bar').style.setProperty('--bar-shade', max(anim.eye, clamp((anim.zoom - 1) * 4)) * 0.94)
  $('#jewel').style.filter = shadow
    ? 'drop-shadow(' +
      10 * u +
      'px ' +
      18 * u +
      'px ' +
      15 * u +
      'px rgba(36,48,79,' +
      0.3 * shadow +
      '))'
    : 'none'
  renderer.render(scene, camera)
}
function spring(x, v, target, dt, tau, eps) {
  const w = 2 / tau,
    b = v + w * (x - target),
    e = exp(-w * dt)
  let a = target + (x - target + b * dt) * e
  return abs(a - target) < eps && abs(v) < eps * 40 ? [target, 0] : [a, (v - w * b * dt) * e]
}
function tick(ms) {
  pending = false
  const time = ms / 1000,
    dt = clamp(time - previous, 0.001, 0.12)
  previous = time
  if (moving) {
    let f = clamp((time - moving.start) / moving.duration)
    let p = moving.flight ? f : f < 0.5 ? 4 * f * f * f : 1 - 4 * (1 - f) ** 3
    scrollTo(0, mix(moving.from, moving.to, p) * pixel)
    if (f >= 1) moving = null
    wake()
  }
  let target = scrollY >= document.documentElement.scrollHeight - H - 1 ? 13200 : scrollY / pixel
  if (reduced()) {
    Vscroll = target
    velocity = 0
  } else
    [Vscroll, velocity] = spring(
      Vscroll,
      velocity,
      target,
      dt,
      moving?.flight ? 0.06 : 0.13,
      0.15 / pixel,
    )
  if (Vscroll !== target || time < layoutEnd) wake()
  T = story(Vscroll)
  if (T < 9.1 && !$('dialog[open]')) {
    if (cursor.manual < time && !reduced()) {
      cursor.tx = 0.225 * sin(time * 0.77)
      cursor.ty = 0.117 * sin(time * 0.97)
      wake()
    }
    for (let key of ['x', 'y']) {
      let val = cursor['t' + key]
      if (reduced()) cursor[key] = val
      else
        [cursor[key], cursor['v' + key]] = spring(cursor[key], cursor['v' + key], val, dt, 0.34, 0.0001)
      if (val !== cursor[key]) wake()
    }
    if (!reduced() && time < glint + 1.05) wake()
  }
  for (let [key, a] of tweens) {
    let f = clamp((time - a.time) / a.d)
    anim[key] = mix(a.from, a.to, f * f * (3 - 2 * f))
    if (f === 1) tweens.delete(key)
    else wake()
  }
  if (lastRelease >= 0 && !drag) {
    if (time - lastRelease > 0.25 || reduced()) {
      let settled = true
      ;['yaw', 'pitch'].forEach((key, i) => {
        if (tweens.has(key)) return
        const angle = viewAngles[s.view][i]
        if (reduced() || abs(angle - anim[key]) + abs(spin[i]) < 0.001) {
          anim[key] = angle
          spin[i] = 0
          return
        }
        settled = false
        for (let k = 0; k < 6; k++) {
          spin[i] += ((62 * (angle - anim[key]) - 11.5 * spin[i]) * dt) / 6
          anim[key] += (spin[i] * dt) / 6
        }
      })
      if (settled) lastRelease = -1
    }
    wake()
  }
  liveHue.copy(prevHue).lerp(hues[s.alloy], anim.hue)
  paint()
}
async function start() {
  resize()
  const rt = new THREE.WebGLRenderTarget(144, 81)
  renderer.setRenderTarget(rt)
  for (T of [
    7.2, 7.51, 7.81, 8.1, 8.7, 9.02, 9.4, 10.2, 11.5, 12.7, 13.25, 13.85, 14.5, 15.2, 16, 18, 20.6, 21,
    21.3,
  ])
    paint()
  renderer.setRenderTarget(null)
  rt.dispose()
  Vscroll = clamp(scrollY / pixel, 0, 13200)
  T = story(Vscroll)
  await new Promise((r) => requestAnimationFrame(r))
  document.body.classList.add('ready')
  loaded = true
  window.addEventListener('resize', resize)
  bare.addEventListener('change', wake)
  paint()
  wake()
}

// Order previews are rendered from the same models, isolated from story state.
const popup = $('#popup'),
  purchase = $('#purchase'),
  basket = [],
  previews = new Map()
const closeButton = '<button class="close" aria-label="Close"></button>'
const count = () => basket.reduce((a, b) => a + b.n, 0),
  total = () => money(basket.reduce((a, b) => a + prices[b.id] * b.n, 0))
function preview(id, alloy = 0, gem = 0) {
  if (id === 1) return photos[1]
  const key = [id, alloy, gem].join('-')
  if (previews.has(key)) return previews.get(key)
  let c = surface(512),
    src = surface(1016)
  src.drawImage(maps.cards, 4, id ? 1028 : 4, 1016, 1016, 0, 0, 1016, 1016)
  c.drawImage(src.canvas, 0, 0, 512, 512)
  camera.aspect = 1
  camera.updateProjectionMatrix()
  renderer.setSize(512, 512, false)
  mask.visible = shade.visible = false
  tria.root.visible = id === 2
  snake.root.visible = id === 0
  if (id === 2) {
    bandPose(V(), 0.332, 0)
    tria.uniforms.fade.value = 1
  } else {
    const b = composeRing(V(), 0.35, rot(-0.45, -0.68, 0.15))
    snake.update(b.points, b.radii, b.q, b.up, 72)
    const u = snake.uniforms
    for (let [k, v] of Object.entries({
      hue: hues[alloy],
      fade: 1,
      day: 1,
      front: -1,
      forge: 1,
      cut: 1,
      warm: 0,
      gemA: gemMaps[gem],
      gemB: gemMaps[gem],
    }))
      u[k].value = v
  }
  renderer.toneMappingExposure = 1
  renderer.render(scene, camera)
  c.shadowColor = '#0009'
  c.shadowBlur = 20
  c.shadowOffsetY = 14
  c.drawImage(renderer.domElement, 0, 0, 512, 512)
  const result = c.canvas.toDataURL('image/webp', 0.94)
  previews.set(key, result)
  renderer.setSize(W, H, false)
  camera.aspect = A
  paint()
  return result
}
for (let dialog of [popup, purchase]) dialog.addEventListener('close', wake)
function openPopup(title, body) {
  cancel()
  popup.innerHTML = closeButton + '<h2 id="dialogTitle">' + title + '</h2>' + body
  $('#popup .close').onclick = () => popup.close()
  if (!popup.open) popup.showModal()
  popup.scrollTop = 0
  $('#popup .close').focus({ preventScroll: true })
}
popup.onclick = (e) => {
  if (e.target !== popup) return
  let r = popup.getBoundingClientRect()
  if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom)
    popup.close()
}
function house() {
  openPopup(
    'A small forge that works at night',
    '<p>Every Vespera snake starts as a wax coil shaped by hand. It is cast in one piece, and its scales are cut one at a time after dark, when a single lamp shows every edge.</p><p>The eyes go in last. That is when it wakes up.</p>',
  )
}
let measure = 16.2
$('#fit').onclick = () => {
  openPopup(
    'Fit finder',
    '<p>Wrap a strip of paper around your wrist, just below the bone, and measure it.</p><input type="range" min="13.5" max="19.5" step=".1" aria-label="Wrist in centimetres" value="' +
      measure +
      '"><div class="between" aria-live="polite"></div><button class="primary"></button>',
  )
  const input = $('#popup input'),
    use = $('#popup .primary')
  input.oninput = () => {
    measure = +input.value
    let i = measure < 15.2 ? 0 : measure < 17.2 ? 1 : 2
    $('#popup .between').innerHTML =
      'Wrist ' + measure.toFixed(1) + ' cm <strong>Wear a ' + spans[i] + '</strong>'
    use.textContent = 'Use span ' + spans[i]
    use.onclick = () => {
      size(i)
      syncSize()
      popup.close()
    }
  }
  input.oninput()
}
function details(id) {
  openPopup(
    names[id],
    '<img class="detail" alt="' +
      names[id] +
      '" src="' +
      preview(id) +
      '"><p>' +
      (id === 1
        ? 'One full turn around the finger, with the tail resting just under the chin.'
        : 'Three close coils. The head lies on the top one and rises when you come near.') +
      '</p><strong>' +
      money(prices[id]) +
      '</strong><button class="primary">Put in box</button>',
  )
  $('#popup .primary').onclick = () => {
    addItem({ id, alloy: 0, gem: 0 })
    box()
  }
}
function counter() {
  $('#box span').textContent = 'Box (' + count() + ')'
  $('#box').classList.toggle('filled', count() > 0)
}
function addItem(item) {
  let found = basket.find((b) => ['id', 'gem', 'alloy', 'size'].every((k) => b[k] === item[k]))
  if (found) found.n++
  else basket.push({ ...item, n: 1 })
  counter()
}
$('#add').onclick = () => {
  const button = $('#add'),
    item = { id: 0, gem: s.gem, alloy: s.alloy, size: s.size }
  button.disabled = true
  button.textContent = 'Wrapping now…'
  resetCollection()
  const instant = reduced()
  setTimeout(
    () => {
      jump(11700)
      go(13200, 1.05, true)
      setTimeout(() => addItem(item), instant ? 0 : 230)
      setTimeout(
        () => {
          button.disabled = false
          button.textContent = 'Put in box'
        },
        instant ? 10 : 1100,
      )
    },
    instant ? 0 : 260,
  )
}
function lines(edit) {
  return basket
    .map(
      (
        { id, alloy, gem, size, n },
        i,
      ) => `<div class="line"><div class="thumb"><img src="${preview(id, alloy, gem)}" alt=""></div>
 <div>${names[id]}<small>${description(gem, alloy)}</small>
 <small>${id ? 'Made to fit' : 'Span ' + spans[size] + ' cm'}${n > 1 ? ' · ' + n + ' of them' : ''}</small>
 ${edit ? '<button data-remove="' + i + '">Take out</button>' : ''}</div>
 <span>${money(n * prices[id])}</span></div>`,
    )
    .join('')
}
function box() {
  if (!basket.length) {
    openPopup(
      'Your box is empty',
      '<p>Pick an alloy and a pair of eyes, and the snake will curl up in here.</p><button class="primary">Shape a cuff</button>',
    )
    $('#popup .primary').onclick = () => {
      popup.close()
      go(10850, 3)
    }
    return
  }
  openPopup(
    'In your box',
    lines(true) +
      '<div class="between total">Price <span>' +
      total() +
      '</span></div><button class="primary">Purchase</button>',
  )
  $$('#popup [data-remove]').forEach(
    (b) =>
      (b.onclick = () => {
        const i = +b.dataset.remove
        if (--basket[i].n === 0) basket.splice(i, 1)
        counter()
        box()
      }),
  )
  $('#popup .primary').onclick = checkout
}
$('#box').onclick = box
$('#purchase .close').onclick = () => purchase.close()
$('#back').onclick = () => {
  purchase.close()
  box()
}
const note = $('textarea'),
  toggle = $('#cardToggle')
toggle.onclick = () => {
  note.hidden = !note.hidden
  toggle.setAttribute('aria-expanded', !note.hidden)
  if (!note.hidden) note.focus()
}
function review(done) {
  $('#purchaseTitle').textContent = done ? 'All set' : 'Purchase'
  $('#review').innerHTML = done ? 'Change something <span>←</span>' : 'Look it over <span>→</span>'
  $('#note').textContent = done
    ? (!note.hidden && note.value.trim() ? note.value.trim() + '\n' : '') +
      'All looks right, and nothing has been charged'
    : 'Just a showcase page · Nothing here is billed or shipped'
  note.readOnly = done
  toggle.disabled = done
  $('#review').onclick = () => review(!done)
}
function checkout() {
  popup.close()
  $('#quantity').textContent = count() + ' jewel' + (count() === 1 ? '' : 's')
  $('#lines').innerHTML = lines(false)
  $('#purchase .total span').textContent = total()
  review(false)
  purchase.showModal()
  gift()
  purchase.scrollTop = 0
}
await start()

