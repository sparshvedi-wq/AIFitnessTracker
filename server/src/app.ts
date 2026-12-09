import { isIP } from 'node:net'
import Fastify, { type FastifyReply } from 'fastify'
import rateLimit, { normalizeIP } from '@fastify/rate-limit'
import {
  assessmentRequest,
  modelAssessment,
  qualityRequest,
  photoQuality,
  reviewAssessment,
} from './photo/schema.js'
import {
  createAnalyzer,
  createQualityAnalyzer,
  type Analyzer,
  type QualityAnalyzer,
} from './photo/analyze.js'
import { preparePhotos, PhotoInputError } from './photo/images.js'
import { activityRequest, activityImpact, createActivityAnalyzer, type ActivityAnalyzer } from './activity.js'
import { assistRequest, createAssistService, createInterpreter } from './assistant.js'

/**
 * Aborts paid model work when the person cancels or leaves. The request body is
 * already read by the time a handler runs, so watch the response instead: it
 * also closes after a normal reply, which has then already ended.
 */
export function cancelOnDisconnect(reply: FastifyReply) {
  const controller = new AbortController()
  const response = reply.raw
  if (response.destroyed && !response.writableEnded) controller.abort()
  else response.once('close', () => {
    if (!response.writableEnded) controller.abort()
  })
  return controller.signal
}

/**
 * The app has no accounts, so anyone who finds the address could run up the AI
 * bill. This caps paid model calls for everyone together, per day and process.
 */
export function createDailyCap(limit: number, now: () => number = Date.now) {
  let day = ''
  let used = 0
  return () => {
    const today = new Date(now()).toISOString().slice(0, 10)
    if (today !== day) {
      day = today
      used = 0
    }
    if (used >= limit) return false
    used++
    return true
  }
}
const DAILY_CALLS = 300
const FULL = { error: 'AI has reached its limit for today. Everything else still works.' }
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Strict-Transport-Security': 'max-age=31536000',
}

