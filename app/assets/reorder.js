const Order = (() => {
  let drag
  function rows(scope, entries, key, renderRow) {
    const saved = read('order.' + scope, [])
    const ranks = new Map(saved.map((id, i) => [id, i]))
    const rank = (x) => ranks.get(key(x)) ?? Infinity
    return entries
      .slice()
      .sort((a, b) => rank(a) - rank(b))
      .map((item) =>
        renderRow(item).replace(
          '<button ',
          '<button data-sort="' +
            esc(scope) +
            '" data-key="' +
            esc(key(item)) +
            '" ',
        ),
      )
      .join('')
  }
  function stop(save = false) {
    const d = drag
    if (!d) return
    clearTimeout(d.timer)
    cancelAnimationFrame(d.frame)
    drag = null
    if (!d.active) return
    d.row.style.transform = ''
    d.row.classList.remove('moving')
    if (!d.list.isConnected) return
    if (save) {
      write(
        'order.' + d.row.dataset.sort,
        Array.from(
          d.list.querySelectorAll('[data-sort]'),
          (b) => b.dataset.key,
        ),
      )
      tactile()
    } else d.list.insertBefore(d.row, d.next)
  }
  function draw() {
    const d = drag
    if (!d?.active) return
    if (!d.row.isConnected) return stop()
    const box = d.list.getBoundingClientRect()
    const step = d.y < box.top + 32 ? -7 : d.y > box.bottom - 32 ? 7 : 0
    const before = d.list.scrollTop
    if (step) d.list.scrollTop += step
    const el = d.row
    const y = d.y - d.offset + el.offsetHeight / 2
    const sibling = el.previousElementSibling
    const next = el.nextElementSibling
    const mid = (b) => b.getBoundingClientRect().top + b.offsetHeight / 2
    if (sibling?.hasAttribute('data-sort') && y < mid(sibling))
      d.list.insertBefore(el, sibling)
    else if (next?.hasAttribute('data-sort') && y > mid(next))
      d.list.insertBefore(next, el)
    el.style.transform = 'none'
    const top = el.getBoundingClientRect().top
    el.style.transform =
      'translateY(' +
      (Math.max(
        box.top,
        Math.min(box.bottom - el.offsetHeight, d.y - d.offset),
      ) -
        top) +
      'px)'
    d.frame = 0
    if (before !== d.list.scrollTop) d.frame = requestAnimationFrame(draw)
  }
  function begin(e) {
    if (e.touches?.length > 1) return stop()
    const row = e.target.closest('[data-sort]')
    if (!row || drag) return
    const point = e.touches?.[0] || e
    const d = (drag = {
      row,
      list: row.parentElement,
      next: row.nextSibling,
      x: point.clientX,
      y: point.clientY,
    })
    d.timer = setTimeout(() => {
      if (!row.isConnected) return stop()
      d.active = true
      held = true
      touch = null
      d.offset = d.y - row.getBoundingClientRect().top
      row.classList.add('moving')
      tactile(true)
    }, 450)
  }
  function move(e) {
    const d = drag
    if (!d) return
    const point = e.touches?.[0] || e
    if (!d.active) {
      if (Math.hypot(point.clientX - d.x, point.clientY - d.y) > 9) stop()
      return
    }
    if (e.cancelable) e.preventDefault()
    d.y = point.clientY
    if (!d.frame) d.frame = requestAnimationFrame(draw)
  }
  function end(e) {
    if (drag?.active) {
      if (e.cancelable) e.preventDefault()
      cancelAnimationFrame(drag.frame)
      draw()
    }
    stop(true)
  }
  function mount() {
    const list = face.querySelector('.list')
    if (!list?.querySelector('[data-sort]')) return
    list.addEventListener('touchstart', begin, { passive: true })
    list.addEventListener('touchmove', move, { passive: false })
    list.addEventListener('touchend', end)
    list.addEventListener('touchcancel', () => stop())
    list.addEventListener('pointerdown', (e) => {
      if (
        e.pointerType !== 'mouse' ||
        e.button !== 0 ||
        !e.target.closest('[data-sort]')
      )
        return
      e.target.closest('[data-sort]').setPointerCapture(e.pointerId)
      begin(e)
    })
    list.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') move(e)
    })
    list.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse') end(e)
    })
  }
  window.addEventListener('blur', () => stop())
  return { rows, mount, stop, active: () => !!drag?.active }
})()
