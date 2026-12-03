import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import TargetLinks from '@/features/target/components/TargetLinks.vue'
import { isTargetWebUrl } from '@/features/target/links'

describe('候选目标参考链接', () => {
  it('新建和编辑只接受完整的 HTTP(S) 地址，支持中文域名和 IPv6', () => {
    for (const url of ['HTTP://localhost:8080/info', 'https://[::1]/catalog', ' https://示例.中国/招生?专业=计算机 ']) {
      expect(isTargetWebUrl(url)).toBe(true)
    }
    for (const url of ['/relative', 'file:///local', 'mailto:user@example.com', 'https://',
      'http:///path', 'https:// bad.example', 'https://school.example:99999', 'https://[invalid']) {
      expect(isTargetWebUrl(url)).toBe(false)
    }
  })

  it.each([false, true])('桌面和手机按原顺序显示历史条目，旧地址保留为文本，手机箭头=%s', showArrow => {
    const wrapper = mount(TargetLinks, { props: { showArrow, links: [
      { id: 1, sortOrder: 0, url: 'file:///legacy', label: '旧资料' },
      { id: 2, sortOrder: 1, url: 'https://school.example/admission', label: '招生简章' }
    ] } })
    expect(wrapper.element.firstElementChild?.textContent).toContain('旧资料 · file:///legacy')
    expect(wrapper.findAll('a')).toHaveLength(1)
    expect(wrapper.get('a').attributes('href')).toBe('https://school.example/admission')
    expect(wrapper.get('a').text()).toBe(showArrow ? '招生简章 ↗' : '招生简章')
    wrapper.unmount()
  })
})
