// Makes the web copies of the exercise demonstrations from the originals in
// public/exercise-guides. Run after adding or changing a demonstration:
//   npm run setup:photos   (once, for sharp)
//   node scripts/build-exercise-images.mjs
//
// web/<id>.webp        full size, for "How to do it"
// web/<id>.small.webp  one frame 450 px wide: sharp at 3x on the largest
//                      thumbnail (150 px), for every thumbnail in the app
// Quality 92 keeps the average pixel within 1/255 of the original.
import { mkdir, readFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const sharp = require('../server/node_modules/sharp')

const root = fileURLToPath(new URL('../', import.meta.url))
const guides = resolve(root, 'public/exercise-guides')
const out = resolve(guides, 'web')
const visuals = JSON.parse(await readFile(resolve(root, 'src/lib/exercise-visuals.json'), 'utf8'))
const WEBP = { quality: 92, effort: 6, smartSubsample: true }
const SMALL = 900

await mkdir(out, { recursive: true })
const newer = async (target, source) => {
  try {
    return (await stat(target)).mtimeMs >= (await stat(source)).mtimeMs
  } catch {
    return false
  }
}
let made = 0
for (const [id, guide] of Object.entries(visuals)) {
  const source = resolve(guides, `${id}.${guide.format || 'png'}`)
  const full = resolve(out, `${id}.webp`)
  const small = resolve(out, `${id}.small.webp`)
  if ((await newer(full, source)) && (await newer(small, source))) continue
  await sharp(source).webp(WEBP).toFile(full)
  await sharp(source)
    .resize({ width: SMALL, height: SMALL, fit: 'inside', withoutEnlargement: true })
    .webp(WEBP)
    .toFile(small)
  made++
}
console.log(`Made web copies for ${made} of ${Object.keys(visuals).length} demonstrations.`)
