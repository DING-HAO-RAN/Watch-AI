const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')

module.exports = async function testPreview(browser) {
  const p = await browser.newPage({
    viewport: { width: 233, height: 233 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  })
  try {
    const asset = (name) => readFileSync('.build/assets/' + name, 'utf8')
    const errors = []
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    p.on('pageerror', (e) => errors.push(e.message))
    await p.setContent(
      asset('preview.html') +
        '<script>\n' +
        asset('three.min.js') +
        `
      </script><canvas></canvas><script>
        const camera = new THREE.PerspectiveCamera()
        camera.position.z = 4
        const controls = new THREE.OrbitControls(camera, document.querySelector('canvas'))
        controls.enableZoom = false
        const cube = new THREE.Mesh(new THREE.BoxGeometry())
        const renderer = new THREE.WebGLRenderer({canvas: controls.domElement})
        renderer.setSize(120, 120)
        renderer.render(cube, camera)
        controls.update()
      </script>`,
    )
    assert.deepEqual(errors, [])
    assert.equal(await p.evaluate(() => renderer.info.render.calls), 1)
    assert.deepEqual(
      await p.evaluate(() => [
        typeof window.Watch,
        camera.position.z,
        cube.geometry.type,
        getComputedStyle(controls.domElement).touchAction,
        document
          .querySelector('meta[name=viewport]')
          .content.includes('maximum-scale=4'),
      ]),
      ['undefined', 4, 'BoxGeometry', 'pinch-zoom', true],
    )
    const session = await p.context().newCDPSession(p)
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
    )
    const send = (type, spread) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: spread
          ? [
              { x: 116 - spread, y: 80, id: 1 },
              { x: 116 + spread, y: 80, id: 2 },
            ]
          : [],
      })
    await send('touchStart', 20)
    for (let i = 25; i <= 95; i += 5) await send('touchMove', i)
    await send('touchEnd')
    await p.waitForFunction(() => visualViewport.scale > 1.2, null, {
      timeout: 3000,
    })
  } finally {
    await p.close()
  }
}
