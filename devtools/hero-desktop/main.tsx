import { createRoot } from 'react-dom/client'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { I18nProvider } from '@desktop/i18n/i18n.tsx'
import { messageCatalogs, type MessageCatalogs } from '@desktop/i18n/locale.ts'
import { ProSheet, V1Window, type Tab } from '@desktop/product/v1.tsx'
import {
  BASE_SAVED_TODAY,
  BASE_TAKEN_TODAY,
  BASE_TAKEN_TOTAL,
  HOME_INCOMING_COUNT,
  actions,
  buildConnection,
  fixture,
  localSourceIds,
  settingsActions,
} from './fixture.tsx'
import '@desktop/globals.css'
import '@desktop/product/v1.css'
import '@desktop/desktop-shell.css'
import './stage.css'

const locale = new URLSearchParams(location.search).get('locale') === 'en' ? 'en' : 'zh-CN'
const english = locale === 'en'
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const tabs = ['home', 'chats', 'connect'] as const
type HeroTab = typeof tabs[number]

// 三幕总时长 19.18s：首页四拍错落闭环 5.85s + 记录检索与对比 8.48s + 连接全开同步配对与GPU下滚 4.85s
const DURATION: Record<HeroTab, number> = { home: 5850, chats: 8480, connect: 4850 }

// 首页 4 次错落离散到站（~1.1s/拍：网页存 → 本地问 → 本地存 → 网页问）
const HOME_ARRIVALS = [
  { at: 850, dur: 360, addMsgs: 5, recall: 0 },  // 1. Gemini 网页存（146 -> 151）
  { at: 1950, dur: 380, addMsgs: 0, recall: 1 }, // 2. Claude Code 本地问（3 -> 4）
  { at: 3100, dur: 360, addMsgs: 6, recall: 0 }, // 3. Codex 本地存（151 -> 157）
  { at: 4200, dur: 380, addMsgs: 0, recall: 1 }, // 4. Claude 网页问（4 -> 5，随后静稳 1.07s）
] as const
const TOTAL_HOME_ADDED_MSGS = 11
const TOTAL_HOME_RECALLS = 2

const SEARCH_STEPS: ReadonlyArray<{ at: number; q: string }> = english
  ? [
    { at: 1300, q: '' },
    { at: 1600, q: 'b' },
    { at: 1720, q: 'bo' },
    { at: 1840, q: 'boo' },
    { at: 1960, q: 'book' },
    { at: 2080, q: 'books' },
    { at: 2200, q: 'booksh' },
    { at: 2320, q: 'booksho' },
    { at: 2440, q: 'bookshop' },
  ]
  : [
    { at: 1300, q: '' },
    { at: 1650, q: '书' },
    { at: 2050, q: '书店' },
  ]

// 官网只呈现能力效果，按钮文案与对比标签和正式 App 的付费入口分开拥有。
const heroCatalogs: MessageCatalogs = {
  'zh-CN': {
    ...messageCatalogs['zh-CN'],
    workspace: {
      ...messageCatalogs['zh-CN'].workspace,
      proValue: value => {
        const base = messageCatalogs['zh-CN'].workspace.proValue(value)
        return {
          ...base,
          actionLabel: '与另一个 AI 接着聊',
          example: {
            ...base.example,
            before: { ...base.example.before, label: '使用 Chat Memo 前' },
            after: { ...base.example.after, label: '使用 Chat Memo 后' },
          },
        }
      },
    },
  },
  en: {
    ...messageCatalogs.en,
    workspace: {
      ...messageCatalogs.en.workspace,
      proValue: value => {
        const base = messageCatalogs.en.workspace.proValue(value)
        return {
          ...base,
          actionLabel: 'Continue with another AI',
          example: {
            ...base.example,
            before: { ...base.example.before, label: 'Before Chat Memo' },
            after: { ...base.example.after, label: 'After Chat Memo' },
          },
        }
      },
    },
  },
}

