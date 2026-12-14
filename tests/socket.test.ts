import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { io as connect } from 'socket.io-client'
import type { GameSocket } from '../src/lib/socket.ts'
import type { RoomState } from '../shared/events.ts'
import { attachSocket, type GameServer } from '../server/socket.ts'

let httpServer: Server
let ioServer: GameServer
let url: string
const clients: GameSocket[] = []

beforeEach(async () => {
  httpServer = createServer()
  ioServer = attachSocket(httpServer)
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve))
  url = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`
})

afterEach(async () => {
  for (const c of clients.splice(0)) c.disconnect()
  await ioServer.close()
})

function client(): Promise<GameSocket> {
  const socket: GameSocket = connect(url, { transports: ['websocket'], forceNew: true })
  clients.push(socket)
  return new Promise((resolve) => socket.on('connect', () => resolve(socket)))
}

function nextState(socket: GameSocket, predicate: (s: RoomState) => boolean) {
  return new Promise<RoomState>((resolve) => {
    const handler = (s: RoomState) => {
      if (!predicate(s)) return
      socket.off('room:state', handler)
      resolve(s)
    }
    socket.on('room:state', handler)
  })
}

describe('realtime rooms', () => {
  it('TV and two phones see the same player list', async () => {
    const tv = await client()
    const { code } = await new Promise<{ code: string }>((resolve, reject) =>
      tv.emit('room:host', {}, (r) => (r.ok ? resolve(r.data) : reject(new Error(r.error)))),
    )

    const tvSeesTwo = nextState(tv, (s) => s.players.length === 2)
    const phone1 = await client()
    const phone2 = await client()
    const phone1SeesTwo = nextState(phone1, (s) => s.players.length === 2)

    const join = (s: GameSocket, name: string, id: string) =>
      new Promise((resolve) => s.emit('room:join', { code, name, playerId: id }, resolve))
    await join(phone1, 'Ana', 'p1')
    await join(phone2, 'Luis', 'p2')

    const [tvState, phoneState] = await Promise.all([tvSeesTwo, phone1SeesTwo])
    expect(tvState.players.map((p) => p.name)).toEqual(['Ana', 'Luis'])
    expect(phoneState).toEqual(tvState)
  })

  it('reports errors through the ack', async () => {
    const phone = await client()
    const result = await new Promise((resolve) =>
      phone.emit('room:join', { code: 'ZZZZ', name: 'Ana', playerId: 'p1' }, resolve),
    )
    expect(result).toEqual({ ok: false, error: 'Room not found' })
  })
})
