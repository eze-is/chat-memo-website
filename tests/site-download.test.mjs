import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = fs.readFileSync(path.join(root, 'site-download.js'), 'utf8')
const flush = () => new Promise(resolve => setImmediate(resolve))

function makeAnchor({ href, attrs = {}, inDialog = false } = {}) {
  const map = new Map(Object.entries(attrs))
  return {
    href,
    target: '',
    inDialog,
    focused: false,
    hasAttribute: key => map.has(key),
    getAttribute: key => (map.has(key) ? map.get(key) : null),
    setAttribute: (key, value) => map.set(key, String(value)),
    removeAttribute: key => map.delete(key),
    focus() { this.focused = true },
  }
}

function harness({ hostname = 'chatmemo.ai', fallbackVersion = '1.0.17', fetchImpl, userAgentData, withBeacon = true } = {}) {
  const documentHandlers = {}, closeHandlers = {}, buttonHandlers = {}, calls = [], beacons = []
  const choose = { hidden: false }, failure = { hidden: true }, error = { hidden: true }
  const closeButton = { addEventListener(name, fn) { buttonHandlers[name] = fn } }
  const dialogAnchors = [
    makeAnchor({ href: 'https://chatmemo.ai/desktop/download/mac?link=website', attrs: { 'data-download-os': 'mac' }, inDialog: true }),
    makeAnchor({ href: 'https://chatmemo.ai/desktop/download/mac-intel?link=website', attrs: { 'data-download-os': 'mac-intel' }, inDialog: true }),
    makeAnchor({ href: 'https://chatmemo.ai/desktop/download/win?link=website', attrs: { 'data-download-os': 'win' }, inDialog: true }),
  ]
  const pageAnchors = [
    ...dialogAnchors,
    makeAnchor({ href: 'https://chatmemo.ai/desktop/download/mac?link=website' }),
    makeAnchor({ href: 'https://chatmemo.ai/desktop/download/win?link=website' }),
  ]
  const dialog = {
    open: false,
    dataset: { fallbackVersion },
    getAttribute: key => (key === 'data-fallback-version' ? fallbackVersion : null),
    contains: anchor => !!anchor.inDialog,
    querySelectorAll: selector => (selector === '[data-download-os]' ? dialogAnchors : []),
    querySelector(selector) {
      return ({ '[data-download-choose-title]': choose, '[data-download-failure-title]': failure, '[data-download-error]': error, '[data-download-close]': closeButton })[selector]
    },
    addEventListener(name, fn) { closeHandlers[name] = fn },
    showModal() { this.open = true },
    close() { this.open = false; closeHandlers.close?.() },
  }
  const location = { hostname, origin: `https://${hostname}`, href: `https://${hostname}/zh-CN/` }
  const document = {
    querySelectorAll(selector) {
      if (selector === 'a[href]') return pageAnchors
      if (selector === 'a[data-download-os]') return pageAnchors.filter(a => a.hasAttribute('data-download-os'))
      return []
    },
    getElementById(id) { return id === 'download-dialog' ? dialog : null },
    addEventListener(name, fn) { documentHandlers[name] = fn },
  }
  const fetch = async (...args) => { calls.push(args); return fetchImpl ? fetchImpl(...args) : { ok: false } }
  const navigator = {
    ...(userAgentData ? { userAgentData } : {}),
    ...(withBeacon ? { sendBeacon(url) { beacons.push(url); return true } } : {}),
  }
  const window = { location, fetch }
  vm.runInNewContext(source, { window, document, navigator, fetch, URL, AbortController, setTimeout, clearTimeout })

  function click(element, options = {}) {
    const event = {
      defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false,
      target: { closest: () => element }, preventDefault() { this.defaultPrevented = true }, ...options,
    }
    documentHandlers.click(event)
    return event
  }
  return { dialog, choose, failure, error, calls, beacons, dialogAnchors, pageAnchors, click }
}

const gitcode = (v, suffix) => `https://gitcode.com/eze-is/chatmemo-desktop-releases/releases/download/v${v}/chatmemo-${v}-${suffix}`
const github = (v, suffix) => `https://github.com/eze-is/chatmemo-desktop-releases/releases/download/v${v}/chatmemo-${v}-${suffix}`

