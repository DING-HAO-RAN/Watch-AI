const assert = require('node:assert/strict')
const samples = require('./reader-samples.json')
module.exports = async function readerTests(p) {
  const formulas = [
    '\\frac{1}{1+\\frac{a}{b}}+\\sqrt[3]{x^2+y^2}',
    '\\lim_{x\\to 0}\\frac{\\sin x}{x}=1,\\quad f\\prime(x),\\quad \\int_0^1 x^2\\,dx',
    '\\sum_{k=1}^n\\binom{n}{k}p^k(1-p)^{n-k}',
    '\\begin{cases}x^2&x>0\\\\0&x\\le0\\end{cases}',
    '\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}\\begin{vmatrix}a&b\\\\c&d\\end{vmatrix}',
    '\\begin{aligned}f(x)&=x^3\\\\ f\\prime(x)&=3x^2\\end{aligned}',
    '\\angle ABC=90^\\circ, AB\\parallel CD, A\\perp B',
    '\\text{动量变化}\\quad\\Delta\\vec p=\\vec F\\Delta t',
    '\\vec a=\\frac{\\Delta\\vec v}{\\Delta t},\\quad3\\times10^8\\,\\mathrm{m/s}',
    '\\ce{2KClO3 ->[MnO2][\\Delta] 2KCl + 3O2 ^}',
    '\\ce{Fe^3+ + 3OH- -> Fe(OH)3 v}',
  ]
  const checks = await p.evaluate(
    async ({ samples, formulas }) => {
      thread = fresh()
      thread.temp = true
      const m = {
        id: 'sample',
        role: 'assistant',
        content:
          samples.join('\n\n') +
          '\n\n' +
          formulas.map((x) => '$$' + x + '$$').join('\n\n'),
      }
      thread.messages = [m]
      position = 0
      tab('read')
      await document.fonts.ready
      const el = $('.chat')
      const formulasRendered = Array.from(
        el.querySelectorAll('.equation .katex'),
      )
      return [
        el.querySelector('.tex-source')?.textContent || '',
        formulasRendered.length,
        el.scrollWidth <= el.clientWidth + 1,
        document.fonts.check('italic 24px KaTeX_Math'),
        !!el.querySelector('.wide-eq'),
        !!el.querySelector('table'),
      ]
    },
    { samples, formulas },
  )
  assert.deepEqual(checks, ['', formulas.length + 4, true, true, true, true])
  await p.locator('.prose h2').first().click()
  await p.locator('.reader-tools button').last().click()
  assert.equal(await p.evaluate(() => prefs.density), 2)
  await p.getByText('底部', { exact: true }).click()
  await p.waitForFunction(() => position > 100)
  const y = await p.evaluate(() => {
    const y = position
    go('settings')
    back()
    return [y, $('.chat').scrollTop]
  })
  assert(Math.abs(y[0] - y[1]) < 2)
  const replay = await p.evaluate(() => {
    const raw = thread.messages[0].content
    thread.temp = false
    thread.title = '阅读测试'
    thread.pos = position = 180
    save()
    const id = thread.id
    tab('history')
    chooseThread({ id })
    const result = [
      thread.messages[0].content === raw,
      $('.chat').scrollTop,
      !!$('.katex'),
      !!$('.tex-source'),
    ]
    thread.temp = true
    tab('read')
    return result
  })
  assert.deepEqual(replay, [true, 180, true, false])
  const cases = await p.evaluate(() => {
    const box = document.createElement('div')
    box.innerHTML = markdown(
      '# A\n\n## B\n\n### C\n\n#### D\n\n##### E\n\n###### F\n\n**粗** *斜* ~~删~~\n\n1. 列表\n   - 子项\n\n> 引用\n\n---\n\n|量|值|\n|:-|--:|\n|$x$|$3$|\n\n`$x$` 和 \\$5，$10 与 $20。\n\n~~~js\nconst a="$a$"\n~~~\n\n[坏](javascript:alert(1)) <script>1</script>\n\n$\\invalidCommand{a}$',
    )
    typeset(box)
    return [
      'h1,h2,h3,h4,h5,h6',
      'strong,em,del',
      'ol ul',
      'blockquote',
      'hr',
      'table .katex',
      'code',
      '.tex-source',
      'script,a[href]',
    ].map((k) => box.querySelectorAll(k).length)
  })
  assert.deepEqual(cases, [6, 3, 1, 1, 1, 2, 2, 1, 0])
  const stream = await p.evaluate(async () => {
    const m = thread.messages[0]
    running = { id: m.id, t: thread }
    m.pending = true
    m.content = '首段。\\(x^2\\)\n\n' + '长篇解析。\n\n'.repeat(30)
    render()
    const el = $('.chat')
    el.scrollTop = 145
    follow = false
    const original = m.content
    const chunks = ['$$\\fr', 'ac{1}', '{2}$$\n\n', '~~~js\nlet x=1', '\n~~~']
    let first
    for (const chunk of chunks) {
      m.content += chunk
      refreshMessage(thread)
      if (!first) first = $('.prose p')
    }
    const stable =
      first === $('.prose p') && el.scrollTop === 145 && !!$('.equation .katex')
    m.pending = false
    running = null
    refreshMessage(thread, true)
    return [
      stable,
      m.content === original + chunks.join(''),
      !!$('.equation .katex'),
      $('.chat').scrollTop,
    ]
  })
  assert.deepEqual(stream, [true, true, true, 145])
  await p.evaluate(() => {
    thread.messages = [
      {
        id: 'ref',
        role: 'assistant',
        model: 'Watch AI',
        think: '先确认光的传播方向，再比较两种介质的折射率。',
        content: '光从空气进入水中时，折射角通常小于入射角。',
        queries: ['光的折射 定律'],
        sources: [
          {
            title: '光的折射与折射定律',
            url: 'https://example.org/ref',
            date: '2026-01-08',
          },
          {
            title: '从波的传播速度理解折射现象',
            url: 'https://physics.example.org/optics',
          },
        ],
      },
    ]
    Watch.copy = (s) => (window.copied = s)
    position = 0
    follow = false
    tab('read')
  })
  const preview = (name) => p.screenshot({ path: '.build/' + name + '.png' })
  await preview('answer')
  await p.locator('.thought summary').click()
  await preview('thought')
  await p.locator('.sources summary').click()
  await p.evaluate(() => {
    refreshMessage(thread)
    const box = $('.chat')
    box.scrollTop += $('.sources').getBoundingClientRect().top - 110
  })
  assert.equal(await p.locator('.annotation[open]').count(), 2)
  await preview('sources')
  await p.locator('.source-row').first().click()
  assert.equal(await p.evaluate(() => window.copied), 'https://example.org/ref')
  for (const size of [390, 466]) {
    await p.setViewportSize({ width: size, height: size })
    const safe = await p.evaluate(() => {
      render()
      const el = $('.read')
      const pad = parseFloat(getComputedStyle(el).paddingTop)
      const r = face.clientWidth / 2
      return (
        Math.hypot(el.clientWidth / 2, r - pad) < r &&
        el.scrollWidth <= el.clientWidth + 1
      )
    })
    assert(safe)
  }
}
