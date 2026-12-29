const backgrounds = {
  night: '星夜',
  deep: '加深背景',
  black: '纯黑阅读',
  dragon: 'Codex 龙娘',
  kitten: 'Gemini 猫娘',
  whale: 'DeepSeek 鲸娘',
  custom: '自定义',
}
function applyAppearance(p) {
  face.dataset.page = p
  face.dataset.scene =
    backgrounds[prefs.scene] && (prefs.scene !== 'custom' || Wallpaper.has())
      ? prefs.scene
      : 'night'
  face.classList.toggle('dense-history', !!prefs.denseHistory)
}
function appearanceUI() {
  function set(key, value) {
    const top = $('.list').scrollTop
    prefs[key] = value
    savePrefs()
    render()
    $('.list').scrollTop = top
  }
  return list(
    '<div class="scenes">' +
      Object.entries(backgrounds)
        .filter(([key]) => key !== 'custom' || Wallpaper.has())
        .map(([key, title]) =>
          btn(
            '<i class="sample ' +
              key +
              '">' +
              ((prefs.scene || 'night') === key ? icon('check') : '') +
              '</i>' +
              title,
            () => set('scene', key),
            'scene-option',
          ),
        )
        .join('') +
      '</div>' +
      route('wallpaper', '自定义壁纸', 'moon', Wallpaper.label()) +
      row(
        'chat',
        '正文字号',
        () => set('size', (prefs.size + 1) % 3),
        ['小', '中', '大'][prefs.size],
      ) +
      row(
        'history',
        '紧凑历史列表',
        () => set('denseHistory', !prefs.denseHistory),
        prefs.denseHistory ? '已开启' : '已关闭',
        !!prefs.denseHistory,
      ) +
      row(
        'chat',
        '三空格换行',
        () => set('spaceBreak', !prefs.spaceBreak),
        prefs.spaceBreak ? '已开启 · 仅多行输入' : '已关闭',
        !!prefs.spaceBreak,
      ) +
      row(
        'pulse',
        '触感反馈',
        () => set('haptics', prefs.haptics === false),
        prefs.haptics === false ? '已关闭' : '跟随系统触感',
        prefs.haptics !== false,
      ) +
      note(
        '从左边缘右滑返回。长按消息打开操作，轻点回答进入沉浸阅读。旋转表冠可滚动列表。',
      ),
  )
}
function tactile(longPress = false) {
  if (prefs.haptics !== false) Watch.haptic?.(longPress)
}
