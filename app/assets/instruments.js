const Instruments = (() => {
  const tools = {
    compass: [
      '指南针',
      '磁北方位',
      '#ff9583',
      'magnetic,gravity',
      '锁定',
      'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20M16 8l-3 5-5 3 3-5z',
    ],
    level: [
      '水平仪',
      '气泡对中 · 双轴倾角',
      '#68ebcb',
      'gravity',
      '校零',
      'M2 12h6m8 0h6M12 2v6m0 8v6M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16M12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4',
    ],
    altitude: [
      '高度计',
      '气压测相对高差',
      '#91caff',
      'pressure',
      '归零',
      'M2 19L11 4l5 8 2-3 4 10zM7 11l3 1 2-2 3 2',
    ],
    magnet: [
      '磁场检测器',
      '磁场强度 · 峰值',
      '#c6a3ff',
      'magnetic',
      '清除峰值',
      'M4 4h5v10a3 3 0 0 0 6 0V4h5v10a8 8 0 0 1-16 0zM4 9h5m6 0h5',
    ],
    lightMeter: [
      '照度计',
      '环境光照 · 峰值',
      '#ffd084',
      'light',
      '清除峰值',
      'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    ],
    vibration: [
      '振动计',
      '线性加速度 · 峰值',
      '#ff9ebb',
      'linear',
      '清除峰值',
      'M2 12h3l2-5 3 13 4-16 3 12 2-4h3',
    ],
  }
  const deg = 180 / Math.PI
  const norm = (a) => Math.hypot(...a)
  const fmt = (v, d = 1) => Number(v.toFixed(d)).toFixed(d)
  const angle = (a) => ((a % 360) + 360) % 360
  const altitude = (p) => 44330 * (1 - Math.pow(p / 1013.25, 1 / 5.255))
  let id,
    fields = '',
    live = false,
    ctx,
    el,
    timer
  let history, zero, peak, raw, heading, heldBearing, gravity
  function menu() {
    const available = JSON.parse(Watch.sensors())
    return list(
      row('stats', '传感器数据', () => Dashboard.open(), '实时图形与数值') +
        Object.entries(tools)
          .map(([key, [name, hint, color, required, action, path]]) => {
            const keys = required
              .split(',')
              .map((k) =>
                k === 'gravity' && !('gravity' in available)
                  ? 'acceleration'
                  : k,
              )
            const missing = keys.find((k) => !(k in available))
            paths[key] = path
            const reason = missing
              ? '缺少' + Visual.sensorNames[missing].split(' ·')[0]
              : ''
            return row(
              key,
              name,
              () => {
                if (missing) return notice(reason)
                id = key
                fields = keys.join(',')
                Dashboard.open('instrument')
              },
              reason || hint,
            ).replace('<button ', '<button style="--tone:' + color + '" ')
          })
          .join(''),
      'instruments',
    )
  }
  function panel() {
    const [name, , color, , action] = tools[id]
    const ratio = Math.min(face.clientWidth, face.clientHeight) / 466
    return (
      '<section class="instrument ' +
      id +
      '" style="--tone:' +
      color +
      ';--ratio:' +
      ratio +
      '">' +
      '<canvas width="466" height="466"></canvas>' +
      '<header>' +
      ib('back', back, '返回') +
      '<strong>' +
      name +
      '</strong>' +
      icon(id) +
      '</header>' +
      '<div class="reading"><small></small><b>—</b><span>等待读数</span></div>' +
      btn(action, actOnReading, 'measure') +
      '</section>'
    )
  }
  function mount(p) {
    clearTimeout(timer)
    live = false
    el = ctx = history = zero = raw = heading = heldBearing = gravity = null
    if (p !== 'instrument' || !read('sensorPanel', false)) return ''
    el = face.querySelector('.instrument')
    ctx = el.querySelector('canvas').getContext('2d')
    history = []
    peak = 0
    live = true
    draw(0)
    timer = setTimeout(() => {
      if (live && raw == null) display('', '—', '暂无数据，请检查传感器')
    }, 4000)
    return fields
  }
  function display(label, value, hint) {
    clearTimeout(timer)
    const parts = el.querySelector('.reading').children
    ;[label, value, hint].forEach((s, i) => {
      if (parts[i].textContent !== s) parts[i].textContent = s
    })
    parts[1].classList.toggle('compact', value.length > 6)
  }
  function actOnReading() {
    if (raw == null) return notice('等待有效读数')
    if (id === 'compass') {
      heldBearing = heldBearing == null ? heading : null
      el.querySelector('.measure').textContent =
        heldBearing == null ? '锁定' : '解锁'
      compass()
    } else if (id === 'level') {
      zero = zero ? null : raw.slice()
      el.querySelector('.measure').textContent = zero ? '取消校零' : '校零'
      level()
    } else {
      if (id === 'altitude') zero = raw
      else peak = raw
      history = []
      gauge()
    }
  }
  function compass() {
    const a = heldBearing ?? heading
    const bearing = angle(Math.round(a))
    display(
      heldBearing == null ? '磁北方位' : '已锁定',
      bearing + '°',
      ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][
        Math.round(bearing / 45) % 8
      ],
    )
    draw(a)
  }
  function level() {
    const [x, y] = raw.map((v, i) => v - (zero?.[i] || 0))
    const flat = Math.hypot(x, y) < 0.5
    display('', '', flat ? '已水平' : 'X ' + fmt(x) + '°   Y ' + fmt(y) + '°')
    draw(x, y)
  }
  function gauge() {
    let v = raw,
      unit = 'μT',
      limit = 100,
      label = '磁场强度',
      digits = 1
    if (id === 'altitude') {
      if (zero == null) zero = raw
      v = altitude(raw) - altitude(zero)
      unit = 'm'
      limit = 10
      label = '相对高差'
    } else if (id === 'lightMeter') {
      unit = 'lx'
      limit = 1000
      label = '环境光照'
      digits = v >= 100 ? 0 : 1
    } else if (id === 'vibration') {
      unit = 'm/s²'
      limit = 10
      label = '振动加速度'
      digits = 2
    }
    peak = Math.max(v, peak)
    history.push(v)
    if (history.length > 60) history.shift()
    while (limit < Math.abs(v)) limit *= 10
    const sign = id === 'altitude' && v >= 0.05 ? '+' : ''
    display(
      label + ' · ' + unit,
      sign + fmt(v, digits),
      id === 'altitude'
        ? '气压估算 · ' + fmt(raw) + ' hPa'
        : '峰值 ' + fmt(peak, digits) + ' ' + unit,
    )
    draw(v / limit)
  }
  function update(data) {
    if (!live) return
    if (id === 'compass' || id === 'level') {
      const g = data.gravity || data.acceleration
      if (!g || norm(g) < 2) return
      gravity = g.map((v, i) => (gravity ? gravity[i] * 0.65 + v * 0.35 : v))
      const length = norm(gravity)
      if (length < 2) return
      const [x, y, z] = gravity.map((v) => v / length)
      if (id === 'level') {
        if (z < 0.1) {
          raw = null
          display('', '', '请将表面朝上')
          draw(0, 0)
          return
        }
        raw = [Math.atan2(x, z) * deg, Math.atan2(y, z) * deg]
        level()
      } else {
        const m = data.magnetic
        if (!m || heldBearing != null) return
        const [a, b, c] = m
        // Project the face's 12 o'clock axis onto magnetic east and north.
        const eastX = b * z - c * y,
          eastY = c * x - a * z,
          eastZ = a * y - b * x
        const northY = z * eastX - x * eastZ
        if (
          Math.abs(y) > 0.97 ||
          Math.hypot(eastY, northY) < 1 ||
          norm(m) > 100
        ) {
          raw = heading = null
          display(
            '磁北方位',
            '—',
            norm(m) > 100 ? '磁场干扰 · 远离磁体' : '请放平手表',
          )
          draw(0)
          return
        }
        raw = angle(Math.atan2(eastY, northY) * deg)
        heading =
          heading == null
            ? raw
            : angle(heading + 0.45 * (angle(raw - heading + 180) - 180))
        compass()
      }
    } else {
      const sample = data[fields]
      if (!sample) return
      const v = sample.length === 1 ? sample[0] : norm(sample)
      if (!Number.isFinite(v) || v < 0) return
      if (id === 'altitude' && (v < 100 || v > 1200)) return
      raw = id === 'altitude' && raw != null ? raw * 0.75 + v * 0.25 : v
      gauge()
    }
  }
  window.addEventListener('watchsensor', (event) => update(event.detail))
  function draw(value, second = 0) {
    const c = ctx,
      tone = tools[id][2]
    const rad = Math.PI / 180
    c.setTransform(1, 0, 0, 1, 233, 233)
    c.clearRect(-233, -233, 466, 466)
    function circle(r, color, weight = 1, start = 0, end = 360) {
      c.beginPath()
      c.arc(0, 0, r, (start - 90) * rad, (end - 90) * rad)
      c.strokeStyle = color
      c.lineWidth = weight
      c.stroke()
    }
    const compass = id === 'compass',
      level = id === 'level'
    circle(222, '#ffffff29')
    for (let i = 0; i < 120; i++) {
      const a = (i * 3 - (compass ? value : 0)) * rad
      const big = i % 5 === 0
      c.beginPath()
      c.moveTo(Math.sin(a) * 217, -Math.cos(a) * 217)
      const r = big ? 201 : 211
      c.lineTo(Math.sin(a) * r, -Math.cos(a) * r)
      c.lineWidth = big ? 3 : 1.5
      c.strokeStyle = big ? '#e7e5ffbb' : '#d1d3ff54'
      c.stroke()
    }
    if (compass) {
      if (heading == null) return
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      ;['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].forEach((label, i) => {
        const a = (45 * i - value) * rad
        c.fillStyle = i === 0 ? tone : i % 2 ? '#b5b8cd' : '#faf7ff'
        c.font = i % 2 ? 'bold 15px sans-serif' : 'bold 23px sans-serif'
        c.fillText(label, Math.sin(a) * 185, -Math.cos(a) * 185)
      })
      c.fillStyle = tone
      c.beginPath()
      c.moveTo(0, -222)
      c.lineTo(-7, -199)
      c.lineTo(7, -199)
      c.fill()
      circle(160, '#ffffff1f')
    } else if (level) {
      for (const r of [24, 52, 80, 100])
        circle(r, r === 24 ? tone : tone + '44', r === 24 ? 2 : 1)
      c.fillStyle = tone + '66'
      c.fillRect(-111, -0.5, 222, 1)
      c.fillRect(-0.5, -100, 1, 200)
      if (!raw) return
      const k = 82 / Math.max(10, Math.hypot(value, second))
      c.translate(value * k, -second * k)
      const fill = c.createRadialGradient(-6, -7, 1, 0, 0, 18)
      fill.addColorStop(0, '#fff')
      fill.addColorStop(0.38, tone)
      fill.addColorStop(1, '#158b80')
      c.fillStyle = fill
      c.beginPath()
      c.arc(0, 0, 18, 0, 7)
      c.fill()
      circle(18, '#aaffee', 1.5)
    } else {
      c.lineCap = 'round'
      circle(193, '#ffffff1c', 5, -130, 130)
      const start = id === 'altitude' ? 0 : -130
      const end = start + value * (id === 'altitude' ? 130 : 260)
      circle(193, tone, 5, Math.min(start, end), Math.max(start, end))
      c.fillStyle = tone
      c.beginPath()
      c.arc(Math.sin(end * rad) * 193, -Math.cos(end * rad) * 193, 6, 0, 7)
      c.fill()
      if (!history.length) return
      const lo = Math.min(...history),
        hi = Math.max(...history)
      const spread = Math.max(hi - lo, 0.1)
      c.beginPath()
      history.forEach((v, i) =>
        c.lineTo(
          118 - (history.length - 1 - i) * 4,
          44 - (36 * (v - (lo + hi) / 2)) / spread,
        ),
      )
      if (history.length === 1) c.lineTo(-118, 44)
      c.strokeStyle = tone
      c.lineWidth = 3
      c.stroke()
      c.lineTo(history.length === 1 ? -118 : 118, 69)
      c.lineTo(history.length === 1 ? 118 : 118 - (history.length - 1) * 4, 69)
      c.closePath()
      const shade = c.createLinearGradient(0, 22, 0, 70)
      shade.addColorStop(0, tone + '66')
      shade.addColorStop(1, tone + '00')
      c.fillStyle = shade
      c.fill()
    }
  }
  return { menu, panel, mount }
})()
