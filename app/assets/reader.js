const loads = {}
function library(name) {
  return (
    loads[name] ||
    (loads[name] = new Promise((ok, no) => {
      let script = document.createElement('script')
      script.src = name + '.min.js'
      script.onload = ok
      script.onerror = () => no(Error('加载失败 ' + name))
      document.head.appendChild(script)
    }))
  )
}
function disclosure(kind, glyph, title, body) {
  return (
    '<details class="annotation ' +
    kind +
    '"><summary>' +
    icon(glyph) +
    '<span>' +
    esc(title) +
    '</span>' +
    icon('down') +
    '</summary>' +
    body +
    '</details>'
  )
}
function activityLabel(m) {
  const label = m.progress || '正在思考…'
  return (
    '<div class="activity-label">' +
    icon(
      label.includes('搜')
        ? 'search'
        : label.includes('资料')
          ? 'globe'
          : 'assist',
    ) +
    '<span>' +
    esc(label) +
    '</span></div>'
  )
}
function messageHTML(m, i) {
  const files = (m.files || [])
    .map((id) => {
      const f = loadFile(id)
      if (
        m.role === 'assistant' &&
        /^data:image\/(jpeg|png|webp);base64,/.test(f)
      )
        return '<img data-generated="true" alt="生成图片" src="' + esc(f) + '">'
      return /^data:image\/(jpeg|png|webp);base64,/.test(f)
        ? '<img src="' + esc(f) + '">'
        : '<small>PDF 文档</small>'
    })
    .join('')
  const attrs = ' data-msg="' + i + '"'
  if (m.role === 'user')
    return (
      '<div class="bubble"' + attrs + '>' + files + esc(m.content) + '</div>'
    )
  const pending = m.pending && running?.id === m.id
  return (
    '<div class="answer' +
    (pending ? ' streaming' : '') +
    '"' +
    attrs +
    '>' +
    (m.think
      ? disclosure(
          'thought',
          'assist',
          pending && !m.content && !m.progress ? '正在思考' : '思考过程',
          '<div class="thought-body">' + esc(m.think) + '</div>',
        )
      : '') +
    '<div class="prose">' +
    (m.content
      ? markdown(
          pending && prefs.visual ? Visual.streaming(m.content) : m.content,
        )
      : pending
        ? m.think && !m.progress
          ? ''
          : activityLabel(m)
        : '') +
    '</div>' +
    (m.error || (m.pending && !pending)
      ? '<div class="danger">' + esc(m.error || '生成已中断') + '</div>'
      : '') +
    files +
    Memory.badge(m) +
    Search.citations(m) +
    '<div class="status">' +
    (pending ? '<b>生成中</b>' : '') +
    '<span>' +
    esc(m.model) +
    '</span>' +
    (m.star ? ' ★' : '') +
    icon('more') +
    '</div></div>'
  )
}
function decorate(box = $('.chat'), final = true) {
  if (!box) return
  try {
    typeset(box)
    fitMath(box, !final)
    for (const table of box.querySelectorAll('table,pre')) markOverflow(table)
    if (!final) return
    for (const el of box.querySelectorAll('pre code:not([data-ready])')) {
      el.dataset.ready = 1
      const kind = ['chart', 'mermaid', 'svg', 'html'].find((k) =>
        el.classList.contains('language-' + k),
      )
      if (prefs.visual && kind) {
        if (el.closest('.answer')?.classList.contains('streaming')) {
          delete el.dataset.ready
          continue
        }
        Visual.queue(el, kind, renderCode)
      } else renderCode(el).catch(() => {})
    }
  } catch (e) {
    console.warn(e.message)
  }
}
let diagramsReady = false
async function renderCode(el) {
  if (
    el.classList.contains('language-mermaid') &&
    el.textContent.length < 10000
  ) {
    await library('mermaid')
    if (!el.isConnected) {
      el.dataset.retry = 1
      return
    }
    if (!diagramsReady)
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        theme: 'dark',
        flowchart: { htmlLabels: false },
      })
    diagramsReady = true
    const source = el.textContent
    if (/%%\{|click\s|<|javascript:/i.test(source)) return
    mermaid.mermaidAPI.render(
      'g' + Math.random().toString(36).slice(2),
      source,
      (svg) => {
        el.parentElement.className = 'diagram'
        el.innerHTML = DOMPurify.sanitize(svg, {
          USE_PROFILES: { svg: true, svgFilters: true },
          FORBID_TAGS: ['foreignObject', 'script', 'a'],
        })
      },
    )
  } else if (el.classList.contains('language-svg')) {
    el.parentElement.className = 'diagram'
    el.innerHTML = DOMPurify.sanitize(el.textContent, {
      USE_PROFILES: { svg: true },
      FORBID_TAGS: [
        'style',
        'foreignObject',
        'a',
        'use',
        'image',
        'animate',
        'set',
      ],
      FORBID_ATTR: ['style', 'href', 'xlink:href'],
    })
  } else {
    if (el.textContent.length > 50000) return
    await library('highlight')
    hljs.highlightElement(el)
  }
}
function refreshMessage(t, done = false) {
  if (thread !== t || !['read', 'chat'].includes(page)) return
  const el = $('.chat'),
    i = t.messages.length - 1,
    m = t.messages[i],
    node = el.lastElementChild
  node.classList.toggle('streaming', !done)
  const stick = follow,
    y = el.scrollTop
  const template = document.createElement('template')
  template.innerHTML = messageHTML(m, i)
  const next = template.content.firstElementChild
  const prev = node.querySelector('.prose'),
    updated = next.querySelector('.prose')
  // Preserve completed blocks and their local scroll offsets while the tail changes.
  const blocks = Array.from(updated.childNodes)
  let n = 0
  for (const part of blocks) {
    const old = prev.childNodes[n]
    const signature = part.outerHTML || part.textContent
    if (old && old.markup === signature) {
      n++
      continue
    }
    while (prev.childNodes.length > n) prev.lastChild.remove()
    part.markup = signature
    prev.appendChild(part)
    n++
  }
  while (prev.childNodes.length > n) prev.lastChild.remove()
  for (const panel of next.querySelectorAll('.annotation')) {
    const previous = node.querySelector(
      panel.classList.contains('thought') ? '.thought' : '.sources',
    )
    if (previous?.open) panel.open = true
  }
  while (node.firstChild !== prev) node.firstChild.remove()
  while (node.lastChild !== prev) node.lastChild.remove()
  while (next.firstChild !== updated) node.insertBefore(next.firstChild, prev)
  updated.remove()
  node.append(...Array.from(next.childNodes))
  decorate(prev, done)
  if (done) cacheConversation(el)
  if (done && page === 'chat') {
    $('.bar .model')?.classList.remove('responding')
    const stopButton = $('.dock .primary')
    if (stopButton)
      stopButton.outerHTML = ib('mic', Speech.begin, '录音', 'primary')
  }
  el.scrollTop = y
  if (stick) scrollEnd()
}
let hideTools, hideProgress
function showTools() {
  const controls = $('.reader-tools')
  if (!controls) return
  controls.hidden = !controls.hidden
  clearTimeout(hideTools)
  hideTools = setTimeout(() => (controls.hidden = true), 4500)
}
function readerControls() {
  const change = (key, step) => {
    const el = $('.chat')
    const anchor = readingAnchor(el)
    prefs[key] = ((prefs[key] ?? 1) + step + 3) % 3
    savePrefs()
    layoutReader(el)
    fitMath(el)
    restoreAnchor(el, anchor)
    const buttons = document.querySelectorAll(
      '.reader-tools > div:last-child button',
    )
    buttons[0].textContent = '字 ' + ['小', '中', '大'][prefs.size]
    buttons[1].textContent = ['紧凑', '标准', '舒适'][prefs.density ?? 1]
    for (const b of buttons) b.setAttribute('aria-label', b.textContent)
    clearTimeout(hideTools)
    hideTools = setTimeout(() => {
      const controls = $('.reader-tools')
      if (controls) controls.hidden = true
    }, 4500)
  }
  return (
    (isSquare()
      ? '<svg class="progress" viewBox="0 0 4 100" preserveAspectRatio="none"><path d="M2 0 V100" pathLength="100"/></svg>'
      : '<svg class="progress" viewBox="0 0 100 100"><path d="M93.3 25 A50 50 0 0 1 93.3 75" pathLength="100"/></svg>') +
    '<div class="reader-tools" hidden><div>' +
    btn('顶部', () => {
      $('.chat').scrollTop = 0
      showTools()
    }) +
    btn('退出', back) +
    btn('底部', () => {
      scrollEnd()
      showTools()
    }) +
    '</div><div>' +
    btn('字 ' + ['小', '中', '大'][prefs.size], () => change('size', 1)) +
    btn(['紧凑', '标准', '舒适'][prefs.density ?? 1], () =>
      change('density', 1),
    ) +
    '</div></div>'
  )
}
function readingAnchor(box) {
  const ref = box.getBoundingClientRect().top + box.clientHeight * 0.42
  const blocks = box.querySelectorAll('.bubble,.prose > *')
  for (let i = 0; i < blocks.length; i++) {
    const r = blocks[i].getBoundingClientRect()
    if (r.bottom > ref) return [i, (ref - r.top) / Math.max(1, r.height)]
  }
}
function restoreAnchor(box, anchor) {
  if (!anchor) return
  const block = box.querySelectorAll('.bubble,.prose > *')[anchor[0]]
  if (!block) return
  const r = block.getBoundingClientRect()
  box.scrollTop +=
    r.top +
    r.height * anchor[1] -
    box.getBoundingClientRect().top -
    box.clientHeight * 0.42
  position = box.scrollTop
}
function readerLayoutKey(el) {
  return [el.className, el.clientWidth, prefs.size, prefs.density].join('|')
}
function layoutReader(el) {
  const diameter = Math.min(face.clientWidth, face.clientHeight)
  const radius = diameter * 0.48
  const half = Math.round(diameter * (page === 'read' ? 0.402 : 0.386))
  const inset = diameter / 2 - Math.sqrt(radius * radius - half * half)
  if (!isSquare()) el.style.width = 2 * half + 'px'
  el.style.fontSize =
    Math.round(diameter * [0.049, 0.055, 0.064][prefs.size]) + 'px'
  if (page === 'read' && !isSquare())
    el.style.padding = Math.ceil(inset) + 'px 0'
  el.style.setProperty('--leading', [1.4, 1.51, 1.62][prefs.density ?? 1])
}
// Keep at most the current conversation. Memory actions carry render-local IDs.
let readerCache
const rowFields = [
  'content',
  'star',
  'think',
  'model',
  'files',
  'sources',
  'queries',
  'search',
  'searched',
  'error',
]
function cacheConversation(el) {
  readerCache = thread.messages.some((m) => m.pending || m.memoryId)
    ? null
    : {
        thread,
        visual: prefs.visual,
        el,
        rows: thread.messages.map((message) => ({
          message,
          values: rowFields.map((k) => message[k]),
        })),
      }
}
function mountChat() {
  const current = thread,
    messages = current.messages
  let el = $('.chat')
  const reuse =
    readerCache &&
    readerCache.thread === current &&
    readerCache.visual === prefs.visual &&
    readerCache.rows.length === messages.length &&
    readerCache.rows.every(
      ({ message, values }, i) =>
        message === messages[i] &&
        !message.pending &&
        !message.memoryId &&
        rowFields.every((k, j) => values[j] === message[k]),
    )
  if (reuse) {
    const placeholder = el
    el = readerCache.el
    el.className = placeholder.className
    el.style.cssText = ''
    placeholder.replaceWith(el)
  } else {
    el.innerHTML = messages.map(messageHTML).join('')
    cacheConversation(el)
  }
  layoutReader(el)
  if (reuse) {
    Visual.resume(el)
    for (const code of el.querySelectorAll('code[data-retry]')) {
      delete code.dataset.retry
      renderCode(code).catch(() => {})
    }
    if (el.layoutKey !== readerLayoutKey(el)) fitMath(el)
  } else decorate(el)
  el.layoutKey = readerLayoutKey(el)
  el.scrollTop = position
  const progress = $('.progress')
  el.onscroll = () => {
    if (!el.isConnected) return
    position = current.pos = el.scrollTop
    const max = el.scrollHeight - el.clientHeight
    follow = max - position < 28
    if (progress) {
      progress.style.opacity = '1'
      progress.firstChild.style.strokeDashoffset = String(
        (-78 * position) / Math.max(1, max),
      )
      clearTimeout(hideProgress)
      hideProgress = setTimeout(() => (progress.style.opacity = '0'), 950)
    }
  }
  document.fonts.ready.then(() => {
    if (!el.isConnected) return
    if (!reuse && el.querySelector('.katex')) fitMath(el)
    if (follow && running?.t === current) scrollEnd()
    else el.scrollTop = position
  })
}

