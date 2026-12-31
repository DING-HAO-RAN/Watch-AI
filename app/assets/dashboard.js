const Dashboard = (() => {
  const colors = ['#bba3ff', '#65e5ca', '#ffb071']
  const labels = Visual.sensorNames
  let active = false,
    graph = true,
    selected,
    keys = [],
    samples = {},
    history = [],
    cards = []
  function open(target = 'dashboard') {
    if (read('sensorPanel', false)) return go(target)
    confirmAction(
      '允许在查看传感器面板和小工具时读取所需传感器？数据仅在本机显示，不保存，也不会授权给 HTML。',
      () => {
        write('sensorPanel', true)
        go(target)
      },
    )
  }
  function panel() {
    keys = Object.keys(JSON.parse(Watch.sensors())).filter((k) => labels[k])
    if (!keys.includes(selected)) selected = keys[0]
    const revoke = row('back', '撤销面板授权', () => {
      write('sensorPanel', null)
      back()
    })
    if (!keys.length) return list(note('当前设备没有可用传感器') + revoke)
    const modes = ['图形', '数值']
      .map((name, i) =>
        btn(
          name,
          () => {
            graph = !i
            render()
          },
          graph === !i ? 'on' : '',
        ),
      )
      .join('')
    const switcher = '<div class="sensor-tabs">' + modes + '</div>'
    const values = keys
      .map(
        (k) =>
          '<section class="sensor-card"><strong>' +
          esc(labels[k]) +
          '</strong><div>等待数据</div></section>',
      )
      .join('')
    const cycle = (step) => {
      selected =
        keys[(keys.indexOf(selected) + step + keys.length) % keys.length]
      history = []
      render()
    }
    const plot =
      '<section class="sensor-card"><div class="sensor-nav">' +
      btn('‹', () => cycle(-1), '', '上一个传感器') +
      '<strong>' +
      esc(labels[selected]) +
      '</strong>' +
      btn('›', () => cycle(1), '', '下一个传感器') +
      '</div><canvas width="308" height="110"></canvas><div>等待数据</div></section>'
    return list(switcher + (graph ? plot : values) + revoke, 'sensor-list')
  }
  let subscribed = ''
  function mount(page) {
    const viewing =
      page === 'dashboard' && keys.length > 0 && read('sensorPanel', false)
    const requested = Instruments.mount(page)
    const fields = viewing ? '*' : requested
    if (fields !== subscribed) {
      subscribed = fields
      Watch.showDashboard(!!fields, fields)
    }
    if (viewing !== active) {
      active = viewing
      samples = {}
      history = []
    }
    cards = viewing ? [...face.querySelectorAll('.sensor-card')] : []
    if (active) paint()
  }
  function paint() {
    cards.forEach((card, i) => {
      const a = samples[graph ? selected : keys[i]]
      if (!a) return
      const line = card.lastElementChild
      if (line.childElementCount !== a.length) {
        line.textContent = ''
        a.forEach((_, j) => {
          const b = document.createElement('span')
          b.style.color = colors[j]
          line.appendChild(b)
        })
      }
      a.forEach(
        (v, j) =>
          (line.children[j].textContent =
            (a.length > 1 ? 'XYZ'[j] + ' ' : '') + v.toFixed(2)),
      )
    })
    if (!graph || !history.length || !cards.length) return
    const canvas = cards[0].querySelector('canvas')
    const ctx = canvas.getContext('2d')
    const all = history.flat()
    const min = Math.min(0, ...all),
      max = Math.max(0, ...all),
      range = max - min || 1
    const y = (v) => 9 + (92 * (max - v)) / range
    ctx.clearRect(0, 0, 308, 110)
    ctx.fillStyle = '#ffffff19'
    for (let x = 4; x < 308; x += 50) ctx.fillRect(x, 4, 1, 102)
    for (let t = 9; t < 110; t += 23) ctx.fillRect(4, t, 300, 1)
    ctx.fillStyle = '#ffffff42'
    ctx.fillRect(4, y(0), 300, 1)
    history[0].forEach((_, j) => {
      ctx.fillStyle = ctx.strokeStyle = colors[j]
      ctx.lineWidth = 2.5
      ctx.beginPath()
      history.forEach((a, i) =>
        ctx.lineTo(304 - 5 * (history.length - 1 - i), y(a[j])),
      )
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(304, y(history[history.length - 1][j]), 3.5, 0, Math.PI * 2)
      ctx.fill()
    })
  }
  window.addEventListener('watchsensor', (e) => {
    if (!active) return
    samples = e.detail
    if (samples[selected]) {
      history.push(samples[selected])
      if (history.length > 61) history.shift()
    }
    paint()
  })
  return { open, panel, mount }
})()
