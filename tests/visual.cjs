const assert = require('node:assert/strict')
module.exports = async function testVisual(p) {
  const code = (type, body) => ['```' + type, body, '```'].join('\n')
  const html =
    '<button id="add">点我</button><script>document.querySelector("#add").onclick=e=>e.target.textContent="成功"</script>'
  const data = {
    title: '每日用量',
    labels: ['周一', '周二', '周三'],
    values: [10, 18, 7],
    unit: '次',
  }
  const plot = (type) => code('chart', JSON.stringify({ ...data, type }))
  const answer = (content) =>
    p.evaluate((value) => {
      thread = fresh()
      thread.temp = true
      thread.messages = [
        { role: 'assistant', content: value, model: 'Watch AI' },
      ]
      position = 0
      tab('chat')
    }, content)
  const click = (label) => p.getByText(label, { exact: true }).first().click()
  await answer(code('html', html))
  assert.equal(await p.locator('.visual').count(), 0)
  assert(
    !(await p.evaluate(() => promptFor(thread).includes('chart 严格 JSON'))),
  )
  await p.evaluate(() => tab('settings'))
  await p.locator('.row:has-text("可视化回答")').click()
  assert(
    await p.evaluate(
      () =>
        read('prefs').visual && promptFor(thread).includes('chart 严格 JSON'),
    ),
  )
  assert.equal(
    await p.evaluate((s) => Visual.streaming(s), code('html', html) + '\n解释'),
    '正在生成交互页面…\n解释',
  )
  await p.evaluate(() => {
    const state = { acceleration: false, magnetic: false }
    Watch.sensors = () => JSON.stringify(state)
    Watch.allowSensor = (k, v) => {
      if (k === 'all') Object.keys(state).forEach((key) => (state[key] = false))
      else state[k] = v
    }
    tab('settings')
  })
  await p.locator('.row:has-text("HTML 传感器")').click()
  await p.locator('.row:has-text("加速度计")').click()
  await click('取消')
  assert.equal(await p.evaluate(() => Visual.sensorPrompt()), '')
  await p.locator('.row:has-text("加速度计")').click()
  await click('确定')
  assert.match(await p.evaluate(() => promptFor(thread)), /watchsensor/)
  assert.doesNotMatch(await p.evaluate(() => Visual.sensorPrompt()), /magnetic/)
  await click('关闭全部')
  assert.equal(await p.evaluate(() => Visual.sensorPrompt()), '')
  await p.evaluate(() => {
    Watch.showDashboard = (enabled) => (window.sampling = enabled)
    tab('home')
  })
  await click('趣味功能')
  await p.locator('.row:has-text("传感器数据")').click()
  await click('取消')
  assert.equal(await p.evaluate(() => window.sampling), undefined)
  await p.locator('.row:has-text("传感器数据")').click()
  await click('确定')
  await p.evaluate(() => {
    for (let i = 0; i < 60; i++)
      window.dispatchEvent(
        new CustomEvent('watchsensor', {
          detail: {
            acceleration: [
              Math.sin(i / 6) * 4,
              Math.cos(i / 7) * 3,
              Math.sin(i / 4) - 8,
            ],
            magnetic: [5, 6, 7],
          },
        }),
      )
    window.dispatchEvent(
      new CustomEvent('watchsensor', {
        detail: { acceleration: [1.5, 0, -9.8], magnetic: [5, 6, 7] },
      }),
    )
  })
  assert.match(await p.innerText('.sensor-card'), /Z -9.80/)
  await p.screenshot({ path: '.build/motion.png' })
  await p.locator('[aria-label="下一个传感器"]').click()
  assert.match(await p.innerText('.sensor-card'), /X 5.00/)
  await click('数值')
  assert.equal(await p.locator('.sensor-card').count(), 2)
  assert.equal(await p.evaluate(() => Visual.sensorPrompt()), '')
  await click('撤销面板授权')
  assert.equal(await p.evaluate(() => window.sampling), false)
  await answer(code('mermaid', 'graph TD\nA-->B'))
  await p.waitForSelector('.visual .diagram svg', { state: 'attached' })
  await answer(plot('bar'))
  await click('全屏')
  await p.locator('.plot-focus rect').nth(1).click()
  assert.match(await p.innerText('.plot-focus .plot-value'), /周二 · 18次/)
  await p.screenshot({ path: '.build/plot.png' })
  await click('返回对话')
  await click('数据')
  assert.match(await p.innerText('.visual pre'), /周三　7次/)
  await click('源码')
  assert.match(await p.innerText('.visual pre'), /"type":"bar"/)
  await click('预览')
  assert.match(await p.innerText('.plot-value'), /周二 · 18次/)
  await p.evaluate(() => {
    go('settings')
    back()
  })
  assert.match(await p.innerText('.plot-value'), /周二 · 18次/)
  for (const kind of ['line', 'pie']) {
    await answer(plot(kind))
    await p.locator('[aria-label="下一项"]').click()
    assert.match(await p.innerText('.plot-value'), /周二 · 18次/)
  }
  await answer(
    code('chart', 'invalid') +
      '\n\n' +
      code(
        'svg',
        '<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="20"/><script>window.bad=true</script></svg>',
      ),
  )
  await p.waitForSelector('.visual svg circle', { state: 'attached' })
  assert.equal(await p.locator('.visual script').count(), 0)
  assert.equal(
    await p.innerText('code.language-chart').then((x) => x.trim()),
    'invalid',
  )
  await p.evaluate(() => {
    Watch.previewHtml = (s) => (window.launched = s)
  })
  await answer(code('html', html))
  await click('源码')
  assert.equal(await p.evaluate(() => window.launched), undefined)
  await click('运行 HTML')
  assert.equal(await p.evaluate(() => window.launched.trim()), html)
  assert.equal(await p.locator('#add').count(), 0)
  await answer(Array(40).fill(plot('bar')).join('\n\n'))
  await p.waitForSelector('.visual svg')
  assert((await p.locator('.visual svg').count()) < 6)
  await p.evaluate(() => {
    scrollEnd()
  })
  await p.waitForFunction(() =>
    document.querySelector('.prose').lastElementChild.matches('.visual'),
  )
}
