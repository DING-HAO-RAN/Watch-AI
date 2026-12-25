const read = (key, fallback) => {
  let raw = Watch.get(key)
  return raw ? JSON.parse(raw) : fallback
}
const write = (key, value) =>
  Watch.put(key, value == null ? '' : JSON.stringify(value))
const keys = (prefix) => JSON.parse(Watch.keys(prefix))
const defaults = [
  ['通用助手', '优先回答问题本身，给出清晰结论和必要解释。'],
  [
    '学习助手',
    '先分析已知条件，再逐步推导，保留所有关键步骤、单位、公式和易错点。',
  ],
  ['数学助手', '列出题设与目标，严谨推导，注明定义域并检验结果。'],
  ['物理助手', '说明研究对象、受力和方向约定，列式推导并检查量纲。'],
  ['化学助手', '核对反应条件、物质状态、电荷与质量守恒。'],
  ['英语润色', '保留原意，给出自然的英语表达，并用中文解释关键修改。'],
  ['答案整理', '保留题号、小问、完整步骤和结论，删除无关内容。'],
  ['极简回答', '直接给结论和必要条件。'],
  ['深度研究', '区分事实、推断和假设，列出不同观点及证据局限。'],
  ['编程助手', '提供可运行代码及验证方式，考虑边界条件。'],
]
const systemDefault =
  '默认使用简体中文，先说结论。适合圆屏阅读，短段落、规范 Markdown。数学用 $...$ 和 $$...$$，不要省略必要步骤。无法确认时说明不确定性。'
let prefs = read('prefs', {
  system: systemDefault,
  roles: defaults,
  role: 0,
  size: 1,
  efforts: {},
  context: 12,
  phrases: [
    '只要答案',
    '详细解释',
    '换一种方法',
    '整理笔记',
    '举一反三',
    '继续推导',
    '检查错误',
  ],
  start: 'new',
})
let providers = read('secret.providers', []),
  index = read('index', [])
function savePrefs() {
  write('prefs', prefs)
}
function saveProviders() {
  write('secret.providers', providers)
  savePrefs()
}
function provider() {
  return providers.find((p) => p.id === prefs.provider) || providers[0]
}
function selectModel(p, m) {
  prefs.provider = p.id
  prefs.model = m
  savePrefs()
}
function selected() {
  let p = provider()
  return p?.models.includes(prefs.model)
    ? prefs.model
    : p?.models[0] || '配置模型'
}
function available() {
  return provider() ? Protocol.options(provider(), selected()) : ['auto']
}
function effortId() {
  return provider()?.id + '/' + selected()
}
function effort() {
  let e = prefs.efforts[effortId()]
  return available().includes(e) ? e : 'auto'
}
function fresh() {
  return {
    id: Protocol.uuid(),
    messages: [],
    draft: '',
    files: [],
    session: '',
    time: Date.now(),
  }
}
let thread = read('draft', fresh())
function save(t = thread) {
  if (t.temp) return
  if (!t.messages.length) {
    write('draft', t)
    return
  }
  if (t.id === read('draft', {})?.id) write('draft', null)
  write('chat.' + t.id, t)
  let { id, time, title, pin, folder, archived, deleted } = t
  index = [
    { id, time, title, pin, folder, archived, deleted },
    ...index.filter((x) => x.id !== id),
  ]
  write('index', index)
}
function removeThread(t) {
  index = index.filter((x) => x.id !== t.id)
  write('index', index)
  write('chat.' + t.id, null)
}
function search(q, scope) {
  let hits = []
  for (let x of index
    .slice()
    .sort((a, b) => Number(!!b.pin) - Number(!!a.pin) || b.time - a.time)) {
    if (
      scope === 'bin'
        ? !x.deleted
        : x.deleted || !!x.archived !== (scope === 'archive')
    )
      continue
    let pos = -1
    if (q || scope === 'stars') {
      let t = read('chat.' + x.id)
      pos = t.messages.findIndex(
        (m) =>
          (scope !== 'stars' || m.star) &&
          m.content.toLowerCase().includes(q.toLowerCase()),
      )
      if (
        pos < 0 &&
        (scope === 'stars' ||
          !(x.title + ' ' + (x.folder || ''))
            .toLowerCase()
            .includes(q.toLowerCase()))
      )
        continue
    }
    hits.push({ ...x, pos })
  }
  return hits
}
function promptFor(t) {
  return [prefs.system, prefs.roles[prefs.role]?.[1], t.session, t.once]
    .filter(Boolean)
    .join('\n\n')
}
function historyFor(t) {
  let msgs = t.messages
    .filter((m) => m.content && !m.failed)
    .slice(-prefs.context * 2 + 1)
  while (msgs.length && msgs[0].role === 'assistant') msgs.shift()
  return msgs.map((m) => ({ ...m, files: (m.files || []).map(loadFile) }))
}
function storeFile(data) {
  const id = Protocol.uuid()
  for (let i = 0; i < data.length; i += 250000)
    Watch.put('file.' + id + '.' + i / 250000, data.slice(i, i + 250000))
  return id
}
function loadFile(id) {
  let s = '',
    v,
    i = 0
  while ((v = Watch.get('file.' + id + '.' + i++))) s += v
  return s
}
function cleanupFiles() {
  const used = new Set()
  function keep(t) {
    if (t) {
      for (const id of t.files || []) used.add(id)
      for (const m of t.messages) for (const id of m.files || []) used.add(id)
    }
  }
  keep(thread)
  keep(read('draft'))
  for (const x of index) keep(read('chat.' + x.id))
  for (const k of keys('file.'))
    if (!used.has(k.split('.')[1])) Watch.put(k, '')
}
function backup() {
  let data = {
    format: 'watch-ai-1',
    prefs,
    threads: index.map((x) => read('chat.' + x.id)),
    usage: keys('use.').map((k) => read(k)),
    files: {},
  }
  for (const t of data.threads)
    for (const m of [...t.messages, t])
      for (const f of m.files || []) data.files[f] = loadFile(f)
  Watch.save('WatchAI.json', JSON.stringify(data))
}
function restore(data) {
  if (data.format !== 'watch-ai-1' || !Array.isArray(data.threads))
    throw Error('不是 Watch AI 备份')
  const map = {}
  for (const [k, v] of Object.entries(data.files || {})) map[k] = storeFile(v)
  for (const t of data.threads) {
    if (index.some((x) => x.id === t.id)) continue
    for (const m of [...t.messages, t])
      m.files = (m.files || []).map((f) => map[f]).filter(Boolean)
    save(t)
  }
  for (const u of data.usage || []) write('use.' + u.id, u)
  if (data.prefs?.roles) {
    prefs = {
      ...prefs,
      ...data.prefs,
      provider: prefs.provider,
      model: prefs.model,
    }
    savePrefs()
  }
}
function cost(u, p) {
  if (u.total == null || !p.prices || u.input == null || u.out == null)
    return null
  let [a, b, c] = p.prices
  if (u.hit == null && a !== b) return null
  return ((u.hit || 0) * a + (u.miss ?? u.input) * b + u.out * c) / 1e6
}
