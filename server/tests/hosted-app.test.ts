import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHostedApp } from '../src/hosted-app.js'
import { buildApp, createDailyCap } from '../src/app.js'

test('single-container host serves the UI and SPA paths without swallowing missing APIs or assets', async()=>{
  const root=await mkdtemp(join(tmpdir(),'tally-host-'))
  await writeFile(join(root,'index.html'),'<html>Tally fixture</html>')
  await mkdir(join(root,'exercise-guides'))
  const image = Buffer.from('89504e470d0a1a0a', 'hex')
  await writeFile(join(root,'exercise-guides','fixture.png'), image)
  await mkdir(join(root,'assets'))
  await writeFile(join(root,'assets','index-abc123.js'),'export {}')
  const app=await createHostedApp(root)
  try {
    for(const url of ['/', '/training/history']) {
      const response=await app.inject({url})
      assert.equal(response.statusCode,200)
      assert.match(response.body,/Tally fixture/)
    }
    assert.deepEqual((await app.inject({ url: '/api/health' })).json(), {
      service: 'tally-ink-photos', configured: false,
    })
    for (const url of ['/api/photo-quality', '/api/photo-assessments', '/api/activity-impact', '/api/assistant/interpret']) {
      const response = await app.inject({ method: 'POST', url, payload: {} })
      assert.equal(response.statusCode, 503)
      assert.equal(response.json().code, 'disabled')
    }
    const illustration = await app.inject({url:'/exercise-guides/fixture.png'})
    assert.equal(illustration.statusCode,200)
    assert.match(illustration.headers['content-type'] || '', /^image\/png/)
    assert.deepEqual(illustration.rawPayload,image)
    // Hashed build files may be kept for good; the page and pictures may not.
    assert.match((await app.inject({url:'/assets/index-abc123.js'})).headers['cache-control'] || '', /immutable/)
    assert.doesNotMatch(illustration.headers['cache-control'] || '', /immutable/)
    assert.doesNotMatch((await app.inject({url:'/'})).headers['cache-control'] || '', /immutable/)
    for(const url of ['/api/missing','/assets/missing.js','/exercise-guides/missing.png'])assert.equal((await app.inject({url})).statusCode,404)
  } finally {await app.close(); await rm(root,{recursive:true,force:true})}
})

test('every response carries the browser protections', async () => {
  const app = buildApp({ assist: null })
  const { headers } = await app.inject({ url: '/api/health' })
  assert.equal(headers['x-content-type-options'], 'nosniff')
  assert.equal(headers['x-frame-options'], 'DENY')
  assert.equal(headers['referrer-policy'], 'no-referrer')
  await app.close()
})

test('paid AI requests stop at the daily cap, and start again the next day', async () => {
  let calls = 0
  const app = buildApp({
    dailyCalls: 2,
    assist: null,
    activity: async () => { calls++; return { muscles: [], effort: 'easy', durationMinutes: null, beforeHours: 0, afterHours: 0, summary: 'Fixture', uncertain: false } },
  })
  const ask = () => app.inject({ method: 'POST', url: '/api/activity-impact', payload: { description: 'A fictional easy walk', consent: true, ageGroup: '18+' } })
  assert.deepEqual([(await ask()).statusCode, (await ask()).statusCode, (await ask()).statusCode], [200, 200, 429])
  assert.equal(calls, 2)
  await app.close()
  let now = Date.parse('2026-12-04T23:00:00Z')
  const spend = createDailyCap(1, () => now)
  assert.deepEqual([spend(), spend()], [true, false])
  now += 2 * 3600_000
  assert.equal(spend(), true)
})
