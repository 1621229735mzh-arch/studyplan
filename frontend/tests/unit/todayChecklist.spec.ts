import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus, { ElButton, ElDatePicker, ElInputNumber, ElRadioGroup } from 'element-plus'
import { HttpApiError } from '@/api/http'
import TodayView from '@/features/today/views/TodayView.vue'
import LearningDurationInput from '@/features/learning/components/LearningDurationInput.vue'
import { readTimeDraft, saveTimeDraft } from '@/features/learning/api/timeDraft'
import type { TodayResponse } from '@/features/today/types'
const mocks = vi.hoisted(() => ({ fetch: vi.fn(), learning: vi.fn(), review: vi.fn(), problems: vi.fn(), confirmation: vi.fn(), cache: vi.fn(), online: { value: true }, snapshot: null as TodayResponse | null }))
vi.mock('@/features/learning/api/timeDraft', () => ({ readTimeDraft: vi.fn().mockResolvedValue(null), saveTimeDraft: vi.fn(), discardTimeDraft: vi.fn() }))
vi.mock('@/features/today/api', () => ({ fetchToday: mocks.fetch, saveLearningProgress: mocks.learning, saveCompletedProblemNumbers: mocks.problems, saveReviewProgress: mocks.review, saveDayConfirmation: mocks.confirmation }))
vi.mock('@/composables/useOnlineStatus', () => ({ useOnlineStatus: () => ({ online: mocks.online }) }))
vi.mock('@/stores/catalog', () => ({ useCatalogStore: () => ({ load: vi.fn(), subjectNameOf: () => '数学一' }) }))
vi.mock('@/stores/session', () => ({ useSessionStore: () => ({ username: 'test' }) }))
vi.mock('@/offline/useOfflineSnapshot', () => ({ useOfflineSnapshotStore: () => ({ save: mocks.cache, load: vi.fn(), today: mocks.snapshot, syncedAt: null }) }))
vi.mock('@/features/learning/components/RecordForm.vue', () => ({ default: { template: '<div />' } }))
function fixture(): TodayResponse {
 return {date: '2026-10-01', plannedTasks: [], records: [], reviewTasks: [], studyMinutes: 25, warnings: [],
  actualMinutes: 25, remainingMinutes: 90, missingEstimates: 0, missingDurations: 0,
  taskCounts: {completed: 0, inProgress: 1, remaining: 1},
  sections: [{name:'数学一', actualMinutes:25, remainingMinutes:70, missingEstimates:0, missingDurations:0, tasks:[{kind:'LEARNING', id:11, title:'高数第三讲', completionPercent:30, estimatedMinutes:100, remainingMinutes:70, revision:'rev1', version:null, actionable:true}]},
   {name:'408', actualMinutes:0, remainingMinutes:20, missingEstimates:0, missingDurations:0, tasks:[{kind:'REVIEW', id:21, title:'复习进程调度', completionPercent:0, estimatedMinutes:20, remainingMinutes:20, revision:null, version:3, actionable:true}]}] }
}
const wrappers: ReturnType<typeof mount>[] = []
async function page() {const wrapper=mount(TodayView,{global:{plugins:[ElementPlus], stubs:{teleport:true, ElDialog:{props:['modelValue'],template:'<div v-if="modelValue"><slot /><slot name="footer" /></div>'}}},attachTo:document.body});wrappers.push(wrapper);await flushPromises();return wrapper}
function button(wrapper: ReturnType<typeof mount>, text: string, index=0) {return wrapper.findAllComponents(ElButton).filter(b=>b.text()===text)[index]}
beforeEach(()=>{vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-10-01T12:00:00+08:00'));mocks.online=ref(true);mocks.snapshot=null;vi.clearAllMocks();mocks.fetch.mockResolvedValue(fixture());mocks.learning.mockResolvedValue({id:1});mocks.problems.mockResolvedValue([]);mocks.review.mockResolvedValue({id:2});mocks.cache.mockResolvedValue(undefined)})
afterEach(()=>{wrappers.splice(0).forEach(w=>w.unmount());document.body.innerHTML='';vi.useRealTimers()})
describe('人生任务面板', () => {
 it('每日练习与主线分栏，教材自选与复习仍留在主线，任务不重复', async () => {
  const data = fixture()
  const base = data.sections![0].tasks[0]
  data.sections![0].tasks.push({ ...base, id: 12, title: '自选下一段', completionPercent: 0,
   continuation: { streamId: 8, title: '高数教材', position: 2, referenceDate: data.date, carried: false, optional: true } })
  data.sections!.push({ ...data.sections![0], name: '英语一', tasks: [
   { ...base, id: 13, title: '背单词', completionPercent: 100, recordedAmount: 25, unitName: '词', activity: { mode: 'COUNT_STUDY', description: null, flexibleMinutes: 0 } },
   { ...base, id: 14, title: '单词复习', activity: { mode: 'COUNT_REVIEW', description: null, flexibleMinutes: 0 } }
  ] })
  data.sections![1].tasks.push({ ...base, id: 15, title: 'LeetCode', sequence: { mode: 'SELECT_BY_NUMBER', items: [], current: null, dayItem: null, revision: 'r', actionable: true } })
  mocks.fetch.mockResolvedValue(data)
  const w = await page()
  const main = w.get('#quest-main'), daily = w.get('#quest-daily'), side = w.get('#quest-side')
  expect(daily.isVisible()).toBe(true); expect(main.isVisible()).toBe(false); expect(side.isVisible()).toBe(false)
  const categories = w.get('[aria-label="任务分类"]')
  expect(categories.findAll('a')).toHaveLength(0)
  expect(categories.findAll('button').map(b => b.attributes('aria-controls'))).toEqual(['quest-main', 'quest-daily', 'quest-side'])
  expect(categories.get('[aria-controls="quest-daily"]').attributes('aria-pressed')).toBe('true')
  expect(main.text()).toContain('高数第三讲'); expect(main.text()).toContain('复习进程调度')
  expect(main.text()).toContain('高数教材'); expect(main.text()).not.toContain('背单词')
  expect(daily.text()).toContain('背单词'); expect(daily.text()).toContain('单词复习'); expect(daily.text()).toContain('LeetCode')
  expect(daily.find('.completed').exists()).toBe(false)
  expect(daily.findAll('.task-row')).toHaveLength(3)
  expect(side.find('.task-row').exists()).toBe(false); expect(side.text()).toContain('今天暂无支线安排')
  await categories.get('[aria-controls="quest-main"]').trigger('click')
  expect(main.isVisible()).toBe(true); expect(daily.isVisible()).toBe(false); expect(side.isVisible()).toBe(false)
  expect(categories.get('[aria-controls="quest-main"]').attributes('aria-pressed')).toBe('true')
  await button(w, '继续学习下一段').trigger('click'); await flushPromises()
  expect(main.text()).toContain('自选下一段'); expect(side.text()).not.toContain('自选下一段')
  await categories.get('[aria-controls="quest-side"]').trigger('click')
  expect(side.isVisible()).toBe(true); expect(main.isVisible()).toBe(false); expect(daily.isVisible()).toBe(false)
  await categories.get('[aria-controls="quest-main"]').trigger('click')
  expect(main.text()).toContain('自选下一段'); expect(main.isVisible()).toBe(true)
  expect(mocks.fetch).toHaveBeenCalledTimes(1)
  expect(mocks.learning).not.toHaveBeenCalled(); expect(mocks.review).not.toHaveBeenCalled()
 })
 it('未知科目和已完成任务保留，空清单不伪造支线或进度', async () => {
  const data = fixture(); data.sections![0].name = '其他方向'; data.sections![0].tasks[0].completionPercent = 100
  mocks.fetch.mockResolvedValue(data)
  const w = await page()
  expect(w.get('#quest-main').text()).toContain('其他方向'); expect(w.get('#quest-main .completed').text()).toContain('高数第三讲')
  expect(w.get('#quest-daily').text()).toContain('今天暂无每日任务')
  expect(w.get('#quest-side').findAll('.task-row')).toHaveLength(0)
  expect(w.get('#quest-side').find('.quest-heading__jump').exists()).toBe(false)
 })
 it('点主线或支线文字只定位本类优先级一，每日没有优先级', async () => {
  const data = fixture()
  const [math, other] = data.sections!
  const base = math.tasks[0]
  math.tasks.push(
   { ...base, id: 30, quest: 'SIDE', title: '当天支线' },
   { ...base, id: 31, quest: 'DAILY', title: '每日任务样例' }
  )
  other.tasks.push({ ...base, id: 32, quest: 'SIDE', title: '待接续的支线',
   continuation: { streamId: 4, title: '旧资料', position: 1, referenceDate: '2026-09-28', carried: true } })
  mocks.fetch.mockResolvedValue(data)
  const w = await page()
  expect(w.get('#quest-daily').find('.quest-heading__jump').exists()).toBe(false)
  expect(w.get('#quest-daily').find('.task-priority').exists()).toBe(false)

  for (const [quest, taskId, title] of [['main', 11, '主线任务'], ['side', 32, '支线任务']] as const) {
   await w.get(`.quest-navigation [aria-controls="quest-${quest}"]`).trigger('click')
   const card = w.get(`#quest-${quest} #today-task-learning-${taskId}`)
   const scroll = vi.fn()
   Object.defineProperty(card.element, 'scrollIntoView', { value: scroll })
   const jump = w.get(`#quest-title-${quest} .quest-heading__jump`)
   expect(jump.text()).toBe(title)
   expect(jump.attributes('aria-controls')).toBe(card.attributes('id'))
   expect(card.get('.task-priority strong').text()).toBe('优先级 1')
   await jump.trigger('click')
   expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ block: 'start' }))
   expect(document.activeElement).toBe(card.element)
  }

  expect(w.get('#today-task-learning-30 .task-priority strong').text()).toBe('优先级 2')
  expect(mocks.fetch).toHaveBeenCalledTimes(1)
  expect(mocks.learning).not.toHaveBeenCalled()
  expect(mocks.review).not.toHaveBeenCalled()
 })
})

