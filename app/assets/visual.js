const Visual = (() => {
  const instructions = [
    '可视化回答已开启。仅在图示能帮助理解或用户要求时使用，先用一句话说明图意。每个作品单独放进带语言名的 Markdown 围栏代码块，围栏外保留必要解释。不要编造数据，示例需标明。',
    '流程、关系用 mermaid（graph TD，节点文字简洁，不用 HTML、链接或初始化指令）。几何或结构图用 svg，带 viewBox，深色背景配高对比描边和大字，使用原生图形和 text，不用脚本、style、外链或 foreignObject。',
    '数据图用 chart 严格 JSON，例如 {"type":"bar","title":"示例销量","labels":["一月","二月"],"values":[12,18],"unit":"件"}。type 可选 line、bar、pie，1–32 个等长标签和有限数值，饼图非负且总和大于零。手表支持点选读数和查看数据。',
    '需要滑块、动态演示、计算器或复杂交互时用 html 围栏，写单个完整离线网页，内联 CSS 和原生 JavaScript，可用 Canvas 或 SVG。不引用外部资源、不联网、不访问设备接口。适配小屏、深色背景、触摸大按钮，避免持续动画和高频刷新。用户点击运行后才执行。全屏圆表上把文字与控件放在中央安全区，下边缘留给工具按钮，勿限制双指缩放。',
    '3D 演示直接使用离线全局 THREE（r162）和 new THREE.OrbitControls(camera,renderer.domElement)，无需导入，不用模块或 CDN。单指旋转，关闭 controls.enableZoom，双指留给页面缩放。像素比设为 1，简化网格，不用阴影和后处理，优先在 change 时渲染，动画用 requestAnimationFrame，隐藏时暂停。WebGL 不可用时给出 Canvas 2D 替代或文字说明。',
  ].join('\n')
  const sensorNames = {
    acceleration: '加速度计 · m/s²',
    magnetic: '磁场 · μT',
    gyro: '陀螺仪 · rad/s',
    gravity: '重力 · m/s²',
    linear: '线性加速度 · m/s²',
    light: '光照 · lx',
    pressure: '气压 · hPa',
    proximity: '距离 · cm',
    temperature: '环境温度 · °C',
    humidity: '相对湿度 · %',
  }
  const sensors = () => JSON.parse(Watch.sensors?.() || '{}')
  const enabled = () => {
    const state = sensors()
    return Object.keys(state).filter((k) => state[k])
  }
  function sensorLabel() {
    const count = enabled().length
    return count ? '已允许 ' + count + ' 项' : '已关闭'
  }
  function sensorPrompt() {
    const names = enabled()
    if (!names.length) return ''
    return (
      '仅在用户需要手表实时传感器时使用 HTML。已授权字段：' +
      names.map((k) => k + '（' + sensorNames[k] + '）').join('、') +
      '。用 window.addEventListener("watchsensor",({detail})=>{ /* 读取 detail 中的数组 */ })。前三轴为设备坐标 x,y,z，标量取 [0]。仅前台提供，字段可能暂缺，未收到时显示等待状态，不编造数据。'
    )
  }
  function sensorsUI() {
    const state = sensors()
    const change = (key, value) => {
      Watch.allowSensor(key, value)
      render()
    }
    return list(
      note(
        '仅供前台运行的离线 HTML 使用。启用后，模型会知道可用类型，不会收到读数。',
      ) +
        (enabled().length
          ? row('back', '关闭全部', () => change('all', false))
          : '') +
        (Object.keys(state)
          .map((key) =>
            row(
              'stats',
              sensorNames[key],
              () => {
                if (state[key]) change(key, false)
                else
                  confirmAction(
                    '允许生成的 HTML 在前台读取「' +
                      sensorNames[key] +
                      '」？此选择持续生效，可随时关闭。读数不保存。',
                    () => change(key, true),
                  )
              },
              state[key] ? '已允许' : '未允许',
              state[key],
            ),
          )
          .join('') || note('当前设备没有可用传感器')),
    )
  }
  const colors = [
    '#8ebeff',
    '#61dec5',
    '#ffcb7c',
    '#cbabff',
    '#ff948e',
    '#80d4ff',
  ]
  const svgNS = 'http://www.w3.org/2000/svg'
  function draw(el, data) {
    const { title, labels, values, unit = '', type } = data
    if (
      !['bar', 'line', 'pie'].includes(type) ||
      !Array.isArray(labels) ||
      !Array.isArray(values) ||
      !values.length ||
      values.length > 32 ||
      values.length !== labels.length ||
      !values.every(Number.isFinite) ||
      !labels.every((x) => ['string', 'number'].includes(typeof x))
    )
      throw Error('图表格式有误')
    const sum = values.reduce((a, b) => a + b, 0)
    const pie = type === 'pie'
    const low = Math.min(0, ...values),
      high = Math.max(0, ...values)
    if (
      !Number.isFinite(high - low) ||
      !Number.isFinite(sum) ||
      (pie && (low < 0 || sum <= 0))
    )
      throw Error('数值范围有误')
    const svg = document.createElementNS(svgNS, 'svg')
    svg.setAttribute('viewBox', '0 0 320 176')
    function shape(tag, attrs, text) {
      const node = document.createElementNS(svgNS, tag)
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v)
      if (text != null) node.textContent = text
      svg.appendChild(node)
      return node
    }
    const n = values.length,
      marks = []
    if (pie) {
      let start = 0
      values.forEach((v, i) => {
        const portion = v / sum
        if (!portion) {
          marks.push(null)
          return
        }
        const arc = shape('circle', {
          cx: 160,
          cy: 88,
          r: 62,
          fill: 'none',
          stroke: colors[i % colors.length],
          'stroke-width': 30,
          'stroke-dasharray': portion * 124 * Math.PI + ' ' + 124 * Math.PI,
          transform: 'rotate(' + (start * 360 - 90) + ' 160 88)',
        })
        arc.onclick = () => select(i)
        marks.push(arc)
        start += portion
      })
    } else {
      const step = 260 / n,
        x = (i) => 54 + (i + 0.5) * step,
        y = (v) => 136 - 120 * ((v - low) / (high - low || 1))
      for (const v of new Set([low, 0, high])) {
        shape('line', {
          x1: 54,
          y1: y(v),
          x2: 314,
          y2: y(v),
          stroke: v ? '#344458' : '#69788b',
        })
        shape(
          'text',
          {
            x: 49,
            y: y(v) + 5,
            fill: '#b9c7d8',
            'text-anchor': 'end',
            'font-size': 13,
          },
          Number(v.toPrecision(3)),
        )
      }
      if (type === 'line')
        shape('polyline', {
          points: values.map((v, i) => x(i) + ',' + y(v)).join(' '),
          fill: 'none',
          stroke: colors[0],
          'stroke-width': 3,
        })
      values.forEach((v, i) => {
        const w = step * 0.68
        marks.push(
          type === 'line'
            ? shape('circle', { cx: x(i), cy: y(v), r: 4 })
            : shape('rect', {
                x: x(i) - w / 2,
                y: Math.min(y(0), y(v)),
                width: w,
                height: Math.max(1, Math.abs(y(0) - y(v))),
                rx: Math.min(4, w / 3),
              }),
        )
        if (i % Math.ceil(n / 4) === 0)
          shape(
            'text',
            {
              x: Math.max(73, Math.min(291, x(i))),
              y: 164,
              'text-anchor': 'middle',
              fill: '#c4d3e5',
              'font-size': 14,
            },
            Array.from(String(labels[i])).slice(0, 4).join(''),
          )
      })
      svg.onclick = (e) => {
        const r = svg.getBoundingClientRect()
        select(
          Math.max(
            0,
            Math.min(
              n - 1,
              Math.floor((((e.clientX - r.left) * 320) / r.width - 54) / step),
            ),
          ),
        )
      }
    }
    const info = document.createElement('div')
    info.className = 'plot-value'
    info.innerHTML =
      '<button aria-label="上一项">‹</button><span></span><button aria-label="下一项">›</button>'
    let index = 0
    function select(i) {
      index = (i + n) % n
      marks.forEach((mark, j) => {
        if (mark)
          mark.setAttribute(
            pie ? 'opacity' : 'fill',
            pie
              ? j === index
                ? 1
                : 0.48
              : j === index
                ? colors[1]
                : colors[0],
          )
      })
      info.children[1].textContent =
        labels[index] +
        ' · ' +
        values[index] +
        unit +
        (pie ? ' (' + ((values[index] / sum) * 100).toFixed(1) + '%)' : '')
    }
    info.firstChild.onclick = () => select(index - 1)
    info.lastChild.onclick = () => select(index + 1)
    select(pie ? values.findIndex((v) => v > 0) : 0)
    el.append(svg, info)
    return labels.map((l, i) => l + '　' + values[i] + unit).join('\n')
  }
  function card(code, kind) {
    const source = code.textContent
    if (kind === 'chart' && source.length > 12000) throw Error('图表过长')
    if (kind === 'html' && source.length > 200000) throw Error('HTML 过长')
    const box = document.createElement('div')
    box.className = 'visual'
    const body = document.createElement('div'),
      nav = document.createElement('div')
    nav.className = 'visual-nav'
    const title = document.createElement('strong')
    title.textContent = {
      html: 'HTML · 离线预览',
      chart: '互动图表',
      svg: '矢量图',
      mermaid: '流程图',
    }[kind]
    const detail = document.createElement('pre')
    detail.hidden = true

    function action(text, fn) {
      const b = document.createElement('button')
      b.textContent = text
      b.onclick = fn
      nav.appendChild(b)
      return b
    }
    function show(button, text) {
      const preview = !text || button.classList.contains('selected')
      body.hidden = !preview
      detail.hidden = preview
      detail.textContent = preview ? '' : text
      if (!preview) detail.dataset.source = text
      else delete detail.dataset.source
      for (const b of nav.children)
        b.classList.toggle('selected', b === (preview ? primary : button))
    }
    const primary =
      kind === 'html'
        ? action('运行 HTML', () => Watch.previewHtml(source, isSquare()))
        : action('预览', () => show(primary))
    primary.className = 'selected'
    const src = action('源码', () => show(src, source))
    action('复制', () => {
      Watch.copy(detail.hidden ? source : detail.textContent)
      notice('已复制')
    })
    box.append(title, nav, body, detail)
    const pre = code.parentElement

    if (kind === 'html') {
      body.textContent = /\b(THREE|OrbitControls)\b/.test(source)
        ? '3D · 单指操作，双指缩放'
        : '全屏交互 · 双指缩放'
    } else if (kind === 'chart') {
      const data = JSON.parse(source)
      title.textContent = data.title || title.textContent
      const rows = draw(body, data)
      const expand = document.createElement('button')
      expand.textContent = '全屏'
      expand.className = 'plot-open'
      expand.onclick = () => {
        show(primary)
        const overlay = document.createElement('div')
        overlay.className = 'plot-focus'
        const close = document.createElement('button')
        close.textContent = '返回对话'
        close.onclick = closePlot
        const label = document.createElement('strong')
        label.textContent = title.textContent
        overlay.append(label, body, close)
        face.appendChild(overlay)
        restore = () => {
          box.insertBefore(body, detail)
          overlay.remove()
        }
      }
      title.before(expand)
      const table = action('数据', () => show(table, rows))
      nav.insertBefore(table, src)
    } else {
      pre.dataset.source = source
      pre.replaceWith(box)
      body.appendChild(pre)
    }
    if (kind === 'chart' || kind === 'html') pre.replaceWith(box)
    return box
  }
  let restore
  function closePlot() {
    if (!restore) return false
    restore()
    restore = null
    return true
  }
  function streaming(text) {
    return text.replace(
      /^ {0,3}(\x60{3}|~~~)(html|svg|mermaid|chart)[^\n]*\n[\s\S]*?(?:^ {0,3}\1[ \t]*(?=\n|$)|(?![\s\S]))/gim,
      (_, fence, lang) =>
        lang.toLowerCase() === 'html' ? '正在生成交互页面…' : '正在生成图表…',
    )
  }
  let observer, frame
  const pending = new Set()
  function paintNext() {
    const target = pending.values().next().value
    pending.delete(target)
    if (target?.isConnected && target.paint) {
      observer.unobserve(target)
      const paint = target.paint
      delete target.paint
      paint()
    }
    frame = pending.size ? requestAnimationFrame(paintNext) : null
  }
  function reset() {
    closePlot()
    cancelAnimationFrame(frame)
    frame = null
    pending.clear()
    observer?.disconnect()
    observer = null
  }
  function queue(code, kind, render) {
    const original = code.parentElement
    original.classList.add('visual-wait')
    original.paint = async () => {
      original.classList.remove('visual-wait')
      try {
        card(code, kind)
        if (kind === 'svg' || kind === 'mermaid') await render(code)
      } catch (e) {
        original.classList.remove('diagram')
      }
    }
    observe(original)
  }
  function resume(el) {
    for (const pre of el.querySelectorAll('.visual-wait'))
      if (pre.paint) observe(pre)
  }
  function observe(original) {
    if (!observer)
      observer = new IntersectionObserver(
        (entries, active) => {
          if (active !== observer) return
          for (const { target, isIntersecting } of entries) {
            if (isIntersecting && target.isConnected && target.paint)
              pending.add(target)
            else pending.delete(target)
          }
          if (pending.size && !frame) paintNext()
        },
        { rootMargin: '160px' },
      )
    observer.observe(original)
  }
  return {
    sensorNames,
    sensorsUI,
    sensorLabel,
    sensorPrompt,
    instructions,
    queue,
    reset,
    resume,
    closePlot,
    streaming,
  }
})()
