let updateInfo = { auto: true, current: '', latest: '', message: '' }
let announcedVersion = ''

function updateState(current, latest, auto, ready, busy, message, checked) {
  updateInfo = { current, latest, auto, ready, busy, message, checked }
  if (page === 'updates' || page === 'settings' || page === 'home') {
    const top = $('.list')?.scrollTop
    render()
    if (top) $('.list').scrollTop = top
  }
  if (
    !busy &&
    auto &&
    latest &&
    !message &&
    page !== 'updates' &&
    announcedVersion !== latest + ready
  ) {
    announcedVersion = latest + ready
    notice(
      'v' + latest + (ready ? ' 已下载' : ' 可下载') + ' · 偏好设置 → 应用更新',
    )
  }
}

function updateLabel() {
  const u = updateInfo
  if (u.busy) return u.message
  if (u.latest) return 'v' + u.latest + (u.ready ? ' 待安装' : ' 可下载')
  return u.current ? 'v' + u.current : ''
}

function updatesUI() {
  const u = updateInfo
  const status =
    u.message ||
    (u.latest ? updateLabel() : u.checked ? '上次检查未发现新版' : '尚未检查')
  const run = (action) => {
    if (u.busy) return notice('请稍候')
    if (action === 'install' && running) return notice('请等待回答结束')
    Watch.update(action)
  }
  return list(
    note('当前版本 v' + u.current + '\n' + status) +
      (!u.busy && u.latest
        ? u.ready
          ? row(
              'check',
              '安装 v' + u.latest,
              () => run('install'),
              '请在系统中确认',
            )
          : row(
              'down',
              '下载 v' + u.latest,
              () =>
                confirmAction('使用当前网络下载更新？可能消耗移动流量。', () =>
                  run('download'),
                ),
              '使用当前网络',
            )
        : '') +
      row(
        'search',
        '检查更新',
        () => run('check'),
        u.checked ? '上次检查 ' + u.checked : 'GitHub 正式版',
      ) +
      row(
        'settings',
        '自动更新',
        () => run('toggle'),
        u.auto ? '已开启' : '已关闭',
        u.auto,
      ) +
      note(
        '开启后，每天首次联网打开时检查一次。仅在 Wi-Fi 下自动下载，安装前由你确认。',
      ),
  )
}

if (Watch.update) window.addEventListener('DOMContentLoaded', () => Watch.update('resume'))
