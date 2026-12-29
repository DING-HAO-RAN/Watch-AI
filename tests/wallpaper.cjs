const assert = require('node:assert/strict')
module.exports = async (p, shot) => {
  const click = (s) => p.locator(s).first().click()
  await p.evaluate(async () => {
    thread = fresh()
    tab('appearance')
    for (const file of ['night', 'dragon', 'kitten', 'whale']) {
      const img = new Image()
      img.src = file + '.webp'
      await img.decode()
    }
  })
  await shot('themes')
  for (const scene of ['dragon', 'kitten', 'whale']) {
    await click('.sample.' + scene)
    await p.evaluate(() => tab('new'))
    assert.equal(await p.locator('#face').getAttribute('data-scene'), scene)
    await p.waitForTimeout(250)
    await shot(scene + '-home')
    await p.evaluate(() => tab('appearance'))
  }
  await p.evaluate(() => {
    providers = [
      { ...makeProvider('codex'), key: 'mock', username: '测试用户' },
    ]
    Watch.request = (id, json) => {
      window.wallRequest = JSON.parse(json)
      const art = document.createElement('canvas')
      receive(
        id,
        JSON.stringify({
          type: 'response.output_item.done',
          item: {
            type: 'image_generation_call',
            result: art.toDataURL().split(',')[1],
          },
        }),
      )
      receive(id, '')
    }
    tab('appearance')
  })
  await click('.row:has-text("自定义壁纸")')
  await click('.row:has-text("描述想要")')
  await p.fill('#question', '星空下的城市')
  await click('.bottom button')
  await click('.row:has-text("生成壁纸")')
  assert.equal(await p.evaluate(() => window.wallRequest), undefined)
  await click('.row:has-text("确定")')
  await click('.row:has-text("应用这张壁纸")')
  const body = await p.evaluate(() => JSON.parse(wallRequest.body))
  assert.equal(body.tools[0].type, 'image_generation')
  assert.equal(body.input.length, 1)
  assert.match(JSON.stringify(body.input), /星空下的城市/)
  await p.reload()
  assert.equal(await p.locator('#face').getAttribute('data-scene'), 'custom')
}