const noop = (): void => {}
document.documentElement.dataset.platform = 'mac'
const navButtons = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>('.v1-brow .v1-pills:not(.v1-gear-pills) button')]
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v))
const prog = (t: number, t0: number, t1: number): number => clamp((t - t0) / (t1 - t0), 0, 1)
const lerp = (a: number, b: number, p: number): number => a + (b - a) * p
const easeOut = (p: number): number => 1 - Math.pow(1 - p, 3)

function setDatasetKey(key: 'press' | 'hover' | 'searchActive', value: string | null): void {
  const ds = document.documentElement.dataset
  if (value === null) {
    if (key in ds) delete ds[key]
  } else if (ds[key] !== value) {
    ds[key] = value
  }
}

function setSearchValue(query: string): boolean {
  const input = document.querySelector<HTMLInputElement>('.v1-rec-search input')
  if (!input) return false
  if (input.value === query) return true
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, query)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  return true
}

let caretMeasureCtx: CanvasRenderingContext2D | null = null
function updateSearchCaret(visible: boolean, query: string): void {
  const wrap = document.querySelector<HTMLElement>('.v1-rec-search')
  const input = wrap?.querySelector<HTMLInputElement>('input')
  if (!wrap || !input) return
  let caret = wrap.querySelector<HTMLSpanElement>('.demo-search-caret')
  if (!caret) {
    caret = document.createElement('span')
    caret.className = 'demo-search-caret'
    caret.setAttribute('aria-hidden', 'true')
    wrap.appendChild(caret)
  }
  if (!visible) {
    caret.classList.remove('is-on')
    return
  }
  if (!caretMeasureCtx) caretMeasureCtx = document.createElement('canvas').getContext('2d')
  if (caretMeasureCtx) {
    const style = getComputedStyle(input)
    caretMeasureCtx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    const textW = query ? caretMeasureCtx.measureText(query).width : 0
    const left = input.offsetLeft + parseFloat(style.paddingLeft || '0') + textW + 1
    caret.style.left = `${left.toFixed(1)}px`
  }
  caret.classList.add('is-on')
}

function disableDeepTabStops(): void {
  for (const element of document.querySelectorAll<HTMLElement>('.v1-scroll button:not(.memory-prompt.is-compact), .v1-scroll input, .v1-scroll a, .v1-gear-pills button, .v1-help, .v1-refresh')) {
    element.tabIndex = -1
  }
  for (const input of document.querySelectorAll<HTMLInputElement>('.v1-scroll input')) {
    input.readOnly = true
  }
}

type TouchTargets = { tabs?: CSSProperties; action?: CSSProperties }

type HomeDomCache = {
  rows: HTMLElement[]
  rowRelTops: number[]
  savedEl: HTMLElement | null
  takenEl: HTMLElement | null
  takenSubEl: HTMLElement | null
  totalEl: HTMLElement | null
  todaySaveBar: HTMLElement | null
  todayTakeBar: HTMLElement | null
}

type ConnectDomCache = {
  connectEl: HTMLElement | null
  targetY: number
}