test('出厂即绑定 GitCode 保底直链；网关不可用/503/超时仍 0ms 原生下载，不弹报错窗', async () => {
  const h = harness({ fetchImpl: async () => ({ ok: false, status: 503 }) })
  await flush()
  assert.equal(h.dialogAnchors[0].href, gitcode('1.0.17', 'arm64.dmg'))
  assert.equal(h.dialogAnchors[1].href, gitcode('1.0.17', 'x64.dmg'))
  assert.equal(h.dialogAnchors[2].href, gitcode('1.0.17', 'x64.exe'))
  assert.equal(h.pageAnchors[3].href, gitcode('1.0.17', 'arm64.dmg'))

  const e = h.click(h.pageAnchors[3])
  assert.equal(e.defaultPrevented, false)
  assert.equal(h.dialog.open, false)
  assert.deepEqual(h.beacons, ['https://chatmemo.ai/desktop/download/track/mac?link=website&v=1.0.17'])
})

test('进页预解析成功后静默升级为最新分流直链，www 跨子域用 keepalive POST 打点', async () => {
  const h = harness({
    hostname: 'www.chatmemo.ai',
    fetchImpl: async url => {
      if (url.endsWith('/resolve')) {
        return {
          ok: true,
          async json() {
            return {
              version: '1.0.18',
              source: 'github',
              urls: {
                mac: github('1.0.18', 'arm64.dmg'),
                'mac-intel': github('1.0.18', 'x64.dmg'),
                win: github('1.0.18', 'x64.exe'),
              },
            }
          },
        }
      }
      return { ok: true, status: 204 }
    },
  })
  await flush()
  assert.equal(h.calls[0][0], 'https://chatmemo.ai/desktop/download/resolve')
  assert.equal(h.dialogAnchors[0].href, github('1.0.18', 'arm64.dmg'))
  assert.equal(h.pageAnchors[4].href, github('1.0.18', 'x64.exe'))

  const e = h.click(h.pageAnchors[4])
  await flush()
  assert.equal(e.defaultPrevented, false)
  assert.equal(h.calls[1][0], 'https://chatmemo.ai/desktop/download/track/win?link=website&v=1.0.18')
  assert.equal(h.calls[1][1].method, 'POST')
  assert.equal(h.calls[1][1].keepalive, true)
  assert.equal(h.calls[1][1].credentials, 'include')
})

test('不可信预解析地址全部拒收，保留安全的出厂 GitCode 保底直链', async () => {
  for (const badMac of [
    'https://evil.example/chatmemo-1.0.18-arm64.dmg',
    gitcode('1.0.18', 'arm64.dmg').replace('https:', 'http:'),
    gitcode('1.0.18', 'arm64.dmg') + '?x=1',
    gitcode('1.0.19', 'arm64.dmg'),
    gitcode('1.0.18', 'arm64.zip'),
  ]) {
    const h = harness({
      fetchImpl: async () => ({
        ok: true,
        async json() {
          return {
            version: '1.0.18',
            source: 'gitcode',
            urls: {
              mac: badMac,
              'mac-intel': gitcode('1.0.18', 'x64.dmg'),
              win: gitcode('1.0.18', 'x64.exe'),
            },
          }
        },
      }),
    })
    await flush()
    assert.equal(h.dialogAnchors[0].href, gitcode('1.0.17', 'arm64.dmg'), badMac)
  }
})

test('未识别设备点击主按钮只弹干净系统选择窗，选完后 0ms 直下并关闭弹窗', async () => {
  const h = harness({ fetchImpl: async () => { throw new Error('offline') } })
  await flush()
  const primary = makeAnchor({ href: '/zh-CN/downloads', attrs: { 'data-desktop-download-primary': '' } })
  const e1 = h.click(primary)
  assert.equal(e1.defaultPrevented, true)
  assert.equal(h.dialog.open, true)
  assert.equal(h.choose.hidden, false)
  assert.equal(h.failure.hidden, true)
  assert.equal(h.error.hidden, true)

  const e2 = h.click(h.dialogAnchors[1])
  assert.equal(e2.defaultPrevented, false)
  assert.equal(h.dialog.open, false)
  assert.equal(primary.focused, true)
  assert.equal(h.dialogAnchors[1].href, gitcode('1.0.17', 'x64.dmg'))
  assert.deepEqual(h.beacons, ['https://chatmemo.ai/desktop/download/track/mac-intel?link=website&v=1.0.17'])
})

test('带修饰键或其他网站链接保留浏览器原生行为，不误触发统计或弹窗', async () => {
  const h = harness({ fetchImpl: async () => ({ ok: false }) })
  await flush()
  assert.equal(h.click(h.pageAnchors[3], { metaKey: true }).defaultPrevented, false)
  const external = makeAnchor({ href: 'https://example.com/desktop/download?link=website' })
  assert.equal(h.click(external).defaultPrevented, false)
  assert.equal(h.dialog.open, false)
  assert.equal(h.beacons.length, 0)
})
