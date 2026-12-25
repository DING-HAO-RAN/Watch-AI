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
  let b = await chromium.launch({ channel: 'msedge', args: ['--disable-gpu'] })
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
    await shot('first')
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
    await shot('stats')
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
    await p.evaluate(async () => {
      provider().expires = 1
      thread.draft = 'Expired'
      await send()
    })
    assert.match(await p.innerText('.danger'), /独立登录/)
    assert.deepEqual(errors, [])
    console.log('PASS')
  } finally {
    await b.close()
  }
})()