function Projection(): React.JSX.Element {
  const [viewport, setViewport] = useState({ width: innerWidth, height: innerHeight })
  const [comparisonOpen, setComparisonOpen] = useState(false)
  const [localEnabledCount, setLocalEnabledCount] = useState(localSourceIds.length)
  const [pluginState, setPluginState] = useState<'none' | 'paired'>('paired')
  const [touchTargets, setTouchTargets] = useState<TouchTargets>({})
  const [activeTab, setActiveTab] = useState<HeroTab>('home')

  const outsideFocus = useRef<HTMLElement | null>(null)
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  // 全量静态数据仅生成一次；演示过程零整树 React 重排！
  const data = useMemo(() => fixture(english), [])
  const baseTotalMessages = useMemo(() => (data.storage ?? []).reduce((sum, item) => sum + item.messages, 0), [data])
  const conn = useMemo(() => buildConnection(localEnabledCount, pluginState), [localEnabledCount, pluginState])

  const clock = useRef({
    tab: 'home' as HeroTab,
    elapsed: 0,
    previous: 0,
    playing: false,
    frame: 0,
    inspecting: false,
    comparisonSeen: false,
    searchStep: 0,
    proOpened: false,
    proClosed: false,
    localCount: localSourceIds.length,
    pluginPaired: true,
    // 零布局抖动 DOM 缓存（每幕挂载或 resize 时测量一次，60fps 循环内零 reflow）
    homeDom: null as HomeDomCache | null,
    connectDom: null as ConnectDomCache | null,
    connectScrollAnim: null as Animation | null,
    connectScrolled: false,
    // 脏值检查，静态停留帧零 DOM 写入
    lastHomeTrackY: Number.NaN,
    lastSavedDelta: -1,
    lastRecalled: -1,
    lastSaveBarPct: -1,
    lastTakeBarPct: -1,
  })

  // 严格保留线上原尺寸比例：桌面端(width >= 640) 1:1 原生渲染，仅手机窄屏等比缩放。
  const virtualWidth = 1120
  const virtualHeight = 720
  const scaled = viewport.width < 640
  const canvasWidth = scaled ? virtualWidth : viewport.width
  const canvasHeight = scaled ? virtualHeight : viewport.height
  const scale = scaled ? Math.min(viewport.width / virtualWidth, viewport.height / virtualHeight) : 1

  function openComparison(manual: boolean): void {
    clock.current.inspecting = manual
    clock.current.comparisonSeen = true
    const active = parent !== window ? parent.document.activeElement : null
    outsideFocus.current = !manual && active !== frameElement ? active as HTMLElement | null : null
    setComparisonOpen(true)
  }

  function closeComparison(): void {
    clock.current.inspecting = false
    setComparisonOpen(false)
  }

  function clearTransient(): void {
    setDatasetKey('press', null)
    setDatasetKey('hover', null)
    setDatasetKey('searchActive', null)
    updateSearchCaret(false, '')
    if (clock.current.connectScrollAnim) {
      clock.current.connectScrollAnim.cancel()
      clock.current.connectScrollAnim = null
    }
    clock.current.connectScrolled = false
    const connectEl = document.querySelector<HTMLElement>('.v1-connect')
    if (connectEl) connectEl.style.transform = ''
  }

  function resetTabPlayback(tab: HeroTab): void {
    const state = clock.current
    state.elapsed = 0
    state.previous = 0
    state.comparisonSeen = false
    state.searchStep = 0
    state.proOpened = false
    state.proClosed = false
    state.homeDom = null
    state.connectDom = null
    state.lastHomeTrackY = Number.NaN
    state.lastSavedDelta = -1
    state.lastRecalled = -1
    state.lastSaveBarPct = -1
    state.lastTakeBarPct = -1
    clearTransient()
    if (tab === 'connect') {
      state.localCount = 0
      state.pluginPaired = false
      setLocalEnabledCount(0)
      setPluginState('none')
    } else {
      if (state.localCount !== localSourceIds.length) {
        state.localCount = localSourceIds.length
        setLocalEnabledCount(localSourceIds.length)
      }
      if (!state.pluginPaired) {
        state.pluginPaired = true
        setPluginState('paired')
      }
    }
    if (tab !== 'chats') setSearchValue('')
    document.querySelector<HTMLElement>('.v1-scroll')?.scrollTo({ top: 0 })
  }

  function changeTab(tab: Tab): void {
    if (!tabs.includes(tab as HeroTab)) return
    const next = tab as HeroTab
    const state = clock.current
    closeComparison()
    state.tab = next
    resetTabPlayback(next)
    setActiveTab(next)
    document.documentElement.dataset.scene = `${next}-0`
    if (parent !== window) {
      parent.postMessage({ type: 'chatmemo:hero:tab', tab: next }, location.origin)
    }
  }

  function selectTab(tab: HeroTab): void {
    const idx = tabs.indexOf(tab)
    if (idx >= 0 && clock.current.tab === tab) {
      closeComparison()
      resetTabPlayback(tab)
      return
    }
    navButtons()[idx]?.click()
  }

  function userClick(event: MouseEvent): void {
    const target = event.target as Element
    // 允许编排清空搜索后以原生 onSelect 重置右侧正文高亮，用户手动点击列表项仍拦住。
    if (!event.isTrusted && target.closest('.v1-chats-rows [data-record-id]')) return
    const navBtn = target.closest<HTMLButtonElement>('.v1-brow .v1-pills:not(.v1-gear-pills) button')
    if (navBtn) {
      // 用户点击当前已激活的 Tab 时也从该 Tab 开头重播并继续整套循环。
      if (event.isTrusted) {
        const idx = navButtons().indexOf(navBtn)
        if (idx >= 0 && tabs[idx] === clock.current.tab) {
          closeComparison()
          resetTabPlayback(clock.current.tab)
        }
      }
      return
    }
    if (target.closest('.v1-sheet-x')) return
    event.preventDefault()
    event.stopPropagation()
    // 演示入口只打开对比弹窗，拦住正式组件的方案与付费路径。
    if (event.isTrusted && clock.current.tab === 'chats' && target.closest('.memory-prompt.is-compact')) openComparison(true)
  }

  function measureHomeDom(): HomeDomCache | null {
    const rows = [...document.querySelectorAll<HTMLElement>('.recent-activity-section .v1-acts .v1-rec')]
    if (rows.length <= HOME_INCOMING_COUNT) return null
    const baseTop = rows[0].offsetTop
    const rowRelTops = rows.map(row => row.offsetTop - baseTop)
    return {
      rows,
      rowRelTops,
      savedEl: document.querySelector<HTMLElement>('.v1-tiles > :first-child .v1-tile-num b'),
      takenEl: document.querySelector<HTMLElement>('.v1-tiles > :nth-child(2) .v1-tile-num b'),
      takenSubEl: document.querySelector<HTMLElement>('.v1-tiles > :nth-child(2) .v1-tile-sub'),
      totalEl: document.querySelector<HTMLElement>('.v1-total-sum b'),
      todaySaveBar: document.querySelector<HTMLElement>('.v1-qt-bars.is-save i.is-today'),
      todayTakeBar: document.querySelector<HTMLElement>('.v1-qt-bars.is-take i.is-today'),
    }
  }

  function renderHomeFrame(elapsedMs: number): void {
    const state = clock.current
    if (!state.homeDom || !state.homeDom.rows[0]?.isConnected) {
      state.homeDom = measureHomeDom()
    }
    const dom = state.homeDom
    if (!dom) return

    const stopAt = (idx: number): number => -dom.rowRelTops[idx]
    let trackY = stopAt(HOME_INCOMING_COUNT)
    let savedDelta = 0
    let recalled = 0
    let saveBarProg = 0
    let takeBarProg = 0

    for (let k = 0; k < HOME_ARRIVALS.length; k++) {
      const ev = HOME_ARRIVALS[k]
      if (elapsedMs < ev.at) break
      const fromY = stopAt(HOME_INCOMING_COUNT - k)
      const toY = stopAt(HOME_INCOMING_COUNT - k - 1)
      const p = easeOut(prog(elapsedMs, ev.at, ev.at + ev.dur))
      trackY = lerp(fromY, toY, p)
      savedDelta += ev.addMsgs
      recalled += ev.recall
      if (ev.addMsgs > 0) saveBarProg = (savedDelta - ev.addMsgs + ev.addMsgs * p) / TOTAL_HOME_ADDED_MSGS
      if (ev.recall > 0) takeBarProg = (recalled - ev.recall + ev.recall * p) / TOTAL_HOME_RECALLS
    }

    // 仅在位移实际变化时更新 GPU 合成层（静稳停留期间零样式写入！）
    const roundedY = Math.round(trackY * 20) / 20
    if (roundedY !== state.lastHomeTrackY) {
      state.lastHomeTrackY = roundedY
      const { rows, rowRelTops } = dom
      for (let idx = 0; idx < rows.length; idx++) {
        const row = rows[idx]
        const visY = rowRelTops[idx] + trackY
        const op = clamp((visY + 28) / 28, 0, 1)
        const scVal = lerp(0.986, 1.0, op)
        row.style.opacity = op.toFixed(3)
        row.style.transform = `translate3d(0, ${trackY.toFixed(2)}px, 0) scale(${scVal.toFixed(4)})`
      }
    }

    if (savedDelta !== state.lastSavedDelta) {
      state.lastSavedDelta = savedDelta
      if (dom.savedEl) dom.savedEl.textContent = String(BASE_SAVED_TODAY + savedDelta)
      if (dom.totalEl) dom.totalEl.textContent = (baseTotalMessages + savedDelta).toLocaleString('en-US')
    }
    if (recalled !== state.lastRecalled) {
      state.lastRecalled = recalled
      if (dom.takenEl) dom.takenEl.textContent = String(BASE_TAKEN_TODAY + recalled)
      if (dom.takenSubEl) {
        dom.takenSubEl.textContent = english ? `${BASE_TAKEN_TOTAL + recalled} recalls total` : `累计互通 ${BASE_TAKEN_TOTAL + recalled} 次`
      }
    }
    const saveBarPct = Math.round(lerp(84, 100, saveBarProg) * 10) / 10
    if (saveBarPct !== state.lastSaveBarPct) {
      state.lastSaveBarPct = saveBarPct
      if (dom.todaySaveBar) dom.todaySaveBar.style.height = `${saveBarPct}%`
    }
    const takeBarPct = Math.round(lerp(66, 100, takeBarProg) * 10) / 10
    if (takeBarPct !== state.lastTakeBarPct) {
      state.lastTakeBarPct = takeBarPct
      if (dom.todayTakeBar) dom.todayTakeBar.style.height = `${takeBarPct}%`
    }

    setDatasetKey('press', elapsedMs >= 5650 && elapsedMs <= 5830 ? 'nav-chats' : null)
  }

  function renderChatsFrame(elapsedMs: number): void {
    const state = clock.current

    if (elapsedMs < 3700) {
      if (elapsedMs >= 1300) {
        for (let idx = 0; idx < SEARCH_STEPS.length; idx++) {
          if (elapsedMs >= SEARCH_STEPS[idx].at && state.searchStep <= idx) {
            if (!setSearchValue(SEARCH_STEPS[idx].q)) break
            state.searchStep = idx + 1
            setDatasetKey('searchActive', 'true')
            updateSearchCaret(true, SEARCH_STEPS[idx].q)
          }
        }
      }
      setDatasetKey('hover', null)
      setDatasetKey('press', null)
      return
    }

    // 3.70s – 4.48s: 清空搜索并重新选中首项以彻底清除右侧正文「书店」高亮与计数条，再轻按「在别的 AI 里接着聊」
    if (elapsedMs < 4480) {
      if (state.searchStep !== 99) {
        setSearchValue('')
        state.searchStep = 99
        requestAnimationFrame(() => {
          const activeBefore = document.activeElement as HTMLElement | null
          document.querySelector<HTMLElement>('.v1-chats-rows [data-record-id="claude-code-0"]')?.click()
          if (document.activeElement !== activeBefore && document.activeElement instanceof HTMLElement) {
            document.activeElement.blur()
          }
        })
      }
      setDatasetKey('searchActive', null)
      updateSearchCaret(false, '')
      setDatasetKey('hover', elapsedMs >= 4020 && elapsedMs < 4280 ? 'continue-cta' : null)
      setDatasetKey('press', elapsedMs >= 4280 && elapsedMs <= 4460 ? 'continue-cta' : null)
      return
    }

    // 4.48s – 7.88s: 弹出对比窗（3.40s）
    if (elapsedMs < 7880) {
      setDatasetKey('hover', null)
      setDatasetKey('press', null)
      if (!state.proOpened && !state.comparisonSeen) {
        state.proOpened = true
        setSearchValue('')
        openComparison(false)
      }
      return
    }

    // 7.88s – 8.48s: 先收起对比窗，停稳 0.40s 再轻按顶栏「连接」
    if (!state.proClosed) {
      state.proClosed = true
      if (!state.inspecting) closeComparison()
    }
    setDatasetKey('hover', null)
    setDatasetKey('press', elapsedMs >= 8280 && elapsedMs <= 8460 ? 'nav-connect' : null)
  }

  function measureConnectDom(): ConnectDomCache | null {
    const scroll = document.querySelector<HTMLElement>('.v1-scroll')
    const connectEl = document.querySelector<HTMLElement>('.v1-connect')
    if (!scroll || !connectEl) return null
    const web = document.querySelector<HTMLElement>('[aria-labelledby="cn-ext"]')
    const prev = connectEl.style.transform
    if (prev) connectEl.style.transform = ''
    let targetY = 420
    if (web) {
      // 直接锚定「网页 AI 对话」到顶栏下方 68px（不按未展开高度截断，确保先滑到未配对态再原地向下展开 8 家网页 AI 零跳位）。
      const raw = web.getBoundingClientRect().top - scroll.getBoundingClientRect().top + scroll.scrollTop - 68
      targetY = Math.max(0, raw)
    }
    if (prev) connectEl.style.transform = prev
    return { connectEl, targetY }
  }

  function renderConnectFrame(elapsedMs: number): void {
    const state = clock.current

    setDatasetKey('hover', elapsedMs >= 1050 && elapsedMs < 1330 ? 'enable-all' : null)
    setDatasetKey('press', elapsedMs >= 1330 && elapsedMs <= 1490 ? 'enable-all' : null)

    // 1.47s 起：严格按真实渲染顺序从上到下以 65ms 顺次点亮 6 个本机 AI
    if (elapsedMs >= 1470) {
      const want = clamp(Math.floor((elapsedMs - 1470) / 65) + 1, 0, localSourceIds.length)
      if (want !== state.localCount) {
        state.localCount = want
        setLocalEnabledCount(want)
      }
    }

    // 1.86s: 6 个本机开关全亮后，浏览器插件同步由「未配对」切换为「已配对」并展开 8 家网页 AI
    if (elapsedMs >= 1860 && !state.pluginPaired) {
      state.pluginPaired = true
      state.connectDom = null
      setPluginState('paired')
    }

    // 2.04s: 8 家网页 AI 渲染就位后，触发纯 GPU 合成线程 WAAPI 平滑下滚（1280ms），随后静稳停读 1.53s
    if (elapsedMs >= 2040 && !state.connectScrolled) {
      const dom = measureConnectDom()
      state.connectDom = dom
      if (dom?.connectEl) {
        state.connectScrolled = true
        if (state.connectScrollAnim) state.connectScrollAnim.cancel()
        const endTransform = `translate3d(0, ${(-dom.targetY).toFixed(1)}px, 0)`
        if (reduced.matches || typeof dom.connectEl.animate !== 'function') {
          dom.connectEl.style.transform = endTransform
        } else {
          state.connectScrollAnim = dom.connectEl.animate(
            [
              { transform: 'translate3d(0, 0, 0)' },
              { transform: endTransform },
            ],
            {
              duration: 1280,
              easing: 'cubic-bezier(0.32, 0.04, 0.20, 1)',
              fill: 'forwards',
            },
          )
        }
      }
    }
  }

  // 首次挂载与切页时同步定格首帧（useLayoutEffect 避免首帧出现 16ms 跳动）
  useLayoutEffect(() => {
    document.documentElement.dataset.scene = `${activeTab}-0`
    clock.current.homeDom = null
    clock.current.connectDom = null
    if (activeTab === 'home') {
      renderHomeFrame(clock.current.elapsed)
    } else if (activeTab === 'connect') {
      const sc = document.querySelector<HTMLElement>('.v1-scroll')
      if (sc) sc.scrollTop = 0
      renderConnectFrame(clock.current.elapsed)
    }
    disableDeepTabStops()
  }, [activeTab, viewport])

  useEffect(() => {
    // 原生弹窗会聚焦标题；自动演示不能抢走官网其他位置的焦点。
    if (!comparisonOpen) return
    const action = document.querySelector<HTMLButtonElement>('.v1-value-cta')
    if (action) action.tabIndex = -1
    if (!outsideFocus.current) return
    ;(frameElement as HTMLElement | null)?.blur()
    outsideFocus.current.focus({ preventScroll: true })
  }, [comparisonOpen])

  useEffect(() => {
    const state = clock.current
    function stop(): void {
      cancelAnimationFrame(state.frame)
      state.frame = 0
      state.previous = 0
      state.connectScrollAnim?.pause()
    }
    function tick(now: number): void {
      state.frame = 0
      if (!state.playing || reduced.matches || document.hidden) {
        state.previous = 0
        return
      }
      if (state.inspecting) {
        state.previous = 0
        state.frame = requestAnimationFrame(tick)
        return
      }
      if (state.previous) {
        state.elapsed += Math.min(50, now - state.previous)
      }
      state.previous = now

      if (state.elapsed >= DURATION[state.tab]) {
        navButtons()[(tabs.indexOf(state.tab) + 1) % tabs.length]?.click()
      }

      if (state.tab === 'home') renderHomeFrame(state.elapsed)
      else if (state.tab === 'chats') renderChatsFrame(state.elapsed)
      else renderConnectFrame(state.elapsed)

      state.frame = requestAnimationFrame(tick)
    }
    function resume(): void {
      if (state.playing && !reduced.matches && !document.hidden && !state.frame) {
        if (state.connectScrollAnim?.playState === 'paused') state.connectScrollAnim.play()
        state.frame = requestAnimationFrame(tick)
      }
    }
    const receive = (event: MessageEvent): void => {
      if (event.origin !== location.origin || event.source !== parent) return
      if (event.data?.type === 'chatmemo:hero:select-tab') {
        const button = navButtons()[tabs.indexOf(event.data.tab)]
        if (button) button.click()
        return
      }
      if (event.data?.type !== 'chatmemo:hero:playback' || typeof event.data.playing !== 'boolean') return
      state.playing = event.data.playing
      if (state.playing) resume()
      else stop()
    }
    const visibility = (): void => {
      if (document.hidden || reduced.matches) stop()
      else resume()
    }
    const resize = (): void => setViewport({ width: innerWidth, height: innerHeight })
    addEventListener('message', receive)
    addEventListener('resize', resize)
    document.addEventListener('visibilitychange', visibility)
    reduced.addEventListener('change', visibility)

    // CSS 已配 font-display: swap；最多等 250ms 即派发就绪，防止弱网字体阻塞手机端开播。
    let readySent = false
    const notifyReady = (): void => {
      if (readySent) return
      readySent = true
      if (parent !== window) {
        parent.postMessage({ type: 'chatmemo:hero:ready' }, location.origin)
      }
    }
    const readyTimer = setTimeout(notifyReady, 250)
    void document.fonts.ready.then(notifyReady)

    return () => {
      clearTimeout(readyTimer)
      stop()
      removeEventListener('message', receive)
      removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', visibility)
      reduced.removeEventListener('change', visibility)
    }
  }, [])

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const buttons = navButtons()
      if (buttons.length !== tabs.length) {
        setTouchTargets({})
        return
      }
      const first = buttons[0].getBoundingClientRect()
      const last = buttons.at(-1)!.getBoundingClientRect()
      const tabsWidth = Math.max(132, last.right - first.left + 44)
      const tabsCenter = (first.left + last.right) / 2
      const tabsTarget = {
        left: tabsCenter - tabsWidth / 2,
        top: (first.top + first.bottom) / 2 - 22,
        width: tabsWidth,
        height: 44,
      }
      const action = comparisonOpen ? null : document.querySelector<HTMLButtonElement>('.memory-prompt.is-compact')
      const rect = action?.getBoundingClientRect()
      setTouchTargets({
        tabs: tabsTarget,
        action: rect && rect.width > 0 && rect.height > 0 ? {
          left: rect.left + rect.width / 2 - Math.max(44, rect.width) / 2,
          top: rect.top + rect.height / 2 - 22,
          width: Math.max(44, rect.width),
          height: 44,
        } : undefined,
      })
    })
    return () => cancelAnimationFrame(frame)
  }, [activeTab, viewport, comparisonOpen])

  return (
    <>
      <div
        className={`hero-product-canvas${scaled ? ' is-scaled' : ''}`}
        onClickCapture={userClick}
        style={{
          width: canvasWidth,
          height: canvasHeight,
          transform: scaled ? `scale(${scale})` : undefined,
          left: scaled ? (viewport.width - canvasWidth * scale) / 2 : 0,
          '--hero-scale': scale,
          '--hero-width': `${canvasWidth}px`,
          '--hero-height': `${canvasHeight}px`,
        } as CSSProperties}
      >
        <div className="desktop-viewport">
          <V1Window
            data={data}
            conn={conn}
            actions={{ ...actions, enableAllSaving: () => setLocalEnabledCount(localSourceIds.length) }}
            settingsActions={settingsActions}
            refresh={{ updatedAt: Date.UTC(2026, 10, 5, 6, 40), now: Date.UTC(2026, 10, 5, 6, 41), busy: false, read: noop }}
            modelConfiguration={comparisonOpen ? <ProSheet onClose={closeComparison} /> : undefined}
            onConnectionPresence={noop}
            onTab={changeTab}
            nPill="apple-lens"
            width={canvasWidth}
            height={canvasHeight}
            initialTab="home"
            initialConversationId="claude-code-0"
            guide={null}
            tryOnce={null}
            recentActivityLayout="content"
          />
        </div>
      </div>
      <div className="hero-touch-targets" aria-hidden="true">
        {touchTargets.tabs && (
          <div
            className="hero-touch-target is-tabs"
            style={touchTargets.tabs}
            onTouchStart={(event) => {
              const t = event.touches[0]
              touchStart.current = t ? { x: t.clientX, y: t.clientY } : null
            }}
            onTouchEnd={(event) => {
              const start = touchStart.current
              touchStart.current = null
              const t = event.changedTouches[0]
              if (!start || !t || Math.hypot(t.clientX - start.x, t.clientY - start.y) > 10) return
              const rect = event.currentTarget.getBoundingClientRect()
              const index = Math.min(tabs.length - 1, Math.max(0, Math.floor((t.clientX - rect.left) / rect.width * tabs.length)))
              selectTab(tabs[index])
            }}
          />
        )}
        {touchTargets.action && (
          <div
            className="hero-touch-target is-action"
            style={touchTargets.action}
            onTouchStart={(event) => {
              const t = event.touches[0]
              touchStart.current = t ? { x: t.clientX, y: t.clientY } : null
            }}
            onTouchEnd={(event) => {
              const start = touchStart.current
              touchStart.current = null
              const t = event.changedTouches[0]
              if (!start || !t || Math.hypot(t.clientX - start.x, t.clientY - start.y) > 10) return
              openComparison(true)
            }}
          />
        )}
      </div>
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <I18nProvider initialLocale={locale} catalogs={heroCatalogs}>
    <Projection />
  </I18nProvider>,
)
