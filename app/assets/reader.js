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
function markdown(s) {
  try {
    return renderMarkdown(s)
  } catch {
    return '<div class="plain">' + esc(s) + '</div>'
  }
}
function renderMarkdown(s) {
  let math = []
  const text = s.replace(
    /(?:\x60{3}[\s\S]*?\x60{3}|\x60[^\x60\n]*\x60)|(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\(.+?\\\)|\$[^\s$][^$\n]*?\$)/g,
    (all, f) => (f ? 'WAMATH' + (math.push(f) - 1) + 'END' : all),
  )
  let html = DOMPurify.sanitize(marked.parse(text, { breaks: true }), {
    USE_PROFILES: { html: true },
    FORBID_TAGS: [
      'style',
      'form',
      'input',
      'button',
      'textarea',
      'select',
      'video',
      'audio',
      'iframe',
      'object',
      'embed',
    ],
    ALLOW_DATA_ATTR: false,
    FORBID_ATTR: ['style', 'id', 'name', 'srcset'],
  })
  return html.replace(/WAMATH(\d+)END/g, (s, n) => esc(math[n] || s))
}
function messageHTML(m, i) {
  const files = (m.files || [])
    .map((id) => {
      const f = loadFile(id)
      return f.startsWith('data:image/jpeg;base64,')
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
    '<div class="answer"' +
    attrs +
    '>' +
    (m.think
      ? '<details><summary>思考过程</summary><div class="plain">' +
        esc(m.think) +
        '</div></details>'
      : '') +
    (pending
      ? '<div class="plain">' +
        esc(m.content || m.progress || '正在思考…') +
        '</div>'
      : markdown(m.content)) +
    (m.error || (m.pending && !pending)
      ? '<div class="danger">' + esc(m.error || '生成已中断') + '</div>'
      : '') +
    (m.queries?.length
      ? '<div class="plain"><small>' +
        m.queries.map((q, i) => '⌕ ' + (i + 1) + ' · ' + esc(q)).join('<br>') +
        '</small></div>'
      : '') +
    Search.citations(m) +
    '<div class="status">' +
    esc(m.model) +
    (m.star ? ' ★' : '') +
    '　•••</div></div>'
  )
}
async function decorate() {
  const box = $('.chat')
  if (!box) return
  try {
    if (/[\\$]/.test(box.textContent)) {
      await library('katex')
      await library('auto-render')
      renderMathInElement(box, {
        throwOnError: false,
        trust: false,
        maxSize: 8,
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '\\[', right: '\\]', display: true },
          { left: '\\(', right: '\\)', display: false },
          { left: '$', right: '$', display: false },
        ],
      })
    }
    for (const el of box.querySelectorAll('pre code:not([data-ready])')) {
      el.dataset.ready = 1
      if (
        el.classList.contains('language-mermaid') &&
        el.textContent.length < 10000
      ) {
        await library('mermaid')
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'dark',
          flowchart: { htmlLabels: false },
        })
        const source = el.textContent
        if (/%%\{|click\s|<|javascript:/i.test(source)) continue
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
        await library('highlight')
        hljs.highlightElement(el)
      }
    }
  } catch (e) {
    console.warn(e.message)
  }
}
function refreshMessage(t, done = false) {
  if (thread !== t || !['read', 'chat'].includes(page)) return
  let stick = follow,
    el = $('.chat'),
    y = el.scrollTop
  if (done) {
    position = y
    render()
  } else {
    let i = t.messages.length - 1,
      node = el.lastElementChild,
      open = node.querySelector('details[open]')
    node.outerHTML = messageHTML(t.messages[i], i)
    if (open && el.lastElementChild.querySelector('details'))
      el.lastElementChild.querySelector('details').open = true
  }
  if (stick) scrollEnd()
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
  if (held) {
    held = false
    return
  }
  let target = e.target,
    button = target.closest('button[data-action]')
  if (button) {
    trigger(actions[button.dataset.action])
    return
  }
  if (target.closest('summary')) return
  let article = target.closest('[data-msg]')
  if (!article) return
  if (target.closest('a')) {
    e.preventDefault()
    Watch.copy(target.closest('a').href)
    notice('已复制链接')
    return
  }
  let item = target.closest('pre,table,.katex-display,.katex,img')
  if (item) {
    expanded = item.outerHTML
    zoom = 1
    go('zoom')
    return
  }
  if (target.closest('.status,.bubble')) openMessage(+article.dataset.msg)
  else if (page === 'chat') go('read')
  else back()
})
face.addEventListener('contextmenu', (e) => {
  if (!e.target.closest('textarea,input')) e.preventDefault()
})
face.onpointerdown = (e) => {
  held = false
  touch = [e.clientX, e.clientY]
  let a = e.target.closest('[data-msg]')
  if (a)
    holdTimer = setTimeout(() => {
      held = true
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
    touch[0] < 76 &&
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
