import fastifyStatic from '@fastify/static'
import { access } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { buildApp } from './app.js'

export async function createHostedApp(directory: string) {
  const root = resolve(directory)
  await access(resolve(root, 'index.html'))
  const app = buildApp({ allowSynthetic: false, allowLocalAI: false })
  const assets = resolve(root, 'assets') + sep
  await app.register(fastifyStatic, {
    root,
    wildcard: false,
    // Built files carry a hash of their contents in their names, so a browser
    // can keep them for good; a new build gives changed files new names.
    setHeaders(reply, path) {
      if (resolve(path).startsWith(assets)) reply.header('cache-control', 'public, max-age=31536000, immutable')
    },
  })
  app.setNotFoundHandler((request, reply) => {
    const path = request.url.split('?')[0]
    if (path === '/api' || path.startsWith('/api/') || path.startsWith('/assets/') || path.startsWith('/exercise-guides/') || !['GET', 'HEAD'].includes(request.method)) {
      return reply.code(404).send({ error: 'Not found.' })
    }
    return reply.type('text/html').sendFile('index.html')
  })
  return app
}
