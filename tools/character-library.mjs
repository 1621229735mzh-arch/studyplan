import { createHash } from 'node:crypto'

// Ordinary portrait models form one flat, equally weighted random pool.
export function buildCharacterCatalog(manifest) {
  const files = new Set()
  const entries = []
  for (const character of manifest.characters) {
    for (const costume of character.costumes) {
      const portraits = costume.modes.filter(mode => mode.name === '立绘live 2d')
      for (const [index, mode] of portraits.entries()) {
        const model = manifest.models[mode.model]
        if (!model) throw new Error(`缺少模型：${mode.model}`)
        const runtime = model.version.startsWith('4.1.') ? '4.1' : model.version.startsWith('4.2.') ? '4.2' : null
        if (!runtime) throw new Error(`不支持的 Spine 版本：${model.version}`)
        if (!model.animations.includes(mode.animation)) throw new Error(`缺少指定动作：${model.json} / ${mode.animation}`)
        for (const file of [model.json, model.atlas, ...model.textures]) files.add(file)
        const skin = model.skins?.includes(mode.skin) ? mode.skin : model.skins?.[0]
        const id = createHash('sha256').update(JSON.stringify([character.id, costume.name, index, model.json, mode.animation, skin])).digest('hex').slice(0, 20)
        entries.push({ id, character: character.name, costume: costume.name,
          variant: portraits.length > 1 ? `版本 ${index + 1}` : '',
          json: model.json, atlas: model.atlas, runtime, animation: mode.animation,
          motion: model.animations.includes('motion') && mode.animation !== 'motion' ? 'motion' : null,
          ...(skin ? { skin } : {}), premultipliedAlpha: model.premultipliedAlpha ?? true,
          ...(mode.viewport?.width > 0 && mode.viewport?.height > 0 ? { viewport: mode.viewport } : {}) })
      }
    }
  }
  if (!entries.length) throw new Error('没有可用普通立绘')
  for (const name of ['spine-player.js', 'spine-player.css', 'spine-player-4.2.js', 'spine-player-4.2.css']) files.add(`runtime/${name}`)
  return { catalog: { version: 3, entries }, files }
}