describe('教材按页码记录',()=>{
 function pageFixture() {
  const data=fixture();const task=data.sections![0].tasks[0]
  task.continuation={streamId:1,title:'高数主教材',position:1,referenceDate:data.date,carried:false,pageRange:{startPage:25,endPage:28}}
  task.activity={mode:'CONTINUED_STUDY',description:'阅读印刷25—28页',flexibleMinutes:0}
  return data
 }
 it('剩余默认填印刷页码，页码和用时一起提交，失败重试保留输入，改变页码换令牌',async()=>{
  mocks.fetch.mockResolvedValue(pageFixture());const w=await page()
  await button(w,'剩余').trigger('click');await flushPromises()
  const input=w.findAllComponents(ElInputNumber).find(c=>c.find('[aria-label="已学完到第几页"]').exists())!
  expect(input.exists()).toBe(true);expect(input.props('modelValue')).toBeUndefined()
  expect(w.text()).toContain('印刷第 25—28 页')
  expect(w.find('[aria-label="累计已完成百分比"]').exists()).toBe(false)
  await button(w,'保存').trigger('click');await flushPromises();expect(mocks.learning).not.toHaveBeenCalled()
  await button(w, '手填分钟').trigger('click');input.vm.$emit('update:modelValue',27);w.findComponent(LearningDurationInput).vm.$emit('update:modelValue',45);await flushPromises()
  mocks.learning.mockRejectedValueOnce(new Error('保存失败'));await button(w,'保存').trigger('click');await flushPromises()
  const first=mocks.learning.mock.calls[0][2]
  expect(first).toMatchObject({completedPage:27,completionPercent:null,durationMinutes:45,date:'2026-10-01'})
  expect(input.props('modelValue')).toBe(27)
  mocks.learning.mockRejectedValueOnce(new Error('保存失败'));await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.learning.mock.calls[1][2].clientToken).toBe(first.clientToken)
  input.vm.$emit('update:modelValue',28);await flushPromises();await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.learning.mock.calls[2][2].clientToken).not.toBe(first.clientToken)
  expect(mocks.learning.mock.calls[2][2].completedPage).toBe(28)
 })
 it('可切换百分比表达页内进度，完成按钮仍表示整段完成，不向复习发送页码',async()=>{
  const data=pageFixture();data.sections![0].tasks[0].completionPercent=33.33
  mocks.fetch.mockResolvedValue(data);const w=await page()
  await button(w,'剩余').trigger('click');await flushPromises()
  w.findComponent(ElRadioGroup).vm.$emit('update:modelValue','percent');await flushPromises()
  const field=w.findAllComponents(ElInputNumber).find(c=>c.find('[aria-label="累计已完成百分比"]').exists())!
  expect(field.props('modelValue')).toBe(33.33)
  field.vm.$emit('update:modelValue',55);await flushPromises();await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.learning.mock.calls[0][2]).toMatchObject({completionPercent:55})
  expect(mocks.learning.mock.calls[0][2].completedPage).toBeUndefined()
  await button(w,'完成').trigger('click');await flushPromises()
  expect(w.find('[aria-label="已学完到第几页"]').exists()).toBe(false)
  await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.learning.mock.calls[1][2]).toMatchObject({completionPercent:100})
  await button(w,'剩余',1).trigger('click');await flushPromises()
  expect(w.find('[aria-label="已学完到第几页"]').exists()).toBe(false)
 })
 it('未填页码不能提交，旧快照或混合任务无页码范围时沿用百分比',async()=>{
  mocks.fetch.mockResolvedValue(pageFixture());const w=await page()
  await button(w,'剩余').trigger('click');await flushPromises()
  await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.learning).not.toHaveBeenCalled()
  await button(w,'取消').trigger('click');await flushPromises()
  mocks.fetch.mockResolvedValue(fixture());await button(w,'刷新').trigger('click');await flushPromises()
  await button(w,'剩余').trigger('click');await flushPromises()
  expect(w.find('[aria-label="累计已完成百分比"]').exists()).toBe(true)
 })
})

