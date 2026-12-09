import { useState } from 'react'
import { isNativeApp } from '../lib/native.js'
import Modal from './Modal.jsx'

const publisher = import.meta.env.VITE_TALLY_PUBLISHER?.trim() || 'Tally'
const support = 'boltelectronics011@gmail.com'
const TITLES = { privacy: 'Privacy policy', support: 'Tally support', health: 'Consumer health data privacy policy' }
export const INFO_ROUTES = {
  '/privacy': 'privacy',
  '/support': 'support',
  '/consumer-health-privacy': 'health',
}

export const HEALTH_NOTICE =
  'Tally provides general fitness guidance and estimates. It does not diagnose, treat or prevent medical conditions. Stop if you feel pain. Ask a healthcare professional if you are unsure about starting or changing your training.'

function Email() {
  return <a className="text-link break-all" href={`mailto:${support}`}>{support}</a>
}

function Section({ title, children }) {
  return <section className="mt-5 space-y-2"><h2 className="text-[17px] font-semibold text-ink">{title}</h2>{children}</section>
}

function Information({ page }) {
  if (page === 'support') return (
    <div className="space-y-3">
      <p>Contact {publisher} for help with Tally, accessibility issues, AI feedback or a privacy request.</p>
      <p><Email /></p>
      <p>Include your device, app version and the screen where the issue happened. Please leave photos, backups and health details out of your first message.</p>
    </div>
  )
  if (page === 'health') return (
    <>
      <p>Last updated December 9, 2026. This notice covers Tally’s handling of consumer health data.</p>
      <Section title="Data and sources">
        <p>You enter activity, goals, measurements, workout logs and comfort or readiness information, or add your own check-in photos. Tally uses those inputs to create training and recovery estimates. Estimates are separate from measured health data.</p>
      </Section>
      <Section title="Uses and sharing">
        <p>Tally uses this information to plan workouts and show your training history. Workout histories, measurements, and estimates stay on your device unless you export them. If you expressly request an adult-only AI feature, the selected inputs pass through Railway, which hosts the Tally service. OpenAI processes the selected inputs for analysis. These inputs may include photographs of your appearance, your training goal or an activity you describe. Railway and OpenAI may use them only to provide their services to us, under terms that protect them at least as well as this notice. We do not sell consumer health data or use it for advertising.</p>
      </Section>
      <Section title="Your choices and rights">
        <p>You can skip body data, save photos locally, decline AI, and delete or export your local information. To ask about access, sharing, deletion, withdrawing consent or appealing a decision about your request, contact {publisher} at <Email />. We may ask for information needed to identify your request. Local erase cannot recall copies you already shared or inputs held by service providers.</p>
      </Section>
    </>
  )
  return (
    <>
      <p>Last updated December 9, 2026. This policy explains how {publisher} handles information in Tally.</p>
      <Section title="On your device">
        <p>Workout history, settings, training preferences, readiness, measurements, saved check-ins and workout photos are stored on your device. You can use workout logging without a name, body measurements or photos. Unfinished photo drafts are discarded when opened after seven days. The latest 20 saved check-ins can keep photo previews. A backup you export can include those images.</p>
      </Section>
      <Section title="Age range">
        <p>Tally is for people 13 and over. Anyone who says they are under 13 can’t use the app on that device. Tally uses your age band to show age-appropriate choices. Where the device requires age assurance, Tally asks Apple for an age range and uses it on the device. Tally does not send Apple’s age-range response or declaration method to OpenAI.</p>
      </Section>
      <Section title="Optional AI analysis">
        <p>AI is available only after you confirm you are 18 or older. Each request requires permission. A photo quality check sends the selected images, view labels and age band. A full review also sends your training goal. Activity interpretation sends the description you choose to share. Tally’s server checks the age band for every AI request. Where available, Ask can send the request, calendar date, time zone, place and exercise names to interpret it. An identifier sent to our server helps limit repeated requests. The assistant service can temporarily reuse recent results.</p>
        <p>Our hosting provider, Railway, processes requests for Tally. We send the inputs needed for analysis to OpenAI. We use these providers to operate the requested features. They may use these inputs only to provide their services to us, under terms that protect them at least as well as this policy. Like any internet request, each request reaches Tally’s server with your IP address. The server uses it only to limit repeated requests, keeps it in memory for up to 10 minutes and does not log it. Tally does not save uploads on its server. OpenAI’s default abuse-monitoring logs may retain inputs or outputs for up to 30 days, subject to exceptions. We do not sell this information, use it for targeted advertising or track you across apps.</p>
      </Section>
      <Section title="Subscriptions">
        <p>Apple handles payment for Tally’s subscription. Tally never sees your card or Apple ID details. Tally uses RevenueCat to confirm with Apple whether your subscription is active. RevenueCat receives a random app user ID that RevenueCat creates, your purchase and renewal history, the product you bought, your device type and app version, and the country of your App Store account. It does not receive your training, photos or health information. RevenueCat may use this information only to provide its service to us. Manage or cancel your subscription in your iPhone’s Settings under your Apple Account.</p>
      </Section>
      <Section title="Consent, retention and deletion">
        <p>Decline AI or cancel a review to stop sending additional data. An input already transmitted may be retained under the provider’s policy. Use You → Your data to delete local data or export a copy. Copies you saved or shared outside Tally remain under your control.</p>
      </Section>
      <Section title="Tracking and Do Not Track">
        <p>Tally has no ads or analytics, and no third party collects information about what you do in Tally over time or across other apps and websites. Because Tally does not track anyone, it works the same whether or not your browser sends a Do Not Track signal.</p>
      </Section>
      <Section title="Changes to this policy">
        <p>If we change this policy, we update it here and change the date at the top. If a change affects what leaves your device, we also describe it in the app’s update notes before it applies.</p>
      </Section>
      <Section title="Contact and privacy choices">
        <p>Contact <Email /> for questions, deletion or access requests, or help withdrawing consent. Support messages are used to respond to you. Please leave photos and health details out of your first message.</p>
        <InfoButton page="health" />
      </Section>
    </>
  )
}

