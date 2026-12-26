// Tokenize before Markdown consumes backslashes, underscores and emphasis.
function formulaToken(src) {
  const left = ['$$', '\\[', '\\(', '$'].find((x) => src.startsWith(x))
  if (!left) return
  const block = left === '$$' || left === '\\['
  const right = left === '\\[' ? '\\]' : left === '\\(' ? '\\)' : left
  if (left === '$' && /\s/.test(src[1])) return
  let depth = 0
  for (let i = left.length; i < src.length; i++) {
    if (!block && src[i] === '\n') return
    if (!depth && src.startsWith(right, i)) {
      const tex = src.slice(left.length, i)
      if (
        !tex.trim() ||
        (left === '$' &&
          (/\s$/.test(tex) ||
            (/^\d[\d,.]*\s/.test(tex) && /^\d/.test(src[i + 1]))))
      )
        return
      return {
        type: 'formula',
        raw: src.slice(0, i + right.length),
        tex,
        block,
      }
    }
    if (src[i] === '\\') i++
    else if (src[i] === '{') depth++
    else if (src[i] === '}' && depth) depth--
  }
}
function inlineFormula(src) {
  const token = formulaToken(src)
  if (token) return token
  // Keep incomplete delimiters visible until the next stream update.
  if (src.startsWith('\\(') || src.startsWith('\\[') || src.startsWith('$$')) {
    return { type: 'formula', raw: src.split('\n', 1)[0], incomplete: true }
  }
}
function formulaHTML(t) {
  if (t.incomplete) return esc(t.raw)
  return (
    '<span class="' +
    (t.block ? 'equation' : 'inline-eq') +
    '">' +
    esc(t.raw) +
    '</span>'
  )
}
marked.use({
  extensions: [
    {
      name: 'formula',
      level: 'inline',
      start: (s) => s.search(/\$|\\[([]/),
      tokenizer: inlineFormula,
      renderer: formulaHTML,
    },
    {
      name: 'displayFormula',
      level: 'block',
      start: (s) => s.search(/^(?:\$\$|\\\[)/m),
      tokenizer(s) {
        if (!s.startsWith('$$') && !s.startsWith('\\[')) return
        const t = formulaToken(s)
        if (t && /^[ \t]*(?:\n|$)/.test(s.slice(t.raw.length)))
          return { ...t, type: 'displayFormula' }
      },
      renderer: formulaHTML,
    },
  ],
  renderer: {
    text: (s) =>
      s.replace(
        /(\d(?:\.\d+)?) (kg|km|mm|cm|m|s|ms|Hz|N|Pa|J|V|A|W|T|mol|°C)(?![A-Za-z])/g,
        '$1&nbsp;$2',
      ),
    html: (s) => (/^<br\s*\/?>$/i.test(s) ? '<br>' : esc(s)),
    image(href, title, text) {
      if (/^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(href))
        return '<img alt="' + esc(text) + '" src="' + href + '">'
      return /^https?:\/\//i.test(href)
        ? '<a href="' + esc(href) + '">' + esc(text || '图片链接') + '</a>'
        : esc(text)
    },
  },
})
function markdown(s) {
  try {
    return DOMPurify.sanitize(marked.parse(s, { gfm: true, breaks: true }), {
      ALLOWED_TAGS:
        'p br strong em del ul ol li input blockquote hr h1 h2 h3 h4 h5 h6 pre code table thead tbody tr td th a img span'.split(
          ' ',
        ),
      ALLOWED_ATTR:
        'class href src alt align start type checked disabled'.split(' '),
      ALLOW_DATA_ATTR: false,
      ALLOWED_URI_REGEXP: /^https?:\/\//i,
    })
  } catch {
    return '<div class="plain">' + esc(s) + '</div>'
  }
}
const mathCache = new Map()
function typeset(root) {
  for (const el of root.querySelectorAll(
    '.inline-eq:not([data-ready]),.equation:not([data-ready])',
  )) {
    const source = el.textContent,
      t = formulaToken(source)
    if (!t) continue
    el.dataset.ready = '1'
    el.dataset.source = source
    try {
      let html = mathCache.get(source)
      if (!html) {
        html = katex.renderToString(t.tex, {
          displayMode: t.block,
          trust: false,
          throwOnError: true,
          strict: 'ignore',
          output: 'html',
          maxSize: 12,
          maxExpand: 500,
        })
        if (html.length < 32000) {
          if (mathCache.size >= 48)
            mathCache.delete(mathCache.keys().next().value)
          mathCache.set(source, html)
        }
      }
      el.innerHTML = html
    } catch {
      el.classList.add('tex-source')
    }
  }
}
function fitMath(root, incremental = false) {
  if (!root.isConnected) return
  const nodes = Array.from(
    root.querySelectorAll('.equation,.inline-eq'),
  ).filter((el) => !incremental || !el.fitted)
  for (const el of nodes) {
    el.fitted = true
    el.style.fontSize = ''
    el.classList.remove('wide-eq', 'pan-more')
    el.onscroll = null
  }
  const sizes = nodes.map((el) => [
    el,
    el.parentElement.clientWidth || root.clientWidth,
    Math.max(el.scrollWidth, el.getBoundingClientRect().width),
  ])
  for (const [el, width, actual] of sizes) {
    if (actual > width + 1 && width) {
      el.classList.add('wide-eq')
      el.style.fontSize = Math.max(0.87, (width - 3) / actual) + 'em'
    }
  }
  for (const el of nodes) {
    if (el.classList.contains('wide-eq')) markOverflow(el)
  }
}
function markOverflow(el) {
  const update = () =>
    el.classList.toggle(
      'pan-more',
      el.scrollWidth - el.clientWidth - el.scrollLeft > 4,
    )
  el.onscroll = update
  update()
}
