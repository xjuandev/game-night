import { defineConfig, type Plugin } from 'vite'
import type { Server as HttpServer } from 'node:http'
import { devtools } from '@tanstack/devtools-vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

import { attachSocket } from './server/socket.ts'

/** Runs the game's Socket.io server on the Vite dev server's port. */
function gameSocket(): Plugin {
  return {
    name: 'game-night:socket',
    apply: 'serve',
    configureServer(server) {
      if (server.httpServer) attachSocket(server.httpServer as HttpServer)
    },
  }
}

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [devtools(), tailwindcss(), tanstackStart(), viteReact(), gameSocket()],
})

export default config
