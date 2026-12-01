import test from 'node:test'
import assert from 'node:assert/strict'
import { buildCharacterCatalog } from './character-library.mjs'

function model(file, animations = ['idle', 'motion']) {
  return { json: `assets/${file}.json`, atlas: `assets/${file}.atlas`, textures: [`assets/${file}.png`], version: '4.1.24', animations, skins: ['default'] }
}
function fixture() {
  return { characters: [{ id: 1, name: '角色', costumes: [{ name: '服装', modes: [
    { name: '立绘live 2d', model: 'portrait', animation: 'idle' },
    { name: '技能动画1 live 2d', model: 'skill', animation: 'loop', background: 'images/skill.png' }
  ] }] }], models: { portrait: model('char001001'), skill: model('cutscene_char001001', ['loop']) } }
}
test('ordinary portraits only; skill files and backgrounds are excluded', () => {
  const { catalog, files } = buildCharacterCatalog(fixture())
  assert.equal(catalog.version, 3)
  assert.equal(catalog.entries.length, 1)
  assert.equal(catalog.entries[0].animation, 'idle')
  assert.equal(catalog.entries[0].motion, 'motion')
  assert.ok(!catalog.entries[0].ordinary && !catalog.entries[0].background)
  assert.ok(![...files].some(file => file.includes('cutscene') || file.includes('images/')))
})
test('different ordinary models and costumes are independent entries', () => {
  const data = fixture()
  data.models.other = model('char001091')
  data.characters[0].costumes[0].modes.push({ name: '立绘live 2d', model: 'other', animation: 'idle' })
  data.characters[0].costumes.push({ name: '服装二', modes: [{ name: '立绘live 2d', model: 'portrait', animation: 'idle' }] })
  const { catalog } = buildCharacterCatalog(data)
  assert.equal(catalog.entries.length, 3)
  assert.equal(new Set(catalog.entries.map(entry => entry.id)).size, 3)
  assert.deepEqual(catalog.entries.map(entry => entry.variant), ['版本 1', '版本 2', ''])
})
test('skill-only costumes do not manufacture ordinary portraits', () => {
  const data = fixture()
  data.characters[0].costumes[0].modes.shift()
  assert.throws(() => buildCharacterCatalog(data), /没有可用普通立绘/)
})
test('invalid declared ordinary animation fails instead of selecting a skill', () => {
  const data = fixture()
  data.models.portrait.animations = ['loop']
  assert.throws(() => buildCharacterCatalog(data), /缺少指定动作/)
})
