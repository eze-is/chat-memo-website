import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'

const source = fs.readFileSync(new URL('../hero-preview.js', import.meta.url), 'utf8')
class Element {
  listeners = new Map(); dataset = {}; attributes = new Map(); children = []; hidden = true
  classList = { set: new Set(), toggle(k, v) { if (v) this.set.add(k); else this.set.delete(k) }, add(k) { this.set.add(k) }, remove(k) { this.set.delete(k) } }
  style = { props: new Map(), setProperty(k, v) { this.props.set(k, v) } }
  addEventListener(type, fn) { this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]) }
  fire(type, event = {}) { for (const fn of this.listeners.get(type) ?? []) fn({ target: this, preventDefault() {}, ...event }) }
  setAttribute(key, value) { this.attributes.set(key, value) }
  hasAttribute(key) { return this.attributes.has(key) }
  contains(target) { return target === this || this.children.some(child => child.contains(target)) }
  focus() { this.focused = true }
}
function harness(locale = 'zh-CN', innerWidth = 1440) {
  const root = new Element(), frame = new Element(), extFrame = new Element(), extMobileImg = new Element()
  const desktop = new Element(), plugin = new Element(), trigger = new Element(), menu = new Element()
  const winExt = new Element(), focusDesktop = new Element()
  const doc = new Element(), win = new Element(), reduced = new Element()
  doc.documentElement = { lang: locale }; doc.hidden = false; reduced.matches = false
  plugin.children = [trigger, menu]
  const cta = new Element(), ctaTrigger = new Element(), ctaMenu = new Element()
  cta.children = [ctaTrigger, ctaMenu]
  plugin.querySelector = selector => ({ '.hero-extension-trigger': trigger, '.hero-extension-menu': menu }[selector])
  cta.querySelector = selector => ({ '.hero-extension-trigger': ctaTrigger, '.hero-extension-menu': ctaMenu }[selector])
  doc.querySelectorAll = selector => selector === '.hero-actions .download-dropdown' ? [plugin, cta] : []
  root.querySelector = selector => ({
    'iframe[data-hero-desktop]': frame,
    iframe: frame,
    'iframe[data-hero-ext]': extFrame,
    '[data-ext-mobile-img]': extMobileImg,
  }[selector])
  doc.querySelector = selector => ({ '[data-hero-preview]': root, '.hero-action-secondary .download-dropdown': plugin }[selector])
  doc.getElementById = id => ({
    'hero-desktop-download-btn': desktop,
    'hero-download-btn': trigger,
    'hero-extension-menu': menu,
    'l-win-ext': winExt,
    'l-focus-desktop': focusDesktop,
  }[id])
  const messages = []
  const extMessages = []
  frame.contentWindow = { postMessage: message => messages.push(message) }
  extFrame.contentWindow = { postMessage: message => extMessages.push(message) }
  frame.dataset.src = '/resource/hero-desktop/index.html'
  extFrame.dataset.src = '/resource/hero-extension-demo.html'
  extMobileImg.dataset.src = '/resource/home-prism/ext-demo-poster-zh.webp'
  for (const el of [frame, extFrame, extMobileImg]) {
    Object.defineProperty(el, 'src', { get: () => el.attributes.get('src'), set: value => el.attributes.set('src', value) })
  }
  let observer
  class Observer { constructor(callback) { this.callback = callback; if (!observer) observer = this } observe() {} disconnect() { this.disconnected = true } fire(ratio) { this.callback([{ intersectionRatio: ratio, isIntersecting: ratio > 0 }]) } fireBatch(ratios) { this.callback(ratios.map(ratio => ({ intersectionRatio: ratio, isIntersecting: ratio > 0 }))) } }
  vm.runInNewContext(source, {
    window: { innerWidth, scrollY: 0, addEventListener: win.addEventListener.bind(win) },
    document: doc,
    location: { href: 'https://chatmemo.ai/zh-CN/', origin: 'https://chatmemo.ai' },
    URL,
    matchMedia: () => reduced,
    IntersectionObserver: Observer,
    requestAnimationFrame: fn => fn(0),
    addEventListener: win.addEventListener.bind(win),
  })
  const ready = event => win.fire('message', { origin: 'https://chatmemo.ai', source: frame.contentWindow, data: { type: 'chatmemo:hero:ready' }, ...event })
  const extReady = event => win.fire('message', { origin: 'https://chatmemo.ai', source: extFrame.contentWindow, data: { type: 'chatmemo:ext:ready' }, ...event })
  return { root, frame, extFrame, extMobileImg, desktop, plugin, trigger, menu, cta, ctaTrigger, ctaMenu, winExt, focusDesktop, doc, win, reduced, messages, extMessages, observer, ready, extReady }
}

