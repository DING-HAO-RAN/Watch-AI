const $ = (s) => document.querySelector(s),
  face = $('#face'),
  esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
const names = {
  search: '联网搜索',
  outline: '章节目录',
  new: '新对话',
  home: 'Watch AI',
  chat: '对话',
  input: '输入问题',
  effort: '思考强度',
  models: '切换模型',
  choices: '选择',
  settings: '偏好设置',
  keep: '后台保活',
  sensors: 'HTML 传感器',
  fun: '趣味功能',
  dashboard: '传感器数据',
  codexNetwork: 'Codex 网络',
  nodes: '选择节点',
  accounts: '账号与额度',
  wallpaper: '自定义壁纸',
  appearance: '显示与操作',
  updates: '应用更新',
  shape: '屏幕形状',
  providers: '服务商',
  add: '添加服务商',
  config: '服务配置',
  assist: '提示词',
  edit: '编辑助手',
  history: '历史记录',
  archive: '已归档',
  bin: '回收站',
  stars: '收藏',
  stats: '用量统计',
  detail: '用量明细',
  more: '对话操作',
  tools: '快捷工具',
  message: '消息操作',
  usage: '请求详情',
  mcp: 'MCP 服务',
  server: '服务详情',
  serverEdit: '连接设置',
  permission: '工具授权',
  memory: '本地记忆',
  voice: '语音输入',
  speech: '语音与朗读',
  listen: '朗读控制',
  login: '授权登录',
  data: '数据管理',
  field: '编辑',
  confirm: '确认操作',
  zoom: '查看内容',
  prompts: '提示词预览',
  read: '阅读',
  requests: '请求记录',
  price: '近七天趋势',
  phrases: '快捷短语',
}
let page = 'new',
  stack = [],
  actions = [],
  timer,
  query = '',
  follow = true,
  position = 0,
  selectedMsg = 0,
  recordId = '',
  generatedPreview = false,
  expanded = '',
  zoom = 1,
  editField,
  ask,
  editRole,
  editing,
  period = 0,
  span = 1,
  filter = '',
  modalScroll = 0,
  historyPage = 0
function notice(s) {
  $('#toast').textContent = s
  clearTimeout(timer)
  timer = setTimeout(
    () => ($('#toast').textContent = ''),
    Math.min(5200, 1700 + String(s).length * 64),
  )
}
function fail(e) {
  notice(e.message || String(e))
}
function act(fn) {
  return actions.push(fn) - 1
}
const btn = (s, fn, cl = '', title = '') =>
  '<button class="' +
  cl +
  '" data-action="' +
  act(fn) +
  '" aria-label="' +
  esc(title || s.replace(/<[^>]*>/g, '')) +
  '">' +
  s +
  '</button>'
const ib = (k, fn, t, c) => btn(icon(k), fn, c, t)
const row = (k, t, fn, d = '', on = false) =>
  btn(
    (k ? icon(k) : '') +
      '<span>' +
      esc(t) +
      (d ? '<small>' + esc(d) + '</small>' : '') +
      '</span>' +
      (on ? icon('check') : ''),
    fn,
    'row ' + (on ? 'active' : ''),
  )
const route = (p, t = names[p], k = p, d = '') => row(k, t, () => go(p), d)
const list = (s, c = '') => '<div class="list ' + c + '">' + s + '</div>'
const bottom = (t, fn) => '<div class="bottom">' + btn(esc(t), fn) + '</div>'
const note = (s) => '<div class="note">' + esc(s) + '</div>'
const field = (id, title, v = '', type = 'text') =>
  '<label>' +
  esc(title) +
  (type === 'area'
    ? '<textarea id="' + id + '">' + esc(v) + '</textarea>'
    : '<input id="' + id + '" type="' + type + '" value="' + esc(v) + '">') +
  '</label>'
const val = (id) => $('#' + id).value.trim()
const date = (t) =>
  new Date(t).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
