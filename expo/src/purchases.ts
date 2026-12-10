import { Platform } from 'react-native'
import Purchases, {
  INTRO_ELIGIBILITY_STATUS,
  PACKAGE_TYPE,
  PURCHASES_ERROR_CODE,
  type CustomerInfo,
  type PurchasesPackage,
} from 'react-native-purchases'

// The App Store subscription, through RevenueCat. The key is RevenueCat's
// public iOS SDK key (safe to ship); the entitlement is the one both plans
// grant in the RevenueCat dashboard.
const API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY?.trim() || ''
const ENTITLEMENT = process.env.EXPO_PUBLIC_REVENUECAT_ENTITLEMENT?.trim() || 'pro'

export type Plan = 'year' | 'month'
export type SubscriptionStatus = { active: boolean; plan: Plan | null; trial: boolean; renews: boolean; expires: string | null }
type PurchaseResult = SubscriptionStatus | { active: false; pending: true } | null
export type PlanOffer = { price: number; priceString: string; currency: string; trialDays: number }
export type Offer = { year: PlanOffer | null; month: PlanOffer | null }

const TYPE: Record<Plan, PACKAGE_TYPE> = { year: PACKAGE_TYPE.ANNUAL, month: PACKAGE_TYPE.MONTHLY }

function trialDaysOf(pkg: PurchasesPackage) {
  const intro = pkg.product.introPrice
  if (!intro || intro.price !== 0) return 0
  const unit = String(intro.periodUnit).toUpperCase()
  const per = unit === 'WEEK' ? 7 : unit === 'MONTH' ? 30 : unit === 'YEAR' ? 365 : 1
  return intro.periodNumberOfUnits * per * Math.max(1, intro.cycles || 1)
}

function statusOf(info: CustomerInfo): SubscriptionStatus {
  const entitlement = info.entitlements.active[ENTITLEMENT]
  if (!entitlement) return { active: false, plan: null, trial: false, renews: false, expires: null }
  const id = entitlement.productIdentifier.toLowerCase()
  return {
    active: true,
    plan: /year|annual/.test(id) ? 'year' : /month/.test(id) ? 'month' : null,
    trial: entitlement.periodType === 'TRIAL',
    renews: entitlement.willRenew,
    expires: entitlement.expirationDate,
  }
}

export function createPurchases() {
  let configured = false
  const packages = new Map<Plan, PurchasesPackage>()

  function ready() {
    if (Platform.OS !== 'ios') throw new Error('Subscriptions are only on iPhone for now.')
    if (!/^appl_[A-Za-z0-9]+$/.test(API_KEY)) throw new Error('Subscriptions aren’t set up in this build.')
    if (!configured) {
      Purchases.configure({ apiKey: API_KEY })
      configured = true
    }
  }

  async function offer(): Promise<Offer> {
    ready()
    const offerings = await Purchases.getOfferings()
    const available = offerings.current?.availablePackages || []
    packages.clear()
    for (const plan of ['year', 'month'] as Plan[]) {
      const pkg = available.find((p) => p.packageType === TYPE[plan])
      if (pkg) packages.set(plan, pkg)
    }
    if (!packages.size) throw new Error('Plans couldn’t load. Check your connection and try again.')
    // A free trial is only for Apple IDs that haven't had one.
    const ids = [...packages.values()].map((p) => p.product.identifier)
    const eligibility = await Purchases.checkTrialOrIntroductoryPriceEligibility(ids).catch(() => ({}))
    const describe = (plan: Plan): PlanOffer | null => {
      const pkg = packages.get(plan)
      if (!pkg) return null
      const status = (eligibility as Record<string, { status: INTRO_ELIGIBILITY_STATUS }>)[pkg.product.identifier]?.status
      const eligible = status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE
      return {
        price: pkg.product.price,
        priceString: pkg.product.priceString,
        currency: pkg.product.currencyCode,
        trialDays: eligible ? trialDaysOf(pkg) : 0,
      }
    }
    return { year: describe('year'), month: describe('month') }
  }

  /** The new status, or null when the person cancelled Apple's sheet. */
  async function buy(plan: Plan): Promise<PurchaseResult> {
    ready()
    if (!packages.has(plan)) await offer()
    const pkg = packages.get(plan)
    if (!pkg) throw new Error('That plan isn’t available right now.')
    try {
      const { customerInfo } = await Purchases.purchasePackage(pkg)
      return statusOf(customerInfo)
    } catch (error) {
      const e = error as { userCancelled?: boolean | null; code?: string }
      if (e?.userCancelled || e?.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return null
      if (e?.code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return { active: false, pending: true }
      if (e?.code === PURCHASES_ERROR_CODE.PURCHASE_NOT_ALLOWED_ERROR) throw new Error('Purchases are turned off on this iPhone.')
      if (e?.code === PURCHASES_ERROR_CODE.NETWORK_ERROR) throw new Error('No connection. Try again when you’re online.')
      throw new Error('We couldn’t confirm the purchase. Check its status or restore purchases before trying again.')
    }
  }

  async function status(refresh = false): Promise<SubscriptionStatus> {
    ready()
    if (refresh) await Purchases.invalidateCustomerInfoCache()
    return statusOf(await Purchases.getCustomerInfo())
  }

  async function restore(): Promise<SubscriptionStatus> {
    ready()
    try {
      return statusOf(await Purchases.restorePurchases())
    } catch {
      throw new Error('Purchases couldn’t be restored. Check your connection and try again.')
    }
  }

  async function manage() {
    ready()
    await Purchases.showManageSubscriptions()
    return null
  }

  return { offer, buy, status, restore, manage }
}
