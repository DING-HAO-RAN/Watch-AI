const periods = ['今天', '昨天', '近七天', '本月', '全部']
function closePeriod() {
  const menu = $('.period-menu')
  if (!menu || menu.hidden) return false
  menu.hidden = true
  $('.period').setAttribute('aria-expanded', 'false')
  return true
}
function usageRows(range = period, today = new Date()) {
  today.setHours(0, 0, 0, 0)
  const day = (offset) =>
    new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + offset,
    ).getTime()
  const from = [
    +today,
    day(-1),
    day(-6),
    +new Date(today.getFullYear(), today.getMonth(), 1),
    0,
  ][range]
  const end = range === 1 ? +today : day(1)
  return keys('use.')
    .map(usageRecord)
    .filter(
      (x) =>
        x.time >= from &&
        x.time < end &&
        (!filter ||
          filter === x.session ||
          filter === x.model ||
          filter === x.provider),
    )
    .sort((a, b) => b.time - a.time)
}
function creditSummary(rows) {
  const work = rows.filter(
    (r) =>
      'credit' in r ||
      r.raw?.credit != null ||
      r.rounds?.some((x) => x.credit != null),
  )
  if (!work.length) return null
  let sum = 0,
    known = 0,
    missing = false
  for (const r of work) {
    const values = 'credit' in r ? [r] : r.rounds || [r.raw]
    for (const v of values) {
      if (v.credit == null || !Number.isFinite(+v.credit)) missing = true
      else {
        sum += Number(v.credit)
        known++
      }
    }
    if (r.partial?.includes('credit')) missing = true
  }
  return { value: known ? Number(sum.toFixed(8)) : null, partial: missing }
}
function creditLine(rows) {
  const c = creditSummary(rows)
  return c
    ? 'WorkBuddy 积分 ' +
        (c.value == null ? '—' : c.value.toFixed(1) + (c.partial ? '+' : ''))
    : ''
}
function yuan(value) {
  if (value == null) return '—'
  if (value > 0 && value < 0.00001) return '<¥0.00001'
  return '¥' + Number(value.toFixed(value < 0.01 ? 5 : 4))
}
function compactUsage(n) {
  if (n == null) return '—'
  if (n >= 1e8) return +(n / 1e8).toFixed(2) + '亿'
  if (n >= 1e4) return +(n / 1e4).toFixed(2) + '万'
  return num(n)
}

