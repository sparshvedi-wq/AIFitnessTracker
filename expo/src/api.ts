const PATHS = new Set(['/api/photo-quality', '/api/photo-assessments', '/api/activity-impact', '/api/assistant/interpret'])
const MAX_REQUEST = 4_000_000
const MAX_RESPONSE = 512_000

export function createAppAPI(url: string | undefined, allowsAdultAI: () => Promise<boolean>) {
  const active = new Map<string, AbortController>()
  const cancel = (token: unknown) => {
    if (typeof token === 'string') active.get(token)?.abort()
    return null
  }

  function serviceURL(path: string) {
    const base = url ? new URL(url) : null
    if (!base || base.protocol !== 'https:' || base.username || base.password) throw new Error('The Tally service is unavailable.')
    return new URL(path, base).href
  }

  async function health() {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 5000)
    try {
      const response = await fetch(serviceURL('/api/health'), {
        signal: controller.signal, redirect: 'error', cache: 'no-store',
      })
      if (!response.ok) return false
      const result = await response.json()
      return result?.service === 'tally-ink-photos' && result.configured === true
    } finally {
      clearTimeout(timeout)
    }
  }

  async function post({ path, body, token }: Record<string, unknown>) {
    if (typeof path !== 'string' || !PATHS.has(path) || typeof body !== 'string' || body.length > MAX_REQUEST
      || typeof token !== 'string' || !/^[a-z0-9-]{1,80}$/.test(token) || active.has(token)) {
      throw new Error('Invalid Tally request.')
    }
    const endpoint = serviceURL(path)
    if (active.size >= 3) throw new Error('Finish the current AI request first.')
    const controller = new AbortController()
    active.set(token, controller)
    const timeout = setTimeout(() => controller.abort(), 90_000)
    try {
      const allowed = await allowsAdultAI()
      if (controller.signal.aborted) throw new Error('The request was cancelled.')
      if (!allowed) {
        return { status: 403, text: JSON.stringify({ error: 'AI requires an adult age range. You can check your age group in Training preferences.' }) }
      }
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body, signal: controller.signal, redirect: 'error',
      })
      const text = await response.text()
      if (text.length > MAX_RESPONSE) throw new Error('The service sent an unexpected response.')
      return { status: response.status, text }
    } finally {
      clearTimeout(timeout)
      active.delete(token)
    }
  }

  return { health, post, cancel, close: () => active.forEach((controller) => controller.abort()) }
}
