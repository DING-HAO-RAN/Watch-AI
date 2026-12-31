let qrImage = ''
function finishLogin(p, target) {
  if (target?.key) {
    if (!p.refresh) throw Error('未获得独立续期凭据，已保留原授权')
    const same =
      p.kind === 'codex'
        ? target.account && p.account === target.account
        : target.uid && p.uid === target.uid
    if (!same) throw Error('无法确认是原账号，请用添加服务商单独登录')
    p = {
      ...target,
      ...p,
      id: target.id,
      name: target.name,
      models: target.models,
    }
  }
  delete p.previousImport
  installProvider(p)
}
async function workLogin(target) {
  const task = (authTask = Protocol.uuid()),
    base = target?.base?.includes('.ai/')
      ? target.base.slice(0, -3)
      : 'https://www.codebuddy.cn',
    api = base + '/v2/plugin/auth'
  qrImage = ''
  authCode = '正在获取二维码…'
  go('login')
  try {
    let r = await post(
      api + '/state?platform=workbuddy',
      {},
      { Accept: 'application/json' },
    )
    let d = r.data || r,
      state = d.state || d.State
    if (!state) throw Error(r.message || '无法获取登录状态')
    if (task !== authTask) return
    let link =
      d.authUrl ||
      d.auth_url ||
      d.url ||
      d.Url ||
      base + '/login?state=' + encodeURIComponent(state)
    qrImage = Watch.qr(link)
    render()
    const end = Date.now() + 600000
    while (Date.now() < end) {
      await new Promise((ok) => setTimeout(ok, 3500))
      if (task !== authTask || page !== 'login') return
      let result = await request({
        url: api + '/token?state=' + encodeURIComponent(state),
        headers: { Accept: 'application/json' },
      })
      let a = result?.data || result || {},
        token = a.accessToken || a.access_token || a.AccessToken
      if (!token) continue
      let p = makeProvider('work')
      p.key = token
      p.refresh = a.refreshToken || a.refresh_token || a.RefreshToken
      p.expires = Date.now() + 1000 * (a.expiresIn || a.expires_in || 3600)
      let profile = a
      try {
        profile =
          (
            await request({
              url: base + '/v2/plugin/account',
              headers: { Authorization: 'Bearer ' + token },
            })
          ).data || a
      } catch (e) {}
      p.uid = String(profile.uid || profile.userId || a.uid || '')
      p.username =
        profile.nickname || profile.nickName || profile.name || a.nickname
      p.domain = profile.domain || a.domain || target?.domain
      p.enterpriseId = profile.enterpriseId || target?.enterpriseId
      if (base.endsWith('.ai')) p.base = base + '/v2'
      if (!p.uid)
        try {
          let part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
          let jwt = JSON.parse(atob(part))
          p.uid = String(jwt.uid || jwt.userId || '')
        } catch {}
      if (task === authTask) finishLogin(p, target)
      return
    }
    throw Error('扫码已超时')
  } catch (e) {
    if (page === 'login') {
      back()
      fail(e)
    }
  }
}
function makeProvider(kind) {
  let [name, base, models] = Protocol.presets[kind]
  return {
    kind,
    name,
    base,
    models: models.split(','),
    id: Protocol.uuid(),
    key: '',
    stream: true,
  }
}
function installProvider(p) {
  if (
    !p.name ||
    !p.models?.length ||
    !p.models[0] ||
    !/^https?:\/\/[^/]+/.test(p.base)
  )
    throw Error('请检查名称、服务地址与模型 ID')
  if (
    ['codex', 'work'].includes(p.kind) &&
    p.base !== Protocol.presets[p.kind][1] &&
    !(
      p.kind === 'work' &&
      ['https://www.workbuddy.ai/v2', 'https://www.codebuddy.ai/v2'].includes(
        p.base,
      )
    )
  )
    throw Error('授权地址不匹配')
  let i = providers.findIndex((x) => x.id === p.id)
  if (i < 0) providers.push(p)
  else providers[i] = p
  selectModel(p, p.models[0])
  saveProviders()
  tab(thread.messages.length ? 'chat' : 'new')
  notice('已保存 ' + p.name)
}
function importConfig(data) {
  let d = Array.isArray(data) ? data[0] : data
  if (d.base_url && d.api_key && Array.isArray(d.models)) {
    const full = /\/chat\/completions\/?$/.test(d.base_url)
    const p = makeProvider(full ? 'custom' : 'chat')
    p.name = d['渠道'] || d.name || p.name
    p.base = d.base_url.replace(/\/+$/, '')
    p.models = d.models
    p.key = d.api_key
    installProvider(p)
    return
  }
  if (d.tokens?.access_token) {
    let p = makeProvider('codex')
    tokens(p, d.tokens)
    installProvider(p)
    return
  }
  if (d.access_token || d.accessToken) {
    let p = makeProvider('work')
    p.key = d.access_token || d.accessToken
    p.refresh = d.refresh_token || d.refreshToken
    p.uid = d.uid
    p.domain = d.domain
    p.enterpriseId = d.enterpriseId
    p.expires = Number(d.expiresAt) || 0
    if (/\.ai$/.test(p.domain || '')) p.base = 'https://www.workbuddy.ai/v2'
    if (d.models) p.models = d.models
    installProvider(p)
    return
  }
  if (!Object.keys(Protocol.presets).includes(d.kind))
    throw Error('配置缺少有效的 kind')
  let p = { ...makeProvider(d.kind), ...d, id: Protocol.uuid() }
  if (p.keys?.length) p.key = p.keys[0]
  if (!Array.isArray(p.models)) p.models = String(p.models).split(',')
  installProvider(p)
}
function editProvider(p) {
  editing = { ...p }
  go('config')
}
function fromForm() {
  const p = {
    ...editing,
    name: val('name'),
    key: val('key'),
    models: val('models')
      .split(/[,，\n]/)
      .map((m) => m.trim())
      .filter(Boolean),
    base: val('base').replace(/\/+$/, ''),
    voice: val('voice'),
    efforts: val('efforts'),
    stream: $('#stream').value === 'yes',
    timeout: Math.min(600, Math.max(10, +val('timeout') || 120)),
  }
  try {
    p.params = JSON.parse(val('params') || '{}')
    p.headers = JSON.parse(val('headers') || '{}')
  } catch (e) {
    throw Error('参数和请求头应为 JSON 对象')
  }
  if (val('key').includes('\n') && !p.refresh) {
    p.keys = val('key')
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean)
    p.key = p.keys[0]
    p.nextKey = 0
  } else delete p.keys
  if (val('prices')) {
    p.prices = val('prices').split(/[,，]/).map(Number)
    if (
      p.prices.length !== 3 ||
      !p.prices.every((x) => Number.isFinite(x) && x >= 0)
    )
      throw Error('请输入三个价格，以逗号分隔')
  } else delete p.prices
  return p
}
async function testProvider() {
  let p = fromForm()
  notice('正在请求模型目录…')
  let endpoint = p.base + (p.kind === 'ollama' ? '/api/tags' : '/models')
  if (['custom', 'codex', 'work'].includes(p.kind))
    throw Error('该接口不提供通用模型目录，请填写模型 ID')
  let r = await request({ url: endpoint, headers: Protocol.headers(p) })
  let models = (r?.data || r?.models || [])
    .map((m) => (m.id || m.name || '').replace(/^models\//, ''))
    .filter(Boolean)
  if (!models.length) throw Error('未返回模型目录')
  $('#models').value = models.join(',')
  notice('已读取 ' + models.length + ' 个模型，保存后生效')
}
const ratesChecked = new WeakMap()
async function refreshRates(x) {
  if (x.kind !== 'work' || !x.key) return
  if (Date.now() - (ratesChecked.get(x) || 0) < 300000) return
  ratesChecked.set(x, Date.now())
  const headers = {
    Authorization: 'Bearer ' + x.key,
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  }
  if (x.uid) headers['X-User-Id'] = x.uid
  if (x.domain) headers['X-Domain'] = x.domain
  if (x.enterpriseId)
    headers['X-Tenant-Id'] = headers['X-Enterprise-Id'] = x.enterpriseId
  const international = x.base !== Protocol.presets.work[1]
  if (international) headers['X-Product'] = 'SaaS'
  const channels = international
    ? ['WorkBuddy/5.8.3', 'CLI/2.63.2 CodeBuddy/2.63.2']
    : ['WorkBuddy/5.8.3 WorkBuddy/5.8.3 CLI/2.161.0']
  const catalogs = await Promise.all(
    channels.map((agent) =>
      request({
        url: x.base.replace(/\/v2$/, '/v3/config'),
        headers: { ...headers, 'User-Agent': agent },
        timeout: 12,
      })
        .then((res) => res?.data?.models)
        .catch(() => null),
    ),
  )
  const rates = {}
  for (const models of catalogs) {
    if (!Array.isArray(models)) continue
    for (const model of models) {
      const match = /x\s*([0-9]*\.?[0-9]+)/i.exec(model.credits)
      if (match) rates[model.id] = Number(match[1])
    }
  }
  if (!catalogs.some(Array.isArray) || !providers.includes(x)) {
    ratesChecked.delete(x)
    return
  }
  if (JSON.stringify(x.rates) === JSON.stringify(rates)) return
  x.rates = rates
  saveProviders()
  if (!Order.active() && (page === 'models' || page === 'choices')) {
    const top = $('.list')?.scrollTop
    render()
    if (top) $('.list').scrollTop = top
  }
}
let choices, choiceScope
const modelKey = ({ x, m }) => JSON.stringify([x.id, m])
function modelRow({ x, m }, nested = false) {
  const supplier = nested && prefs.grouping === 1
  return row(
    'models',
    supplier ? accountLabel(x) : m,
    () => {
      selectModel(x, m)
      if (nested) stack.pop()
      back()
    },
    (supplier ? m : accountLabel(x)) +
      (x.kind === 'work'
        ? ' · ' +
          (typeof x.rates?.[m] === 'number' ? x.rates[m] + '×' : '倍率未知')
        : ''),
    provider() === x && m === selected(),
  )
}
function modelList() {
  const groups = new Map()
  for (const x of providers.filter((p) => !p.previousImport))
    for (const m of x.models) {
      const key = prefs.grouping === 1 ? m : prefs.grouping === 2 ? x : {}
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push({ x, m })
    }
  const identity = ([key, items]) =>
    prefs.grouping === 1
      ? key
      : prefs.grouping === 2
        ? key.id
        : modelKey(items[0])
  return Order.rows(
    'models.' + (prefs.grouping || 0),
    Array.from(groups),
    identity,
    ([key, items]) => {
      if (items.length === 1) return modelRow(items[0])
      const byModel = prefs.grouping === 1
      return row(
        'models',
        byModel ? key : accountLabel(key),
        () => {
          choiceScope = JSON.stringify([prefs.grouping, identity([key, items])])
          choices = items
          go('choices')
        },
        items.length + (byModel ? ' 个服务商' : ' 个模型'),
        items.some(({ x, m }) => provider() === x && selected() === m),
      )
    },
  )
}
function providerUI(p) {
  if (p === 'login' && qrImage)
    return (
      '<img width="250" height="250" src="' +
      qrImage +
      '" style="margin-top:12px">' +
      bottom('扫码登录 WorkBuddy', () => notice('用手机扫码并确认登录'))
    )
  if (p === 'login' && authCode.includes('二维码')) return note(authCode)
  if (p === 'login')
    return list(
      note('请用其他设备打开\nauth.openai.com/codex/device') +
        '<h2 class="blue">' +
        esc(authCode) +
        '</h2>' +
        note('确认登录后自动返回'),
    )
  if (p === 'providers')
    return list(
      route('add', '添加服务商', 'new') +
        route('accounts', '账号与额度', 'stats') +
        Order.rows(
          'providers',
          providers,
          (x) => x.id,
          (x) =>
            row(
              'models',
              accountLabel(x),
              () => editProvider(x),
              x.previousImport
                ? '旧导入 · 重新登录后可用'
                : x.models.length + ' 个模型',
            ),
        ),
    )
  if (p === 'choices')
    return list(
      Order.rows('choices.' + choiceScope, choices, modelKey, (item) =>
        modelRow(item, true),
      ),
    )
  if (p === 'models')
    return (
      list(modelList() + route('add', '添加服务商', 'new')) +
      bottom('管理服务商', () => go('providers'))
    )
  if (p === 'add')
    return list(
      row(
        'new',
        '导入配置或授权',
        () => pick('config'),
        'JSON · WorkBuddy · Codex',
      ) +
        row('models', 'Codex 设备码登录', () => login()) +
        row('models', 'WorkBuddy 扫码登录', () => workLogin()) +
        Object.keys(Protocol.presets)
          .filter((k) => k !== 'codex')
          .map((k) =>
            row('models', Protocol.presets[k][0], () =>
              editProvider(makeProvider(k)),
            ),
          )
          .join(''),
    )
  let x = editing
  return (
    list(
      (['codex', 'work'].includes(x.kind)
        ? row(
            'history',
            x.refresh ? '已启用自动续期' : '独立登录并启用续期',
            () => (x.kind === 'codex' ? login(x) : workLogin(x)),
            x.expires ? '当前有效期 ' + date(x.expires) : '单独授权',
          )
        : '') +
        field('name', '显示名称', x.name) +
        field(
          'base',
          x.kind === 'custom' ? '完整请求地址' : '服务根地址',
          x.base,
        ) +
        field(
          'key',
          'API Key / 访问令牌，每行一个',
          (x.keys || [x.key]).join('\n'),
          'area',
        ) +
        field('models', '模型 ID，用逗号分隔', x.models.join(','), 'area') +
        row('search', '测试并获取模型', testProvider) +
        '<label>流式输出<select id="stream"><option value="yes">开启</option><option value="no" ' +
        (x.stream === false ? 'selected' : '') +
        '>关闭</option></select></label>' +
        field('timeout', '超时秒数', x.timeout || 120, 'number') +
        field(
          'prices',
          '留空自动估价 · 元/百万 · 命中,未命中,输出',
          x.prices?.join(','),
        ) +
        field('voice', '语音转写模型 ID', x.voice) +
        field('efforts', '思考档位 · 留空自动', x.efforts) +
        field(
          'params',
          '附加参数 JSON',
          JSON.stringify(x.params || {}),
          'area',
        ) +
        field(
          'headers',
          '附加请求头 JSON',
          JSON.stringify(x.headers || {}),
          'area',
        ) +
        (x.refresh
          ? row('history', '刷新授权', async () => {
              await renew(x)
              installProvider(x)
            })
          : '') +
        (providers.some((a) => a.id === x.id)
          ? row('more', '删除服务商', () =>
              confirmAction('同时删除本地密钥？', () => {
                providers = providers.filter((a) => a.id !== x.id)
                saveProviders()
                tab('providers')
              }),
            )
          : ''),
    ) + bottom('保存并启用', () => installProvider(fromForm()))
  )
}
