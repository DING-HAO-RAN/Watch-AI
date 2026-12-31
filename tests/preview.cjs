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
    const scale = () =>
      p.evaluate(
        () =>
          new DOMMatrix(getComputedStyle(document.documentElement).transform).a,
      )
    assert((await scale()) > 1.2)
    await p.evaluate(() => previewView('reset'))
    await send('touchStart', 90)
    for (let i = 85; i >= 30; i -= 5) await send('touchMove', i)
    await send('touchEnd')
    assert((await scale()) < 0.75)
    await p.evaluate(() => {
      previewView('reset')
      document.body.innerHTML =
        '<div style="width:600px;height:900px"><button>OK</button></div>'
      previewView('fit', 0.68)
    })
    const box = await p.locator('body>div').boundingBox()
    assert(box.height < 160 && box.y > 30 && box.x > 30)
    await p.evaluate(() => previewView('move'))
    const pan = (type, x) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x ? [{ x, y: x, id: 1 }] : [],
      })
    await pan('touchStart', 100)
    await pan('touchMove', 135)
    await pan('touchEnd')
    const moved = await p.locator('body>div').boundingBox()
    assert(moved.x > box.x + 20 && moved.y > box.y + 20)
    await p.evaluate(() => {
      previewView('reset')
      document.querySelector('button').onclick = (e) =>
        (e.target.textContent = 'clicked')
    })
    await p.locator('button').tap({ timeout: 1500 })
    assert.equal(await p.innerText('button'), 'clicked')
  } finally {
    await p.close()
  }
}
