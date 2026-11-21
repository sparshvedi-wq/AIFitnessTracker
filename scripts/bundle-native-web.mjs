import { readFile, writeFile, readdir, mkdir, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const sharp = require('../server/node_modules/sharp')
const { zipSync } = require('../expo/node_modules/fflate')

const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)
const generated = resolve(root, 'expo/.generated')
const web = resolve(generated, 'web')
await mkdir(generated, { recursive: true })
await rm(resolve(generated, 'tally-web.zip'), { force: true })
await build({ root, mode: 'native', build: { outDir: web, emptyOutDir: true, copyPublicDir: false } })

const archive = {}
async function includeFiles(directory, folder = '') {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name)
    const name = folder + entry.name
    if (entry.isDirectory()) await includeFiles(path, name + '/')
    else archive[name] = new Uint8Array(await readFile(path))
  }
}
await includeFiles(web)
const html = Buffer.from(archive['index.html']).toString('utf8')
const scripts = [...html.matchAll(/<script type="module" crossorigin src="(\.\/[^"]+)"><\/script>/g)]
if (scripts.length !== 1 || !archive[scripts[0][1].slice(2)]) throw new Error('Expected one local Tally entry script.')
const localStyle = /<link rel="stylesheet" crossorigin href="(\.\/[^"]+)">/g
const styles = [...html.matchAll(localStyle)]
if (!styles.length || styles.some(([, href]) => !archive[href.slice(2)])) throw new Error('Expected a local Tally stylesheet.')
// The packaged page uses a file URL. CORS requests for local CSS fail from its opaque origin.
archive['index.html'] = Buffer.from(html
  .replace(scripts[0][0], '<script defer src="' + scripts[0][1] + '"></script>')
  .replace(localStyle, '<link rel="stylesheet" href="$1">'))

await includeFiles(resolve(root, 'public/onboarding'), 'onboarding/')
archive['tally.svg'] = new Uint8Array(await readFile(resolve(root, 'public/tally.svg')))
const guides = JSON.parse(await readFile(resolve(root, 'src/lib/exercise-visuals.json'), 'utf8'))
for (const [id, item] of Object.entries(guides)) {
  archive['exercise-guides/' + id + '.webp'] = new Uint8Array(await sharp(resolve(root, 'public/exercise-guides', id + '.' + (item.format || 'png')))
    .resize({ width: 850, height: 850, fit: 'inside', withoutEnlargement: true }).webp({ quality: 83 }).toBuffer())
}
const zip = zipSync(archive, { level: 1 })
await writeFile(resolve(generated, 'tally-web.zip'), zip)
await writeFile(resolve(generated, 'bundled-web.js'), "export default require('./tally-web.zip')\n")
console.log(`Bundled ${Object.keys(archive).length} Tally files (${(zip.length / 1024 / 1024).toFixed(1)} MiB).`)