describe('今日清单操作',()=>{
 it('页面保持打开时九点自动刷新，且不会在截止瞬间用旧清单提交',async()=>{
  vi.useRealTimers()
  vi.useFakeTimers({toFake:['Date','setInterval','clearInterval']})
  vi.setSystemTime(new Date('2026-10-02T08:59:59+08:00'))
  const w=await page()
  await vi.advanceTimersByTimeAsync(1000);await flushPromises()
  expect(mocks.fetch).toHaveBeenLastCalledWith('2026-10-02')
  vi.setSystemTime(new Date('2026-10-03T09:00:00+08:00'))
  await button(w,'完成').trigger('click');await flushPromises()
  expect(mocks.fetch).toHaveBeenLastCalledWith('2026-10-03')
  expect(mocks.learning).not.toHaveBeenCalled()
 })
 it('凌晨六点提交仍归前一天，九点回到页面后自动切换',async()=>{
  vi.setSystemTime(new Date('2026-10-02T06:00:00+08:00'))
  const w=await page()
  expect(mocks.fetch).toHaveBeenLastCalledWith('2026-10-01')
  await button(w,'完成').trigger('click');await flushPromises()
  await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.learning.mock.calls[0][2].date).toBe('2026-10-01')
  vi.setSystemTime(new Date('2026-10-02T09:00:00+08:00'))
  window.dispatchEvent(new Event('focus'));await flushPromises()
  expect(mocks.fetch).toHaveBeenLastCalledWith('2026-10-02')
 })
 it('九点切换保留正在填写的原日期，手动查看历史日期也不跳走',async()=>{
  vi.setSystemTime(new Date('2026-10-02T08:59:59+08:00'))
  const w=await page();await button(w,'完成').trigger('click');await flushPromises()
  vi.setSystemTime(new Date('2026-10-02T09:00:00+08:00'))
  window.dispatchEvent(new Event('focus'));await flushPromises()
  expect(mocks.fetch).toHaveBeenLastCalledWith('2026-10-01')
  await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.learning.mock.calls[0][2].date).toBe('2026-10-01')
  w.findComponent(ElDatePicker).vm.$emit('update:modelValue','2026-09-29');await flushPromises()
  vi.setSystemTime(new Date('2026-10-03T09:00:00+08:00'))
  window.dispatchEvent(new Event('focus'));await flushPromises()
  expect(mocks.fetch).toHaveBeenLastCalledWith('2026-09-29')
 })
 it('补记快捷入口展开原表单，不直接生成学习记录',async()=>{
  const w=await page();await button(w,'补记学习').trigger('click');await flushPromises()
  expect((w.get('.extra-record').element as HTMLDetailsElement).open).toBe(true)
  expect(mocks.learning).not.toHaveBeenCalled();expect(mocks.review).not.toHaveBeenCalled()
 })
 it('进度条沿用服务端比例，实际数量任务不生成百分比进度条',async()=>{
  const w=await page();expect(w.get('[role="progressbar"]').attributes('aria-valuenow')).toBe('30')
  const data=fixture();Object.assign(data.sections![0].tasks[0],{completionPercent:100,recordedAmount:23,unitName:'词',activity:{mode:'COUNT_STUDY',description:'实际新词数量',flexibleMinutes:null}})
  mocks.fetch.mockResolvedValue(data);await button(w,'刷新').trigger('click');await flushPromises()
  expect(w.find('[role="progressbar"]').exists()).toBe(false);expect(w.text()).toContain('23 词')
 })
 it('顶部依次展示服务端完成、进行中和未开始项数，不显示时间',async()=>{
  const data=fixture();data.taskCounts={completed:2,inProgress:3,remaining:4};data.missingEstimates=2;data.missingDurations=1;mocks.fetch.mockResolvedValue(data)
  const w=await page();const summary=w.get('[aria-label="今日任务概览"]')
  expect(summary.findAll('.summary-metric').map(m=>m.text())).toEqual(['DONE已完成II','ACTIVE进行中III','LEFT还剩IV'])
  expect(summary.findAll('.summary-metric').map(m=>m.attributes('aria-label'))).toEqual(['已完成 2 项','进行中 3 项','还剩 4 项'])
  expect(summary.text()).not.toMatch(/分钟|小时|至少|未填/)
  expect(w.text()).toContain('数学一');expect(w.text()).toContain('复习进程调度');expect(w.text()).not.toContain('每日学习预算')
 })
 it('无任务和全部完成时正确显示零项',async()=>{
  const data=fixture();data.sections=[];data.taskCounts={completed:0,inProgress:0,remaining:0};mocks.fetch.mockResolvedValue(data)
  const w=await page();expect(w.get('.today-summary').findAll('strong').map(m=>m.text())).toEqual(['0','0','0'])
  mocks.fetch.mockResolvedValue({...fixture(),taskCounts:{completed:2,inProgress:0,remaining:0}})
  await button(w,'刷新').trigger('click');await flushPromises()
  expect(w.get('.today-summary').findAll('strong').map(m=>m.text())).toEqual(['II','0','0'])
 })
 it('旧离线快照缺少项数时提示联网刷新，继续只读展示原清单',async()=>{
  const data=fixture();delete data.taskCounts;mocks.online.value=false;mocks.snapshot=data
  const w=await page();expect(w.find('.today-summary').exists()).toBe(false)
  expect(w.text()).toContain('当前数据尚无任务项数统计，请联网刷新今日清单。')
  expect(button(w,'完成').attributes('disabled')).toBeDefined()
 })
 it('剩余无需用时提交累计比例，失败保留输入及重试令牌',async()=>{
  const w=await page();await button(w,'剩余').trigger('click');await flushPromises();
  const fields=w.findAllComponents(ElInputNumber);fields[0].vm.$emit('update:modelValue',50);await flushPromises();
  mocks.learning.mockRejectedValueOnce(new HttpApiError({code:'FAILED',message:'保存失败',status:500}));await button(w,'保存').trigger('click');await flushPromises();
  expect(w.text()).toContain('保存失败');expect(fields[0].props('modelValue')).toBe(50);
  const first=mocks.learning.mock.calls[0];expect(first.slice(0,2)).toEqual([11,'rev1']);expect(first[2]).toMatchObject({date:'2026-10-01',completionPercent:50,durationMinutes:null});
  await button(w,'保存').trigger('click');await flushPromises();expect(mocks.learning.mock.calls[1][2].clientToken).toEqual(first[2].clientToken);expect(mocks.fetch).toHaveBeenCalledTimes(2);
 })
 it('数学完成按钮可留空用时保存',async()=>{const w=await page();await button(w,'完成').trigger('click');await flushPromises();expect(w.findAll('input[type="datetime-local"]')).toHaveLength(2);await button(w,'保存').trigger('click');await flushPromises();expect(mocks.learning.mock.calls[0][2]).toMatchObject({completionPercent:100,durationMinutes:null})})
 it('复习完成必须反馈掌握情况',async()=>{const w=await page();await button(w,'完成',1).trigger('click');await flushPromises();await flushPromises();await button(w,'保存').trigger('click');await flushPromises();expect(mocks.review).not.toHaveBeenCalled();expect(w.text()).toContain('请选择本次复习的掌握情况')})
 it('离线快照可查看任务项数但不能提交任务',async()=>{mocks.online.value=false;mocks.snapshot=fixture();const w=await page();expect(w.text()).toContain('只读快照');expect(w.get('.today-summary').findAll('strong').map(m=>m.text())).toEqual(['0','I','I']);expect(button(w,'完成').attributes('disabled')).toBeDefined();expect(button(w,'剩余').attributes('disabled')).toBeDefined();expect(mocks.fetch).not.toHaveBeenCalled();expect(mocks.learning).not.toHaveBeenCalled()})
 it('部分复习无需用时提交进度，不要求掌握反馈',async()=>{const w=await page();await button(w,'剩余',1).trigger('click');await flushPromises();const fields=w.findAllComponents(ElInputNumber);fields[0].vm.$emit('update:modelValue',30);await flushPromises();await button(w,'保存').trigger('click');await flushPromises();expect(mocks.review.mock.calls[0].slice(0,3)).toEqual([21,3,null]);expect(mocks.review.mock.calls[0][3]).toMatchObject({completionPercent:30,durationMinutes:null})})
 it('读到旧快照时不臆造新总计',async()=>{const old=fixture();delete old.sections;delete old.actualMinutes;mocks.fetch.mockResolvedValue(old);const w=await page();expect(w.text()).toContain('旧版快照');expect(button(w,'完成')).toBeUndefined()})
})


