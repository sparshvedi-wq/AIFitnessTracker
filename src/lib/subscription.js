// Tally's subscription. The App Store build buys, restores and checks it
// through the iPhone shell (RevenueCat); development shows the same screens as
// a preview that charges nothing.
import { isNativeApp, nativeRequest } from './native.js'
import { OFFER_PRICES, TRIAL_DAYS } from './onboarding-demo.js'

/** The bundled app inside the iPhone shell: the one people install. */
export const storeBuild = () => isNativeApp() && window.location.protocol === 'file:'
/** Where the paywall shows: the App Store build, and development as a preview. */
export const paywallOn = () => Boolean(import.meta.env?.DEV) || storeBuild()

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
export async function subscriptionStatus() {
  if (!storeBuild()) return { active: true, preview: true }
  return nativeRequest('subscription.status', {}, 20_000)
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
