const assert = require('node:assert/strict')
module.exports = async function (p, shot) {
  const open = (label) =>
    p.locator('.instruments .row').filter({ hasText: label }).click()
  const send = (detail) =>
    p.evaluate(
      (detail) =>
        window.dispatchEvent(new CustomEvent('watchsensor', { detail })),
      detail,
    )
  const act = () => p.locator('.measure').click()
  const value = () => p.innerText('.reading b')
  const info = () => p.innerText('.reading span')
  const close = async () => {
    await p.locator('.instrument header button').click()
    assert.equal(await p.evaluate(() => window.fields), '')
  }
  await p.evaluate(() => {
    Watch.sensors = () =>
      JSON.stringify({
        magnetic: false,
        gravity: false,
        pressure: false,
        light: false,
        linear: false,
      })
    Watch.showDashboard = (show, fields) => (window.fields = show ? fields : '')
    tab('home')
  })
  await p.getByText('趣味功能', { exact: true }).click()
  await shot('tools')
  await open('指南针')
  await p.getByText('确定', { exact: true }).click()
  assert.equal(await p.evaluate(() => window.fields), 'magnetic,gravity')
  const flat = { gravity: [0, 0, 9.81] }
  await send({ ...flat, magnetic: [-31, 0, 5] })
  assert.equal(await value(), '90°')
  await act()
  await send({ ...flat, magnetic: [0, 31, 5] })
  assert.equal(await value(), '90°')
  await act()
  await send({ ...flat, magnetic: [0, 31, 5] })
  await shot('compass')
  await send({ ...flat, magnetic: [125, 20, 5] })
  assert.match(await info(), /干扰/)
  await close()
  await open('水平仪')
  await send({ gravity: [0.8, 0.6, 9.7] })
  assert.match(await info(), /4.7°/)
  await shot('level')
  await act()
  assert.equal(await info(), '已水平')
  await close()
  await open('高度计')
  await send({ pressure: [1013.25] })
  assert.equal(await value(), '0.0')
  for (let i = 0; i < 32; i++) await send({ pressure: [1012.25] })
  assert.equal(await value(), '+8.3')
  await shot('altitude')
  await act()
  assert.equal(await value(), '0.0')
  await send({ pressure: [1013.25] })
  assert.match(await value(), /^-/)
  await close()
  await open('磁场检测器')
  for (let i = 0; i < 60; i++)
    await send({ magnetic: [20, 10, 32 + Math.sin(i / 4) * 11 + i * 0.2] })
  await send({ magnetic: [0, 60, 80] })
  await send({ magnetic: [0, 30, 40] })
  assert.equal(await value(), '50.0')
  assert.match(await info(), /100.0/)
  await shot('magnet')
  await act()
  assert.match(await info(), /50.0/)
  await close()
  await p.setViewportSize({ width: 360, height: 390 })
  await p.evaluate(() => {
    prefs.shape = 'square'
    render()
  })
  await open('照度计')
  await send({ light: [1330] })
  assert.equal(await value(), '1330')
  await shot('light-square')
  await close()
  await open('振动计')
  await send({ linear: [3, 4, 0] })
  assert.equal(await value(), '5.00')
  await close()
  await p.setViewportSize({ width: 466, height: 466 })
  await p.evaluate(() => {
    prefs.shape = 'round'
    tab('home')
  })
}