describe('有序题目执行', () => {
 it('批量完成题号支持分隔符和去重，失败保留输入与令牌', async () => {
  const data=fixture()
  Object.assign(data.sections![0].tasks[0],{title:'LeetCode',completionPercent:0,sequence:{mode:'SELECT_BY_NUMBER',items:[],current:null,dayItem:null,revision:'',actionable:true}})
  mocks.fetch.mockResolvedValue(data)
  const w=await page()
  expect(w.text()).toContain('每天不限题数');expect(w.text()).not.toContain('题目清单已全部完成')
  await button(w,'填写完成题号').trigger('click');await flushPromises()
  await button(w,'保存').trigger('click');await flushPromises();expect(mocks.problems).not.toHaveBeenCalled()
  const input=w.get('textarea[aria-label="LeetCode完成题号"]')
  await input.setValue('31、32，49\n128 283;31')
  mocks.problems.mockRejectedValueOnce(new Error('保存失败'))
  await button(w,'保存').trigger('click');await flushPromises()
  expect((input.element as HTMLTextAreaElement).value).toBe('31、32，49\n128 283;31')
  const first=mocks.problems.mock.calls[0]
  expect(first.slice(0,4)).toEqual([11,'2026-10-01',[31,32,49,128,283],'rev1'])
  await button(w,'保存').trigger('click');await flushPromises();expect(mocks.problems.mock.calls[1][4]).toBe(first[4])
  expect(mocks.learning).not.toHaveBeenCalled()
 })
 it('完成后仍直接显示追加入口，打开时不回填已完成题号，九点后保存原日期',async()=>{
  const data=fixture()
  Object.assign(data.sections![0].tasks[0],{title:'LeetCode',completionPercent:100,recordedAmount:5,sequence:{mode:'SELECT_BY_NUMBER',items:[],current:null,dayItem:{id:31,key:'31',title:'LeetCode 31',url:'https://leetcode.cn/',completed:true},revision:'',actionable:true}})
  mocks.fetch.mockResolvedValue(data)
  vi.setSystemTime(new Date('2026-10-02T08:59:59+08:00'))
  const w=await page()
  expect(w.text()).toContain('今日已完成 5 题');expect(w.find('.completed').exists()).toBe(false)
  await button(w,'继续填写').trigger('click');await flushPromises()
  const input=w.get('textarea[aria-label="LeetCode完成题号"]')
  expect((input.element as HTMLTextAreaElement).value).toBe('')
  await input.setValue('3000 3001')
  vi.setSystemTime(new Date('2026-10-02T09:00:00+08:00'));window.dispatchEvent(new Event('focus'))
  await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.problems.mock.calls[0].slice(0,3)).toEqual([11,'2026-10-01',[3000,3001]])
 })
 it('无效题号不提交，重复题业务错误保留，离线禁写',async()=>{
  const data=fixture()
  Object.assign(data.sections![0].tasks[0],{completionPercent:0,sequence:{mode:'SELECT_BY_NUMBER',items:[],current:null,dayItem:null,revision:'',actionable:true}})
  mocks.fetch.mockResolvedValue(data)
  const w=await page();await button(w,'填写完成题号').trigger('click');await flushPromises()
  const input=w.get('textarea[aria-label="LeetCode完成题号"]')
  for (const invalid of ['31 abc','-1','1.5','0','2147483648','31/32']) {
   await input.setValue(invalid);await button(w,'保存').trigger('click');await flushPromises()
  }
  expect(mocks.problems).not.toHaveBeenCalled()
  await input.setValue('31')
  mocks.problems.mockRejectedValueOnce(new HttpApiError({message:'该题已有完成记录',status:409,code:'SEQUENCE_ALREADY_COMPLETED'}))
  await button(w,'保存').trigger('click');await flushPromises()
  expect(w.text()).toContain('该题已有完成记录')
  mocks.online.value=false
  mocks.snapshot=data
  const offline=await page()
  expect(button(offline,'填写完成题号').attributes('disabled')).toBeDefined()
  await button(offline,'填写完成题号').trigger('click');await flushPromises()
  expect(offline.find('textarea').exists()).toBe(false)
  expect(mocks.problems).toHaveBeenCalledTimes(1)
 })
 it('尝试无需用时，提交零完成比例并保留当前题链接', async () => {
  const data = fixture()
  data.sections![0].name = '408'
  const item = { id: 31, key: '31', title: 'LeetCode 31 · Next Permutation', url: 'https://leetcode.cn/problems/next-permutation/', completed: false }
  Object.assign(data.sections![0].tasks[0], { completionPercent: 0, sequence: { items: [], current: item, dayItem: item, revision: '', actionable: true } })
  mocks.fetch.mockResolvedValue(data)
  const w = await page()
  expect(w.get('a[href="https://leetcode.cn/problems/next-permutation/"]').text()).toContain('LeetCode 31')
  await button(w, '记尝试').trigger('click'); await flushPromises()
  expect(w.text()).toContain('记录本次尝试，题目继续保留')
  expect(w.findAllComponents(ElInputNumber)).toHaveLength(0)
   await flushPromises()
  await button(w, '保存').trigger('click'); await flushPromises()
  expect(mocks.learning.mock.calls[0][2]).toMatchObject({ completionPercent: 0, durationMinutes:null })
 })
})

