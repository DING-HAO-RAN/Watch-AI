// Run after installing the signed update, before opening Watch AI.
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os')
const { spawnSync } = require('node:child_process')
const yaml = require('js-yaml')
const root = path.join(os.homedir(), '.dsh')
const read = (file) => fs.readFileSync(file, 'utf8')
function files(dir) {
  return fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((n) => n.endsWith('.json'))
        .map((n) => JSON.parse(read(path.join(dir, n))))
    : []
}
function collect(cnOnly) {
  const accounts = []
  if (!cnOnly) {
    const vault = yaml.load(read(path.join(root, '.credentials.yaml')))
    const data = Object.values(vault).find(
      (x) => x?.['codex-subscription/accounts'],
    )?.['codex-subscription/accounts'].payload
    const catalog = files(
      path.join(root, 'state', 'codex-subscription', 'model-catalog'),
    ).sort((a, b) => b.savedAt - a.savedAt)[0]
    const models =
      catalog?.rawCatalog?.models
        ?.filter((m) => m.visibility === 'list')
        .map((m) => m.slug) || []
    for (const entry of data?.accounts || []) {
      const c = entry.credential
      if (!c.access || !(c.expires > Date.now())) continue
      accounts.push({
        id: 'dsh-codex-' + entry.id,
        kind: 'codex',
        name: 'Codex ' + (accounts.length + 1),
        account: c.accountId,
        username: c.email || entry.email,
        key: c.access,
        expires: c.expires,
        base: 'https://chatgpt.com/backend-api/codex',
        models: models.length ? models : ['gpt-5-codex'],
      })
    }
  }
  for (const region of cnOnly ? ['cn'] : ['cn', 'global']) {
    let n = 0
    for (const doc of files(path.join(root, 'workbuddy-vault', region))) {
      const a = doc.auth
      if (!a?.accessToken || !doc.accountId || !doc.account?.uid) continue
      const expires = Number(a.expiresAt) * (a.expiresAt < 1e11 ? 1000 : 1)
      if (!(expires > Date.now())) continue
      const base =
        region === 'cn'
          ? 'https://copilot.tencent.com/v2'
          : /codebuddy\.ai$/.test(a.domain)
            ? 'https://www.codebuddy.ai/v2'
            : 'https://www.workbuddy.ai/v2'
      accounts.push({
        id: 'dsh-work-' + region + '-' + doc.accountId,
        name: 'WorkBuddy ' + (region === 'cn' ? '国内' : '国际') + ' ' + ++n,
        kind: 'work',
        key: a.accessToken,
        expires,
        base,
        models:
          region === 'cn'
            ? [
                'deepseek-v4.1-flash',
                'hy3',
                'auto',
                'hy4.1-flash',
                'kimi-k3.2-flash',
              ]
            : ['auto', 'deepseek-v4.1-flash', 'hy4.1-flash', 'kimi-k3.2-flash'],
        domain: a.domain,
        uid: String(doc.account.uid),
        username: doc.account.nickname,
        enterpriseId: doc.account.enterpriseId,
      })
    }
  }
  return accounts
}
function main() {
  const serial = process.argv[2]
  if (!serial) throw Error()
  function adb(args, input) {
    const res = spawnSync('adb', ['-s', serial, ...args], {
      input,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 15000,
    })
    if (
      res.status !== 0 ||
      res.stderr?.trim() ||
      /Exception|Error/.test(res.stdout)
    )
      throw Error()
    return res.stdout.trim()
  }
  if (adb(['shell', 'getprop', 'ro.product.model']) !== 'OWW261') throw Error()
  const cnOnly = process.argv.includes('--work-cn')
  const accounts = collect(cnOnly)
  if (cnOnly && new Set(accounts.map((a) => a.uid)).size !== accounts.length)
    throw Error()
  if (!accounts.length) throw Error()
  if (cnOnly) accounts[0].syncRegion = 'cn'
  console.log('Selected:', accounts.map((a) => a.name).join(', '))
  const uri = 'content://dev.wrist.ai.import/accounts'
  adb(
    ['exec-in', 'content', 'write', '--uri', uri],
    Buffer.from(JSON.stringify(accounts)),
  )
  for (let i = 0; i < 15; i++) {
    let result = adb([
      'shell',
      'content',
      'call',
      '--uri',
      uri,
      '--method',
      'status',
    ])
    if (result.includes('imported-')) {
      console.log(result.match(/imported-\d+/)[0])
      return
    }
    if (result.includes('failed')) break
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250)
  }
  throw Error()
}
try {
  main()
} catch {
  console.error(
    'Import not confirmed. Check the selected device, app version and DSH account store.',
  )
  process.exitCode = 1
}
