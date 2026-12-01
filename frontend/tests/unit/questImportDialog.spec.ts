import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus, { ElCheckbox, ElInput } from 'element-plus'
import PlanImportDialog from '@/features/plan/components/PlanImportDialog.vue'
import { importDocument } from '@/features/plan/finalsGuide.generated'
import { confirmImport, confirmQuestImport, previewImport, previewQuestImport } from '@/features/plan/api/workspace'
vi.mock('@/features/plan/api/workspace', () => ({ confirmImport:vi.fn(), confirmQuestImport:vi.fn(), previewImport:vi.fn(), previewQuestImport:vi.fn() }))
vi.mock('@/composables/useOnlineStatus', () => ({ useOnlineStatus:() => ({ online:{value:true} }) }))
vi.mock('@/stores/catalog', () => ({ useCatalogStore:() => ({ load:vi.fn(), enabledSubjects:[], enabledUnits:[] }) }))
const wrappers: ReturnType<typeof mount>[] = []
afterEach(() => { wrappers.splice(0).forEach(w=>w.unmount()); vi.clearAllMocks() })
function page() {
  const w=mount(PlanImportDialog,{props:{modelValue:true},global:{plugins:[ElementPlus],stubs:{ElDialog:{template:'<section><slot /><slot name="footer" /></section>'}}}})
  wrappers.push(w);return w
}
function button(w:ReturnType<typeof mount>,text:string) { return w.findAll('button').find(b=>b.text()===text)! }
const preview={previewToken:'normal-token',revision:1,document:JSON.parse(importDocument),taskCount:48,dayCount:34,itemCount:48,warnings:[]}
describe('新主线导入',()=>{
  it('载入计划后先展示移动清单，明确核对后才确认事务',async()=>{
    vi.mocked(previewQuestImport).mockResolvedValue({previewToken:'quest-token',expiresAt:'2026-12-01T01:00:00Z',plan:preview,movedTasks:[{id:42,title:'原高数教材',version:1}],movedReviews:[{id:6,title:'原教材复习',version:2}]})
    vi.mocked(confirmQuestImport).mockResolvedValue(preview)
    const w=page();await button(w,'载入四科期末计划').trigger('click');await flushPromises()
    await button(w,'校验并预览').trigger('click');await flushPromises()
    expect(previewQuestImport).toHaveBeenCalledWith(importDocument);expect(previewImport).not.toHaveBeenCalled()
    expect(w.text()).toContain('原高数教材');expect(w.text()).toContain('原教材复习')
    expect(button(w,'确认追加').attributes('disabled')).toBeDefined();expect(confirmQuestImport).not.toHaveBeenCalled()
    w.findAllComponents(ElCheckbox).at(-1)!.vm.$emit('update:modelValue',true);await flushPromises()
    await button(w,'确认追加').trigger('click');await flushPromises()
    expect(confirmQuestImport).toHaveBeenCalledWith(importDocument,'quest-token');expect(confirmImport).not.toHaveBeenCalled()
    expect(w.emitted('imported')).toHaveLength(1)
  })
  it('普通追加不调用移动主线接口',async()=>{
    vi.mocked(previewImport).mockResolvedValue(preview)
    const w=page();w.findComponent(ElInput).vm.$emit('update:modelValue',importDocument);await flushPromises()
    await button(w,'校验并预览').trigger('click');await flushPromises()
    expect(previewImport).toHaveBeenCalledWith(importDocument);expect(previewQuestImport).not.toHaveBeenCalled()
  })
})