describe('时间型学习与复盘', () => {
 it('结束本次无需用时据实提交题量，不以预算自动生成题量', async () => {
  const data=fixture(); Object.assign(data.sections![0].tasks[0],{completionPercent:0,unitName:'题',activity:{mode:'TIMED_STUDY',description:'基础练习',flexibleMinutes:30}})
  mocks.fetch.mockResolvedValue(data); const w=await page(); await button(w,'结束本次').trigger('click'); await flushPromises()
  expect(w.text()).toContain('不表示整讲或整章已经学完'); expect(w.text()).not.toContain('累计已完成 (%)')
  const fields=w.findAllComponents(ElInputNumber); expect(fields).toHaveLength(1)
  fields[0].vm.$emit('update:modelValue',4);  await flushPromises()
  await button(w,'保存').trigger('click'); await flushPromises()
  expect(mocks.learning.mock.calls[0][2]).toMatchObject({completionPercent:100,durationMinutes:null,actualAmount:4})
 })
 it('复盘无需用时，继续记录不增加首次完成量', async () => {
  const data=fixture(); Object.assign(data.sections![0].tasks[0],{completionPercent:0,unitName:'题',activity:{mode:'RECAP',description:'重做代表题',flexibleMinutes:0}})
  mocks.fetch.mockResolvedValue(data); const w=await page(); await button(w,'记一笔').trigger('click'); await flushPromises()
  expect(w.text()).toContain('复做与订正不增加首次完成量'); expect(w.findAllComponents(ElInputNumber)).toHaveLength(0)
   await flushPromises(); await button(w,'保存').trigger('click'); await flushPromises()
  expect(mocks.learning.mock.calls[0][2]).toMatchObject({completionPercent:0,durationMinutes:null,actualAmount:null})
 })
 it.each([['微机原理', 'TIMED_STUDY'], ['数据库', 'RECAP'], ['数据挖掘', 'TIMED_STUDY'], ['计算机网络', 'RECAP']] as const)(
  '%s 的 %s 有完成、剩余和预计剩余，单记用时不增加完成量', async (subject, mode) => {
   const data = fixture()
   data.sections![0].name = subject
   Object.assign(data.sections![0].tasks[0], {
    completionPercent: 0, estimatedMinutes: 70, remainingMinutes: 70,
    title: '期末复习内容', unitName: '题', activity: { mode, description: null, flexibleMinutes: 0 },
    academicCarry: { referenceDate: '2026-09-30', lastNote: '做到第 3 小问', started: true }
   })
   const partial = structuredClone(data)
   partial.sections![0].tasks[0].remainingMinutes = 47
   const completed = structuredClone(data)
   Object.assign(completed.sections![0].tasks[0], { completionPercent: 100, remainingMinutes: 0 })
   mocks.fetch.mockResolvedValueOnce(data).mockResolvedValueOnce(partial).mockResolvedValueOnce(completed)
   const w = await page()
   expect(w.get('#today-task-learning-11 .task-priority').text()).toContain('原定 2026-09-30')
   expect(w.get('#today-task-learning-11').text()).toContain('做到第 3 小问')
   expect(w.get('.task-estimate').text()).toBe('预计剩余 1 小时 10 分钟')
   await button(w, '剩余').trigger('click'); await flushPromises()
   expect(w.text()).toContain('保存后可继续本项')
   expect(w.findAll('input[type="datetime-local"]')).toHaveLength(2)
   await button(w, '手填分钟').trigger('click')
   w.findComponent(LearningDurationInput).vm.$emit('update:modelValue', 23); await flushPromises()
   await button(w, '保存').trigger('click'); await flushPromises()
   expect(mocks.learning.mock.calls[0][2]).toMatchObject({ date: data.date, completionPercent: 0, durationMinutes: 23, actualAmount: null, note: null })
   expect(w.get('.task-estimate').text()).toBe('预计剩余 47 分钟')
   await button(w, '完成').trigger('click'); await flushPromises()
   expect(w.text()).toContain('完成卡片所列的学习范围后再保存')
   expect(w.findComponent(LearningDurationInput).props('modelValue')).toBeNull()
   await button(w, '保存').trigger('click'); await flushPromises()
   expect(mocks.learning.mock.calls[1][2]).toMatchObject({ completionPercent: 100, durationMinutes: null, actualAmount: null })
   expect(w.find('.task-estimate').exists()).toBe(false)
  }
 )
})

describe('每日完成确认',()=>{
 function checkFixture(completed=false) {
  const data=fixture();Object.assign(data.sections![0].tasks[0],{title:'每日单词复习',completionPercent:completed?100:0,estimatedMinutes:null,remainingMinutes:completed?0:null,activity:{mode:'CHECK_ONLY',description:'复习已学单词',flexibleMinutes:0}});return data
 }
 it('确认无需输入数量或时长，失败重试保留令牌',async()=>{
  mocks.fetch.mockResolvedValue(checkFixture());mocks.confirmation.mockRejectedValueOnce(new Error('暂时失败')).mockResolvedValue({});
  const w=await page();expect(w.text()).toContain('无需数量或时长');expect(w.text()).not.toContain('基本  分钟');
  await button(w,'确认完成').trigger('click');await flushPromises();
  expect(w.findAllComponents(ElInputNumber)).toHaveLength(0);expect(mocks.learning).not.toHaveBeenCalled();
  const call=mocks.confirmation.mock.calls[0];expect(call.slice(0,4)).toEqual([11,'2026-10-01',true,'rev1']);
  await button(w,'确认完成').trigger('click');await flushPromises();expect(mocks.confirmation.mock.calls[1][4]).toBe(call[4]);
 })
 it('已完成可取消，仍不打开记录用时弹窗',async()=>{
  mocks.fetch.mockResolvedValue(checkFixture(true));mocks.confirmation.mockResolvedValue({});const w=await page();
  await button(w,'取消完成').trigger('click');await flushPromises();expect(mocks.confirmation.mock.calls[0].slice(0,4)).toEqual([11,'2026-10-01',false,'rev1']);
  expect(w.findAllComponents(ElInputNumber)).toHaveLength(0);expect(mocks.review).not.toHaveBeenCalled();
 })
 it('离线完成确认只读',async()=>{
  mocks.online.value=false;mocks.snapshot=checkFixture();const w=await page();expect(button(w,'确认完成').attributes('disabled')).toBeDefined();expect(mocks.confirmation).not.toHaveBeenCalled();
 })
})