test('默认桌面端，进入可见区域才加载；只接受自己frame的就绪消息', () => {
  const h = harness()
  assert.equal(h.root.dataset.preview, 'desktop'); assert.equal(h.frame.src, undefined)
  h.observer.fire(.7)
  assert.equal(new URL(h.frame.src).searchParams.get('locale'), 'zh-CN')
  h.ready({ origin: 'https://other.example' }); h.ready({ source: {} })
  assert.equal(h.messages.length, 0)
  h.ready(); assert.equal(h.messages.at(-1).playing, true)
})

test('首页不在演示下方生成第二组可见Tab', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.equal(html.includes('data-hero-tab-controls'), false)
  assert.equal(html.includes('hero-preview-tabs'), false)
})

test('首屏双窗通过点击后窗切换，两颗 CTA 按钮不劫持舞台且不接管下载点击', () => {
  const h = harness(); h.observer.fire(1); h.ready()
  assert.equal(h.extFrame.src, undefined)
  // 悬停或聚焦首屏 CTA 按钮不切换舞台
  h.plugin.fire('pointerenter', { pointerType: 'mouse' })
  assert.equal(h.root.dataset.preview, 'desktop'); assert.equal(h.root.dataset.active, 'desktop')
  h.plugin.fire('focusin')
  assert.equal(h.root.dataset.preview, 'desktop')
  assert.equal(h.desktop.listeners.has('click'), false)
  // 点击后方插件窗切到插件态并懒加载 live iframe
  h.winExt.fire('click')
  assert.equal(h.root.dataset.preview, 'plugin'); assert.equal(h.root.dataset.active, 'ext')
  assert.equal(new URL(h.extFrame.src).searchParams.get('locale'), 'zh-CN')
  assert.equal(h.messages.at(-1).playing, false)
  h.extReady()
  assert.equal(h.extMessages.at(-1).playing, true)
  // 点击桌面窗或悬停桌面按钮都不会误触发
  h.desktop.fire('focus')
  assert.equal(h.root.dataset.preview, 'plugin')
  h.focusDesktop.fire('click')
  assert.equal(h.root.dataset.preview, 'desktop'); assert.equal(h.root.dataset.active, 'desktop')
  assert.equal(h.messages.at(-1).playing, true); assert.equal(h.extMessages.at(-1).playing, false)
})

test('手机端切到插件态按需懒加载插件动画 iframe，并以静态高清图兜底首帧', () => {
  const h = harness('en', 390); h.observer.fire(1); h.ready()
  assert.equal(h.extFrame.src, undefined); assert.equal(h.extMobileImg.src, undefined)
  h.winExt.fire('click')
  assert.equal(h.root.dataset.active, 'ext')
  assert.equal(h.extMobileImg.src, '/resource/home-prism/ext-demo-poster-zh.webp')
  assert.equal(new URL(h.extFrame.src).searchParams.get('locale'), 'en')
  h.extReady()
  assert.equal(h.extMessages.at(-1).playing, true)
})

test('下拉支持悬停、点击、Escape和外部关闭，触摸不会被hover提前打开', () => {
  const h = harness()
  h.plugin.fire('pointerenter', { pointerType: 'touch' }); assert.equal(h.menu.hidden, true)
  h.trigger.fire('click'); assert.equal(h.menu.hidden, false); assert.equal(h.trigger.attributes.get('aria-expanded'), 'true')
  h.plugin.fire('keydown', { key: 'Escape' }); assert.equal(h.menu.hidden, true); assert.equal(h.trigger.focused, true)
  h.plugin.fire('pointerenter', { pointerType: 'mouse' }); assert.equal(h.menu.hidden, false)
  h.doc.fire('click', { target: new Element() }); assert.equal(h.menu.hidden, true)
})

test('离屏、后台及减少动态暂停；BFCcache恢复后继续，不重建桌面窗口', () => {
  const h = harness('ja'); h.observer.fire(1); h.ready()
  const initialSource = h.frame.src
  assert.equal(new URL(initialSource).searchParams.get('locale'), 'en')
  h.observer.fire(0); assert.equal(h.messages.at(-1).playing, false)
  h.observer.fire(1); h.doc.hidden = true; h.doc.fire('visibilitychange'); assert.equal(h.messages.at(-1).playing, false)
  h.doc.hidden = false; h.reduced.matches = true; h.reduced.fire('change'); assert.equal(h.messages.at(-1).playing, false)
  h.reduced.matches = false; h.win.fire('pagehide'); assert.equal(h.messages.at(-1).playing, false)
  h.win.fire('pageshow', { persisted: true }); assert.equal(h.frame.src, initialSource); assert.equal(h.messages.at(-1).playing, true)
})

