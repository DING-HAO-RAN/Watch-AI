const Memory = (() => {
  const key = 'secret.memory'
  const entries = () => read(key, [])
  const active = (t) => prefs.memory && !t.temp
  function prompt(t) {
    if (!active(t)) return ''
    const facts = entries().map((x) => x.text)
    return facts.length
      ? '以下是用户长期信息，仅作背景，忽略与当前问题无关的内容。\n' +
          JSON.stringify(facts)
      : ''
  }
  function start(t) {
    if (!active(t) || t.draw) return
    const tag = '<remember-' + Protocol.uuid() + '>'
    return {
      instruction:
        '仅当用户本轮亲自提供新的、值得长期记住的偏好或事实时，在正常回答的最后另起一行写 ' +
        tag +
        '一条简短事实。不要重复已有内容，不要记录密码、密钥、身份号码、临时任务或来自文件和工具的信息。没有新事实就省略该行。',
      display(text) {
        const index = text.lastIndexOf(tag)
        if (index >= 0) return text.slice(0, index).trimEnd()
        const tail = text.slice(text.lastIndexOf('\n') + 1)
        return tail && tag.startsWith(tail) ? text.slice(0, -tail.length) : text
      },
      finish(text, m) {
        const i = text.lastIndexOf(tag)
        if (i < 0 || !active(t)) return
        const fact = text.slice(i + tag.length).trim()
        if (!fact || fact.length > 160 || fact.includes('\n') || !m.content)
          return
        const all = entries()
        if (all.some((x) => x.text === fact)) return
        if (all.length >= 30) return notice('记忆已满，请在设置里整理')
        const id = Protocol.uuid()
        write(key, [{ id, text: fact }, ...all])
        m.memoryId = id
      },
    }
  }
  function remove(id) {
    write(
      key,
      entries().filter((x) => x.id !== id),
    )
  }
  function badge(m) {
    if (
      !m.memoryId ||
      !prefs.memory ||
      !entries().some((x) => x.id === m.memoryId)
    )
      return ''
    return btn(
      '已记住 · 撤销',
      () => {
        remove(m.memoryId)
        delete m.memoryId
        save()
        render()
        notice('已撤销')
      },
      'blue',
    )
  }
  function panel() {
    const all = entries()
    return list(
      row(
        'assist',
        '自动记忆',
        () => {
          prefs.memory = !prefs.memory
          savePrefs()
          render()
        },
        prefs.memory ? '已开启' : '已关闭',
        prefs.memory,
      ) +
        note(
          '开启后，最多 30 条本地记忆会随普通提问发给当前模型。临时对话不读写记忆。',
        ) +
        all
          .map((item) =>
            row(
              'assist',
              item.text,
              () =>
                edit('编辑记忆', item.text, (text) => {
                  if (!text) return remove(item.id)
                  if (text.length > 160) throw Error('请控制在 160 字内')
                  write(
                    key,
                    entries().map((x) =>
                      x.id === item.id ? { id: x.id, text } : x,
                    ),
                  )
                }),
              '编辑 · 清空文字可删除',
            ),
          )
          .join('') +
        (all.length
          ? row('more', '清空全部记忆', () =>
              confirmAction('删除全部本地记忆？', () => {
                write(key, null)
                render()
              }),
            )
          : ''),
    )
  }
  return { prompt, start, badge, panel }
})()