describe('按书接续学习',()=>{
 it('开始时间单独保存，重进任务后跨午夜计算用时并随记录提交', async () => {
  const w = await page()
  const startedAt = '2026-10-01T23:45'
  const draft = { startedAt, revision: 'saved-start' }
  vi.mocked(saveTimeDraft).mockRejectedValueOnce(new Error('暂时断线')).mockResolvedValueOnce(draft)
  await button(w, '剩余').trigger('click'); await flushPromises()
  await w.findAll('input[type="datetime-local"]')[0].setValue(startedAt)
  await flushPromises()
  expect(w.text()).not.toContain('开始时间已保存')
  await button(w, '重试保存').trigger('click'); await flushPromises()
  expect(saveTimeDraft).toHaveBeenCalledWith('task-11', startedAt, null)
  expect(w.text()).toContain('开始时间已保存，可以退出')
  await button(w, '保存').trigger('click')
  expect(mocks.learning).not.toHaveBeenCalled()
  await button(w, '取消').trigger('click')
  vi.mocked(readTimeDraft).mockResolvedValueOnce(draft)
  await button(w, '完成').trigger('click'); await flushPromises()
  const [start, end] = w.findAll<HTMLInputElement>('input[type="datetime-local"]')
  expect(start.element.value).toBe(startedAt)
  await end.setValue('2026-10-01T00:20')
  await button(w, '保存').trigger('click')
  expect(mocks.learning).not.toHaveBeenCalled()
  await end.setValue('2026-10-02T00:20')
  expect(w.text()).toContain('本次用时 35 分钟')
  await button(w, '保存').trigger('click'); await flushPromises()
  expect(mocks.learning.mock.calls[0][2]).toMatchObject({ durationMinutes: 35,
    timeRange: { revision: draft.revision, endedAt: '2026-10-02T00:20' } })
 })
 it('数学本次用时随进度保存，失败保留，改用时换令牌，下一次不沿用',async()=>{
  mocks.fetch.mockResolvedValue(continuedFixture());const w=await page()
  await button(w,'剩余',0).trigger('click');await flushPromises()
  w.findAllComponents(ElInputNumber)[0].vm.$emit('update:modelValue',70)
  await button(w, '手填分钟').trigger('click')
  w.findComponent(LearningDurationInput).vm.$emit('update:modelValue',45);await flushPromises()
  mocks.learning.mockRejectedValueOnce(new Error('保存失败'))
  await button(w,'保存').trigger('click');await flushPromises()
  const first=mocks.learning.mock.calls[0][2]
  expect(first).toMatchObject({completionPercent:70,durationMinutes:45})
  expect(w.findComponent(LearningDurationInput).props('modelValue')).toBe(45)
  mocks.learning.mockRejectedValueOnce(new Error('保存失败'))
  await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.learning.mock.calls[1][2].clientToken).toBe(first.clientToken)
  w.findComponent(LearningDurationInput).vm.$emit('update:modelValue',50);await flushPromises()
  await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.learning.mock.calls[2][2]).toMatchObject({durationMinutes:50})
  expect(mocks.learning.mock.calls[2][2].clientToken).not.toBe(first.clientToken)
  await button(w,'完成',1).trigger('click');await flushPromises()
  expect(w.findComponent(LearningDurationInput).props('modelValue')).toBeNull()
 })
 it('用时为零不保存，清空后仍可提交；只记用时可保持原进度',async()=>{
  mocks.fetch.mockResolvedValue(continuedFixture());const w=await page()
  await button(w,'剩余',0).trigger('click');await flushPromises()
  await button(w, '手填分钟').trigger('click')
  w.findComponent(LearningDurationInput).vm.$emit('update:modelValue',0);await flushPromises()
  await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.learning).not.toHaveBeenCalled();expect(w.text()).toContain('正整数分钟')
  w.findComponent(LearningDurationInput).vm.$emit('update:modelValue',25);await flushPromises()
  await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.learning.mock.calls[0][2]).toMatchObject({completionPercent:40,durationMinutes:25})
  await button(w,'完成',1).trigger('click');await flushPromises()
  await button(w, '手填分钟').trigger('click')
  w.findComponent(LearningDurationInput).vm.$emit('update:modelValue',20);await flushPromises()
  w.findComponent(LearningDurationInput).vm.$emit('update:modelValue',null);await flushPromises()
  await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.learning.mock.calls[1][2]).toMatchObject({completionPercent:100,durationMinutes:null})
 })
 it('其他科目即使标题含数学，也不出现用时入口；数学复习保持原方式',async()=>{
  const data=fixture();data.sections![0].name='408'
  data.sections![0].tasks[0].title='数学建模相关算法';data.sections![1].name='数学一'
  mocks.fetch.mockResolvedValue(data);const w=await page()
  await button(w,'完成',0).trigger('click');await flushPromises()
  expect(w.findComponent(LearningDurationInput).exists()).toBe(false)
  await button(w,'取消').trigger('click');await flushPromises()
  await button(w,'完成',1).trigger('click');await flushPromises()
  expect(w.findComponent(LearningDurationInput).exists()).toBe(false)
 })
 it('轮换日保留此前未完成项并明确提示，后续自选不遮住旧内容',async()=>{
  const data=fixture();data.taskCounts={completed:0,inProgress:1,remaining:0}
  const base={kind:'LEARNING' as const,estimatedMinutes:60,remainingMinutes:36,version:null,actionable:true,
   activity:{mode:'CONTINUED_STUDY' as const,description:'昨天未完成的教材内容',flexibleMinutes:0}}
  data.sections![0].tasks=[{...base,id:71,title:'线代当前内容',completionPercent:40,revision:'carry1',
   continuation:{streamId:7,title:'线代教材',position:1,referenceDate:'2026-10-01',carried:true,optional:false,referenceDay:false}},
   {...base,id:72,title:'线代后续内容',completionPercent:0,revision:'carry2',
   continuation:{streamId:7,title:'线代教材',position:2,referenceDate:'2026-10-10',carried:false,optional:true,referenceDay:false}}]
  mocks.fetch.mockResolvedValue(data);const w=await page()
  expect(w.get('.carry-note').text()).toContain('此前内容未完成，今天继续接续')
  expect(w.findAll('.book-content')).toHaveLength(1)
  expect(w.get('.book-content').text()).toContain('昨天未完成的教材内容')
  expect(w.get('.book-content').text()).toContain('已完成 40%')
  expect(w.text()).not.toContain('本书当天内容已完成')
  expect(w.text()).not.toContain('今天未安排本书，可按需要自选学习。')
  expect(w.get('.today-summary').findAll('strong').map(m=>m.text())).toEqual(['0','I','0'])
  expect(mocks.learning).not.toHaveBeenCalled()
 })
 it('轮换未安排的书籍只作为自选入口，展开不写记录或改变服务端任务数',async()=>{
  const data=fixture();data.taskCounts={completed:0,inProgress:0,remaining:1}
  data.sections![0].tasks=[{kind:'LEARNING',id:71,title:'线代当前内容',completionPercent:0,estimatedMinutes:60,remainingMinutes:60,revision:'rotation1',version:null,actionable:true,
   continuation:{streamId:7,title:'线代教材',position:1,referenceDate:'2026-10-03',carried:false,optional:true,referenceDay:false},activity:{mode:'CONTINUED_STUDY',description:'教材知识点',flexibleMinutes:0}}]
  mocks.fetch.mockResolvedValue(data);const w=await page()
  expect(w.text()).toContain('今天未安排本书，可按需要自选学习。')
  expect(w.text()).not.toContain('本书当天内容已完成')
  expect(w.text()).not.toContain('教材知识点')
  await button(w,'自选学习本书内容').trigger('click');await flushPromises()
  expect(w.text()).toContain('教材知识点')
  expect(mocks.learning).not.toHaveBeenCalled()
  expect(w.get('.today-summary').findAll('strong').map(m=>m.text())).toEqual(['0','0','I'])
 })
 function continuedFixture() {
  const data=fixture()
  const base=data.sections![0].tasks[0]
  const task=(id:number,title:string,streamId:number,book:string,carried:boolean,progress:number) => ({...base,id,title,completionPercent:progress,
   activity:{mode:'CONTINUED_STUDY' as const,description:title==='函数定义'?'函数定义、定义域与对应关系':'完成第1章第1—3题',flexibleMinutes:0},
   continuation:{streamId,title:book,position:id,referenceDate:'2026-09-30',carried},revision:`rev-${id}`})
  data.sections![0].tasks=[task(11,'函数定义',1,'《基础30讲》',true,40),task(12,'函数性质',1,'《基础30讲》',false,0),task(13,'第1章①',2,'《1000题》基础篇',true,0)]
  return data
 }
 it('跨资料按原定日期标注优先级，同日按段次，完成后更新编号', async () => {
  const data = continuedFixture()
  const [textbook, next, exercises] = data.sections![0].tasks
  exercises.continuation!.referenceDate = data.date
  exercises.continuation!.carried = false
  data.sections![0].tasks = [exercises, textbook, next]
  mocks.fetch.mockResolvedValue(data)
  const w = await page()
  const card = (title: string) => w.findAll('.book-content .task-row').find(row => row.get('.task-title').text() === title)!
  const priority = (title: string) => card(title).get('.task-priority strong').text()
  expect(priority(textbook.title)).toBe('优先级 1')
  expect(priority(next.title)).toBe('优先级 2')
  expect(priority(exercises.title)).toBe('优先级 3')
  expect(card(textbook.title).get('.task-priority').text()).toContain('原定 2026-09-30')

  const updated = structuredClone(data)
  updated.sections![0].tasks[1].completionPercent = 100
  mocks.fetch.mockResolvedValue(updated)
  await card(textbook.title).get('.task-check').trigger('click')
  await button(w, '保存').trigger('click'); await flushPromises()
  expect(priority(next.title)).toBe('优先级 1')
  expect(priority(exercises.title)).toBe('优先级 2')
  expect(w.get('#quest-title-main .quest-heading__jump').attributes('aria-controls')).toBe(`today-task-learning-${next.id}`)
  expect(w.get('.task-row--done').find('.task-priority').exists()).toBe(false)
 })
 it('完成当天内容后可自选下一段，展开不产生学习记录，保存后继续提供后续段',async()=>{
  const data=continuedFixture()
  const first=data.sections![0].tasks[0]; first.completionPercent=100
  const next=data.sections![0].tasks[1]; next.continuation!.optional=true
  mocks.fetch.mockResolvedValue(data)
  const w=await page()
  expect(w.findAll('.book-content').map(item=>item.text()).join('')).not.toContain('函数性质')
  await button(w,'继续学习下一段').trigger('click');await flushPromises()
  expect(w.findAll('.book-content')[0].text()).toContain('函数性质')
  expect(w.findAll('.book-content')[0].find('.task-priority').exists()).toBe(false)
  expect(w.text()).toContain('继续学习 · 自选')
  expect(mocks.learning).not.toHaveBeenCalled()
  const updated=structuredClone(data)
  updated.sections![0].tasks[1].completionPercent=100
  updated.sections![0].tasks[1].continuation!.optional=false
  updated.sections![0].tasks.splice(2,0,{...next,id:14,title:'极限定义',revision:'rev-14',continuation:{...next.continuation!,position:14}})
  mocks.fetch.mockResolvedValue(updated)
  await button(w,'完成',0).trigger('click');await flushPromises()
  await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.learning.mock.calls[0].slice(0,2)).toEqual([12,'rev-12'])
  expect(button(w,'继续学习下一段')).toBeDefined()
  expect(w.findAll('.book-content').map(item=>item.text()).join('')).not.toContain('极限定义')
 })
 it('离线时保留继续学习提示但禁止展开和写入',async()=>{
  const data=continuedFixture();data.sections![0].tasks[0].completionPercent=100
  data.sections![0].tasks[1].continuation!.optional=true
  mocks.online.value=false;mocks.snapshot=data
  const w=await page()
  expect(button(w,'继续学习下一段').attributes('disabled')).toBeDefined()
  await button(w,'继续学习下一段').trigger('click');await flushPromises()
  expect(w.findAll('.book-content').map(item=>item.text()).join('')).not.toContain('函数性质')
  expect(mocks.learning).not.toHaveBeenCalled()
 })
 it('按书收纳旧内容和新内容，省去执行说明和教材位置要求',async()=>{
  mocks.fetch.mockResolvedValue(continuedFixture());const w=await page()
  expect(w.findAll('.book-task')).toHaveLength(2)
  expect(w.findAll('.book-task')[0].text()).toContain('函数定义')
  expect(w.findAll('.book-task')[0].text()).toContain('函数性质')
  expect(w.text()).toContain('剩余内容');expect(w.text()).toContain('新内容')
  expect(w.text()).toContain('已完成 40%');expect(w.text()).not.toContain('完成量据实记录')
  expect(button(w,'结束本次')).toBeUndefined()
 })
 it('数学显示服务端预计剩余时间，空估算和已完成不显示，仍不要求填写用时',async()=>{
  const data=continuedFixture()
  data.sections![0].tasks[0].remainingMinutes=90
  data.sections![0].tasks[1].remainingMinutes=null
  data.sections![0].tasks[2].completionPercent=100
  data.sections![0].tasks[2].remainingMinutes=0
  mocks.fetch.mockResolvedValue(data);const w=await page()
  expect(w.findAll('.task-estimate').map(item=>item.text())).toEqual(['预计剩余 1 小时 30 分钟'])
  expect(w.text()).not.toContain('预计用时待补充')
  await button(w,'剩余',0).trigger('click');await flushPromises()
  expect(w.findAllComponents(ElInputNumber)).toHaveLength(1)
  expect(w.text()).toContain('本次用时（可选）')
  w.findComponent(ElInputNumber).vm.$emit('update:modelValue',70);await flushPromises()
  await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.learning.mock.calls[0][2]).toMatchObject({completionPercent:70,durationMinutes:null})
 })
 it('旧内容和新内容分别提交百分比，接续任务不要求填写新增题量或位置',async()=>{
  mocks.fetch.mockResolvedValue(continuedFixture());const w=await page()
  await button(w,'剩余',0).trigger('click');await flushPromises()
  expect(w.text()).not.toContain('进度位置与卡点');expect(w.text()).not.toContain('不表示整讲')
  const fields=w.findAllComponents(ElInputNumber);expect(fields).toHaveLength(1)
  fields[0].vm.$emit('update:modelValue',70);await flushPromises()
  await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.learning.mock.calls[0].slice(0,2)).toEqual([11,'rev-11'])
  expect(mocks.learning.mock.calls[0][2]).toMatchObject({completionPercent:70,durationMinutes:null})
  expect(mocks.learning.mock.calls[0][2]).not.toHaveProperty('actualAmount')
  await button(w,'剩余',1).trigger('click');await flushPromises()
  expect(w.findAllComponents(ElInputNumber)[0].props('modelValue')).toBe(0)
 })
 it('离线快照的两本书及各段百分比均只读',async()=>{
  mocks.online.value=false;mocks.snapshot=continuedFixture();const w=await page()
  expect(w.findAll('.book-task')).toHaveLength(2)
  w.findAllComponents(ElButton).filter(b=>['完成','剩余'].includes(b.text())).forEach(b=>expect(b.attributes('disabled')).toBeDefined())
  expect(mocks.learning).not.toHaveBeenCalled()
 })
})

