// Tally's subscription. The App Store build buys, restores and checks it
// through the iPhone shell (RevenueCat); development shows the same screens as
// a preview that charges nothing.
import { isNativeApp, nativeRequest } from './native.js'
import { OFFER_PRICES, TRIAL_DAYS } from './onboarding-demo.js'

const PENDING_KEY = 'tally:purchase-awaiting-confirmation'

/** The bundled app inside the iPhone shell: the one people install. */
export const storeBuild = () => isNativeApp() && window.location.protocol === 'file:'
/** Where the paywall shows: the App Store build, and development as a preview. */
export const paywallOn = () => Boolean(import.meta.env?.DEV) || storeBuild()

export function readPendingPurchase() {
  try { return storeBuild() && localStorage.getItem(PENDING_KEY) === 'yes' } catch { return false }
}

export function rememberPendingPurchase(pending) {
  if (!storeBuild()) return
  try {
    if (pending) localStorage.setItem(PENDING_KEY, 'yes')
    else localStorage.removeItem(PENDING_KEY)
  } catch { /* Status checks still work for this visit. */ }
}

/** An amount in the plan's own currency. */
export function formatMoney(amount, currency = 'USD') {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount)
  } catch {
    return `$${amount.toFixed(2)}`
  }
}

/**
 * What the plan sheet shows for one offer: the store's own price strings, a
 * week's share of the yearly price, and the free days that Apple ID still has.
 */
export function describeOffer(offer) {
  const plan = (p, months) =>
    p && {
      price: p.priceString,
      perWeek: formatMoney(Math.round(((p.price * 12) / months / 52) * 100) / 100, p.currency),
      trialDays: Math.max(0, Math.round(p.trialDays || 0)),
    }
  return { year: plan(offer?.year, 12), month: plan(offer?.month, 1), preview: Boolean(offer?.preview) }
}

const previewOffer = () => ({
  preview: true,
  year: { price: OFFER_PRICES.year, priceString: formatMoney(OFFER_PRICES.year), currency: 'USD', trialDays: TRIAL_DAYS },
  month: { price: OFFER_PRICES.month, priceString: formatMoney(OFFER_PRICES.month), currency: 'USD', trialDays: 0 },
})

export async function loadOffer() {
  return describeOffer(storeBuild() ? await nativeRequest('subscription.offer', {}, 30_000) : previewOffer())
}

/** The new status, or null when they closed Apple's sheet without buying. */
export async function buyPlan(plan) {
  if (!storeBuild()) return { active: true, plan, trial: plan === 'year', preview: true }
  // Apple's sheet waits on Face ID, a password or Ask to Buy.
  return nativeRequest('subscription.buy', { plan }, 15 * 60_000)
}

export async function restorePlan() {
  if (!storeBuild()) return { active: false, preview: true }
  return nativeRequest('subscription.restore', {}, 2 * 60_000)
}

/** Outside the App Store build there is nothing to check: always active. */
export async function subscriptionStatus({ refresh = false } = {}) {
  if (!storeBuild()) return { active: true, preview: true }
  return nativeRequest('subscription.status', { refresh }, 20_000)
}

export function isActiveSubscription(status, now = Date.now()) {
  return status?.active === true && (status.expires == null || Date.parse(status.expires) > now)
}

/** Only the newest status response can change access. A purchase or restore supersedes every earlier check. */
export function createSubscriptionAccess(check, update, now = Date.now) {
  let version = 0
  let lastStatus = null
  const accept = (status) => {
    version++
    lastStatus = isActiveSubscription(status, now()) ? status : null
    update(lastStatus ? 'active' : 'inactive', lastStatus)
  }
  return {
    accept,
    async refresh() {
      const request = ++version
      try {
        const status = await check()
        if (request === version) accept(status)
      } catch {
        if (request !== version) return
        if (isActiveSubscription(lastStatus, now())) update('active', lastStatus)
        else update('unavailable', null)
      }
    },
    dispose() { version++ },
  }
}

export function onStoreForeground(callback) {
  const visible = () => { if (document.visibilityState === 'visible') callback() }
  document.addEventListener('visibilitychange', visible)
  window.addEventListener('tally:foreground', callback)
  window.addEventListener('online', callback)
  return () => {
    document.removeEventListener('visibilitychange', visible)
    window.removeEventListener('tally:foreground', callback)
    window.removeEventListener('online', callback)
  }
}

export async function manageSubscription() {
  if (storeBuild()) await nativeRequest('subscription.manage', {}, 2 * 60_000)
}

export const TERMS_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/'

/** Terms of Use or the privacy policy, outside the app. */
export function openLegal(to) {
  if (storeBuild()) return nativeRequest('link.open', { to }).catch(() => {})
  window.open(to === 'terms' ? TERMS_URL : '/privacy', '_blank', 'noopener')
  return Promise.resolve()
}
