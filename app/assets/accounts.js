function tokenProfile(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const data = JSON.parse(
      new TextDecoder().decode(
        Uint8Array.from(atob(part), (c) => c.charCodeAt(0)),
      ),
    )
    return data['https://api.openai.com/profile'] || data
  } catch {
    return {}
  }
}
function accountName(p) {
  if (!['codex', 'work'].includes(p.kind)) return ''
  if (p.username) return p.username
  const data = tokenProfile(p.key)
  return data.nickname || data.name || data.email || ''
}
function accountLabel(p) {
  const name = accountName(p)
  const label =
    p.kind === 'work' && name && /^WorkBuddy (国内|国际) \d+$/.test(p.name)
      ? p.name.replace(/ \d+$/, '')
      : p.name
  return name && name !== label ? label + ' · ' + name : label
}
function workBalance(reply, enterprise) {
  if (Number(reply?.code) === 12153) throw Error('HTTP 401')
  if (reply?.code !== 0) throw Error('无法获取积分')
  if (enterprise) {
    const info = reply.data?.Data || reply.data
    if (!Number.isFinite(info?.limitNum) || !Number.isFinite(info.credit))
      return null
    return Math.max(0, info.limitNum - info.credit)
  }
  const rows = reply.data?.Response?.Data?.Accounts
  if (!Array.isArray(rows)) return null
  let total = 0
  for (const r of rows) {
    const unit = r.CapacityUnit?.trim().toLowerCase()
    if (
      unit
        ? !['credits', 'credit'].includes(unit)
        : /resource_points/i.test(r.SubProductCode)
    )
      continue
    const expiry = r.ExpiredTime || r.CycleEndTime
    if (
      r.CapacityType !== 4 &&
      expiry &&
      (typeof expiry === 'number'
        ? expiry
        : Date.parse(expiry.replace(' ', 'T'))) <= Date.now()
    )
      continue
    const key =
      r.CycleCapacityRemain !== undefined ||
      r.CycleCapacityRemainPrecise !== undefined
        ? 'CycleCapacityRemain'
        : 'CapacityRemain'
    const n = parseFloat(r[key + 'Precise'] ?? r[key])
    if (!Number.isFinite(n)) return null
    total += Math.max(0, n)
  }
  return Number(total.toFixed(6))
}
function codexLimits(data) {
  const lines = []
  function add(limit, name = '') {
    for (const w of [limit?.primary_window, limit?.secondary_window]) {
      if (
        !Number.isFinite(w?.used_percent) ||
        w.used_percent < 0 ||
        w.used_percent > 100 ||
        !(w.limit_window_seconds > 0)
      )
        continue
      const s = w.limit_window_seconds
      const span =
        s % 86400 === 0
          ? s / 86400 + ' 天'
          : s % 3600 === 0
            ? s / 3600 + ' 小时'
            : Math.ceil(s / 60) + ' 分钟'
      const reset =
        w.reset_at ||
        (w.reset_after_seconds > 0
          ? Date.now() / 1000 + w.reset_after_seconds
          : 0)
      lines.push(
        name +
          span +
          ' 剩余 ' +
          Number((100 - w.used_percent).toFixed(2)) +
          '%' +
          (reset ? '\n' + date(reset * 1000) + ' 重置' : ''),
      )
    }
  }
  add(data?.rate_limit)
  for (const item of data?.additional_rate_limits || [])
    add(
      item.rate_limit,
      (item.limit_name || item.metered_feature || '附加') + ' · ',
    )
  if (data?.credits?.has_credits && data.credits.balance != null)
    lines.push('额外余额 ' + data.credits.balance)
  return lines.join('\n') || '未返回限额'
}
async function readQuota(p) {
  if (p.kind === 'codex') {
    const data = await request({
      url: 'https://chatgpt.com/backend-api/wham/usage',
      headers: {
        ...Protocol.headers(p),
        Accept: 'application/json',
        'Cache-Control': 'no-store',
      },
      timeout: 30,
    })
    return { name: data?.email, text: codexLimits(data) }
  }
  const root =
    p.base === Protocol.presets.work[1]
      ? 'https://www.codebuddy.cn'
      : p.base.slice(0, -3)
  if (
    ![
      'https://www.codebuddy.cn',
      'https://www.codebuddy.ai',
      'https://www.workbuddy.ai',
    ].includes(root)
  )
    throw Error('服务地址不匹配')
  const headers = {
    Authorization: 'Bearer ' + p.key,
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    'X-CodeBuddy-Request': '1',
  }
  if (p.uid) headers['X-User-Id'] = String(p.uid)
  if (p.domain) headers['X-Domain'] = p.domain
  if (p.enterpriseId)
    headers['X-Enterprise-Id'] = headers['X-Tenant-Id'] = String(p.enterpriseId)
  const stamp = (t) =>
    new Date(t - new Date(t).getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 19)
      .replace('T', ' ')
  const now = Date.now()
  const data = await request({
    url:
      root +
      (p.enterpriseId
        ? '/billing/meter/get-enterprise-user-usage'
        : '/v2/billing/meter/get-user-resource'),
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(
      p.enterpriseId
        ? {}
        : {
            PageNumber: 1,
            PageSize: 100,
            ProductCode: 'p_tcaca',
            Status: [0, 3],
            PackageEndTimeRangeBegin: stamp(now),
            PackageEndTimeRangeEnd: stamp(now + 3185136e6),
          },
    ),
    timeout: 15,
  })
  const value = workBalance(data, p.enterpriseId)
  let name
  if (!p.username) {
    const user = await request({
      url: root + '/v2/plugin/account',
      headers,
      timeout: 10,
    }).catch(() => null)
    name = user?.data?.nickname || user?.data?.nickName || user?.data?.name
  }
  return {
    name,
    text: value == null ? '未返回积分' : '剩余 ' + value.toFixed(1) + ' 积分',
  }
}
const quotas = new Map()
function quotaUI() {
  const accounts = providers
    .filter(
      (p) => ['work', 'codex'].includes(p.kind) && p.key && !p.previousImport,
    )
    .sort(
      (a, b) =>
        Number(b.base === Protocol.presets.work[1]) -
        Number(a.base === Protocol.presets.work[1]),
    )
  return list(
    row(
      'history',
      '刷新全部额度',
      () => accounts.forEach(queryQuota),
      '仅查询余额与限额',
    ) +
      (accounts
        .map((p) =>
          row(
            'stats',
            accountLabel(p),
            () => queryQuota(p),
            quotas.get(p.id) || '点按查询',
          ),
        )
        .join('') || note('尚未登录订阅账号')) +
      route('providers', '管理服务商', 'models'),
    'quotas',
  )
}
async function queryQuota(p) {
  if (quotas.get(p.id) === '查询中…') return
  function update(text) {
    quotas.set(p.id, text)
    if (page === 'accounts') {
      const top = $('.list').scrollTop
      render()
      $('.list').scrollTop = top
    }
  }
  update('查询中…')
  try {
    if (p.expires && p.expires < Date.now() + 120000 && p.refresh)
      await renew(p)
    if (p.expires && p.expires < Date.now() && !p.refresh)
      throw Error('HTTP 401')
    let result
    try {
      result = await readQuota(p)
    } catch (e) {
      if (!p.refresh || !/^HTTP 401/.test(e.message)) throw e
      await renew(p)
      result = await readQuota(p)
    }
    if (result.name && !p.username && providers.includes(p)) {
      p.username = result.name
      saveProviders()
    }
    update(result.text + '\n更新于 ' + new Date().toTimeString().slice(0, 5))
  } catch (e) {
    if (p.kind === 'codex' && /^内置代理：/.test(e.message))
      return update(e.message)
    update(
      /^HTTP 401/.test(e.message)
        ? '授权失效，请重新登录'
        : /^HTTP \d+/.test(e.message)
          ? e.message.slice(0, 8) + ' · 额度查询失败'
          : p.kind === 'codex'
            ? '无法查询，请检查 Codex 网络和授权'
            : '查询失败，请检查网络或授权',
    )
  }
}
