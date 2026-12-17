import { aiConfig, apply, catalog, initial, IntentError, provider, scan } from './desk.mjs'
// The hosting layer exposes this Worker only. Public requests may load the sign-in screen and two illustrations.
const enc = new TextEncoder(),
  age = 7 * 24 * 3600,
  cookieName = '__Host-mengmei'
const media = {
  svg: 'image/svg+xml',
  jpg: 'image/jpeg',
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  json: 'application/json',
  LICENSE: 'text/plain',
}
const hex = (bytes) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
const bytes = (txt) => new Uint8Array(txt.match(/../g).map((s) => parseInt(s, 16)))
const common = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  Vary: 'Cookie',
}
function reply(data, status = 200, more = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...common, 'Content-Type': 'application/json; charset=utf-8', ...more },
  })
}
function serve({ ASSETS, LOGIN }, path, head = false, login = false) {
  const ext = path.split('.').pop()
  const payload = head ? null : login ? LOGIN : ASSETS[path]
  const headers = { ...common, 'Content-Type': media[ext] + (ext === 'jpg' ? '' : '; charset=utf-8') }
  if (ext === 'html') {
    headers['Content-Security-Policy'] =
      "default-src 'self'; script-src 'self'" +
      (login ? " 'unsafe-inline'" : '') +
      "; style-src 'self' 'unsafe-inline'; connect-src 'self' https://routing.openstreetmap.de; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'"
  }
  return new Response(payload, { headers })
}
function authCookie(req, value, maxAge) {
  const local =
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(req.url) && req.url.startsWith('http:')
  return (
    (local ? 'preview_mengmei' : cookieName) +
    '=' +
    value +
    '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' +
    maxAge +
    (local ? '' : '; Secure')
  )
}
function originOK(req) {
  const origin = req.headers.get('Origin')
  return (
    (!origin || origin === new URL(req.url).origin) &&
    !['cross-site', 'same-site'].includes(req.headers.get('Sec-Fetch-Site'))
  )
}
async function dispatch(req, env) {
  const url = new URL(req.url),
    path = url.pathname === '/' ? '/index.html' : url.pathname
  const head = req.method === 'HEAD',
    get = req.method === 'GET' || head
  if (get && (path === '/mine.svg' || path === '/brand.svg')) return serve(env, path, head)
  if (
    !get &&
    (req.method !== 'POST' ||
      !['/api/login', '/api/logout', '/api/desk', '/api/intent', '/api/route'].includes(path))
  )
    return reply({ error: '不支持该请求' }, 405)
  if (
    !get &&
    (!originOK(req) ||
      req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
  )
    return reply({ error: '请从登录页重新提交' }, 403)
  if (!env.DB || !env.ENTRY_SECRET || !/^[a-f0-9]{64}$/.test(env.ENTRY_CHECK || ''))
    return reply({ error: '登录服务未就绪' }, 503)
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(env.ENTRY_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
  const mac = async (text) => hex(await crypto.subtle.sign('HMAC', key, enc.encode(text)))
  const now = Math.floor(Date.now() / 1000)
  const db = (sql, ...args) => env.DB.prepare(sql).bind(...args)
  const name = authCookie(req, '', 0).split('=')[0]
  const token = (req.headers.get('Cookie') || '')
    .split(';')
    .map((k) => k.trim())
    .find((k) => k.startsWith(name + '='))
    ?.slice(name.length + 1)
  const digest =
    token && /^[a-f0-9]{64}$/.test(token) ? await mac('entry:' + env.ENTRY_CHECK + ':' + token) : null
  if (!get && path === '/api/logout') {
    if (digest) await db('DELETE FROM entry_sessions WHERE digest=?', digest).run()
    return reply({ ok: true }, 200, { 'Set-Cookie': authCookie(req, '', 0) })
  }
  if (!get && path === '/api/login') {
    if (+req.headers.get('Content-Length') > 256) return reply({ error: '请输入 12 位登录码' }, 400)
    const raw = await req.text()
    if (raw.length > 256) return reply({ error: '请输入 12 位登录码' }, 400)
    let code, role, agreed
    try {
      ;({ code, role, agreed } = JSON.parse(raw))
    } catch {}
    if (typeof code !== 'string' || !/^\d{12}$/.test((code = code.replace(/[\s-]/g, ''))))
      return reply({ error: '请输入 12 位登录码' }, 400)
    if (agreed !== true || !['reader', 'trader'].includes(role))
      return reply({ error: '请选择身份并阅读演示协议及隐私说明' }, 400)
    const win = Math.floor(now / 600),
      exp = (win + 1) * 600
    const bucket = await mac('attempt:' + win + ':' + (req.headers.get('CF-Connecting-IP') || 'shared'))
    const row = await db(
      'INSERT INTO entry_attempts(bucket,hits,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits',
      bucket,
      exp,
    ).first()
    if (row.hits > 10)
      return reply({ error: '尝试次数过多，请在 ' + Math.ceil((exp - now) / 60) + ' 分钟后重试' }, 429, {
        'Retry-After': String(exp - now),
      })
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      bytes(env.ENTRY_CHECK),
      enc.encode('gate:' + code),
    )
    if (!valid) return reply({ error: '登录码不正确，请核对后重试' }, 401)
    const next = hex(crypto.getRandomValues(new Uint8Array(32)))
    const nextHash = await mac('entry:' + env.ENTRY_CHECK + ':' + next)
    await env.DB.batch([
      db('DELETE FROM entry_attempts WHERE expires<=? OR bucket=?', now, bucket),
      db('DELETE FROM entry_sessions WHERE expires<=? OR digest=?', now, digest || ''),
      db(
        'INSERT INTO entry_sessions(digest,expires,desk,demo_day) VALUES(?,?,?,?)',
        nextHash,
        now + age,
        JSON.stringify(initial(role)),
        new Date(Date.now() + 28800000).toISOString().slice(0, 10),
      ),
    ])
    return reply({ ok: true }, 200, { 'Set-Cookie': authCookie(req, next, age) })
  }
  const valid =
    digest &&
    (await db('SELECT 1 AS ok FROM entry_sessions WHERE digest=? AND expires>?', digest, now).first())
  if (!valid) {
    if (path === '/index.html') return serve(env, path, head, true)
    return reply({ error: '请先输入本地体验码' }, 401)
  }
  if (path === '/api/session') return reply({ ok: true })
  if (['/api/desk', '/market.json', '/api/intent', '/api/route'].includes(path)) {
    let body = {}
    if (!get) {
      const raw = await req.text()
      if (raw.length > 1400) return reply({ error: '内容过长' }, 413)
      try {
        body = JSON.parse(raw)
      } catch {
        return reply({ error: '格式错误' }, 400)
      }
      if (!body || typeof body !== 'object') return reply({ error: '请求无效' }, 400)
    }
    if (path === '/api/intent' || path === '/api/route') {
      if (get) return reply({ error: '请提交条件' }, 405)
      const bucket = await mac('provider:' + digest + ':' + Math.floor(now / 60))
      const hits = await db(
        'INSERT INTO entry_attempts(bucket,hits,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits',
        bucket,
        now + 60,
      ).first()
      if (hits.hits > 12) return reply({ error: '请求频繁，请稍后再试' }, 429)
      try {
        const stats = {}
        const data = await provider(env, { ...body, action: path.slice(5) }, fetch, stats)
        return reply(path === '/api/intent' ? { ...data, stats } : data)
      } catch (e) {
        if (e instanceof IntentError) return reply({ error: e.message }, 422)
        return reply(
          {
            error:
              path === '/api/intent'
                ? '暂未解析，请使用本地识别或手动填写'
                : '无法取得唯一路线，请细化地址或手填里程',
          },
          422,
        )
      }
    }
    const current = await db(
      'SELECT desk,revision,demo_day,expires FROM entry_sessions WHERE digest=? AND expires>?',
      digest,
      now,
    ).first()
    if (!current) return reply({ error: '登录已过期' }, 401)
    const data = catalog(JSON.parse(env.ASSETS['/market.json']), current.demo_day)
    if(!data.official&&!data.practice){
      data.practice={snapshot:data.snapshot,rows:data.rows}
      data.rows=[]
    }
    if (path === '/market.json') return reply(data)
    const state = JSON.parse(current.desk)
    if (!get) {
      if (body.version !== current.revision) return reply({ error: '当前记录已更新，请刷新后重试' }, 409)
      try {
        apply(state, body, [...state.extra, ...data.practice.rows], Date.now(), current.expires * 1000)
      } catch (e) {
        return reply({ error: e instanceof TypeError ? '请核对输入内容' : e.message }, 400)
      }
    }
    if (scan(state, [...state.extra, ...data.rows, ...data.practice.rows], Date.now()) || !get) {
      state.version = current.revision + 1
      const result = await db(
        'UPDATE entry_sessions SET desk=?,revision=? WHERE digest=? AND revision=? RETURNING revision',
        JSON.stringify(state),
        state.version,
        digest,
        current.revision,
      ).first()
      if (!result) return reply({ error: '已有新记录，请刷新后重试' }, 409)
    }
    const config = aiConfig(env)
    return reply({
      ...state,
      ai: Boolean(config),
      aiChannel: config?.channel || '',
      aiModel: config?.model || '',
      amap: !!env.AMAP_WEB_KEY,
    })
  }
  if (!Object.hasOwn(env.ASSETS, path)) return reply({ error: '页面不存在' }, 404)
  return serve(env, path, head)
}
export default {
  async fetch(req, env) {
    try {
      return await dispatch(req, env)
    } catch {
      return reply({ error: '暂时无法连接登录服务，请稍后重试' }, 503)
    }
  },
}