const num = (n) => (n == null ? '—' : n.toLocaleString('en-US'))
function scrollList(d) {
  let el = $('.list') || $('.big')
  if (el) {
    if (d < 0 && el.matches('.chat')) follow = false
    el.scrollTop += Math.sign(d) * Math.min(Math.abs(d), el.clientHeight * 0.78)
  }
}
function scrollEnd() {
  let el = $('.chat')
  if (el) el.scrollTop = el.scrollHeight
}
function go(p) {
  if (page === 'permission') return
  if (page === 'voice') Speech.cancel()
  if (p === 'stats') filter = ''
  if (p === 'models')
    providers.filter((x) => !x.previousImport).forEach(refreshRates)
  if (['archive', 'history', 'bin', 'stars'].includes(p)) {
    historyPage = 0
    query = ''
  }
  if (page === 'chat' || page === 'read') {
    thread.pos = position = $('.chat').scrollTop
  }
  const anchor =
    page === 'chat' && p === 'read' ? readingAnchor($('.chat')) : null
  if (page !== p) stack.push(page)
  page = p
  render()
  if (anchor) restoreAnchor($('.chat'), anchor)
}
function tab(p) {
  if (page === 'voice') Speech.cancel()
  stack = []
  page = p
  render()
}
function back() {
  if (closePeriod() || Visual.closePlot()) return
  if (page === 'permission' && MCP.pending()) return MCP.decide(false)
  if (page === 'zoom') expanded = ''
  const anchor = page === 'read' ? readingAnchor($('.chat')) : null
  if (page === 'login') authTask = ''
  if (page === 'read' || page === 'chat') {
    thread.pos = position = $('.chat').scrollTop
  }
  if (page === 'voice') Speech.cancel()
  if (stack.length) {
    page = stack.pop()
    render()
  } else if (page === 'new') Watch.close()
  else if (page === 'chat') tab('home')
  else tab(thread.messages.length ? 'chat' : 'new')
  if (anchor && page === 'chat') {
    restoreAnchor($('.chat'), anchor)
    thread.pos = position
  }
}
function createChat(temp = false) {
  if (running) return notice('请先停止当前回答')
  save()
  thread = temp ? fresh() : read('draft', fresh())
  thread.temp = temp
  position = 0
  save()
  tab('new')
  cleanupFiles()
}
function edit(title, value, fn) {
  editField = { title, value, fn }
  go('field')
}
function confirmAction(title, fn) {
  ask = { title, fn }
  go('confirm')
}
function pick(mode, type = '*/*') {
  importMode = mode
  Watch.pick(type)
}
function chooseThread(x) {
  if (running && running.t.id !== x.id) return notice('请等待回答结束')
  save()
  thread = running?.t.id === x.id ? running.t : read('chat.' + x.id)
  position = thread.pos || 0
  go('chat')
  if (x.pos >= 0) {
    let el = $('[data-msg="' + x.pos + '"]')
    if (el) $('.chat').scrollTop = el.offsetTop - $('.chat').offsetTop - 12
  }
}
function jumpTo(i, j) {
  tab('read')
  let el = $('[data-msg="' + i + '"]')
  if (j != null) el = el.querySelectorAll('h1,h2,h3,h4,h5,h6')[j] || el
  const box = $('.chat')
  box.scrollTop =
    el.getBoundingClientRect().top -
    box.getBoundingClientRect().top +
    box.scrollTop -
    parseFloat(getComputedStyle(box).paddingTop)
}
function openMessage(i) {
  selectedMsg = i
  go('message')
}
function fork(i, retry = false) {
  if (running) return notice('请等待回答结束')
  const m = thread.messages[i]
  if (!m && i !== thread.messages.length) return
  const t = fresh()
  t.messages = JSON.parse(JSON.stringify(thread.messages.slice(0, i)))
  t.temp = thread.temp
  t.title = thread.title + ' · 分支'
  t.session = thread.session
  if (m?.role === 'user') {
    t.draft = m.content
    t.files = m.files || []
  }
  thread = t
  position = 0
  save()
  tab(t.messages.length ? 'chat' : 'new')
  if (retry) send()
  else go('input')
}
function toggle(k) {
  thread[k] = !thread[k]
  save()
  back()
}
let editToken = 0,
  editingNode
