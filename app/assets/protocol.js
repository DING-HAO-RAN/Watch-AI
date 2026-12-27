const Protocol = (() => {
  const adapters = new Map()
  function register(kind, preset, adapter) {
    if (
      presets[kind] ||
      typeof adapter.build !== 'function' ||
      typeof adapter.parse !== 'function'
    )
      throw Error('无效的模型适配器')
    presets[kind] = preset
    adapters.set(kind, adapter)
  }
  const presets = {
    deep: [
      'DeepSeek',
      'https://api.deepseek.com',
      'deepseek-flash,deepseek-v4-pro',
    ],
    chat: ['OpenAI 兼容', 'https://api.openai.com/v1', 'gpt-4.1'],
    responses: ['Responses', 'https://api.openai.com/v1', 'gpt-5'],
    claude: ['Anthropic', 'https://api.anthropic.com/v1', 'claude-sonnet-4-5'],
    gemini: [
      'Gemini',
      'https://generativelanguage.googleapis.com/v1beta',
      'gemini-2.5-flash',
    ],
    ollama: ['Ollama', '', 'qwen3'],
    codex: ['Codex', 'https://chatgpt.com/backend-api/codex', 'gpt-5-codex'],
    work: ['WorkBuddy', 'https://copilot.tencent.com/v2', 'auto'],
    custom: ['自定义 HTTP', '', ''],
  }
  const levels = {
    auto: '自动',
    none: '关闭',
    low: '低',
    medium: '中',
    high: '高',
    xhigh: '极高',
    max: '极高',
  }
  function options(p, model) {
    if (adapters.get(p.kind)?.options)
      return adapters.get(p.kind).options(p, model)
    if (p.efforts)
      return [
        'auto',
        ...p.efforts.split(',').filter((v) => levels[v] && v !== 'auto'),
      ]
    switch (p.kind) {
      case 'deep':
        return /v4|deepseek-flash/i.test(model)
          ? ['auto', 'none', 'low', 'high', 'max']
          : ['auto', 'none', 'high']
      case 'claude':
        return ['auto', 'none', 'low', 'medium', 'high']
      case 'gemini':
        return /2\.5-pro/i.test(model)
          ? ['auto', 'low', 'medium', 'high']
          : ['auto', 'none', 'low', 'medium', 'high']
      case 'ollama':
        return ['auto', 'none', 'high']
      case 'codex':
        return ['auto', 'low', 'medium', 'high', 'xhigh']
      default:
        return /^(gpt-4|gpt-3)/i.test(model)
          ? ['auto']
          : ['auto', 'none', 'low', 'medium', 'high', 'xhigh']
    }
  }
  function headers(p) {
    let h = { 'Content-Type': 'application/json' }
    if (p.key) {
      if (p.kind === 'claude') h['x-api-key'] = p.key
      else if (p.kind === 'gemini') h['x-goog-api-key'] = p.key
      else h.Authorization = 'Bearer ' + p.key
    }
    if (p.kind === 'claude') h['anthropic-version'] = '2023-06-01'
    if (p.kind === 'codex' && p.account) h['ChatGPT-Account-Id'] = p.account
    return Object.assign(h, p.headers || {})
  }
  function uuid() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (k) =>
      (
        (((Math.random() * 16) | 0) & (k === 'y' ? 3 : 15)) |
        (k === 'y' ? 8 : 0)
      ).toString(16),
    )
  }
  function build(p, model, sys, history, effort, session) {
    if (adapters.has(p.kind))
      return adapters.get(p.kind).build(p, model, sys, history, effort, session)
    let kind = p.kind,
      url = p.base.replace(/\/+$/, ''),
      h = headers(p),
      stream = p.stream !== false
    let think = effort !== 'auto',
      enabled = effort !== 'none',
      budget = {
        none: 0,
        low: 1024,
        medium: 4096,
        high: 8192,
        xhigh: 16384,
        max: 16384,
      }[effort]
    let body = { model, stream },
      text = (m) => m.content,
      files = (m) => m.files || []
    function content(m, mode) {
      if (!files(m).length && mode === 'chat') return text(m)
      const parts = [
        {
          type:
            mode === 'responses'
              ? m.role === 'user'
                ? 'input_text'
                : 'output_text'
              : 'text',
          text: text(m),
        },
      ]
      for (const file of files(m)) {
        let [prefix, data] = file.split(','),
          pdf = prefix.includes('pdf'),
          mime = prefix.slice(5, -7)
        if (mode === 'claude')
          parts.push({
            type: pdf ? 'document' : 'image',
            source: { type: 'base64', media_type: mime, data },
          })
        else if (mode === 'responses')
          parts.push(
            pdf
              ? { type: 'input_file', filename: 'file.pdf', file_data: file }
              : { type: 'input_image', image_url: file },
          )
        else if (pdf) throw Error('PDF 请选择 Responses、Claude 或 Gemini')
        else parts.push({ type: 'image_url', image_url: { url: file } })
      }
      return parts
    }
    if (kind === 'gemini') {
      url +=
        '/models/' +
        encodeURIComponent(model) +
        (stream ? ':streamGenerateContent?alt=sse' : ':generateContent')
      body = {
        contents: history.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [
            { text: text(m) },
            ...files(m).map((f) => ({
              inlineData: {
                mimeType: f.slice(5, f.indexOf(';')),
                data: f.split(',')[1],
              },
            })),
          ],
        })),
      }
      if (sys) body.systemInstruction = { parts: [{ text: sys }] }
      if (think)
        body.generationConfig = {
          thinkingConfig: /gemini-3/.test(model)
            ? { thinkingLevel: enabled ? effort.toUpperCase() : 'MINIMAL' }
            : { thinkingBudget: budget },
        }
    } else if (kind === 'claude') {
      url += '/messages'
      body.system = sys
      body.max_tokens = Math.max(4096, (budget || 0) + 2048)
      body.messages = history.map((m) => ({
        role: m.role,
        content: content(m, 'claude'),
      }))
      if (think)
        body.thinking = enabled
          ? { type: 'enabled', budget_tokens: budget }
          : { type: 'disabled' }
    } else if (kind === 'responses' || kind === 'codex') {
      url += '/responses'
      body.instructions = sys
      body.store = false
      body.input = history.map((m) => ({
        role: m.role,
        content: content(m, 'responses'),
      }))
      if (think) body.reasoning = { effort }
      if (kind === 'codex') {
        body.stream = true
        h.Accept = 'text/event-stream'
        h.originator = 'codex_cli_rs'
      }
    } else {
      if (kind !== 'custom')
        url += kind === 'ollama' ? '/api/chat' : '/chat/completions'
      body.messages = [
        ...(sys ? [{ role: 'system', content: sys }] : []),
        ...history.map((m) =>
          kind === 'ollama'
            ? {
                role: m.role,
                content: text(m),
                images: files(m).map((f) => f.split(',')[1]),
              }
            : { role: m.role, content: content(m, 'chat') },
        ),
      ]
      if (stream && kind !== 'ollama')
        body.stream_options = { include_usage: true }
      if (kind === 'deep') {
        if (think) {
          body.thinking = { type: enabled ? 'enabled' : 'disabled' }
          if (enabled && /v4|deepseek-flash/i.test(model))
            body.reasoning_effort = effort
        }
      } else if (kind === 'ollama') {
        if (think) body.think = enabled
      } else if (think) body.reasoning_effort = effort
      if (kind === 'work') {
        Object.assign(h, {
          'X-Requested-With': 'XMLHttpRequest',
          'X-CodeBuddy-Request': '1',
          'X-Conversation-ID': session,
          'X-Conversation-Request-ID': uuid(),
          'X-Conversation-Message-ID': uuid(),
          ...(p.uid ? { 'X-User-Id': p.uid } : { 'X-No-User-Id': '1' }),
          ...(p.enterpriseId
            ? { 'X-Enterprise-Id': p.enterpriseId }
            : { 'X-No-Enterprise-Id': '1' }),
          ...(p.domain
            ? { 'X-Domain': p.domain }
            : { 'X-No-Department-Info': '1' }),
        })
      }
    }
    return {
      url,
      headers: h,
      body: JSON.stringify(Object.assign(body, p.params)),
      timeout: p.timeout || 120,
      approvedHttp: kind === 'custom' ? p.approvedHttp : undefined,
      ndjson: kind === 'ollama',
    }
  }
  function parse(data, state, kind) {
    if (adapters.has(kind)) return adapters.get(kind).parse(data, state)
    if (
      data.error ||
      data.type === 'response.failed' ||
      (data.code && data.code !== 0)
    )
      throw Error(
        data.error?.message ||
          data.response?.error?.message ||
          data.message ||
          data.msg ||
          '服务返回错误',
      )
    let d = data.data?.choices ? data.data : data,
      part = d.choices?.[0],
      delta = part?.delta || part?.message || d.delta || d.message
    if (d.type === 'response.output_text.delta') state.text += d.delta
    else if (d.type === 'response.reasoning_summary_text.delta')
      state.think += d.delta
    else if (d.candidates) {
      for (const item of d.candidates[0]?.content?.parts || [])
        state[item.thought ? 'think' : 'text'] += item.text || ''
    } else if (Array.isArray(d.content)) {
      for (const item of d.content) {
        state.text += item.text || ''
        state.think += item.thinking || ''
      }
    } else if (delta && typeof delta === 'object') {
      state.text += delta.content || delta.text || ''
      state.think +=
        delta.reasoning_content || delta.reasoning || delta.thinking || ''
    }
    if (!state.text && (d.output || d.response?.output))
      state.text = (d.output || d.response.output)
        .flatMap((i) => i.content || [])
        .map((x) => x.text || '')
        .join('')
    for (const u of [
      data.usage,
      data.data?.usage,
      data.data?.response?.usage,
      d.usageMetadata,
      d.response?.usage,
      d.message?.usage,
      d.done && d.eval_count != null
        ? { input_tokens: d.prompt_eval_count, output_tokens: d.eval_count }
        : null,
    ]) {
      if (!u) continue
      for (const [k, v] of Object.entries(u)) {
        if (v == null) continue
        if (k.endsWith('_details') && typeof v === 'object') {
          state.raw[k] = {
            ...state.raw[k],
            ...Object.fromEntries(
              Object.entries(v).filter(([, n]) => n != null),
            ),
          }
        } else state.raw[k] = v
      }
    }
  }
  function usage(u, kind) {
    const count = (v) =>
      typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v
    u = Object.fromEntries(Object.entries(u).map(([k, v]) => [k, count(v)]))
    let hit =
      u.prompt_tokens_details?.cached_tokens ??
      u.prompt_cache_hit_tokens ??
      u.cache_read_tokens ??
      u.input_tokens_details?.cached_tokens ??
      u.cache_read_input_tokens ??
      u.cachedContentTokenCount ??
      null
    let input = u.prompt_tokens ?? u.input_tokens ?? u.promptTokenCount ?? null
    let out =
      u.completion_tokens ?? u.output_tokens ?? u.candidatesTokenCount ?? null
    let reason =
      u.completion_tokens_details?.reasoning_tokens ??
      u.output_tokens_details?.reasoning_tokens ??
      u.thoughtsTokenCount ??
      null
    hit = count(hit)
    reason = count(reason)
    if (input == null && hit != null && u.prompt_cache_miss_tokens != null)
      input = hit + u.prompt_cache_miss_tokens
    if (kind === 'claude' && input != null)
      input += (hit || 0) + (u.cache_creation_input_tokens || 0)
    if (kind === 'gemini' && out != null) out += reason || 0
    let miss =
      u.prompt_cache_miss_tokens ??
      (input != null && hit != null ? Math.max(0, input - hit) : null)
    return {
      ...(kind === 'work'
        ? {
            credit: /^\d+(?:\.\d+)?$/.test(String(u.credit))
              ? Number(u.credit)
              : null,
          }
        : {}),
      input,
      hit,
      miss,
      out,
      reason,
      total:
        u.total_tokens ??
        u.totalTokenCount ??
        (input != null && out != null ? input + out : null),
    }
  }
  return {
    register,
    presets,
    levels,
    options,
    headers,
    uuid,
    build,
    parse,
    usage,
  }
})()
if (typeof module !== 'undefined') module.exports = Protocol
