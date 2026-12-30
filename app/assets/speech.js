const Speech = (() => {
  let session, timer, playback, player, utterance
  const services = () =>
    providers.filter((x) => ['chat', 'responses'].includes(x.kind) || x.voice)
  const service = () =>
    prefs.stt
      ? services().find((x) => x.id === prefs.stt)
      : services().find((x) => x.voice) || services()[0]
  function cancelRequest(id) {
    if (!id || !calls.has(id)) return
    Watch.cancel(id)
    calls.get(id)?.reject(Error('已取消'))
    calls.delete(id)
  }
  function begin() {
    if (!service()) {
      go('speech')
      notice('请先配置语音转写服务')
      return
    }
    if (session) return
    stop()
    session = { t: thread, stage: '等待麦克风' }
    go('voice')
    Watch.record(true)
  }
  function cancel() {
    clearInterval(timer)
    const old = session
    session = null
    if (!old) return
    if (!old.audio) Watch.discardRecording()
    cancelRequest(old.id)
  }
  function event(key, data) {
    if (key === 'spoken') {
      if (data === utterance && playback) advance()
      return true
    }
    if (key === 'speechError') {
      if (data === utterance) {
        stop()
        notice('系统朗读不可用，请检查语音引擎')
      }
      return true
    }
    if (!['recording', 'audio', 'micError', 'micGranted'].includes(key))
      return false
    if (!session) return true
    if (key === 'micGranted') {
      Watch.record(true)
      return true
    }
    if (key === 'micError') {
      back()
      notice(data)
      return true
    }
    if (key === 'recording') {
      session.start = Date.now()
      render()
      timer = setInterval(() => {
        const el = $('#elapsed')
        if (el && session)
          el.textContent =
            Math.floor((Date.now() - session.start) / 1000) + ' / 120 秒'
      }, 500)
    } else {
      clearInterval(timer)
      session.audio = data
      transcribe()
    }
    return true
  }
  async function transcribe() {
    const current = session,
      p = service()
    current.error = ''
    current.id = Protocol.uuid()
    render()
    Watch.task(current.id, true)
    try {
      const r = await request(
        {
          url: p.base.replace(/\/$/, '') + '/audio/transcriptions',
          headers: Protocol.headers(p),
          body: prefs.sttModel || p.voice || 'whisper-1',
          audio: current.audio,
        },
        null,
        current.id,
      )
      if (current !== session || thread !== current.t) return
      if (!r?.text?.trim()) throw Error('没有识别出文字')
      thread.draft += r.text.trim()
      save()
      session = null
      tab('input')
    } catch (e) {
      if (current === session) {
        current.error = e.message
        render()
      }
    } finally {
      Watch.task(current.id, false)
    }
  }
  function recorder() {
    const s = session
    if (!s) return ''
    return list(
      (s.audio
        ? s.error
          ? note(s.error) + row('mic', '重试转写', transcribe)
          : note('正在转写…')
        : s.start
          ? '<div id="elapsed" class="note">0 / 120 秒</div>' +
            row(
              'check',
              '完成并转写',
              () => Watch.record(false),
              '可编辑后发送',
            )
          : note(s.stage)) + row('back', '取消', back),
    )
  }
  function parts(text) {
    return (
      text
        .replace(/```[\s\S]*?(?:```|$)/g, ' ')
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/https?:\/\/\S+|[*#_`>|~]/g, ' ')
        .match(/[^。！？!?；\n]{1,180}[。！？!?；\n]?/gu)
        ?.map((x) => x.trim())
        .filter(Boolean) || []
    )
  }
  function interrupt() {
    const id = utterance
    utterance = null
    if (player) {
      player.pause()
      player.removeAttribute('src')
      player = null
    }
    if (id) {
      Watch.task('speech', false)
      cancelRequest(id)
      Watch.stopSpeaking()
    }
  }
  function repaint() {
    if (['listen', 'message', 'speech'].includes(page)) render()
  }
  function stop() {
    interrupt()
    playback = null
    repaint()
  }
  function advance() {
    if (++playback.index >= playback.chunks.length) return stop()
    play()
  }
  async function play() {
    const current = playback
    const id = (utterance = Protocol.uuid()),
      text = current.chunks[current.index]
    if (current.paused || !current.index) Watch.task('speech', true)
    current.paused = false
    repaint()
    try {
      if (!prefs.tts) return Watch.speak(text, prefs.speed || 1, id)
      const p = providers.find((x) => x.id === prefs.tts)
      if (!p) throw Error('请重新选择朗读服务')
      const r = await request(
        {
          url: p.base.replace(/\/$/, '') + '/audio/speech',
          headers: Protocol.headers(p),
          speech: true,
          body: JSON.stringify({
            model: prefs.ttsModel || 'tts-1',
            voice: prefs.voiceName || 'alloy',
            input: text,
            speed: prefs.speed || 1,
            response_format: 'mp3',
          }),
        },
        null,
        id,
      )
      if (id !== utterance) return
      if (!r?.audio) throw Error('未返回语音')
      player = new Audio('data:audio/mpeg;base64,' + r.audio)
      player.onended = () => {
        if (id === utterance) advance()
      }
      player.onerror = () => {
        if (id === utterance) {
          stop()
          notice('无法播放语音')
        }
      }
      await player.play()
    } catch (e) {
      if (id === utterance) {
        stop()
        fail(e)
      }
    }
  }
  function readText(text, show = true) {
    const chunks = parts(text)
    if (!chunks.length) return notice('没有可朗读的正文')
    stop()
    playback = { chunks, index: 0 }
    if (show) go('listen')
    play()
  }
  function controls() {
    const p = playback
    if (!p) return list(note('朗读已结束') + row('back', '返回', back))
    return list(
      note('第 ' + (p.index + 1) + ' / ' + p.chunks.length + ' 段') +
        row('mic', p.paused ? '继续朗读' : '暂停朗读', () => {
          if (p.paused) return play()
          interrupt()
          p.paused = true
          render()
        }) +
        row('back', '停止朗读', () => {
          stop()
          back()
        }) +
        note(p.chunks[p.index]),
    )
  }
  function settings() {
    const choices = (key, label, fallback, options) =>
      row(
        'models',
        label,
        () => {
          const ids = ['', ...options.map((x) => x.id)]
          prefs[key] = ids[(ids.indexOf(prefs[key] || '') + 1) % ids.length]
          savePrefs()
          render()
        },
        prefs[key]
          ? options.find((x) => x.id === prefs[key])?.name || '请重新选择'
          : fallback,
      )
    const setting = (k, title, value) =>
      row(
        'assist',
        title,
        () =>
          edit(title, prefs[k] || '', (v) => {
            prefs[k] = v
            savePrefs()
          }),
        prefs[k] || value,
      )
    return list(
      choices(
        'stt',
        '转写服务',
        service() ? '自动 · ' + service().name : '请添加兼容服务商',
        services(),
      ) +
        setting('sttModel', '转写模型', service()?.voice || 'whisper-1') +
        choices(
          'tts',
          '朗读服务',
          '系统朗读',
          providers.filter((x) => ['chat', 'responses'].includes(x.kind)),
        ) +
        (prefs.tts
          ? setting('ttsModel', '朗读模型', 'tts-1') +
            setting('voiceName', '音色', 'alloy')
          : '') +
        row(
          'mic',
          '语速',
          () => {
            const speeds = [0.75, 1, 1.25, 1.5, 2]
            prefs.speed =
              speeds[(speeds.indexOf(prefs.speed || 1) + 1) % speeds.length]
            savePrefs()
            render()
          },
          (prefs.speed || 1) + '×',
        ) +
        row(
          'mic',
          '自动朗读回答',
          () => {
            prefs.autoRead = !prefs.autoRead
            savePrefs()
            render()
          },
          prefs.autoRead ? '已开启' : '已关闭',
          prefs.autoRead,
        ) +
        row('mic', '试听', () =>
          readText('你好，这是手表的朗读效果。可以调整语速。'),
        ) +
        route('providers', '管理服务商', 'models'),
    )
  }
  return {
    begin,
    event,
    cancel,
    recorder,
    readText,
    controls,
    settings,
    stop,
    active: () => !!playback,
    auto: (t, m) => {
      if (prefs.autoRead && t === thread && !session && !m.error && m.content)
        readText(m.content, false)
    },
  }
})()