function openEditor(el) {
  editingNode = el
  Watch.edit(
    ++editToken,
    el.value,
    el.id === 'key' || el.type === 'password' ? 'key' : el.type,
    isSquare(),
    !!prefs.spaceBreak,
  )
}
function finishEdit(token, value) {
  if (token !== editToken || !editingNode?.isConnected) return
  const el = editingNode
  editingNode = null
  el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.scrollTop = el.scrollHeight
}
const shapes = { round: '圆屏', square: '方屏', auto: '跟随系统' }
function isSquare() {
  return (
    prefs.shape === 'square' ||
    ((prefs.shape || 'auto') === 'auto' && Watch.isRound?.() === false)
  )
}
function render() {
  Order.stop()
  const square = isSquare()
  const settingsTop =
    face.dataset.page === page && page === 'settings'
      ? $('.list')?.scrollTop
      : 0
  applyAppearance(page)
  face.classList.toggle('square', square)
  $('#toast').textContent = ''
  actions = []
  let p = page,
    chat = p === 'chat' || p === 'new',
    s = '',
    level = Protocol.levels[effort()]
  const effortBtn = () =>
    btn(
      '思考 · ' + level + icon('down'),
      () => go('effort'),
      'chip effortLink blue',
    )
  let clock = new Date().toTimeString().slice(0, 5)
  s =
    '<div class="clock ' +
    (p === 'chat' ? 'live' : '') +
    '">' +
    (p === 'chat'
      ? btn(
          '思考 · ' + level + icon('down'),
          () => go('effort'),
          'blue effortLink',
        )
      : p === 'new' && Search.modes(provider()).length
        ? btn(
            icon('search') +
              (Search.current(provider(), thread) === 'off'
                ? '联网'
                : Search.labels[Search.current(provider(), thread)]),
            () => go('search'),
            'net',
          )
        : clock) +
    '</div>'
  let title = p === 'field' ? editField.title : names[p]
  if (p !== 'read')
    s +=
      '<div class="bar">' +
      (chat
        ? ib('menu', () => go('home'), '首页') +
          btn(
            '<span>' + esc(selected()) + '</span>' + icon('down'),
            () => go('models'),
            running ? 'model responding' : 'model',
          ) +
          ib(
            p === 'new' ? 'history' : 'more',
            () => go(p === 'new' ? 'history' : 'more'),
            '操作',
          )
        : ib('back', back, '返回') +
          '<span class="clip">' +
          esc(title) +
          '</span>' +
          ib('new', () => createChat(), '新对话')) +
      '</div>'
  if (p === 'new')
    s +=
      '<div class="sky-space">' +
      (prefs.scene === 'black' ? icon('moon') : '') +
      '</div>' +
      '<div class="greet">' +
      (thread.temp ? '临时对话' : '想聊点什么？') +
      '</div>' +
      btn(
        icon('assist') + esc(prefs.roles[prefs.role][0].slice(0, 4)),
        () => go('assist'),
        'chip blue',
      ) +
      effortBtn()
  if (p === 'home')
    s += list(
      row('new', '新对话', () => createChat()) +
        (thread.messages.length
          ? route('chat', '继续对话', 'chat', thread.title)
          : '') +
        route('history') +
        route('models') +
        route('assist') +
        route('stats') +
        route('accounts', '账号与额度', 'stats') +
        route(
          'settings',
          '偏好设置',
          'settings',
          updateInfo.latest ? updateLabel() : '',
        ) +
        row('chat', '临时对话', () => createChat(true), '离开后不保存正文') +
        row('back', '离开应用', () => Watch.close()) +
        route('fun', '趣味功能', 'assist'),
    )
  if (p === 'chat' || p === 'read') {
    if (p === 'read') s = ''
    s += list(
      '',
      'chat ' +
        (p === 'read' ? 'read ' : '') +
        ['compact', '', 'large'][prefs.size],
    )
    if (p === 'read') s += readerControls()
  }
  if (chat)
    s +=
      '<div class="dock">' +
      ib('new', () => go('tools'), '快捷工具') +
      btn(
        '<span class="clip">' + esc(thread.draft || '输入问题…') + '</span>',
        () => go('input'),
        'type',
      ) +
      (running
        ? ib('stop', stop, '停止生成', 'primary stop')
        : ib('mic', Speech.begin, '录音', 'primary')) +
      '</div>'
  if (p === 'effort')
    s +=
      '<div class="effortModel clip">' +
      esc(selected()) +
      '</div><div class="levels">' +
      available()
        .map((e) =>
          btn(
            (e === effort() ? icon('check') : '') + Protocol.levels[e],
            () => {
              prefs.efforts[effortId()] = e
              savePrefs()
              back()
            },
            e === effort() ? 'primary' : '',
          ),
        )
        .join('') +
      '</div>' +
      bottom('按模型记住选择', back)
  if (p === 'input')
    s +=
      '<textarea id="question" placeholder="输入问题…">' +
      esc(thread.draft) +
      '</textarea>' +
      btn(
        thread.draw && provider()?.kind === 'codex'
          ? '＋ 本次生图'
          : Search.current(provider(), thread) === 'off'
            ? '＋ 工具'
            : '＋ ' + Search.labels[Search.current(provider(), thread)],
        () => go('tools'),
        'pill',
      ) +
      btn(provider() ? '发送' : '配置模型', send, 'pill primary') +
      bottom(
        thread.files.length ? '移除附件 · ' + thread.files.length : '快捷短语',
        () => {
          if (thread.files.length) {
            thread.files = []
            save()
            render()
          } else go('phrases')
        },
      )
  if (p === 'voice') s += Speech.recorder()
  if (p === 'speech') s += Speech.settings()
  if (p === 'listen') s += Speech.controls()
  if (p === 'search') s += Search.panel()
  if (p === 'tools')
    s += list(
      (Speech.active() ? route('listen', '朗读控制', 'mic') : '') +
        route(
          'search',
          '联网搜索',
          'search',
          Search.labels[Search.current(provider(), thread)],
        ) +
        (provider()?.kind === 'codex'
          ? row(
              'new',
              thread.draw ? '取消本次生图' : '本次生图',
              () => {
                thread.draw = !thread.draw
                save()
                back()
                if (thread.draw && page !== 'input') go('input')
              },
              '仅下一次发送',
              !!thread.draw,
            )
          : '') +
        route(
          'mcp',
          'MCP 文件与工具',
          'models',
          MCP.enabled(thread).length + ' 个已启用',
        ) +
        row('new', '添加图片', () => pick('image', 'image/*')) +
        row('new', '文本或 PDF', () => pick('text')) +
        route('assist') +
        route('phrases', '快捷短语', 'chat') +
        row(
          'assist',
          '本次要求',
          () =>
            edit('本次要求', thread.once || '', (v) => {
              thread.once = v
              save()
            }),
          thread.once,
        ) +
        route('prompts', '预览提示词', 'search') +
        route('models'),
    )
  if (p === 'phrases')
    s +=
      list(
        prefs.phrases
          .map((v) =>
            row('chat', v, () => {
              thread.draft += v
              save()
              back()
              if (page !== 'input') go('input')
            }),
          )
          .join(''),
      ) +
      bottom('管理短语', () =>
        edit('每行一条', prefs.phrases.join('\n'), (v) => {
          prefs.phrases = v.split('\n').filter(Boolean)
          savePrefs()
        }),
      )
  if (p === 'prompts') s += list(note(promptFor(thread) || '未设置提示词'))
  if (p === 'assist')
    s += list(
      prefs.roles
        .map(([n, v], i) =>
          row(
            'assist',
            n,
            () => {
              editRole = i
              go('edit')
            },
            v,
            i === prefs.role,
          ),
        )
        .join('') +
        row('new', '添加助手', () => {
          editRole = prefs.roles.length
          go('edit')
        }) +
        row('settings', '系统提示词', () =>
          edit('系统提示词', prefs.system, (v) => {
            prefs.system = v
            savePrefs()
          }),
        ),
    )
  if (p === 'edit') {
    let [name, text] = prefs.roles[editRole] || ['', '']
    s +=
      list(
        field('roleName', '助手名称', name) +
          field('roleText', '提示词', text, 'area') +
          (editRole > 0 && name
            ? row('more', '删除助手', () => {
                prefs.roles.splice(editRole, 1)
                prefs.role = 0
                savePrefs()
                back()
              })
            : ''),
      ) +
      bottom('保存并使用', () => {
        if (!val('roleName')) return notice('请输入名称')
        prefs.roles[editRole] = [val('roleName'), val('roleText')]
        prefs.role = editRole
        savePrefs()
        back()
        back()
      })
  }
  if (p === 'field')
    s +=
      '<textarea id="question">' +
      esc(editField.value) +
      '</textarea>' +
      bottom('保存', () => {
        editField.fn(val('question'))
        back()
      })
  if (p === 'confirm')
    s += list(
      note(ask.title) +
        row('back', '取消', back) +
        row('check', '确定', () => {
          back()
          ask.fn()
        }),
    )
  if (['history', 'bin', 'archive', 'stars'].includes(p)) {
    s +=
      '<input id="search" class="field" placeholder="搜索标题、正文或分类" value="' +
      esc(query) +
      '">' +
      list(historyRows(), 'short') +
      bottom(p === 'history' ? '归档 · 收藏 · 回收站' : '全部对话', () => {
        query = ''
        historyPage = 0
        go(p === 'history' ? 'data' : 'history')
      })
  }
  if (p === 'data')
    s += list(
      route('archive', '已归档', 'archive') +
        route('stars', '收藏消息', 'assist') +
        route('bin', '回收站', 'history') +
        row('down', '导出聊天备份', backup, '不含服务商与密钥') +
        row('new', '合并备份', () => pick('backup'), '恢复聊天、用量和提示词'),
    )
  if (p === 'more')
    s += list(
      route('read', '沉浸阅读', 'chat') +
        row('menu', '章节目录', () => go('outline')) +
        row('assist', '会话提示词', () =>
          edit('会话提示词', thread.session, (v) => {
            thread.session = v
            save()
          }),
        ) +
        row('chat', '重命名', () =>
          edit('标题', thread.title, (v) => {
            thread.title = v || '未命名'
            save()
          }),
        ) +
        row(
          'history',
          '分类与标签',
          () =>
            edit('分类与标签', thread.folder || '', (v) => {
              thread.folder = v
              save()
            }),
          thread.folder,
        ) +
        row('check', thread.pin ? '取消置顶' : '置顶', () => toggle('pin')) +
        row('archive', thread.archived ? '取消归档' : '归档', () =>
          toggle('archived'),
        ) +
        row('down', '导出 Markdown', () =>
          Watch.save(
            'WatchAI.md',
            thread.messages
              .map(
                (m) =>
                  '## ' +
                  (m.role === 'user' ? '我' : m.model || 'AI') +
                  '\n\n' +
                  m.content,
              )
              .join('\n\n'),
          ),
        ) +
        row('down', '导出 JSON', () =>
          Watch.save('chat.json', JSON.stringify(thread)),
        ) +
        row('history', thread.deleted ? '恢复对话' : '移入回收站', () =>
          toggle('deleted'),
        ) +
        (thread.deleted
          ? row('more', '永久删除', () =>
              confirmAction('永久删除本对话？', () => {
                if (running) return notice('请先停止生成')
                removeThread(thread)
                thread = fresh()
                tab('history')
                cleanupFiles()
              }),
            )
          : ''),
    )
  if (p === 'outline') {
    let links = []
    thread.messages.forEach((m, i) => {
      if (m.role === 'user') links.push(row('chat', m.content, () => jumpTo(i)))
      else
        [...m.content.matchAll(/^#{1,6} (.+)$/gm)].forEach((a, j) =>
          links.push(row('down', a[1], () => jumpTo(i, j))),
        )
    })
    s += list(links.join(''))
  }
  if (p === 'message') s += messageMenu()
  if (p === 'zoom')
    s +=
      '<div class="big"><div style="zoom:' +
      zoom +
      '">' +
      expanded +
      '</div></div>' +
      '<div class="bottom">' +
      btn(
        '缩放',
        () => {
          zoom = zoom >= 3 ? 1 : zoom + 0.5
          render()
        },
        'pill',
      ) +
      btn(
        generatedPreview ? '保存' : '复制',
        () => {
          const image = $('.big img[data-generated]')
          if (image) return Watch.saveImage(image.src)
          Watch.copy(
            $('.big [data-source]')?.dataset.source || $('.big').innerText,
          )
          notice('已复制')
        },
        'pill',
      ) +
      '</div>'
  if (['mcp', 'server', 'serverEdit', 'permission'].includes(p))
    s += MCP.panel(p)
  if (p === 'memory') s += Memory.panel()
  if (p === 'settings') s += settingsUI()
  if (p === 'appearance') s += appearanceUI()
  if (p === 'wallpaper') s += Wallpaper.panel()
  if (p === 'accounts') s += quotaUI()
  if (p === 'updates') s += updatesUI()
  if (p === 'codexNetwork' || p === 'nodes') s += CodexNetwork.panel(p)
  if (p === 'fun') s += Instruments.menu()
  if (p === 'instrument') s = Instruments.panel()
  if (p === 'dashboard') s += Dashboard.panel()
  if (p === 'sensors') s += Visual.sensorsUI()
  if (p === 'keep') {
    const current = Watch.keepMode()
    s += list(
      Object.entries(keepModes)
        .map(([key, [title, hint]]) =>
          row(
            'moon',
            title,
            () => {
              Watch.setKeepMode(key)
              render()
            },
            hint,
            key === current,
          ),
        )
        .join('') +
        note('保活时显示通知，不会点亮屏幕。系统省电策略仍可能中断任务。'),
    )
  }
  if (p === 'shape')
    s += list(
      Object.entries(shapes)
        .map(([mode, label]) =>
          row(
            'settings',
            label,
            () => {
              prefs.shape = mode
              savePrefs()
              render()
            },
            mode === 'auto' ? '按系统报告的屏幕形状选择' : '',
            mode === (prefs.shape || 'auto'),
          ),
        )
        .join(''),
    )
  if (['models', 'choices', 'providers', 'add', 'config', 'login'].includes(p))
    s += providerUI(p)
  if (['stats', 'detail', 'usage', 'requests', 'price'].includes(p))
    s += statsUI(p)
  face.classList.toggle('reading', p === 'read')
  Visual.reset()
  if (readerCache?.thread !== thread) readerCache = null
  face.innerHTML = s
  Dashboard.mount(p)
  if (['providers', 'models', 'choices'].includes(p)) Order.mount()
  if (settingsTop) $('.list').scrollTop = settingsTop
  if (p === 'price') mountTrend()
  face.classList.toggle('with-bottom', square && !!$('.bottom'))
  if (p === 'chat' || p === 'read') mountChat()
  if (typeof Watch.edit === 'function')
    for (const el of face.querySelectorAll('input,textarea')) {
      el.readOnly = true
      el.onclick = () => openEditor(el)
    }
  if (p === 'input' || p === 'field') {
    let el = $('#question')
    el.value = p === 'input' ? thread.draft : editField.value
    if (!el.readOnly) {
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
    } else if (p === 'input' && !el.value && !thread.files.length)
      openEditor(el)
    if (p === 'input')
      el.oninput = () => {
        thread.draft = el.value
        save()
      }
  }
  if ($('#search'))
    $('#search').oninput = (e) => {
      query = e.target.value
      historyPage = 0
      $('.list').innerHTML = historyRows()
    }
}
function historyRows() {
  let all = search(query, page)
  return (
    (historyPage
      ? row('back', '上一页', () => {
          historyPage--
          render()
        })
      : '') +
    (all
      .slice(historyPage * 25, historyPage * 25 + 25)
      .map((x) =>
        row(
          x.pin ? 'pin' : 'chat',
          x.title,
          () => chooseThread(x),
          [x.folder, date(x.time)].filter(Boolean).join(' · '),
        ),
      )
      .join('') || note('没有匹配的对话')) +
    (all.length > (historyPage + 1) * 25
      ? row('down', '下一页', () => {
          historyPage++
          render()
        })
      : '')
  )
}
function messageMenu() {
  let m = thread.messages[selectedMsg],
    i = selectedMsg
  return list(
    row('chat', '复制原文', () => {
      Watch.copy(m.content)
      notice('已复制')
    }) +
      row('chat', '引用', () => {
        thread.draft += '> ' + m.content.replace(/\n/g, '\n> ') + '\n'
        save()
        back()
        go('input')
      }) +
      row('assist', m.star ? '取消收藏' : '收藏', () => {
        m.star = !m.star
        save()
        back()
      }) +
      row('mic', '朗读', () => Speech.readText(m.content)) +
      (Speech.active() ? route('listen', '朗读控制', 'mic') : '') +
      (m.role === 'assistant'
        ? row('history', '重新生成', () => fork(i - 1, true)) +
          row('chat', '继续回答', () => {
            thread.draft = '请从刚才中断的位置继续回答。'
            back()
            send()
          }) +
          row('new', '从此处分支', () => fork(i + 1)) +
          row('stats', '请求详情', () => {
            recordId = m.id
            go('usage')
          })
        : row('new', '编辑并分支', () => fork(i))) +
      row('more', '删除消息', () =>
        confirmAction('删除本条消息？', () => {
          if (running) return notice('请先停止生成')
          thread.messages.splice(i, 1)
          if (!thread.messages.length) {
            removeThread(thread)
            thread = fresh()
            tab('new')
          } else {
            save()
            tab('chat')
          }
        }),
      ),
  )
}
const keepModes = {
  always: ['全天保活', '打开应用后常驻后台，耗电较多'],
  task: ['仅任务期间', '最后一个任务结束后停止'],
  off: ['关闭保活', '离开应用后任务可能中断'],
}
function settingsUI() {
  return list(
    route(
      'appearance',
      '显示与操作',
      'moon',
      (backgrounds[prefs.scene] || '星夜') + ' · 字号与触感',
    ) +
      route('accounts', '账号与额度', 'stats') +
      route('keep', '后台保活', 'moon', keepModes[Watch.keepMode()][0]) +
      route('providers', '服务商与密钥', 'models') +
      route('mcp', 'MCP 服务', 'models') +
      route('speech', '语音与朗读', 'mic') +
      (Watch.update
        ? route('updates', '应用更新', 'settings', updateLabel())
        : '') +
      row(
        'stats',
        '可视化回答',
        () => {
          prefs.visual = !prefs.visual
          savePrefs()
          render()
        },
        prefs.visual ? '已开启' : '已关闭',
        prefs.visual,
      ) +
      route('sensors', 'HTML 传感器', 'stats', Visual.sensorLabel()) +
      route('shape', '屏幕形状', 'settings', shapes[prefs.shape || 'auto']) +
      route(
        'memory',
        '本地记忆',
        'assist',
        prefs.memory ? '已开启' : '已关闭',
      ) +
      row(
        'models',
        '模型列表',
        () => {
          prefs.grouping = ((prefs.grouping || 0) + 1) % 3
          savePrefs()
          render()
        },
        ['平铺', '按同名模型折叠', '按服务商折叠'][prefs.grouping || 0],
      ) +
      route('codexNetwork', 'Codex 网络', 'settings', CodexNetwork.label()) +
      route('assist') +
      route('data', '数据管理', 'archive') +
      route('phrases', '快捷短语', 'chat') +
      row(
        'history',
        '上下文轮数',
        () =>
          edit('上下文轮数', prefs.context, (v) => {
            prefs.context = Math.max(1, Math.min(100, parseInt(v) || 12))
            savePrefs()
          }),
        String(prefs.context),
      ) +
      row(
        'home',
        '启动页面',
        () => {
          prefs.start = { new: 'home', home: 'chat', chat: 'new' }[prefs.start]
          savePrefs()
          render()
        },
        prefs.start === 'chat' ? '最近对话' : names[prefs.start],
      ) +
      row(
        'stats',
        '每日预算',
        () =>
          edit('每日预算 / 元', prefs.budget || '', (v) => {
            prefs.budget = Number(v) || 0
            savePrefs()
          }),
        prefs.budget ? '¥' + prefs.budget : '未设置',
      ) +
      row('back', '离开应用', () => Watch.close()),
  )
}
