import { copyFile, mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildCharacterCatalog } from './character-library.mjs'

// node tools/import-character-library.mjs <source directory> [output directory]
const input = process.argv[2]
if (!input) throw new Error('请指定素材目录：node tools/import-character-library.mjs <素材目录>')
let source = path.resolve(input)
try { await stat(path.join(source, 'manifest.json')) } catch { source = path.join(source, 'collection') }
const destination = process.argv[3] ? path.resolve(process.argv[3]) : fileURLToPath(new URL('../frontend/public/characters/browndust2/', import.meta.url))
const manifest = JSON.parse((await readFile(path.join(source, 'manifest.json'), 'utf8')).replace(/^\uFEFF/, ''))
function localFile(relative) {
  if (typeof relative !== 'string' || path.isAbsolute(relative)) throw new Error(`无效素材路径：${relative}`)
  const absolute = path.resolve(source, relative)
  if (path.relative(source, absolute).startsWith('..')) throw new Error(`素材路径越界：${relative}`)
  return absolute
}
const { catalog, files } = buildCharacterCatalog(manifest)
let bytes = 0
for (const file of files) bytes += (await stat(localFile(file))).size
const pending = [...files]
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let relative; (relative = pending.pop()) !== undefined;) {
    const target = path.join(destination, relative)
    await mkdir(path.dirname(target), { recursive: true })
    const temporary = `${target}.${randomUUID()}.import-new`
    await copyFile(localFile(relative), temporary)
    await rename(temporary, target)
  }
}))
await writeFile(path.join(destination, 'catalog.json'), `${JSON.stringify(catalog, null, 2)}\n`, 'utf8')
console.log(`已导入 ${catalog.entries.length} 个普通立绘条目，${files.size} 个文件，${(bytes / 1024 / 1024).toFixed(1)} MiB → ${destination}`)