export function InfoButton({ page, className = 'text-link', children, publicLink = false }) {
  const [open, setOpen] = useState(false)
  if (publicLink && !isNativeApp()) {
    const path = Object.keys(INFO_ROUTES).find((key) => INFO_ROUTES[key] === page)
    return <a href={path} className={className}>{children || TITLES[page]}</a>
  }
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{children || TITLES[page]}</button>
      {open && (
        <Modal open onClose={() => setOpen(false)} title={TITLES[page]}>
          <div className="selectable pb-3 text-[15px] leading-relaxed text-ink2"><Information page={page} /></div>
        </Modal>
      )}
    </>
  )
}

const APP_STORE_URL = 'https://apps.apple.com/app/id6835255367'

/** A browser that still has Tally training saved from the old web app. */
function browserHasTraining() {
  try {
    return Boolean(localStorage.getItem('tally:v1') || localStorage.getItem('calorie-tracker:v1'))
  } catch {
    return false
  }
}

/**
 * The public web address: Tally is an iPhone app, so this serves its
 * information pages. Training saved here by the old web app can still be
 * taken along as a backup.
 */
export function WebHome() {
  const [saved] = useState(browserHasTraining)
  const [status, setStatus] = useState(null)
  const backup = async () => {
    setStatus('Saving…')
    try {
      const [{ loadState }, { exportData, BackupTooLargeError }] = await Promise.all([
        import('../lib/storage.js'),
        import('../lib/backup.js'),
      ])
      const state = loadState()
      try {
        await exportData(state)
      } catch (error) {
        if (!(error instanceof BackupTooLargeError)) throw error
        await exportData(state, { includePhotos: false })
      }
      setStatus('Saved. In the iPhone app, open You and tap Restore a backup.')
    } catch (error) {
      setStatus(error.message || 'The backup couldn’t be saved. Try again.')
    }
  }
  return (
    <main className="mx-auto max-w-xl px-[22px] py-10">
      <h1 className="h-page mb-4 mt-4">Tally</h1>
      <div className="space-y-3 text-[15px] leading-relaxed text-ink2">
        <p>Tally is a strength training app for iPhone. It writes your plan, adapts every workout to how the last one went, and keeps your training on your phone.</p>
        <p>
          <a className="text-link" href={APP_STORE_URL} target="_blank" rel="noopener noreferrer">Get Tally on the App Store</a>
        </p>
      </div>
      {saved && (
        <section className="mt-8 rounded-2xl bg-surface p-5 text-[15px] leading-relaxed text-ink2">
          <h2 className="text-[17px] font-semibold text-ink">Your training in this browser</h2>
          <p className="mt-2">This browser has Tally training saved. Save a backup, then restore it in the iPhone app to keep your history.</p>
          <button type="button" className="btn-primary mt-4 h-12 w-full" disabled={status === 'Saving…'} onClick={() => void backup()}>
            Save a backup
          </button>
          {status && <p className="mt-3" role="status">{status}</p>}
        </section>
      )}
      <nav className="mt-8 flex flex-wrap gap-4 border-t border-line pt-4" aria-label="Tally information">
        {Object.entries(INFO_ROUTES).map(([path, value]) => (
          <a key={path} className="text-link" href={path}>{TITLES[value]}</a>
        ))}
      </nav>
    </main>
  )
}

export function PublicInformation({ page }) {
  return (
    <main className="mx-auto max-w-xl px-[22px] py-10">
      <a href="/" className="text-link">Back to Tally</a>
      <h1 className="h-page mb-5 mt-4">{TITLES[page]}</h1>
      <div className="text-[15px] leading-relaxed text-ink2"><Information page={page} /></div>
      <nav className="mt-8 flex flex-wrap gap-4 border-t border-line pt-4" aria-label="Tally information">
        {Object.entries(INFO_ROUTES).filter(([, value]) => page !== value).map(([path, value]) => (
          <a key={path} className="text-link" href={path}>{TITLES[value]}</a>
        ))}
      </nav>
    </main>
  )
}
