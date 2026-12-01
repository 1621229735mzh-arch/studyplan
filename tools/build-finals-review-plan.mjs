import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const root = new URL('../', import.meta.url)
const source = readFileSync(new URL('docs/business/finals-review-plan-20261201.md', root), 'utf8')
const dayMap = new Map(), tasks = [], expected = new Map()
let date
for (const line of source.split(/\r?\n/)) {
  const heading = line.match(/^### 12 月 (\d+) 日 .* · (\d+) 分钟$/)
  if (heading) { date = `2026-12-${heading[1].padStart(2, '0')}`; dayMap.set(date, []); expected.set(date, Number(heading[2])) }
  const item = line.match(/^- \[ \] \*\*(微机原理|数据库|数据挖掘|计算机网络) · (.+?)（(\d+) 分钟）\*\*。(.+)$/)
  if (!item) continue
  assert(date)
  const key = `finals-${date.replaceAll('-', '')}-${dayMap.get(date).length + 1}`
  const description = item[4].replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replaceAll('`', '').trim()
  assert(description.length <= 1000)
  tasks.push({ key, subject: item[1], unit: '题', title: `${item[1]} · ${item[2]}`, goalKey: item[1], plannedAmount: null,
    activity: { mode: 'RECAP', description, flexibleMinutes: 0 } })
  dayMap.get(date).push({ taskKey: key, amount: null, estimatedMinutes: Number(item[3]) })
}
assert.equal(dayMap.size, 20)
for (const [day, items] of dayMap) assert.equal(items.reduce((n, item) => n + item.estimatedMinutes, 0), expected.get(day), day)
const total = [...dayMap.values()].flat().reduce((n, item) => n + item.estimatedMinutes, 0)
assert.equal(total, 2830)
const days = []
for (let current = new Date('2026-12-01T00:00:00Z'); current <= new Date('2027-01-03T00:00:00Z'); current.setUTCDate(current.getUTCDate() + 1)) {
  const day = current.toISOString().slice(0, 10)
  days.push({ date: day, items: dayMap.get(day) ?? [] })
}
const document = {
  schemaVersion: 3, planId: 'finals-four-courses-20261201', title: '四科期末复习 · 逐日计划', startDate: '2026-12-01', endDate: '2027-01-03',
  goals: ['微机原理', '数据库', '数据挖掘', '计算机网络'].map(subject => ({ key: subject, subject, title: `${subject}期末复习`,
    description: '按指定资料独立做题、核对与订正；不虚构首次学习量。完整题单与答案见主线顶部的期末计划入口。', startDate: '2026-12-01', endDate: '2027-01-03' })),
  months: [
    { month: '2026-12', title: '四科期末复习与闭卷自测', description: '12月1—25日完成固定任务，20个学习日共47小时10分钟。26—27日补进度，28日起机动；新课按实际课表插入，不预造排期。' },
    { month: '2027-01', title: '考前机动', description: '1月1—3日按实际考表与薄弱点选做；进度正常可休息，不创建固定任务。' }
  ],
  weeks: [
    ['2026-11-30', '第一周：基础与典型计算', '11小时25分钟；地址换算、基础SQL、预处理、CRC和滑动窗口。周六常规复习，周日休息或补一个漏做单元。'],
    ['2026-12-07', '第二周：扩展与分类', '12小时；存储器片选、子查询、分类和VLSM。周六机动，周日休息。'],
    ['2026-12-14', '第三周：接口、规范化与路由', '12小时50分钟；8259／8255／8253、闭包与分解、关联分析及IP路由。周六机动，周日休息。'],
    ['2026-12-21', '第四周：闭卷自测与订正', '10小时55分钟；周二至周五每天一科闭卷自测，按实际考表调整到考前至少两天。周末机动。'],
    ['2026-12-28', '第五周：考前机动', '12月28日至1月3日均为机动，只按实际缺口、新划范围或临近考试选做，服从真实考表。']
  ].map(([startDate, title, description]) => ({ startDate, title, description })), tasks, days
}
writeFileSync(new URL('docs/business/finals-review-plan-20261201.json', root), JSON.stringify(document, null, 2) + '\n')

const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const inline = text => escape(text).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\((#[^)]+)\)/g, '<a href="$2">$1</a>')
let inTable = false, inList = false
const html = []
for (const line of source.split(/\r?\n/)) {
  if (!line.startsWith('|') && inTable) { html.push('</tbody></table></div>'); inTable = false }
  const list = line.match(/^(?:- |\d+\. )(.+)$/)
  if (!list && inList) { html.push('</ul>'); inList = false }
  if (!line.trim()) continue
  if (line === '<details>' || line === '</details>') { html.push(line); continue }
  const summary = line.match(/^<summary>(.+)<\/summary>$/)
  if (summary) { html.push(`<summary>${inline(summary[1])}</summary>`); continue }
  const heading = line.match(/^(#{1,4}) (.+)$/)
  if (heading) { const level = heading[1].length; html.push(`<h${level} id="${escape(heading[2])}">${inline(heading[2])}</h${level}>`); continue }
  if (line.startsWith('|')) {
    if (/^\|[\s|:-]+\|$/.test(line)) continue
    const cells = line.split('|').slice(1, -1).map(cell => cell.trim())
    if (!inTable) { html.push('<div class="guide-table"><table><thead><tr>' + cells.map(c => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>'); inTable = true }
    else html.push('<tr>' + cells.map(c => `<td>${inline(c)}</td>`).join('') + '</tr>')
    continue
  }
  if (list) { if (!inList) { html.push('<ul>'); inList = true } html.push(`<li>${inline(list[1].replace(/^\[ \] /, ''))}</li>`); continue }
  html.push(`<p>${inline(line)}</p>`)
}
if (inTable) html.push('</tbody></table></div>')
if (inList) html.push('</ul>')
writeFileSync(new URL('frontend/src/features/plan/finalsGuide.generated.ts', root), '// Generated from the reviewed plan by tools/build-finals-review-plan.mjs.\nexport const importDocument = ' + JSON.stringify(JSON.stringify(document, null, 2)) + '\nexport default ' + JSON.stringify(html.join('\n')) + '\n')
console.log(JSON.stringify({ tasks: tasks.length, days: days.length, studyDays: dayMap.size, referenceMinutes: total }))