describe('自主填写每日实际词数',()=>{
 function countedFixture(mode: 'COUNT_STUDY' | 'COUNT_REVIEW', completed=false) {
  const data=fixture();data.sections![0].name='英语一';Object.assign(data.sections![0].tasks[0],{title:mode==='COUNT_REVIEW'?'每日单词复习':'每日背诵新词',completionPercent:completed?100:0,estimatedMinutes:null,remainingMinutes:null,unitName:'词',recordedAmount:completed?37:0,activity:{mode,description:'学习后填写实际词数',flexibleMinutes:0}});return data
 }
 it.each(['COUNT_STUDY','COUNT_REVIEW'] as const)('%s 不预填目标，只提交用户填写的实际数量',async(mode)=>{
  mocks.fetch.mockResolvedValue(countedFixture(mode));const w=await page();await button(w,'填写数量').trigger('click');await flushPromises()
  expect(w.text()).not.toContain('累计已完成 (%)');expect(w.text()).not.toContain('整讲或整章')
  const fields=w.findAllComponents(ElInputNumber);expect(fields).toHaveLength(1);expect(fields[0].props('modelValue')).toBeUndefined()
  await button(w,'保存').trigger('click');await flushPromises();expect(mocks.learning).not.toHaveBeenCalled();expect(w.text()).toContain('请填写本次实际词数')
  fields[0].vm.$emit('update:modelValue',73);await flushPromises()
  mocks.learning.mockRejectedValueOnce(new Error('保存失败'));await button(w,'保存').trigger('click');await flushPromises()
  const first=mocks.learning.mock.calls[0][2];expect(first).toMatchObject({actualAmount:73,durationMinutes:null,completionPercent:100})
  expect(fields[0].props('modelValue')).toBe(73)
  await button(w,'保存').trigger('click');await flushPromises();expect(mocks.learning.mock.calls[1][2].clientToken).toBe(first.clientToken)
  expect(mocks.confirmation).not.toHaveBeenCalled();expect(mocks.review).not.toHaveBeenCalled()
 })
 it('已完成后可分次补记，展示服务端当日复习合计',async()=>{
  mocks.fetch.mockResolvedValue(countedFixture('COUNT_REVIEW',true));const w=await page()
  expect(w.text()).toContain('今日已复习 37 词');await button(w,'再记一笔').trigger('click');await flushPromises()
  expect(w.findComponent(ElInputNumber).props('modelValue')).toBeUndefined();expect(w.text()).toContain('复习词数单独记录，不增加新词量')
 })
 it('历史确认不显示虚构数量，离线无法填写数量',async()=>{
  const data=countedFixture('COUNT_REVIEW',true);data.sections![0].tasks[0].recordedAmount=null;mocks.online.value=false;mocks.snapshot=data
  const w=await page();expect(w.text()).toContain('数量未记录');expect(button(w,'再记一笔').attributes('disabled')).toBeDefined()
 })
})

