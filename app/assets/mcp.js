const MCP = (() => {
  const servers = read('secret.mcp', [])
  let selected, connection, approval
  function saveServers() {
    write('secret.mcp', servers)
  }
  async function rpc(c, method, params = {}, job) {
    if (job?.stopped) throw Error('已停止')
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    }
    if (c.server.token) headers.Authorization = 'Bearer ' + c.server.token
    if (c.session) headers['Mcp-Session-Id'] = c.session
    if (c.version) headers['MCP-Protocol-Version'] = c.version
    const id = method.startsWith('notifications/') ? undefined : Protocol.uuid()
    const body = JSON.stringify({ jsonrpc: '2.0', id, method, params })
    let reply
    await request(
      { url: c.server.url, headers, body, mcp: id || 'notify', timeout: 45 },
      (d) => {
        if (d.mcpSession) c.session = d.mcpSession
        if (d.id === id) reply = d
      },
      job?.id,
    )
    if (!id) return
    if (reply?.error) throw Error(reply.error.message || 'MCP 请求失败')
    if (!reply?.result) throw Error('没有收到 MCP 响应')
    return reply.result
  }
  async function catalog(c, key, job) {
    const items = []
    let cursor
    do {
      const r = await rpc(c, key + '/list', { cursor }, job)
      items.push(...(r[key] || []))
      cursor = r.nextCursor
    } while (cursor && items.length < 200)
    return items
  }
  async function connect(server, job) {
    const c = { server, tools: [], resources: [] }
    const r = await rpc(
      c,
      'initialize',
      {
        protocolVersion: '2025-11-25',
        capabilities: {},
        clientInfo: { name: 'watch-ai', version: '1.5.0' },
      },
      job,
    )
    if (!['2025-11-25', '2025-06-18', '2025-03-26'].includes(r.protocolVersion))
      throw Error('不支持该 MCP 协议版本')
    c.version = r.protocolVersion
    await rpc(c, 'notifications/initialized', {}, job)
    if (r.capabilities?.tools) c.tools = await catalog(c, 'tools', job)
    if (r.capabilities?.resources)
      c.resources = await catalog(c, 'resources', job)
    return c
  }
  function enabled(t) {
    return servers.filter((x) => t.mcp?.includes(x.id))
  }
  async function open(s) {
    selected = s
    connection = null
    go('server')
    try {
      const c = await connect(s)
      if (selected === s && page === 'server') {
        connection = c
        render()
      }
    } catch (e) {
      if (selected === s && page === 'server') {
        connection = { error: e.message }
        render()
      }
    }
  }
  async function attach(c, item) {
    const t = thread
    notice('正在读取文件…')
    const r = await rpc(c, 'resources/read', { uri: item.uri })
    if (thread !== t || page !== 'server' || c !== connection) return
    let text = '',
      files = []
    for (const part of r.contents || []) {
      const mime = part.mimeType || item.mimeType
      if (typeof part.text === 'string') text += '\n' + part.text
      else if (
        part.blob &&
        /^(image\/(jpeg|png|webp)|application\/pdf)$/.test(mime)
      ) {
        if (part.blob.length > 4000000) throw Error('附件超过 3 MB')
        files.push('data:' + mime + ';base64,' + part.blob)
      } else if (part.blob && /^text\//.test(mime)) {
        text +=
          '\n' +
          new TextDecoder().decode(
            Uint8Array.from(atob(part.blob), (x) => x.charCodeAt(0)),
          )
      } else throw Error('仅支持文本、图片和 PDF 资源')
    }
    if (!text && !files.length) throw Error('文件为空')
    if (text) t.draft += '\n【' + item.name + '】' + text.slice(0, 60000)
    t.files.push(...files.map(storeFile))
    save()
    tab('input')
    if (text.length > 60000) notice('已截取前 6 万字')
  }
  function allow(c, tool, args) {
    if (
      tool.annotations?.readOnlyHint === true &&
      tool.annotations?.destructiveHint !== true
    )
      return true
    return new Promise((resolve) => {
      approval = {
        resolve,
        description:
          c.server.name +
          ' · ' +
          tool.name +
          '\n' +
          JSON.stringify(args, null, 2),
      }
      go('permission')
    })
  }
  function decide(value) {
    const a = approval
    approval = null
    back()
    a?.resolve(value)
  }
  async function prepare(t, job) {
    const tools = new Map()
    for (const server of enabled(t)) {
      const c = await connect(server, job)
      for (const tool of c.tools) {
        const name = 'mcp_' + tools.size
        tools.set(name, {
          c,
          tool,
          name,
          description:
            server.name + ' / ' + tool.name + ' · ' + (tool.description || ''),
          parameters: tool.inputSchema || { type: 'object', properties: {} },
        })
      }
      if (c.resources.length) {
        const name = 'mcp_' + tools.size
        tools.set(name, {
          c,
          name,
          description:
            server.name +
            ' 读取资源 ' +
            JSON.stringify(c.resources.map((x) => [x.name, x.uri])).slice(
              0,
              5000,
            ),
          parameters: {
            type: 'object',
            properties: { uri: { type: 'string' } },
            required: ['uri'],
          },
        })
      }
    }
    return tools
  }
  function definitions(tools) {
    return Array.from(tools.values(), ({ name, description, parameters }) => ({
      name,
      description,
      parameters,
    }))
  }
  async function execute(entry, input, job) {
    if (!entry || job.stopped) return '工具不可用'
    const { c, tool } = entry
    try {
      const args = JSON.parse(input || '{}')
      if (tool && !(await allow(c, tool, args)))
        return '用户拒绝本次操作，请勿重试'
      if (!enabled(job.t).includes(c.server)) return '服务已关闭'
      if (!tool && !c.resources.some((x) => x.uri === args.uri))
        return '资源不在目录中'
      const r = tool
        ? await rpc(c, 'tools/call', { name: tool.name, arguments: args }, job)
        : await rpc(c, 'resources/read', { uri: args.uri }, job)
      const output =
        r.structuredContent ??
        (r.content || r.contents || []).map(
          (x) =>
            x.text ?? x.resource?.text ?? '二进制资源请从 MCP 文件列表手动添加',
        )
      return JSON.stringify({ error: !!r.isError, output }).slice(0, 40000)
    } catch (e) {
      if (job.stopped) throw e
      return '工具调用失败：' + e.message.slice(0, 200)
    }
  }
  async function responses(req, tools, job, state, onData, rounds) {
    const body = JSON.parse(req.body)
    body.tools = [
      ...(body.tools || []),
      ...definitions(tools).map((x) => ({
        type: 'function',
        ...x,
        strict: false,
      })),
    ]
    for (let turn = 0; turn <= 4; turn++) {
      const items = []
      await request(
        { ...req, body: JSON.stringify(body) },
        (d) => {
          onData(d)
          if (d.type === 'response.output_item.done') items.push(d.item)
          const output = d.response?.output || d.output
          if (Array.isArray(output) && output.length)
            items.splice(0, items.length, ...output)
        },
        job.id,
      )
      const calls = items.filter((x) => x.type === 'function_call')
      if (!calls.length) return
      if (turn === 4) throw Error('已达工具调用上限')
      rounds.push(state.raw)
      state.raw = {}
      state.text = ''
      body.input.push(...items)
      for (const call of calls) {
        if (job.stopped) throw Error('已停止')
        const output = await execute(tools.get(call.name), call.arguments, job)
        body.input.push({
          type: 'function_call_output',
          call_id: call.call_id,
          output,
        })
      }
      if (job.stopped) throw Error('已停止')
      if (turn === 3) delete body.tools
    }
  }
  function panel(p) {
    if (p === 'permission')
      return list(
        note(approval.description) +
          row('back', '拒绝', () => decide(false)) +
          row('check', '允许一次', () => decide(true)),
      )
    if (p === 'mcp')
      return list(
        row('new', '添加 MCP 服务', () => {
          selected = {}
          go('serverEdit')
        }) +
          servers
            .map((x) =>
              row(
                'models',
                x.name,
                () => open(x),
                enabled(thread).includes(x) ? '本会话已启用' : '浏览文件与工具',
              ),
            )
            .join(''),
      )
    if (p === 'serverEdit')
      return list(
        field('serverName', '名称', selected.name) +
          field('serverUrl', 'MCP 地址', selected.url) +
          field(
            'serverToken',
            'Bearer 令牌（可选）',
            selected.token,
            'password',
          ) +
          row('check', '保存', () => {
            const name = val('serverName'),
              url = val('serverUrl'),
              token = val('serverToken')
            if (!name || !/^https?:\/\//.test(url) || !new URL(url).hostname)
              throw Error('请填写名称和完整地址')
            const entry = { id: Protocol.uuid(), name, url, token }
            if (selected.id) {
              servers.splice(servers.indexOf(selected), 1, entry)
              stack.pop()
            } else servers.push(entry)
            saveServers()
            back()
          }) +
          (selected.id
            ? row('more', '删除服务', () =>
                confirmAction('删除该 MCP 服务？', () => {
                  servers.splice(servers.indexOf(selected), 1)
                  saveServers()
                  stack.pop()
                  back()
                }),
              )
            : ''),
      )
    const s = selected,
      c = connection,
      on = enabled(thread).includes(s)
    return list(
      row('models', s.name, () => go('serverEdit'), '编辑连接') +
        row(
          'check',
          '本会话调用',
          () => {
            if (running) throw Error('请等待本轮结束')
            thread.mcp = on
              ? thread.mcp.filter((id) => id !== s.id)
              : [...(thread.mcp || []), s.id]
            save()
            render()
          },
          on ? '已启用' : '已关闭',
          on,
        ) +
        (!c
          ? note('连接中…')
          : c.error
            ? row('back', '重试', () => open(s), c.error)
            : note(
                c.resources.length + ' 个文件 · ' + c.tools.length + ' 个工具',
              ) +
              c.resources
                .map((x) =>
                  row('new', x.name || x.uri, () => attach(c, x), '加入输入框'),
                )
                .join('') +
              c.tools
                .map((x) =>
                  row(
                    'assist',
                    x.name,
                    () => notice(x.description || x.name),
                    x.annotations?.readOnlyHint === true &&
                      x.annotations?.destructiveHint !== true
                      ? '只读'
                      : '调用前确认',
                  ),
                )
                .join('')),
    )
  }
  return {
    pending: () => !!approval,
    panel,
    enabled,
    available: (t) =>
      !t.draw &&
      ['chat', 'deep', 'work', 'codex', 'responses'].includes(
        provider()?.kind,
      ) &&
      enabled(t).length > 0,
    prepare,
    definitions,
    execute,
    responses,
    decide,
  }
})()
