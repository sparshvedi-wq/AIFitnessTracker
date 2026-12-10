import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSubscriptionAccess, describeOffer, formatMoney, paywallOn, storeBuild } from '../src/lib/subscription.js'
import { outsideLink, parseRequest, TERMS_URL } from '../expo/src/protocol.js'

const usd = (n) => formatMoney(n, 'USD')

test('the plan sheet shows the store’s own prices, a week’s share of the year, and the free days left', () => {
  const offer = describeOffer({
    year: { price: 59.99, priceString: '$59.99', currency: 'USD', trialDays: 7 },
    month: { price: 12.99, priceString: '$12.99', currency: 'USD', trialDays: 0 },
  })
  assert.equal(offer.year.price, '$59.99')
  assert.equal(offer.year.perWeek, usd(1.15))
  assert.equal(offer.year.trialDays, 7)
  assert.equal(offer.month.price, '$12.99')
  assert.equal(offer.month.trialDays, 0)
})

test('an Apple ID that already had its free week sees no trial, and a missing plan is left out', () => {
  const offer = describeOffer({ year: { price: 59.99, priceString: '$59.99', currency: 'USD', trialDays: 0 }, month: null })
  assert.equal(offer.year.trialDays, 0)
  assert.equal(offer.month, null)
})

test('other currencies keep their own symbol', () => {
  const offer = describeOffer({ year: { price: 64.99, priceString: '€64,99', currency: 'EUR', trialDays: 7 } })
  assert.equal(offer.year.price, '€64,99')
  assert.match(offer.year.perWeek, /€|EUR/)
})

test('outside a phone the store build is off; development still previews the paywall', () => {
  assert.equal(storeBuild(), false)
  assert.equal(paywallOn(), Boolean(import.meta.env?.DEV))
})

test('the app opens only Apple’s Terms and its own HTTPS privacy page outside itself', () => {
  const site = 'https://aifitnesstracker-production.up.railway.app'
  assert.equal(outsideLink('terms', site), TERMS_URL)
  assert.equal(outsideLink('privacy', site), site + '/privacy')
  assert.equal(outsideLink('privacy', 'http://example.test'), null)
  assert.equal(outsideLink('privacy', undefined), null)
  assert.equal(outsideLink('https://evil.example', site), null)
  assert.equal(outsideLink({ to: 'terms' }, site), null)
})

test('the subscription actions are known native requests', () => {
  const origin = 'file:///app/index.html'
  for (const method of ['subscription.offer', 'subscription.buy', 'subscription.status', 'subscription.restore', 'subscription.manage', 'link.open']) {
    const raw = JSON.stringify({ channel: 'tally-native-v1', id: '1', method, payload: {} })
    assert.equal(parseRequest(raw, origin, origin).method, method)
  }
})

test('a restore supersedes an older in-flight subscription check', async () => {
  const modes = []
  let finishCheck
  const access = createSubscriptionAccess(
    () => new Promise((resolve) => { finishCheck = resolve }),
    (mode) => modes.push(mode),
  )
  const beforeRestore = access.refresh()
  access.accept({ active: true, expires: null })
  finishCheck({ active: false })
  await beforeRestore
  assert.deepEqual(modes, ['active'])
})

test('a failed membership check only preserves earlier access until the verified term expires', async () => {
  let now = 1000
  let result = null
  const modes = []
  const access = createSubscriptionAccess(
    async () => {
      if (!result) throw new Error('Offline')
      return result
    },
    (mode) => modes.push(mode),
    () => now,
  )
  await access.refresh()
  result = { active: true, expires: new Date(2000).toISOString() }
  await access.refresh()
  result = null
  await access.refresh()
  now = 2001
  await access.refresh()
  assert.deepEqual(modes, ['unavailable', 'active', 'active', 'unavailable'])
})
