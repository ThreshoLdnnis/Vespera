import fs from 'node:fs'
import esbuild from 'esbuild'
const dir = './',
  read = (name) => fs.readFileSync(dir + name, 'utf8')
let assets = {}
for (let name of fs.readdirSync(dir + 'assets')) {
  let ext = name.split('.').pop()
  if (ext === 'txt') continue
  assets[name] =
    'data:' +
    { glb: 'model/gltf-binary', woff2: 'font/woff2', webp: 'image/webp' }[ext] +
    ';base64,' +
    fs.readFileSync(dir + 'assets/' + name).toString('base64')
}
let css = read('style.css').replace(/url\(assets\/(.*?)\)/g, (_, f) => 'url(' + assets[f] + ')')
let js = (
  await esbuild.build({
    stdin: { contents: read('main.js'), resolveDir: process.cwd() },
    bundle: true,
    format: 'esm',
    minify: true,
    write: false,
  })
).outputFiles[0].text
let html = read('index.html')
  .replace(/<link rel="stylesheet".*?<\/script>/s, () => '<style>' + css + '</style>')
  .replace(
    '<script type="module" src="main.js"></script>',
    () =>
      '<script type="module">window.VESPERA_ASSETS=' +
      JSON.stringify(assets) +
      ';' +
      js.replace(/<\/script/gi, '<\\/script') +
      '</script>',
  )
const licenses = fs
  .readdirSync(dir + 'assets')
  .filter((f) => f.endsWith('.txt'))
  .map((f) => read('assets/' + f))
  .join('\n')
fs.mkdirSync('offline', { recursive: true })
fs.writeFileSync(
  'offline/Vespera.html',
  html.replace(
    '</head>',
    () => '<script type="text/plain" id="licenses">' + licenses + '</script></head>',
  ),
)
