import { DatabaseSync } from 'node:sqlite'
import { randomBytes, createHmac } from 'node:crypto'
import fs from 'node:fs'
export function local(code) {
  const db = new DatabaseSync(':memory:')
  db.exec(fs.readFileSync('schema.sql', 'utf8'))
  const DB = {
    prepare(sql, values = []) {
      const st = db.prepare(sql)
      return {
        bind: (...args) => DB.prepare(sql, args),
        first: () => st.get(...values),
        run: () => st.run(...values),
      }
    },
    batch(ops) {
      return ops.map((x) => x.run())
    },
  }
  const secret = randomBytes(32).toString('hex')
  const names =
    'index.html publish.js publish.css portal.json portal.js portal.css brand.svg mine.svg detail.css market.css map.css style.css main.js desk.js assistant.js planner.js desk.css service.js icons.js detail.js tools.js market.js map.js lunar.js lunar.LICENSE geo.json aliases.json routes.json market.json feed.json'.split(
      ' ',
    )
  names.push(...fs.readdirSync('.').filter(n=>/^article-\d{1,21}\.json$/.test(n)))
  const ASSETS = Object.fromEntries(names.map((n) => ['/' + n, fs.readFileSync(n, 'utf8')]))
  return {
    ASSETS,
    LOGIN: fs.readFileSync('gate.html', 'utf8'),
    DB,
    ENTRY_SECRET: secret,
    ENTRY_CHECK: createHmac('sha256', secret)
      .update('gate:' + code)
      .digest('hex'),
  }
}
