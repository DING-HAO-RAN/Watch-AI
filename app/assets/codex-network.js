const CodexNetwork = (() => {
  let working = false
  function state() {
    return JSON.parse(Watch.coreState())
  }
  function label() {
    const s = state()
    return s.enabled ? 'Mihomo · ' + s.selected : prefs.codexProxy || '跟随系统'
  }
  function run(action, value = '') {
    if (working) return notice('正在处理，请稍候')
    working = true
    if (page === 'codexNetwork') render()
    Watch.core(action, value)
  }
  function finish(message) {
    working = false
    if (['codexNetwork', 'nodes', 'settings'].includes(page)) render()
    notice(message)
  }
  function manual() {
    edit('HTTP 代理', prefs.codexProxy || '', (v) => {
      if (
        v &&
        (!/^[a-zA-Z0-9.-]+:\d{1,5}$/.test(v) ||
          +v.split(':')[1] > 65535 ||
          +v.split(':')[1] === 0)
      )
        throw Error('请输入主机:端口，留空跟随系统')
      prefs.codexProxy = v
      savePrefs()
    })
  }
  function panel(p) {
    if (working) return list(note('正在处理节点…'))
    const s = state()
    if (p === 'nodes')
      return list(
        s.nodes
          .map((name, index) =>
            row(
              'globe',
              name,
              () => {
                back()
                run('select', String(index))
              },
              '',
              name === s.selected,
            ),
          )
          .join(''),
      )
    return list(
      note(
        '内置 Mihomo 仅用于 Codex。导入后自动启用，首次连接时启动，空闲后退出。',
      ) +
        (s.nodes.length
          ? row(
              'settings',
              '内置代理',
              () => run('toggle'),
              s.enabled ? '已启用' : '已关闭',
              s.enabled,
            ) +
            route('nodes', '选择节点', 'globe', s.selected) +
            (s.subscription
              ? row('down', '更新订阅', () => run('refresh'))
              : '')
          : '') +
        row(
          'globe',
          '导入订阅',
          () =>
            edit('HTTPS 订阅地址', '', (value) => {
              if (!/^https:\/\/[^/\s]+/i.test(value.trim()))
                throw Error('请输入 HTTPS 订阅地址')
              run('subscribe', value.trim())
            }),
          'Clash / Mihomo',
        ) +
        row(
          'down',
          '导入 YAML',
          () => pick('mihomo'),
          '仅读取 proxies 节点列表',
        ) +
        (s.nodes.length
          ? row('back', '移除配置', () =>
              confirmAction('移除订阅和节点并关闭内置代理？', () =>
                run('clear'),
              ),
            )
          : '') +
        row(
          'settings',
          'HTTP 代理',
          manual,
          s.enabled ? '关闭内置代理后生效' : prefs.codexProxy || '留空跟随系统',
        ),
    )
  }
  return { label, panel, run, finish }
})()
