/** Shown instead of the app to anyone who said they are under 13. */
export default function AgeBlocked() {
  return (
    <main className="mx-auto flex min-h-full max-w-xl flex-col justify-center bg-bg px-[22px] pb-[max(env(safe-area-inset-bottom),32px)] pt-[max(env(safe-area-inset-top),32px)] text-ink">
      <h1 className="font-display text-[44px] font-semibold leading-[1.02] tracking-[-0.02em] [text-wrap:balance]">
        Tally is for ages 13 and up.
      </h1>
      <p className="mt-4 text-[18px] font-medium text-muted">Thanks for stopping by.</p>
    </main>
  )
}
