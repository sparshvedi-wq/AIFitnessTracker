import { Asset } from 'expo-asset'
import { Directory, File, Paths } from 'expo-file-system'
import { unzipSync } from 'fflate'

export async function openOfflineWeb(moduleId: number) {
  const asset = Asset.fromModule(moduleId)
  if (!asset.hash || /^https?:/i.test(asset.uri)) throw new Error('The installed Tally bundle is incomplete.')
  const directory = new Directory(Paths.cache, 'tally-web-' + asset.hash)
  const index = new File(directory, 'index.html')
  const ready = new File(directory, '.ready')
  if (index.exists && ready.exists) return { url: index.uri, directory: directory.uri }

  const packed = await asset.downloadAsync()
  if (!packed.localUri) throw new Error('The installed Tally bundle could not be opened.')
  const entries = unzipSync(await new File(packed.localUri).bytes())
  if (!entries['index.html']) throw new Error('The installed Tally bundle is incomplete.')
  if (directory.exists) directory.delete()
  directory.create({ intermediates: true })
  const folders = new Set<string>()
  for (const [path, bytes] of Object.entries(entries)) {
    const parts = path.split('/')
    if (parts.some(part => !/^[\w.-]+$/.test(part) || part === '..' || part === '.')) throw new Error('Invalid Tally bundle filename.')
    const name = parts.pop()!
    const key = parts.join('/')
    const parent = key ? new Directory(directory, key) : directory
    if (key && !folders.has(key)) {
      parent.create({ intermediates: true, idempotent: true })
      folders.add(key)
    }
    const file = new File(parent, name)
    file.create()
    file.write(bytes)
  }
  ready.create()
  for (const file of Paths.cache.list()) {
    if (file instanceof Directory && file.name.startsWith('tally-web-') && file.uri !== directory.uri) {
      try { file.delete() } catch { /* Old static assets can be reclaimed later. */ }
    }
  }
  return { url: index.uri, directory: directory.uri }
}