function mountTrend() {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const rows = usageRows(2, today)
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today)
    day.setDate(day.getDate() + i - 6)
    return { date: day, rows: [] }
  })
  const buckets = new Map(days.map((d) => [+d.date, d.rows]))
  for (const r of rows)
    buckets.get(new Date(r.time).setHours(0, 0, 0, 0))?.push(r)
  const metrics = [
    ['total', 'Token', '#6ee5c6'],
    ['cost', '费用', '#91bfff'],
    ['credit', '积分', '#ffc679'],
    ['count', '请求', '#c6a8ff'],
  ]
  let metric = 0,
    selected = 6,
    group = 'model'
  function measure(batch) {
    const key = metrics[metric][0]
    if (key === 'count') return { value: batch.length }
    if (!batch.length) return { value: 0 }
    if (key === 'credit') return creditSummary(batch) || { value: 0 }
    let sum = 0,
      known = false,
      partial = false
    for (const r of batch) {
      if (r[key] != null) {
        sum += r[key]
        known = true
      }
      if (r[key] == null || r.partial?.includes(key)) partial = true
    }
    return { value: known ? sum : null, partial }
  }
  function format({ value, partial }) {
    if (value == null) return '—'
    const label = [num(value), yuan(value), value.toFixed(1), value + ' 次'][
      metric
    ]
    return esc(label + (partial ? '+' : ''))
  }
  const groups = {}
  for (const k of ['model', 'provider']) {
    const map = new Map()
    for (const r of rows) {
      if (!map.has(r[k])) map.set(r[k], [])
      map.get(r[k]).push(r)
    }
    groups[k] = Array.from(map, ([name, items]) => ({
      name,
      items,
      action: act(() => {
        filter = name
        period = 2
        if (stack[stack.length - 1] === 'detail') back()
        else {
          page = 'detail'
          render()
        }
      }),
    }))
  }
  function ranking() {
    const entries = groups[group]
      .map((x) => ({ ...x, ...measure(x.items) }))
      .sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
    const peak = entries[0]?.value || 1
    return (
      entries
        .map(
          ({ name, action, value, partial }) =>
            '<button class="rank" data-action="' +
            action +
            '"><span>' +
            esc(name) +
            '</span><b>' +
            format({ value, partial }) +
            '</b><i><em style="width:' +
            (100 * (value || 0)) / peak +
            '%"></em></i></button>',
        )
        .join('') || note('近七天暂无请求')
    )
  }
  const daily = []
  function chart() {
    if (!daily[metric]) daily[metric] = days.map((d) => measure(d.rows))
    const points = daily[metric]
    const max = Math.max(...points.map((d) => d.value || 0))
    const current = days[selected].date
    const x = (i) => 24 + 48 * i,
      y = (v) => 96 - (80 * v) / (max || 1)
    let line = '',
      fill = '',
      dots = '',
      start = null
    points.forEach(({ value: v }, i) => {
      if (v == null) return
      if (start == null) start = i
      const pos = x(i) + ' ' + y(v)
      line += (i === start ? 'M' : 'L') + pos
      fill += (i === start ? 'M' : 'L') + pos
      if (points[i + 1]?.value == null) {
        fill += 'L' + x(i) + ' 96H' + x(start) + 'Z'
        start = null
      }
      if (i === selected)
        dots +=
          '<circle cx="' +
          x(i) +
          '" cy="' +
          y(v) +
          '" r="12" fill="currentColor" opacity=".2"/>'
      dots +=
        '<circle cx="' +
        x(i) +
        '" cy="' +
        y(v) +
        '" r="' +
        (i === selected ? 6 : 3.8) +
        '" fill="' +
        (i === selected ? 'white' : 'currentColor') +
        '" stroke="currentColor" stroke-width="2"/>'
    })
    return (
      '<div class="reading-value"><small>' +
      (current.getMonth() + 1) +
      '月' +
      current.getDate() +
      '日</small><strong>' +
      format(points[selected]) +
      '</strong></div>' +
      '<div class="spark"><svg viewBox="0 0 336 111" preserveAspectRatio="none">' +
      '<defs><linearGradient id="usageFill" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".46"/><stop offset="1" stop-color="currentColor" stop-opacity=".025"/></linearGradient></defs>' +
      '<path d="M12 16H324M12 56H324M12 96H324" stroke="#2a3741" stroke-dasharray="4 5"/>' +
      '<path d="' +
      fill +
      '" fill="url(#usageFill)"/><path d="' +
      line +
      '" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/>' +
      '<path d="M' +
      x(selected) +
      ' 6V104" stroke="currentColor" stroke-dasharray="3 4" opacity=".7"/>' +
      dots +
      '</svg>' +
      days
        .map(
          ({ date }, i) =>
            '<button data-day="' +
            i +
            '" class="' +
            (i === selected ? 'picked' : '') +
            '">' +
            (i === 6 ? '今' : date.getDate()) +
            '</button>',
        )
        .join('') +
      '</div>'
    )
  }
  function update() {
    const panel = $('.trend')
    panel.querySelector('.week-total b').innerHTML = format(measure(rows))
    panel.style.setProperty('--accent', metrics[metric][2])
    panel.querySelector('.plot').innerHTML = chart()
    panel.querySelector('.ranks').innerHTML = ranking()
    for (const b of panel.querySelectorAll('[data-metric]'))
      b.classList.toggle('picked', +b.dataset.metric === metric)
    for (const b of panel.querySelectorAll('[data-group]'))
      b.classList.toggle('picked', b.dataset.group === group)
  }
  $('.trend-list').innerHTML =
    '<div class="trend"><div class="tabs">' +
    metrics
      .map(
        ([, label], i) =>
          '<button data-metric="' + i + '">' + label + '</button>',
      )
      .join('') +
    '</div>' +
    '<div class="plot"></div><button class="week-total">七天合计 <b></b><span>排行' +
    icon('down') +
    '</span></button>' +
    '<div class="tabs"><button data-group="model">模型排行</button><button data-group="provider">服务商排行</button></div><div class="ranks"></div></div>'

  const root = $('.trend')
  root.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    if (b.classList.contains('week-total')) {
      const list = $('.trend-list')
      list.scrollTop +=
        root.querySelector('[data-group]').getBoundingClientRect().top -
        list.getBoundingClientRect().top -
        12
    } else if (b.dataset.day != null) {
      selected = +b.dataset.day
      root.querySelector('.plot').innerHTML = chart()
    } else if (b.dataset.metric != null) {
      metric = +b.dataset.metric
      update()
    } else if (b.dataset.group) {
      group = b.dataset.group
      update()
    }
  }
  update()
}