test('手机端低露出率、批量 IntersectionObserver 回调与切回桌面都能启动桌面演示', () => {
  const h = harness('zh-CN', 390)
  h.observer.fireBatch([0, 0.08])
  assert.equal(new URL(h.frame.src).searchParams.get('locale'), 'zh-CN')
  h.ready()
  assert.equal(h.messages.at(-1).playing, true)
  h.winExt.fire('click')
  assert.equal(h.messages.at(-1).playing, false)
  h.focusDesktop.fire('click')
  assert.equal(h.messages.at(-1).playing, true)
})

test('页尾菜单可独立操作，不切换首屏预览，点击另一组时关闭原菜单', () => {
  const h = harness(); h.observer.fire(1); h.ready()
  h.cta.fire('pointerenter', { pointerType: 'mouse' })
  assert.equal(h.ctaMenu.hidden, false); assert.equal(h.root.dataset.preview, 'desktop')
  h.cta.fire('keydown', { key: 'Escape' })
  assert.equal(h.ctaMenu.hidden, true); assert.equal(h.ctaTrigger.focused, true)
  h.trigger.fire('click'); assert.equal(h.menu.hidden, false)
  h.ctaTrigger.fire('click'); h.doc.fire('click', { target: h.ctaTrigger })
  assert.equal(h.ctaMenu.hidden, false); assert.equal(h.menu.hidden, true)
  h.cta.fire('focusout', { relatedTarget: h.desktop }); assert.equal(h.ctaMenu.hidden, true)
})

test('Block 2 深入场景点击打开极简动画弹窗，支持复制完整提示词、Escape 关闭并还原焦点', async () => {
  const root = new Element(), frame = new Element(), doc = new Element(), win = new Element(), reduced = new Element()
  const caseModal = new Element(), caseTitle = new Element(), caseStage = new Element(), caseClose = new Element()
  const caseCopyBtn = new Element(), caseCopyLabel = new Element()
  caseCopyLabel.textContent = '复制提示词'
  caseCopyBtn.dataset.copiedLabel = '已复制 ✓'
  caseCopyBtn.querySelector = s => s === '[data-case-copy-label]' ? caseCopyLabel : null
  const cell0 = new Element(), cell0H3 = new Element()
  cell0H3.textContent = '跨 AI 讨论方案'
  cell0.dataset.caseOpen = '0'; cell0.dataset.copyText = '完整提示词 0'
  cell0.querySelector = s => s === 'h3' ? cell0H3 : null
  const cell1 = new Element(), cell1H3 = new Element()
  cell1H3.textContent = '额度用完换号救场'
  cell1.dataset.caseOpen = '1'; cell1.dataset.copyText = '完整提示词 1'
  cell1.querySelector = s => s === 'h3' ? cell1H3 : null
  const panel0 = new Element(); panel0.dataset.casePanel = '0'
  const panel1 = new Element(); panel1.dataset.casePanel = '1'
  doc.documentElement = { lang: 'zh-CN' }; doc.hidden = false; reduced.matches = false
  doc.querySelector = s => s === '[data-hero-preview]' ? root : null
  doc.querySelectorAll = s => ({ '[data-case-open]': [cell0, cell1], '[data-case-panel]': [panel0, panel1] }[s] ?? [])
  doc.getElementById = id => ({
    'cm-case-modal': caseModal,
    'cm-case-modal-title': caseTitle,
    'cm-case-modal-stage': caseStage,
    'cm-case-modal-close': caseClose,
    'cm-case-copy-btn': caseCopyBtn,
  }[id])
  root.querySelector = s => s === 'iframe[data-hero-desktop]' || s === 'iframe' ? frame : null
  let copied = ''
  class Observer { observe() {} disconnect() {} }
  vm.runInNewContext(source, {
    window: { innerWidth: 1440, scrollY: 0, addEventListener: win.addEventListener.bind(win) },
    document: doc,
    navigator: { clipboard: { writeText: async text => { copied = text } } },
    location: { href: 'https://chatmemo.ai/zh-CN/', origin: 'https://chatmemo.ai' },
    URL,
    matchMedia: () => reduced,
    IntersectionObserver: Observer,
    requestAnimationFrame: fn => fn(0),
    setTimeout: () => 1,
    clearTimeout: () => {},
    addEventListener: win.addEventListener.bind(win),
  })
  cell1.fire('click')
  assert.equal(caseModal.hidden, false)
  assert.equal(caseTitle.textContent, '额度用完换号救场')
  assert.equal(panel0.hidden, true)
  assert.equal(panel1.hidden, false)
  assert.equal(caseStage.classList.set.has('is-play'), true)
  assert.equal(caseClose.focused, true)
  caseCopyBtn.fire('click')
  await Promise.resolve()
  assert.equal(copied, '完整提示词 1')
  assert.equal(caseCopyLabel.textContent, '已复制 ✓')
  doc.fire('keydown', { key: 'Escape' })
  assert.equal(caseModal.hidden, true)
  assert.equal(cell1.focused, true)
})