describe('按教材逐项复习',()=>{
 function queueFixture(finished=false): TodayResponse {
  const data=fixture()
  const task=data.sections![1].tasks[0]
  Object.assign(task,{title:'函数与反函数',completionPercent:finished?100:0,actionable:!finished,
   automaticReview:{streamId:1,title:'基础30讲',dueDate:finished?null:'2026-09-29',overdueDays:finished?0:2,round:1,optional:false,remainingCount:finished?1:2}})
  if(finished) data.sections![1].tasks.push({...task,id:22,title:'极限定义',completionPercent:0,actionable:true,version:4,
   automaticReview:{...task.automaticReview!,dueDate:'2026-10-01',overdueDays:0,optional:true}})
  return data
 }
 it('逾期任务在对应学科的复习区展示，完整反馈后下一项由用户继续展开',async()=>{
  mocks.fetch.mockResolvedValueOnce(queueFixture()).mockResolvedValue(queueFixture(true))
  const w=await page()
  const area=w.get('.today-review-section')
  expect(area.text()).toContain('基础30讲');expect(area.text()).toContain('逾期 2 天')
  expect(area.text()).toContain('2026-09-29');expect(area.text()).toContain('函数与反函数')
  await button(w,'完成',1).trigger('click');await flushPromises()
  w.findComponent(ElRadioGroup).vm.$emit('update:modelValue','MASTERED');await flushPromises()
  await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.review.mock.calls[0].slice(0,3)).toEqual([21,3,'MASTERED'])
  expect(mocks.review.mock.calls[0][3]).toMatchObject({date:'2026-10-01',completionPercent:100,durationMinutes:null})
  expect(button(w,'继续复习下一项')).toBeDefined()
  expect(w.find('.review-current').exists()).toBe(false)
  await button(w,'继续复习下一项').trigger('click');await flushPromises()
  expect(w.get('.review-current').text()).toContain('极限定义');expect(w.get('.review-current').text()).toContain('今天到期')
  expect(mocks.review).toHaveBeenCalledTimes(1)
  await button(w,'剩余',1).trigger('click');await flushPromises()
  w.findComponent(ElInputNumber).vm.$emit('update:modelValue',35);await flushPromises()
  await button(w,'保存').trigger('click');await flushPromises()
  expect(mocks.review.mock.calls[1].slice(0,3)).toEqual([22,4,null])
 })
 it('部分完成继续显示当前项，离线不能展开下一项或提交',async()=>{
  const partial=queueFixture();partial.sections![1].tasks[0].completionPercent=40
  mocks.fetch.mockResolvedValue(partial)
  const w=await page();expect(w.get('.review-current').text()).toContain('已完成 40%')
  expect(button(w,'继续复习下一项')).toBeUndefined()
  mocks.online.value=false;mocks.snapshot=queueFixture(true)
  const offline=await page();expect(button(offline,'继续复习下一项').attributes('disabled')).toBeDefined()
  await button(offline,'继续复习下一项').trigger('click');await flushPromises()
  expect(offline.find('.review-current').exists()).toBe(false);expect(mocks.review).not.toHaveBeenCalled()
 })
})

describe('今日读取失败的恢复', () => {
 it.each([
  ['TIMEOUT',0,'请求超时'],['HTTP_503',503,'服务暂时异常'],['NETWORK_ERROR',0,'无法连接学习服务']
 ])('缓存命中仍保留 %s 原因，重读成功后才恢复记录',async(code,status,label)=>{
  mocks.snapshot=fixture();mocks.fetch.mockRejectedValueOnce(new HttpApiError({code,status,message:'原始错误'}))
  const w=await page();expect(w.text()).toContain(label);expect(w.text()).toContain('只读快照')
  expect(button(w,'完成').attributes('disabled')).toBeDefined()
  await button(w,'重新读取今日').trigger('click');await flushPromises()
  expect(w.text()).not.toContain(label);expect(button(w,'完成').attributes('disabled')).toBeUndefined()
 })
 it('离线说明先连接网络，登录失效不回退到个人快照',async()=>{
  mocks.online.value=false;mocks.snapshot=fixture();const offline=await page()
  expect(offline.text()).toContain('设备已离线');expect(offline.text()).toContain('请连接网络')
  expect(button(offline,'重新读取今日').attributes('disabled')).toBeDefined()
  mocks.online.value=true;mocks.fetch.mockRejectedValueOnce(new HttpApiError({code:'UNAUTHORIZED',status:401,message:'登录失效'}))
  const expired=await page();expect(expired.text()).toContain('登录已失效');expect(expired.text()).not.toContain('高数第三讲')
 })
 it('没有快照时仍显示原请求错误与恢复入口',async()=>{
  mocks.fetch.mockRejectedValueOnce(new HttpApiError({code:'TIMEOUT',message:'请求超时'}))
  const w=await page();expect(w.text()).toContain('服务器请求超时');expect(w.text()).toContain('本地没有所选学习日')
  expect(button(w,'重新读取今日')).toBeDefined()
 })
 it('快照保存失败不把成功读取的服务器数据降级成只读',async()=>{
  mocks.cache.mockRejectedValueOnce(new Error('磁盘写入失败'))
  const w=await page();expect(w.text()).toContain('本地快照保存失败');expect(button(w,'完成').attributes('disabled')).toBeUndefined()
 })
 it('推荐原因和手动日期来源在当前复习项展示',async()=>{
  const data=fixture();data.sections![1].tasks[0].automaticReview={streamId:1,title:'基础30讲',dueDate:'2026-09-29',overdueDays:2,round:2,optional:false,remainingCount:2,selectionReason:'今天已部分复习，优先继续',dateSource:'MANUAL'}
  mocks.fetch.mockResolvedValue(data);const w=await page()
  expect(w.get('.review-current').text()).toContain('今天已部分复习，优先继续')
  expect(w.get('.review-current').text()).toContain('本次日期由手动修改')
 })
})
