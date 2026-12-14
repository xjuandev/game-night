// Production entry: one Node HTTP server that serves the built client assets,
// hands every other request to TanStack Start, and hosts Socket.io.
// Run `npm run build` first, then `npm start`.
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { getRequestListener } from '@hono/node-server'
import sirv from 'sirv'
import { attachSocket } from './socket.ts'

const port = Number(process.env.PORT ?? 3000)
const host = process.env.HOST ?? '0.0.0.0'

const clientDir = fileURLToPath(new URL('../dist/client', import.meta.url))
const serverEntry = new URL('../dist/server/server.js', import.meta.url).href

const { default: start } = (await import(serverEntry)) as {
  default: { fetch: (request: Request) => Response | Promise<Response> }
}

const startListener = getRequestListener((request) => start.fetch(request))
const assets = sirv(clientDir, {
  etag: true,
  // Vite puts content hashes in /assets file names.
  setHeaders(res, pathname) {
    if (pathname.startsWith('/assets/')) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    }
  },
})

const httpServer = createServer((req, res) => {
  assets(req, res, () => startListener(req, res))
})

attachSocket(httpServer)

httpServer.listen(port, host, () => {
  console.log(`Game Night listening on http://${host}:${port}`)
})
