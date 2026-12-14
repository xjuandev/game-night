import type { Server as HttpServer } from 'node:http'
import { Server } from 'socket.io'
import type { ClientToServerEvents, ServerToClientEvents } from '../shared/events.ts'
import { RoomError, RoomStore, toRoomState } from './rooms.ts'

interface SocketData {
  code?: string
  role?: 'tv' | 'player'
  playerId?: string
}

export type GameServer = Server<ClientToServerEvents, ServerToClientEvents, {}, SocketData>

const PRUNE_INTERVAL_MS = 5 * 1000

/**
 * Attach Socket.io to an HTTP server. Used by the Vite dev plugin and by the
 * production entry, so both run the same realtime code on the same port.
 */
export function attachSocket(httpServer: HttpServer, store = new RoomStore()): GameServer {
  const io: GameServer = new Server(httpServer, {
    // Same origin in dev and prod; no CORS needed.
    serveClient: false,
  })

  const broadcast = (code: string) => {
    const room = store.get(code)
    if (room) io.to(room.code).emit('room:state', toRoomState(room))
  }

  io.on('connection', (socket) => {
    socket.on('room:host', ({ code } = {}, ack) => {
      try {
        const room = code && store.get(code) ? store.attachTv(code) : store.create()
        socket.data = { code: room.code, role: 'tv' }
        socket.join(room.code)
        ack({ ok: true, data: { code: room.code } })
        broadcast(room.code)
      } catch (error) {
        ack({ ok: false, error: messageOf(error) })
      }
    })

    socket.on('room:join', ({ code, name, playerId }, ack) => {
      try {
        const { room, player } = store.join(code, name, playerId)
        socket.data = { code: room.code, role: 'player', playerId: player.id }
        socket.join(room.code)
        ack({ ok: true, data: { code: room.code, playerId: player.id } })
        broadcast(room.code)
      } catch (error) {
        ack({ ok: false, error: messageOf(error) })
      }
    })

    socket.on('disconnect', () => {
      const { code, role, playerId } = socket.data
      if (!code) return
      if (role === 'tv') store.detachTv(code)
      if (role === 'player' && playerId) {
        // Another tab of the same player may still be connected.
        const stillHere = [...io.sockets.sockets.values()].some(
          (s) => s.id !== socket.id && s.data.code === code && s.data.playerId === playerId,
        )
        if (!stillHere) store.disconnect(code, playerId)
      }
      broadcast(code)
    })
  })

  const pruneTimer = setInterval(() => {
    const { removedRooms, changedRooms } = store.prune()
    for (const code of removedRooms) io.to(code).emit('room:closed')
    for (const code of changedRooms) broadcast(code)
  }, PRUNE_INTERVAL_MS)
  pruneTimer.unref()

  return io
}

function messageOf(error: unknown) {
  if (error instanceof RoomError) return error.message
  console.error(error)
  return 'Something went wrong'
}
