function usageRows() {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const from = [
    +today,
    +today - 86400000,
    +today - 6 * 86400000,
    +new Date(today.getFullYear(), today.getMonth(), 1),
    0,
  ][period]
  const end = period === 1 ? +today : Infinity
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
function creditLine(rows) {
  const work = rows.filter(
    (r) =>
      'credit' in r ||
      r.raw?.credit != null ||
      r.rounds?.some((x) => x.credit != null),
  )
  if (!work.length) return ''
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
  return (
    'WorkBuddy 积分 ' +
    (known ? Number(sum.toFixed(8)) + (missing ? '+' : '') : '—')
  )
}
function yuan(value) {
  if (value == null) return '—'
  if (value > 0 && value < 0.00001) return '<¥0.00001'
  return '¥' + Number(value.toFixed(value < 0.01 ? 5 : 4))
}
function statsUI(p) {
  const labels = {
    input: '输入',
    hit: '缓存命中',
    miss: '未命中',
    out: '输出',
    reason: '其中推理',
    total: '总量',
  }
  const pair = (a, b) =>
    '<div class="row" style="display:flex"><span>' +
    esc(a) +
    '</span>' +
    esc(b) +
    '</div>'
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
            note(JSON.stringify(r.rounds || r.raw, null, 2)),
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
      btn(
        ['今天', '昨天', '近七天', '本月', '全部'][period] + icon('down'),
        () => {
          period = (period + 1) % 5
          render()
        },
        'blue',
      ) +
      '<button class="ring" data-action="' +
      act(() => go('detail')) +
      '" style="background:' +
      bg +
      '"><div style="font-size:' +
      (total > 9999999 ? 27 : 36) +
      'px">' +
      (known.length || !rows.length ? num(total) : '—') +
      '<small>' +
      (!full('total') ? '已知用量' : 'Tokens') +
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
            '<span style="color:' +
            ['#98c6ff', '#ae9bf5', '#68dfc4'][i] +
            '">' +
            labels[k] +
            '<b>' +
            lit(k) +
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
  if (p === 'price') {
    let bars = Array.from({ length: 7 }, (_, i) => {
      let day = new Date()
      day.setDate(day.getDate() - 6 + i)
      return rows
        .filter((x) => new Date(x.time).toDateString() === day.toDateString())
        .reduce((a, x) => a + (x.total || 0), 0)
    })
    return list(
      note('所选范围 · 最近七天') +
        '<div class="metrics">' +
        bars
          .map(
            (v) =>
              '<i style="height:' +
              Math.max(2, (90 * v) / Math.max(...bars, 1)) +
              'px"></i>',
          )
          .join('') +
        '</div>' +
        note(bars.map(num).join(' / ')) +
        ['provider', 'model']
          .map((k) =>
            Array.from(new Set(rows.map((x) => x[k])))
              .map((v) =>
                row(
                  'stats',
                  v,
                  () => {
                    filter = v
                    back()
                  },
                  num(
                    rows
                      .filter((x) => x[k] === v)
                      .reduce((n, x) => n + (x.total || 0), 0),
                  ) + ' Tokens',
                ),
              )
              .join(''),
          )
          .join(''),
    )
  }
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
      route('price', '趋势与模型', 'stats') +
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
