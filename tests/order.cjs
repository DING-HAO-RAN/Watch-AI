const assert = require('node:assert/strict')
module.exports = async function (p) {
  const session = await p.context().newCDPSession(p)
  const touch = (type, y) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: y ? [{ x: 232, y, id: 1 }] : [],
    })
  async function swap() {
    const rows = p.locator('[data-sort]')
    await rows
      .first()
      .evaluate(
        (el) =>
          (el.parentElement.scrollTop =
            el.offsetTop - el.parentElement.offsetTop - 18),
      )
    const keys = () =>
      rows.evaluateAll((nodes) => nodes.map((el) => el.dataset.key))
    const [a, b] = await keys()
    const first = await rows.first().boundingBox()
    const second = await rows.nth(1).boundingBox()
    const y = first.y + first.height / 2
    await touch('touchStart', y)
    await p.waitForSelector('.moving', { timeout: 1500 })
    await touch('touchMove', second.y + second.height * 0.72)
    await touch('touchEnd')
    await p.evaluate(() => render())
    assert.deepEqual((await keys()).slice(0, 2), [b, a])
  }
  await swap()
  await p.locator('.list button:has-text("shared")').first().click()
  await swap()
  await p.evaluate(() => {
    back()
    go('providers')
  })
  await swap()
  await p.evaluate(() => {
    back()
    prefs.grouping = 0
    render()
  })
  await swap()
  await p.evaluate(() => {
    prefs.grouping = 1
    render()
  })
}
