import { uid } from './id.js'
import { isNativeApp, nativeRequest } from './native.js'

export async function postAppJSON(path, body, signal) {
  if (!isNativeApp() || window.location.protocol !== 'file:') {
    return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal })
  }
  const token = uid()
  if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError')
  const cancel = () => { void nativeRequest('api.cancel', { token }).catch(() => {}) }
  signal?.addEventListener('abort', cancel, { once: true })
  try {
    const response = await nativeRequest('api.request', { path, body, token }, 95_000)
    return { ok: response.status >= 200 && response.status < 300, status: response.status, json: async () => JSON.parse(response.text) }
  } catch (error) {
    if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError')
    throw error
  } finally {
    signal?.removeEventListener('abort', cancel)
  }
}
