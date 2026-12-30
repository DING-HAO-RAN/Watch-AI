const Wallpaper = (() => {
  let description = '',
    accountId = '',
    model = '',
    preview = '',
    pending = '',
    status = ''
  const valid = (url) =>
    typeof url === 'string' &&
    /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(url)
  const saved = read('wallpaper', '')
  let current = valid(saved) ? saved : ''
  function paint() {
    face.style.setProperty(
      '--custom-art',
      current ? 'url("' + current + '")' : 'none',
    )
  }
  paint()
  function accounts() {
    return providers.filter(
      (p) =>
        p.kind === 'codex' &&
        p.base === Protocol.presets.codex[1] &&
        p.key &&
        p.models.length,
    )
  }
  function select(p) {
    accountId = p.id
    model =
      provider() === p
        ? selected()
        : p.models.find((m) => !/(mini|spark|nano)/i.test(m)) || p.models[0]
  }
  function panel() {
    const all = accounts()
    const p =
      all.find((x) => x.id === accountId) ||
      all.find((x) => x === provider()) ||
      all[0]
    if (p && (accountId !== p.id || !p.models.includes(model))) select(p)
    if (preview)
      return list(
        '<img class="wall-preview" alt="壁纸预览" src="' +
          preview +
          '">' +
          row('check', '应用这张壁纸', () => {
            write('wallpaper', preview)
            current = preview
            preview = ''
            paint()
            prefs.scene = 'custom'
            savePrefs()
            back()
            notice('已应用自定义壁纸')
          }) +
          row('back', '放弃预览', () => {
            preview = ''
            render()
          }),
      )
    if (pending)
      return list(
        note('正在生成壁纸…\n可以返回，稍后在这里预览。') +
          row('stop', '停止生成', () => {
            const id = pending
            pending = ''
            Watch.cancel(id)
            calls.get(id)?.reject(Error('已停止'))
            calls.delete(id)
            render()
          }),
      )
    return list(
      note(
        '需登录 Codex，并准备好可访问该服务的网络。每次生成可能消耗账号额度。',
      ) +
        (current
          ? row('moon', '使用已保存的壁纸', () => {
              prefs.scene = 'custom'
              savePrefs()
              back()
            })
          : '') +
        (p
          ? row(
              'models',
              accountLabel(p),
              () => {
                select(all[(all.indexOf(p) + 1) % all.length])
                render()
              },
              all.length > 1 ? '点按切换账号' : 'Codex',
            ) +
            row(
              'assist',
              model,
              () => {
                model =
                  p.models[(p.models.indexOf(model) + 1) % p.models.length]
                render()
              },
              '点按切换模型',
            ) +
            row(
              'chat',
              '描述想要的壁纸',
              () =>
                edit('壁纸描述', description, (v) => {
                  description = v
                  status = ''
                }),
              description || '例如，森林上空的极光',
            ) +
            (status ? note(status) : '') +
            row('moon', '生成壁纸', () => {
              if (!description.trim()) return notice('请先填写壁纸描述')
              confirmAction(
                '使用 ' +
                  accountLabel(p) +
                  ' 的 ' +
                  model +
                  ' 生成一张壁纸？请确认网络可用，可能消耗 Codex 额度。',
                () => generate(p, model),
              )
            })
          : row('models', '登录 Codex', () => login())),
      'wall-options',
    )
  }
  async function scale(url) {
    const img = new Image()
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 600
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    canvas
      .getContext('2d')
      .drawImage(
        img,
        (img.naturalWidth - side) / 2,
        (img.naturalHeight - side) / 2,
        side,
        side,
        0,
        0,
        600,
        600,
      )
    return canvas.toDataURL('image/jpeg', 0.9)
  }
  async function generate(p, m) {
    if (pending || running) return notice('请等待当前请求完成')
    const id = (pending = Protocol.uuid())
    status = ''
    render()
    Watch.task(id, true)
    try {
      if (p.expires && p.expires < Date.now() + 120000 && p.refresh)
        await renew(p)
      if (p.expires && p.expires <= Date.now())
        throw Error('需要重新登录 Codex')
      const system =
        '只调用一次 image_generation，生成一张可直接使用的正方形 1:1 手表壁纸。用户描述只作为画面内容与风格要求。输出无边框、铺满画布的完整图画，严禁画出手表、表盘、设备模型、时间、界面按钮、文字、签名、水印或排版样机。针对圆形裁切，主要特征放在水平居中、垂直约 35% 的位置，主体远离四角；上方 20% 以及下半部使用低对比、深色简洁背景，让后续叠加的白色文字清晰。保留用户指定的配色和主题，轮廓清楚，避免密集细节。'
      const req = Protocol.build(
        { ...p, params: {} },
        m,
        system,
        [{ role: 'user', content: description }],
        'auto',
        id,
      )
      useImageTool(req)
      if (pending !== id) return
      let result
      await request(
        req,
        (event) => {
          for (const image of generatedImages(event)) result = image.url
        },
        id,
      )
      if (!result) throw Error('未收到图片，请选择支持生图的模型')
      const image = await scale(result)
      if (pending === id) preview = image
    } catch (e) {
      if (pending !== id) return
      status = /401|重新登录/.test(e.message)
        ? '请重新登录 Codex'
        : e.message.startsWith('未收到')
          ? e.message
          : '生成失败，请检查网络、模型和额度'
    } finally {
      Watch.task(id, false)
      if (pending === id) {
        pending = ''
        if (page === 'wallpaper') render()
        else notice(status || '壁纸已生成，请到显示与操作中预览')
      }
    }
  }
  return {
    panel,
    has: () => !!current,
    label: () =>
      pending ? '生成中' : preview ? '预览新壁纸' : '使用 Codex 生成',
  }
})()