function statsUI(p) {
  if (p === 'price') return list('', 'trend-list')
  const labels = {
    input: '输入',
    hit: '缓存命中',
    miss: '未命中',
    out: '输出',
    reason: '其中推理',
    total: '总量',
  }
  const pair = (a, b) =>
    '<div class="stat-pair"><span>' + esc(a) + '</span>' + esc(b) + '</div>'
  if (p === 'usage') {
    let r = usageRecord('use.' + recordId)
    return list(
      !r
        ? note('无用量记录')
        : note(r.model + '\n' + date(r.time)) +
            Object.keys(labels)
              .map((k) =>
                pair(
                  labels[k],
                  num(r[k]) + (r.partial?.includes(k) ? '+' : ''),
                ),
              )
              .join('') +
            (creditLine([r]) ? note(creditLine([r])) : '') +
            (r.rounds ? pair('模型调用', r.rounds.length) : '') +
            pair('首字耗时', r.first ? r.first + ' ms' : '—') +
            pair('总耗时', (r.ms / 1000).toFixed(1) + ' s') +
            pair(
              '输出速度',
              r.out && r.ms > r.first
                ? ((1000 * r.out) / (r.ms - r.first)).toFixed(1) + ' t/s'
                : '—',
            ) +
            pair('预估费用', yuan(r.cost)) +
            '<details class="stat-raw"><summary>原始用量</summary>' +
            note(JSON.stringify(r.rounds || r.raw, null, 2)) +
            '</details>',
    )
  }
  let rows = usageRows(),
    sum = (k) => rows.reduce((a, r) => a + (r[k] || 0), 0),
    full = (k) => rows.every((r) => r[k] != null && !r.partial?.includes(k)),
    known = rows.filter((x) => x.total != null)
  const total = sum('total'),
    lit = (k) =>
      rows.some((r) => r[k] != null) ? num(sum(k)) + (full(k) ? '' : '+') : '—',
    priced = rows.filter((r) => r.cost != null).length,
    money = priced ? yuan(sum('cost')) + (full('cost') ? '' : '+') : '—',
    credits = creditLine(rows)
  if (p === 'stats') {
    let a = (100 * sum('hit')) / (total || 1),
      b = (100 * (sum('hit') + sum('miss'))) / (total || 1),
      c = Math.min(100, b + (100 * sum('out')) / (total || 1))
    let bg = !total
      ? '#192128'
      : 'conic-gradient(#98c6ff 0% ' +
        a +
        '%,#ae9bf5 ' +
        a +
        '% ' +
        b +
        '%,#68dfc4 ' +
        b +
        '% ' +
        c +
        '%,#424953 ' +
        c +
        '% 100%)'
    return (
      '<div class="stat-switch">' +
      btn(
        periods[period] + icon('down'),
        () => {
          $('.period-menu').hidden = false
          $('.period').setAttribute('aria-expanded', 'true')
        },
        'period',
      ) +
      '<div class="period-menu" hidden><div role="listbox" aria-label="统计日期">' +
      periods
        .map((label, i) =>
          btn(
            label + (i === period ? icon('check') : ''),
            () => {
              period = i
              render()
            },
            i === period ? 'chosen' : '',
          ),
        )
        .join('') +
      '</div></div>' +
      btn(
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 18L9 10L14 14L22 5M15 5H22V12"/></svg>趋势',
        () => go('price'),
        'trend-link',
      ) +
      '</div>' +
      '<button class="ring" data-action="' +
      act(() => go('detail')) +
      '" style="background:' +
      bg +
      '"><div style="font-size:' +
      (total >= 1e8 ? 25 : total >= 1e6 ? 30 : 39) +
      'px">' +
      (known.length || !rows.length
        ? total >= 1e8
          ? compactUsage(total)
          : num(total)
        : '—') +
      '<small>' +
      (filter ? '已筛选' : !full('total') ? '已知用量' : 'Tokens') +
      ' ›</small><span class="estimate">预估 ' +
      esc(money) +
      '</span>' +
      (credits
        ? '<span class="credits">' +
          esc(credits.replace('WorkBuddy ', 'WB ')) +
          '</span>'
        : '') +
      '</div></button><div class="legend">' +
      ['hit', 'miss', 'out']
        .map(
          (k, i) =>
            '<span style="--tint:' +
            ['#98c6ff', '#ae9bf5', '#68dfc4'][i] +
            '">' +
            labels[k] +
            '<b>' +
            (sum(k) >= 10000
              ? compactUsage(sum(k)) + (full(k) ? '' : '+')
              : lit(k)) +
            '</b></span>',
        )
        .join('') +
      '</div>'
    )
  }
  if (p === 'requests')
    return list(
      rows
        .map((r) =>
          row(
            'stats',
            r.model,
            () => {
              recordId = r.id
              go('usage')
            },
            date(r.time) +
              ' · ' +
              num(r.total) +
              (r.partial?.includes('total') ? '+' : ''),
          ),
        )
        .join('') || note('暂无请求'),
    )
  return list(
    row(
      'search',
      filter ? '清除筛选' : '只看当前会话',
      () => {
        filter = filter ? '' : thread.id
        render()
      },
      filter === thread.id ? '当前会话' : filter,
    ) +
      route('requests', '每次请求', 'history') +
      (credits ? note(credits) : '') +
      route('price', '近七天趋势与排行', 'stats') +
      Object.keys(labels)
        .map((k) => pair(labels[k], lit(k)))
        .join('') +
      pair(
        '命中率',
        full('hit') && full('input') && sum('input')
          ? ((100 * sum('hit')) / sum('input')).toFixed(1) + '%'
          : '—',
      ) +
      pair('预估费用', money) +
      (priced < rows.length
        ? pair('未计入估价', rows.length - priced + ' 次')
        : '') +
      pair('请求次数', rows.length) +
      pair(
        '成功率',
        rows.length
          ? ((100 * rows.filter((r) => r.ok).length) / rows.length).toFixed(1) +
              '%'
          : '—',
      ) +
      pair('缺少用量', rows.length - known.length) +
      note(
        '＋ 表示仅统计已知部分。— 表示未返回用量或未匹配价格。订阅按 API 价格折算。',
      ),
  )
}
