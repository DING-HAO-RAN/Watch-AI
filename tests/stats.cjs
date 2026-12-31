const assert = require('node:assert/strict')

module.exports = async function (p, shot) {
  await p.evaluate(() => {
    keys('use.').forEach((k) => write(k, null))
    filter = ''
    period = 0
    const today = new Date()
    ;[3600, 12800, 7200, 19800, 13500, 24600, 18420].forEach((total, i) => {
      const day = new Date(today)
      day.setDate(day.getDate() + i - 6)
      write('use.day' + i, {
        id: 'day' + i,
        time: +day,
        total,
        input: total * 0.8,
        hit: total * 0.5,
        miss: total * 0.3,
        out: total * 0.2,
        model: i % 2 ? 'GPT-5' : 'DeepSeek V3',
        provider: i % 2 ? 'Codex' : 'WorkBuddy',
        cost: (i + 1) * 0.25,
        ...(i % 2 ? {} : { credit: i + 0.5 }),
      })
    })
    tab('stats')
  })
  await shot('overview')
  assert(
    await p
      .locator('.ring div')
      .evaluate((el) => el.offsetWidth === el.offsetHeight),
  )
  const click = (selector) =>
    p.locator(selector).first().click({ timeout: 2500 })
  const value = () => p.locator('.reading-value strong').textContent()
  await click('.period')
  await p.evaluate(() => back())
  assert.equal(await p.evaluate(() => period), 0)
  await click('.period')
  await click('.period-menu button:nth-child(3)')
  assert.equal(await p.evaluate(() => usageRows().length), 7)
  await click('.period')
  await click('.period-menu button:first-child')
  await click('.trend-link')
  assert.equal(await p.locator('.spark circle[stroke]').count(), 7)
  await click('[data-day="1"]')
  assert.equal(await value(), '12,800')
  await click('[data-day="6"]')
  await shot('trend')
  for (const [i, label] of ['18,420', '¥1.75', '6.5', '1 次'].entries()) {
    await click('[data-metric="' + i + '"]')
    assert.equal(await value(), label)
  }
  await click('[data-metric="0"]')
  await click('.week-total')
  assert(await p.locator('.trend-list').evaluate((el) => el.scrollTop > 0))
  await click('[data-group="provider"]')
  assert.equal(await p.locator('.rank span').first().textContent(), 'Codex')
  await click('.rank')
  assert.deepEqual(
    await p.evaluate(() => [page, period, filter, usageRows().length]),
    ['detail', 2, 'Codex', 3],
  )
  await p.evaluate(() => {
    filter = ''
    write('use.day1', null)
    write('use.day2', { ...read('use.day2'), total: null })
    tab('price')
  })
  assert.equal(await p.locator('.spark circle[stroke]').count(), 6)
  await click('[data-day="2"]')
  assert.equal(await value(), '—')
  await click('[data-day="1"]')
  assert.equal(await value(), '0')
}
