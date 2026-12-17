// Local test only. The preview uses dummy credentials and an in-memory DB.
import http from 'node:http'
import worker from './worker.js'
import { randomInt } from 'node:crypto'
import { local } from './local-db.mjs'
const offset = process.argv.indexOf('--port'),
  port = Number(offset >= 0 ? process.argv[offset + 1] : process.env.PORT || 3000)
const code = String(randomInt(100000000000, 1000000000000))
const env = local(code)
http
  .createServer(async (req, res) => {
    if (req.headers.host !== '127.0.0.1:' + port) {
      res.writeHead(403)
      res.end()
      return
    }
    let size = 0
    const chunks = []
    for await (const part of req) {
      size += part.length
      if (size > 2048) {
        res.writeHead(413)
        res.end()
        return
      }
      chunks.push(part)
    }
    const request = new Request('http://' + req.headers.host + req.url, {
      headers: req.headers,
      method: req.method,
      ...(chunks.length ? { body: Buffer.concat(chunks) } : {}),
    })
    const reply = await worker.fetch(request, env)
    res.writeHead(reply.status, Object.fromEntries(reply.headers.entries()))
    res.end(Buffer.from(await reply.arrayBuffer()))
  })
  .listen(port, '127.0.0.1', () => {
    console.log('本机演示地址  http://127.0.0.1:' + port + '/')
    console.log('本地体验码  ' + code)
    console.log('仅适用于本次本地进程，与线上登录码无关。')
  })
