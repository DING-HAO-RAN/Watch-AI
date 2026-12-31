const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
const P = require('../app/assets/protocol')
assert.deepEqual(
  P.usage(
    {
      prompt_tokens: 80,
      completion_tokens: 20,
      prompt_tokens_details: { cached_tokens: 50 },
      completion_tokens_details: { reasoning_tokens: 12 },
    },
    'chat',
  ),
  { input: 80, hit: 50, miss: 30, out: 20, reason: 12, total: 100 },
)
assert.equal(
  P.usage(
    {
      input_tokens: 10,
      cache_creation_input_tokens: 3,
      cache_read_input_tokens: 7,
      output_tokens: 5,
    },
    'claude',
  ).total,
  25,
)
assert.equal(
  P.usage(
    { promptTokenCount: 10, candidatesTokenCount: 15, thoughtsTokenCount: 5 },
    'gemini',
  ).total,
  30,
)
assert.equal(P.usage({}, 'chat').hit, null)
assert.equal(P.usage({ credit: 0 }, 'work').credit, 0)
assert.equal(P.usage({}, 'work').credit, null)
assert.equal(P.usage({ credit: '0.72' }, 'work').credit, 0.72)
const state = { text: '', think: '', raw: {} }
P.parse(
  {
    response: {
      usage: { input_tokens: 50, input_tokens_details: { cached_tokens: 20 } },
    },
  },
  state,
  'codex',
)
P.parse(
  {
    response: {
      usage: {
        input_tokens: 50,
        input_tokens_details: {},
        output_tokens: 7,
        output_tokens_details: { reasoning_tokens: 3 },
      },
    },
  },
  state,
  'codex',
)
assert.deepEqual(P.usage(state.raw, 'codex'), {
  input: 50,
  hit: 20,
  miss: 30,
  out: 7,
  reason: 3,
  total: 57,
})
for (const kind of Object.keys(P.presets)) {
  const req = P.build(
    { kind, base: 'https://example.org', key: 'test' },
    'model',
    'SYS',
    [{ role: 'user', content: 'QUESTION' }],
    'auto',
    'test',
  )
  assert(req.body.includes('QUESTION') && req.body.includes('SYS'))
}
;(async () => {
  let b = await chromium.launch({ channel: 'msedge', args: ['--disable-gpu', '--disable-webgl2', '--enable-unsafe-swiftshader'] })
  try {
    let p = await b.newPage({ viewport: { width: 466, height: 466 } }),
      errors = []
    p.setDefaultTimeout(3000)
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    p.on('console', (e) => {
      if (e.type() === 'error') console.log(e.text().slice(0, 120))
    })
    await p.addInitScript(() => {
      window.Watch = {
        coreState: () => JSON.stringify(window.coreConfig || {enabled:false,nodes:[]}),
        core(action,value){
          if(action==='import')window.coreConfig={enabled:true,selected:'节点甲',nodes:['节点甲','节点乙']}
          if(action==='select')coreConfig.selected=coreConfig.nodes[Number(value)]
          if(action==='toggle')coreConfig.enabled=!coreConfig.enabled
          if(action==='clear')delete window.coreConfig
          receive('mihomo','完成')
        },
        keepMode: () => localStorage.keepMode || 'task',
        setKeepMode: mode => { localStorage.keepMode = mode },
        task: (id, active) => (window.taskEvents ||= []).push([id, active]),
        isRound: () => !localStorage.getItem('squareTest'),
        put: (k, v) =>
          v ? localStorage.setItem(k, v) : localStorage.removeItem(k),
        get: (k) => localStorage.getItem(k) || '',
        keys: (k) =>
          JSON.stringify(
            Object.keys(localStorage).filter((x) => x.startsWith(k)),
          ),
        request: (id, json) => {
          window.last = JSON.parse(json)
          setTimeout(() => {
            for (const d of [
              { choices: [{ delta: { content: '**速度**方向改变。' } }] },
              {
                choices: [
                  {
                    delta: {
                      content:
                        '\n\n$$P=F \\cdot v=0$$\n\n```js\nlet n = 1\n```',
                    },
                  },
                ],
              },
              {
                usage: {
                  prompt_tokens: 80,
                  completion_tokens: 20,
                  prompt_cache_hit_tokens: 50,
                },
              },
            ])
              receive(id, JSON.stringify(d))
            receive(id, '')
          }, 100)
        },
      }
    })
    await p.goto(
      require('node:url').pathToFileURL(
        process.cwd() + '/.build/assets/index.html',
      ).href,
    )
    let click = (s) => p.locator(s).first().click(),
      text = (s) => p.getByText(s, { exact: true }).first().click()
    const shot = (name) => p.screenshot({ path: '.build/' + name + '.png' })
    assert.deepEqual(
      await p.evaluate(() => {
        const balance = (rows) =>
          workBalance({
            code: 0,
            data: { Response: { Data: { Accounts: rows } } },
          })
        return [
          balance([
            {
              CapacityUnit: 'credits',
              CycleCapacityRemainPrecise: '12.34',
              CapacityRemain: 50,
            },
            { CapacityUnit: 'seats', CapacityRemain: 100 },
            { CapacityRemain: 8, ExpiredTime: '2020-01-01' },
          ]),
          balance([]),
          workBalance({ code: 0 }),
          workBalance(
            { code: 0, data: { Data: { limitNum: 100, credit: 25 } } },
            true,
          ),
          codexLimits({
            rate_limit: {
              primary_window: { limit_window_seconds: 18000, used_percent: 19 },
              secondary_window: {
                limit_window_seconds: 604800,
                used_percent: 98,
              },
            },
          }),
        ]
      }),
      [12.34, 0, null, 75, '5 小时 剩余 81%\n7 天 剩余 2%'],
    )
    await shot('first')
    await p.evaluate(() => {
      window.pulses = 0
      Watch.haptic = () => window.pulses++
    })
    await click('.bar button')
    await shot('home')
    await text('偏好设置')
    await shot('settings')
    await click('.row:has-text("Codex 网络")')
    await p.evaluate(()=>{importMode='mihomo';receive('file','proxies: []')})
    await click('.row:has-text("选择节点")')
    await text('节点乙')
    assert.equal(await p.evaluate(()=>coreConfig.selected),'节点乙')
    await click('.row:has-text("内置代理")')
    assert.equal(await p.evaluate(()=>coreConfig.enabled),false)
    await click('.row:has-text("内置代理")')
    assert.equal(await p.evaluate(()=>coreConfig.enabled),true)
    await p.evaluate(() => {
      window.savedRequest = Watch.request
      providers.push({ id: 'quota-test', name: '模拟账号', kind: 'codex', key: 'mock', account: 'test', models: ['sample'] })
      window.quotaCalls = []
      Watch.request = (id, json) => {
        const req = JSON.parse(json)
        quotaCalls.push([req.url, req.headers['ChatGPT-Account-Id']])
        if (quotaCalls.length === 1) return receive('!' + id, '内置代理：未载入节点，请更新订阅')
        receive(id, JSON.stringify({ rate_limit: { primary_window: { limit_window_seconds: 18000, used_percent: 19 } } }))
        receive(id, '')
      }
      go('accounts')
    })
    await click('.row:has-text("模拟账号")')
    await p.getByText('内置代理：未载入节点，请更新订阅').waitFor()
    await click('.row:has-text("模拟账号")')
    await p.getByText('5 小时 剩余 81%').waitFor()
    assert.deepEqual(await p.evaluate(() => quotaCalls), Array(2).fill(['https://chatgpt.com/backend-api/wham/usage', 'test']))
    await p.evaluate(() => {
      Watch.request = savedRequest
      providers.pop()
      quotas.delete('quota-test')
      back()
    })
    await text('移除配置')
    await text('确定')
    await click('.bar button')
    await click('.row:has-text("后台保活"):has-text("仅任务期间")')
    for (const [label, mode] of [['全天保活','always'], ['关闭保活','off'], ['仅任务期间','task']]) {
      await click('.row:has-text("' + label + '")')
      assert.equal(await p.evaluate(() => Watch.keepMode()), mode)
    }
    await click('.bar button')
    await click('.row:has-text("显示与操作")')
    await shot('appearance')
    await click('.row:has-text("三空格换行"):has-text("已关闭")')
    await text('加深背景')
    await shot('deep')
    assert.equal(await p.locator('#face').getAttribute('data-scene'), 'deep')
    assert((await p.evaluate(() => window.pulses)) > 0)
    await click('.row:has-text("触感反馈")')
    const before = await p.evaluate(() => window.pulses)
    await text('纯黑阅读')
    assert.equal(await p.evaluate(() => window.pulses), before)
    await p.reload()
    assert.equal(
      await p
        .locator('#face')
        .evaluate((el) => getComputedStyle(el).backgroundImage),
      'none',
    )
    await shot('black')
    assert.equal(await p.evaluate(() => Watch.keepMode()), 'task')
    await click('.bar button')
    await text('偏好设置')
    await click('.row:has-text("显示与操作")')
    await click('.row:has-text("三空格换行"):has-text("已开启")')
    await text('星夜')
    await click('.row:has-text("触感反馈")')
    await p.reload()
    await click('.model')
    await text('添加服务商')
    await text('DeepSeek')
    await p.fill('#key', 'test')
    await click('.bottom button')
    await click('.effortLink')
    await text('高')
    await shot('configured')
    await click('.type')
    await p.fill('#question', '洛伦兹力为什么不做功？')
    await text('发送')
    await p.waitForSelector('.katex')
    const events = await p.evaluate(() => window.taskEvents)
    assert.deepEqual(events, [[events[0][0], true], [events[0][0], false]])
    const system = await p.evaluate(
      () => JSON.parse(last.body).messages[0].content,
    )
    assert.match(system, /保持独立判断/)
    assert.match(system, /手表屏幕大小只影响排版/)
    assert.match(system, /关键推导和中间结果/)
    assert.deepEqual(
      await p.evaluate(() => {
        const old = {
          system: lastSystem,
          roles: [['通用助手', '优先回答问题本身，给出清晰结论和必要解释。']],
        }
        const custom = {
          system: '自定义系统',
          roles: [['通用助手', '自定义角色']],
        }
        applyPromptDefaults(old)
        applyPromptDefaults(custom)
        return [
          old.system === systemDefault,
          old.roles[0][1] === defaults[0][1],
          custom.system,
          custom.roles[0][1],
        ]
      }),
      [true, true, '自定义系统', '自定义角色'],
    )
    assert.doesNotMatch(system, /写入、删除或对外发送/)
    assert.equal(system, await p.evaluate(() => promptFor(thread)))
    await p.waitForSelector('.hljs')
    assert.equal(
      JSON.parse(await p.evaluate(() => last.body)).thinking.type,
      'enabled',
    )
    await p.evaluate(() => (document.querySelector('.chat').scrollTop = 0))
    await shot('reply')
    await p.evaluate(() => {
      thread.messages[1].content += '\n\n```mermaid\ngraph TD\nA-->B\n```'
      render()
    })
    await p.waitForSelector('.diagram svg', {
      state: 'attached',
      timeout: 6000,
    })
    await click('.bar button')
    await text('用量统计')
    assert.deepEqual(
      await p.evaluate(() => {
        const sample = {
          time: Date.now(),
          model: 'gpt-5-codex',
          input: 1000000,
          out: 0,
          credit: 12.75,
        }
        write('use.sample', sample)
        render()
        return [
          usageRecord('use.sample').cost === 1.25 * usdCny,
          estimate({ ...sample, hit: 1000000 }) === 0.125 * usdCny,
          estimate(sample, { prices: [1, 2, 3] }),
          estimate({ ...sample, model: 'unknown' }),
          estimate({
            ...sample,
            model: 'deepseek-flash',
            time: Date.UTC(2026, 11, 21, 2),
          }),
          estimate({
            ...sample,
            model: 'deepseek-flash',
            time: Date.UTC(2026, 11, 20, 2),
          }),
          estimate({ ...sample, model: 'auto', raw: { actualModel: 'hy3' } }) >
            0,
        ]
      }),
      [true, true, 2, null, 2, 1, true],
    )
    assert.match(await p.innerText('.ring .credits'), /12\.8/)
    assert.match(await p.innerText('.ring .estimate'), /¥/)
    await shot('stats')
    await p.evaluate(() => {
      write('use.sample', null)
      render()
    })
    assert.match(await p.innerText('.ring'), /100/)
    await click('.ring')
    await text('每次请求')
    await click('.row')
    await shot('detail')
    await p.reload()
    await click('.bar button:last-child')
    await p.fill('#search', '速度')
    await click('.row')
    await click('.bar button:last-child')
    await text('归档')
    assert.equal(await p.evaluate(() => thread.archived), true)
    await p.evaluate(() => tab('archive'))
    assert.match(await p.innerText('.list'), /洛伦兹力/)
    await p.evaluate(() => tab('assist'))
    await click('.row:nth-child(2)')
    await click('.bottom button')
    assert.equal(await p.evaluate(() => prefs.role), 1)
    await p.evaluate(() => {
      thread.draft = '第二轮'
      send()
    })
    await p.waitForFunction(() => !running)
    assert.equal(
      JSON.parse(await p.evaluate(() => last.body)).messages.length,
      4,
    )
    await p.evaluate(() => openMessage(3))
    await text('重新生成')
    await p.waitForFunction(() => !running)
    assert.equal(await p.evaluate(() => index.length), 2)
    await p.evaluate(() => {
      const c = makeProvider('codex')
      c.key = 'mock'
      c.refresh = 'renew'
      c.expires = 1
      providers.push(c)
      selectModel(c, c.models[0])
      createChat()
      window.log = []
      Watch.request = (id, json) => {
        const r = JSON.parse(json)
        log.push(r)
        let event = r.url.endsWith('/oauth/token')
          ? { access_token: 'new', refresh_token: 'rotated' }
          : r.url.endsWith('/search')
            ? {
                results: [
                  {
                    title: 'Search hit',
                    url: 'https://example.org',
                    snippet: 'Watch',
                  },
                ],
              }
            : r.url.endsWith('/agentic_search')
              ? { synthesis: { content: '[Report](https://example.org/p)' } }
              : r.url.endsWith('/responses')
                ? {
                    type: 'response.completed',
                    response: {
                      output: [
                        {
                          type: 'message',
                          content: [
                            {
                              text: 'result',
                              annotations: [
                                {
                                  type: 'url_citation',
                                  title: 'Source',
                                  url: 'https://example.org',
                                },
                              ],
                            },
                          ],
                        },
                      ],
                    },
                  }
                : { choices: [{ message: { content: 'Done' } }] }
        setTimeout(() => {
          receive(id, JSON.stringify(event))
          receive(id, '')
        }, 30)
      }
    })
    await click('.net')
    await p.getByText('实时搜索', { exact: false }).first().click()
    await click('.type')
    await p.fill('#question', 'Search')
    await text('发送')
    await p.waitForFunction(() => !running)
    assert.equal(
      await p.evaluate(
        () => JSON.parse(log[1].body).tools[0].external_web_access,
      ),
      true,
    )
    assert.equal(
      await p.evaluate(() => read('secret.providers').at(-1).refresh),
      'rotated',
    )
    assert.equal(await p.innerText('summary'), '参考来源 · 1')
    await p.evaluate(async () => {
      const w = makeProvider('work')
      w.key = 'mock'
      providers.push(w)
      selectModel(w, w.models[0])
      createChat()
      thread.search = 'fast'
      thread.draft = 'Query'
      await send()
    })
    assert.equal(
      await p.evaluate(() => log.at(-1).body.includes('Search hit')),
      true,
    )
    await p.evaluate(async () => {
      thread.search = 'deep'
      thread.draft = 'Check'
      await send()
    })
    assert.equal(
      await p.evaluate(() => log.at(-1).body.includes('Report')),
      true,
    )
    const result = await p.evaluate(async () => {
      createChat()
      let queries = [],
        round = 0
      Watch.request = (id, json) => {
        const req = JSON.parse(json),
          b = JSON.parse(req.body)
        const emit = (d) => receive(id, JSON.stringify(d))
        if (req.url.endsWith('/search')) {
          queries.push([b.query, b.max_results])
          emit({
            results: [
              { url: 'https://example.org/' + b.query, snippet: 'ref' },
            ],
          })
        } else {
          if (
            !b.stream_options.include_usage ||
            b.tools[0].function.name !== 'web_search'
          )
            throw Error('missing tool')
          if (round && b.messages.at(-1).role !== 'tool')
            throw Error('missing result')
          if (round < 2) {
            emit({
              choices: [
                {
                  delta: {
                    tool_calls: [
                      {
                        index: 0,
                        id: 'id' + round,
                        function: {
                          name: 'web_search',
                          arguments: '{"query":"',
                        },
                      },
                    ],
                  },
                },
              ],
            })
            emit({
              choices: [
                {
                  delta: {
                    tool_calls: [
                      {
                        index: 0,
                        function: { arguments: round + '","max_results":2}' },
                      },
                    ],
                  },
                },
              ],
            })
          } else emit({ choices: [{ delta: { content: 'done' } }] })
          emit({
            data: {
              usage: {
                credit: round === 1 ? 0 : 0.25,
                prompt_tokens: '20',
                completion_tokens: 4,
                ...(round === 1
                  ? {}
                  : { prompt_tokens_details: { cached_tokens: 5 } }),
              },
            },
          })
          round++
        }
        receive(id, '')
      }
      thread.draft = 'auto'
      await send()
      const m = thread.messages.at(-1),
        u = read('use.' + m.id)
      return [
        queries,
        m.content,
        u.total,
        u.hit,
        u.out,
        u.credit,
        u.partial,
        m.sources.length,
      ]
    })
    assert.deepEqual(result, [
      [
        ['0', 2],
        ['1', 2],
      ],
      'done',
      72,
      10,
      12,
      0.5,
      ['hit', 'miss'],
      2,
    ])
    await p.evaluate(async () => {
      provider().expires = 1
      thread.draft = 'Expired'
      await send()
    })
    assert.match(await p.innerText('.danger'), /独立登录/)
    assert.deepEqual(
      await p.evaluate(() => {
        let token
        Watch.edit = (id) => {
          token = id
        }
        createChat()
        tab('input')
        const el = document.querySelector('#question')
        finishEdit(token, '你好')
        const before = el.value
        el.click()
        finishEdit(token, '')
        return [before, el.value, thread.draft, read('draft').draft]
      }),
      ['你好', '', '', ''],
    )
    await p.evaluate(() => {
      const c = makeProvider('codex'),
        w = makeProvider('work')
      c.models = ['shared', 'drawing']
      w.models = ['shared']
      c.key = w.key = 'mock'
      providers.splice(0, providers.length, c, w)
      selectModel(c, 'drawing')
      Watch.request = (id, json) => {
        const req = JSON.parse(json)
        const emit = (d) => receive(id, JSON.stringify(d))
        if (req.url.endsWith('/v3/config'))
          emit({
            data: { models: [{ id: 'shared', credits: 'x0.05 credits' }] },
          })
        else {
          const body = JSON.parse(req.body)
          window.toolTypes = body.tools?.map((t) => t.type) || []
          if (toolTypes.includes('image_generation')) {
            const item = {
              type: 'image_generation_call',
              id: 'one',
              result:
                'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
            }
            emit({ type: 'response.output_item.done', item })
            emit({ type: 'response.completed', response: { output: [item] } })
          } else emit({ type: 'response.output_text.delta', delta: 'ok' })
        }
        receive(id, '')
      }
      Watch.saveImage = (src) => (window.saved = src)
      createChat()
      prefs.grouping = 1
      go('models')
    })
    await require('./order.cjs')(p)
    await click('.list button:has-text("shared")')
    assert.match(await p.innerText('.list'), /0.05×/)
    await p.evaluate(() => {
      back()
      back()
      prefs.grouping = 2
      go('models')
    })
    await click('.list button:has-text("Codex")')
    await click('.list button:has-text("drawing")')
    await click('.dock button')
    await click('.list button:has-text("本次生图")')
    await p.evaluate(() => finishEdit(editToken, 'draw'))
    await text('发送')
    await click('img[data-generated]')
    await text('保存')
    assert.match(await p.evaluate(() => window.saved), /^data:image\/png/)
    assert.deepEqual(
      await p.evaluate(async () => {
        back()
        const count = thread.messages.at(-1).files.length
        thread.draft = 'continue'
        await send()
        return [count, toolTypes.includes('image_generation')]
      }),
      [1, false],
    )
    await p.evaluate(async () => {
      prefs.memory = true
      Watch.request = (id, json) => {
        const sys = JSON.parse(JSON.parse(json).body).instructions
        if (!sys.includes('保持独立判断')) throw Error('Missing guidance')
        const tag = sys.match(/<remember-[a-f0-9-]+>/)[0]
        receive(
          id,
          JSON.stringify({
            type: 'response.output_text.delta',
            delta: '好的。\n' + tag + '喜欢短回答',
          }),
        )
        receive(id, '')
      }
      thread.draft = '以后请简短回答'
      await send()
    })
    assert.deepEqual(
      await p.evaluate(() => [
        thread.messages.at(-1).content,
        Memory.prompt(thread).includes('喜欢短回答'),
        Memory.prompt({ temp: true }),
      ]),
      ['好的。', true, ''],
    )
    await text('已记住 · 撤销')
    assert.equal(await p.evaluate(() => Memory.prompt(thread)), '')
    await p.evaluate(() => {
      prefs.memory = false
      createChat()
      delete Watch.edit
      go('mcp')
      window.rpcCalls = []
      Watch.request = (id, json) => {
        const req = JSON.parse(json),
          body = JSON.parse(req.body)
        const emit = (data) => receive(id, JSON.stringify(data))
        if (req.mcp) {
          rpcCalls.push(body.method)
          if (body.method === 'initialize') emit({ mcpSession: 'abc' })
          else if (req.headers['Mcp-Session-Id'] !== 'abc')
            throw Error('session')
          const data = {
            initialize: {
              protocolVersion: '2025-11-25',
              capabilities: { tools: {}, resources: {} },
            },
            'tools/list': { tools: [{ name: 'save_file' }] },
            'resources/list': {
              resources: [{ uri: 'cloud://file', name: 'notes.txt' }],
            },
            'resources/read': { contents: [{ text: 'cloud note' }] },
            'tools/call': { content: [{ type: 'text', text: 'saved' }] },
          }
          if (body.id) emit({ id: body.id, result: data[body.method] })
        } else if (body.input.some((x) => x.type === 'function_call_output'))
          emit({ type: 'response.output_text.delta', delta: 'finished' })
        else
          emit({
            type: 'response.output_item.done',
            item: {
              type: 'function_call',
              name: 'mcp_0',
              arguments: '{}',
              call_id: 'a',
            },
          })
        receive(id, '')
      }
    })
    await text('添加 MCP 服务')
    await p.fill('#serverName', 'Drive')
    await p.fill('#serverUrl', 'https://example.org/mcp')
    await text('保存')
    await click('.list button:has-text("Drive")')
    await click('.list button:has-text("本会话调用")')
    assert.match(
      await p.evaluate(() => promptFor(thread)),
      /写入、删除或对外发送/,
    )
    await click('.list button:has-text("notes.txt")')
    assert.match(await p.inputValue('#question'), /cloud note/)
    await text('发送')
    await text('拒绝')
    await p.waitForFunction(() => !running)
    assert.equal(await p.evaluate(() => rpcCalls.includes('tools/call')), false)
    await p.evaluate(() => {
      thread.draft = 'save'
      send()
    })
    await text('允许一次')
    await p.waitForFunction(() => !running)
    assert.deepEqual(
      await p.evaluate(() => [
        thread.messages.at(-1).content,
        rpcCalls.filter((x) => x === 'tools/call').length,
      ]),
      ['finished', 1],
    )
    await p.evaluate(() => {
      const v = makeProvider('chat')
      providers.push(v)
      prefs.stt = v.id
      createChat()
      window.transfers = 0
      Watch.record = (start) =>
        receive(start ? 'recording' : 'audio', start ? '' : 'YQ==')
      Watch.discardRecording = () => {}
      Watch.request = (id, data) => {
        if (!JSON.parse(data).audio) throw Error('audio missing')
        if (!transfers++) receive('!' + id, 'offline')
        else {
          receive(id, JSON.stringify({ text: '语音草稿' }))
          receive(id, '')
        }
      }
    })
    await click('.dock .primary')
    await text('取消')
    assert.equal(await p.evaluate(() => transfers), 0)
    await click('.dock .primary')
    await click('.row:has-text("完成并转写")')
    await text('重试转写')
    assert.equal(await p.inputValue('#question'), '语音草稿')
    await p.evaluate(() => {
      window.spoken = []
      Watch.speak = (text, rate, id) => spoken.push({ text, id })
      Watch.stopSpeaking = () => {}
      Speech.readText('第一句。第二句。')
    })
    await text('暂停朗读')
    await text('继续朗读')
    assert.deepEqual(
      await p.evaluate(() => {
        receive('spoken', spoken[0].id)
        receive('spoken', spoken[1].id)
        return spoken.map((x) => x.text)
      }),
      ['第一句。', '第一句。', '第二句。'],
    )
    await text('停止朗读')
    assert.deepEqual(
      await p.evaluate(() => taskEvents.filter(([id]) => id === 'speech').map(([,active]) => active)),
      [true, false, true, false],
    )
    assert.deepEqual(
      await p.evaluate(async () => {
        prefs.tts = prefs.stt
        let clip
        window.Audio = class {
          constructor(src) {
            clip = src
          }
          play() {
            return Promise.resolve()
          }
          pause() {}
          removeAttribute() {}
        }
        Watch.request = (id, json) => {
          const req = JSON.parse(json)
          window.speechRequest = [req.url, JSON.parse(req.body).input]
          receive(id, JSON.stringify({ audio: 'YQ==' }))
          receive(id, '')
        }
        Speech.readText('试听。', false)
        await Promise.resolve()
        Speech.stop()
        return [...speechRequest, clip]
      }),
      [
        'https://api.openai.com/v1/audio/speech',
        '试听。',
        'data:audio/mpeg;base64,YQ==',
      ],
    )
    await require('./reader.cjs')(p)
    await p.evaluate(() => localStorage.setItem('squareTest', '1'))
    await p.reload()
    assert.equal(await p.locator('#face.square').count(), 1)
    await p.evaluate(() => {
      Watch.isRound = () => true
      tab('settings')
    })
    assert.equal(await p.locator('#face.square').count(), 0)
    await click('.row:has-text("屏幕形状")')
    await text('方屏')
    await p.evaluate(() => localStorage.removeItem('squareTest'))
    await p.reload()
    assert.equal(await p.locator('#face.square').count(), 1)
    await p.evaluate(() => {
      thread.messages = [
        { role: 'user', content: '怎么调整屏幕形状？' },
        {
          role: 'assistant',
          content: '在偏好设置里选择屏幕形状，修改后立即生效。'.repeat(8),
          model: 'Watch AI',
        },
      ]
    })
    for (const [width, height] of [
      [466, 466],
      [390, 460],
      [360, 360],
      [466, 566],
    ]) {
      await p.setViewportSize({ width, height })
      for (const name of [
        'new',
        'models',
        'history',
        'input',
        'chat',
        'read',
        'stats',
      ]) {
        const fits = await p.evaluate((name) => {
          tab(name)
          const inside = (el) => {
            const r = el.getBoundingClientRect()
            return (
              r.left >= -1 &&
              r.right <= innerWidth + 1 &&
              r.bottom <= innerHeight + 1
            )
          }
          const main = $('.list, .legend, #question, .greet')
          const footer = $('.dock,.bottom')
          return (
            face.clientWidth === innerWidth &&
            face.clientHeight === innerHeight &&
            Array.from(face.children).every(inside) &&
            (!main ||
              !footer ||
              main.getBoundingClientRect().bottom <=
                footer.getBoundingClientRect().top)
          )
        }, name)
        assert(fits, name + ' ' + width + 'x' + height)
        if (width === 390 || width === 360)
          await shot('square-' + width + '-' + name)
      }
    }
    await p.setViewportSize({ width: 466, height: 466 })
    await p.evaluate(() => {
      Watch.isRound = () => true
      tab('shape')
    })
    await click('.row:has-text("跟随系统")')
    assert.equal(await p.locator('#face.square').count(), 0)
    await p.evaluate(() => {
      Watch.isRound = () => false
      render()
    })
    assert.equal(await p.locator('#face.square').count(), 1)
    await text('圆屏')
    assert.equal(await p.locator('#face.square').count(), 0)
    await require('./visual.cjs')(p)
    await require('./instruments.cjs')(p,shot)
    await require('./preview.cjs')(b)
    await require('./stats.cjs')(p, shot)
    await require('./wallpaper.cjs')(p, shot)
    assert.deepEqual(errors, [])
    console.log('PASS')
  } finally {
    await b.close()
  }
})()