let touch,
  held = false,
  holdTimer
function trigger(fn) {
  try {
    Promise.resolve(fn()).catch(fail)
  } catch (e) {
    fail(e)
  }
}
face.addEventListener('click', (e) => {
  if(e.target.matches('.period-menu')){closePeriod();return}
  if (held) {
    held = false
    return
  }
  if (e.target.closest('button,summary')) tactile()
  if (e.target.closest('.plot-focus')) return
  let target = e.target,
    button = target.closest('button[data-action]')
  if (button) {
    trigger(actions[button.dataset.action])
    return
  }
  if (
    target.closest('summary') ||
    (target.closest('.visual') && !target.closest('pre'))
  )
    return
  let article = target.closest('[data-msg]')
  if (!article) return
  if (target.closest('a')) {
    e.preventDefault()
    if (!target.closest('a[href]')) return
    Watch.copy(target.closest('a').href)
    notice('已复制链接')
    return
  }
  let item = target.closest('pre,table,.equation,.inline-eq,img')
  if (item) {
    const copy = item.cloneNode(true)
    copy.classList.remove('pan-more')
    generatedPreview = item.matches('img[data-generated]')
    expanded = copy.outerHTML
    zoom = 1
    go('zoom')
    return
  }
  if (target.closest('.status,.bubble')) openMessage(+article.dataset.msg)
  else if (page === 'chat') go('read')
  else showTools()
})
face.addEventListener('contextmenu', (e) => {
  if (!e.target.closest('textarea,input')) e.preventDefault()
})
face.onpointerdown = (e) => {
  held = false
  touch = [
    e.clientX,
    e.clientY,
    e.target.closest('table,pre,.equation,.inline-eq,.big,.visual'),
  ]
  let a = e.target.closest('[data-msg]')
  if (a)
    holdTimer = setTimeout(() => {
      held = true
      tactile(true)
      openMessage(+a.dataset.msg)
    }, 550)
}
face.onpointermove = (e) => {
  if (touch && Math.hypot(e.clientX - touch[0], e.clientY - touch[1]) > 12)
    clearTimeout(holdTimer)
}
face.onpointercancel = () => {
  clearTimeout(holdTimer)
  touch = null
}
face.onpointerup = (e) => {
  clearTimeout(holdTimer)
  if (
    touch &&
    !touch[2] &&
    touch[0] < face.clientWidth * 0.16 &&
    e.clientX - touch[0] > 75 &&
    Math.abs(e.clientY - touch[1]) < 60
  ) {
    held = true
    back()
  }
  touch = null
}
document.onkeydown = (e) => {
  if (e.key === 'Escape') back()
  if (
    typeof Watch.edit !== 'function' &&
    page === 'input' &&
    e.key === 'Enter' &&
    !e.shiftKey &&
    !e.isComposing
  ) {
    e.preventDefault()
    trigger(send)
  }
}
window.addEventListener('error', (e) => notice(e.message))
window.addEventListener('unhandledrejection', (e) => fail(e.reason))
if (prefs.start === 'home') page = 'home'
if (prefs.start === 'chat') {
  const last = index.find((x) => !x.deleted && !x.archived)
  if (last) {
    thread = read('chat.' + last.id)
    position = thread.pos || 0
    page = 'chat'
  }
}
render()
setInterval(() => {
  let el = $('.clock:not(.live)')
  if (el && !el.querySelector('button'))
    el.textContent = new Date().toTimeString().slice(0, 5)
}, 15000)