export function buildApp(
  options: {
    analyze?: Analyzer
    quality?: QualityAnalyzer
    activity?: ActivityAnalyzer
    assist?: ReturnType<typeof createAssistService> | null
    allowSynthetic?: boolean
    allowLocalAI?: boolean
    dailyCalls?: number
  } = {},
) {
  // No request logger: images, goals, provider errors and credentials must never be logged.
  const app = Fastify({ logger: false })
  // Public deployments have no server-verified identity or age check yet.
  const allowLocalAI = options.allowLocalAI ?? process.env.NODE_ENV !== 'production'
  // These hosts (and the bundled Nginx) overwrite X-Real-IP with the real client
  // address. Anywhere else the header could be forged, so it is ignored.
  const trustRealIP = Boolean(process.env.RAILWAY_SERVICE_ID || process.env.VERCEL) || process.env.TRUST_REAL_IP === 'true'
  app.register(rateLimit, {
    global: false,
    keyGenerator: (request) => {
      const client = trustRealIP && request.headers['x-real-ip']
      return normalizeIP(typeof client === 'string' && isIP(client) ? client : request.ip)
    },
  })
  const analyze = options.analyze ?? createAnalyzer()
  const quality = options.quality ?? createQualityAnalyzer()
  const activity = options.activity ?? createActivityAnalyzer()
  // Language help is off unless explicitly enabled and configured.
  const assist =
    options.assist !== undefined
      ? options.assist
      : process.env.ASSIST_AI_ENABLED === 'true' && process.env.OPENAI_API_KEY?.trim()
        ? createAssistService(createInterpreter())
        : null
  const dailyLimit = options.dailyCalls ?? Number(process.env.AI_DAILY_LIMIT || DAILY_CALLS)
  const spend = createDailyCap(Number.isFinite(dailyLimit) && dailyLimit >= 0 ? dailyLimit : DAILY_CALLS)
  let active = 0
  app.setErrorHandler((error, _req, reply) => {
    const status = (error as { statusCode?: number }).statusCode || 500
    const message = status === 413
      ? 'This request is too large. Choose smaller photos or send less text.'
      : status === 429
        ? 'Too many requests. Try again in a few minutes.'
        : 'The request could not finish. Try again shortly.'
    return reply.header('Cache-Control', 'no-store').code(status).send({ error: message })
  })
  app.get('/api/health', async () => ({
    service: 'tally-ink-photos',
    configured: allowLocalAI && Boolean(process.env.OPENAI_API_KEY?.trim()),
  }))
  app.addHook('onRequest', async (request, reply) => {
    reply.headers({ ...SECURITY_HEADERS, 'Cache-Control': 'no-store' })
    // Dev service binds to loopback and is reached only through Vite's same-origin proxy.
    const origin = request.headers.origin
    if (origin) {
      let allowed = false
      try {
        const u = new URL(origin)
        allowed =
          ['http:', 'https:'].includes(u.protocol) &&
          u.host === request.headers.host
      } catch {
        /* reject malformed */
      }
      if (!allowed)
        return reply
          .code(403)
          .send({ error: 'Open photo check-ins from the Tally app.' })
    }
  })
  app.register(async (routes) => {
    if (!allowLocalAI) {
      routes.addHook('onRequest', async (_request, reply) => {
        return reply.code(503).send({
          code: 'disabled',
          error: 'Online AI is unavailable. You can still train and record check-ins on this device.',
        })
      })
    }

    routes.post('/api/activity-impact', { bodyLimit:4096, config:{rateLimit:{max:8,timeWindow:'10 minutes'}} }, async (request,reply) => {
      const parsed=activityRequest.safeParse(request.body)
      if (!parsed.success) return reply.code(400).send({error:'Describe the activity in 8–700 characters and allow AI interpretation.'})
      if (active>=2) return reply.code(503).send({error:'AI service is busy. You can set the activity details manually.'})
      if (!spend()) return reply.code(429).send(FULL)
      active++
      try { return { ...activityImpact.parse(await activity(parsed.data.description, cancelOnDisconnect(reply))), model:'gpt-6-luna' } }
      catch { return reply.code(502).send({error:'AI could not interpret this activity. Try again or choose the involved areas yourself.'}) }
      finally { active-- }
    })
    routes.post(
      '/api/assistant/interpret',
      { bodyLimit: 4096, config: { rateLimit: { max: 20, timeWindow: '10 minutes' } } },
      async (request, reply) => {
        if (!assist) return reply.code(503).send({ code: 'disabled', error: 'Language help is off. Common requests still work.' })
        const parsed = assistRequest.safeParse(request.body)
        if (!parsed.success) return reply.code(400).send({ code: 'invalid', error: 'That request could not be read.' })
        if (!spend()) return reply.code(429).send({ code: 'budget', ...FULL })
        const result = await assist.interpret(parsed.data, cancelOnDisconnect(reply))
        if (result.status === 'ok') return { ...result.output, cached: result.cached, schemaVersion: 1 }
        const status = { budget: 429, timeout: 504, cancelled: 499, error: 502 }[result.status]
        return reply.code(status).send({
          code: result.status,
          error:
            result.status === 'budget'
              ? 'That’s enough language help for today. Common requests still work.'
              : 'Language help didn’t answer. Common requests still work.',
        })
      },
    )
    routes.post(
      '/api/photo-quality',
      {
        bodyLimit: 5 * 1024 * 1024,
        config: { rateLimit: { max: 18, timeWindow: '10 minutes' } },
      },
      async (request, reply) => {
        const parsed = qualityRequest.safeParse(request.body)
        if (!parsed.success || parsed.data.synthetic && !options.allowSynthetic)
          return reply.code(400).send({
            error:
              'Confirm photo ownership, AI consent and age permissions first.',
          })
        if (active >= 2)
          return reply
            .code(503)
            .send({ error: 'Photo service is busy. Please try again.' })
        if (!spend()) return reply.code(429).send(FULL)
        active++
        try {
          const signal = cancelOnDisconnect(reply)
          const [image] = await preparePhotos([parsed.data.photo])
          return photoQuality.parse(await quality(image, parsed.data.ageGroup, signal))
        } catch (err) {
          return reply.code(err instanceof PhotoInputError ? 400 : 502).send({
            error:
              err instanceof PhotoInputError
                ? err.message
                : 'This photo could not be checked. Try again shortly.',
          })
        } finally {
          active--
        }
      },
    )
    routes.post(
      '/api/photo-assessments',
      {
        bodyLimit: 13 * 1024 * 1024,
        config: { rateLimit: { max: 6, timeWindow: '10 minutes' } },
      },
      async (request, reply) => {
        const parsed = assessmentRequest.safeParse(request.body)
        if (!parsed.success || parsed.data.synthetic && !options.allowSynthetic)
          return reply.code(400).send({
            error:
              'Choose three different front, side and back photos and confirm age, ownership and consent.',
          })
        if (active >= 2)
          return reply
            .code(503)
            .send({ error: 'Photo service is busy. Please try again.' })
        if (!spend()) return reply.code(429).send(FULL)
        active++
        try {
          const signal = cancelOnDisconnect(reply)
          const photos = await preparePhotos(parsed.data.photos)
          const result = modelAssessment.parse(
            await analyze(
              photos,
              parsed.data.goal,
              parsed.data.ageGroup,
              parsed.data.focusPreferences,
              signal,
            ),
          )
          return {
            ...reviewAssessment(result),
            analyzedAt: new Date().toISOString(),
          }
        } catch (err) {
          return reply.code(err instanceof PhotoInputError ? 400 : 502).send({
            error:
              err instanceof PhotoInputError
                ? err.message
                : 'The review could not finish. Try again shortly. Your photos were not saved.',
          })
        } finally {
          active--
        }
      },
    )
  })
  return app
}
