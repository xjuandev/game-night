import { io, type Socket } from 'socket.io-client'
import { useEffect, useState } from 'react'
import type {
  ClientToServerEvents,
  RoomState,
  ServerToClientEvents,
} from '../../shared/events.ts'

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>

let socket: GameSocket | undefined

/** One shared connection per tab. Browser only. */
export function getSocket(): GameSocket {
  socket ??= io({ transports: ['websocket', 'polling'] })
  return socket
}

/** Tracks the connection and the latest room state pushed by the server. */
export function useRoomSocket(onConnect: (socket: GameSocket) => void) {
  const [connected, setConnected] = useState(false)
  const [room, setRoom] = useState<RoomState | null>(null)
  const [closed, setClosed] = useState(false)

  useEffect(() => {
    const s = getSocket()
    const handleConnect = () => {
      setConnected(true)
      // Runs again after every reconnect, so the server re-attaches us to the room.
      onConnect(s)
    }
    const handleDisconnect = () => setConnected(false)
    const handleClosed = () => setClosed(true)

    s.on('connect', handleConnect)
    s.on('disconnect', handleDisconnect)
    s.on('room:state', setRoom)
    s.on('room:closed', handleClosed)
    if (s.connected) handleConnect()

    return () => {
      s.off('connect', handleConnect)
      s.off('disconnect', handleDisconnect)
      s.off('room:state', setRoom)
      s.off('room:closed', handleClosed)
    }
    // onConnect is read once per mount on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return { connected, room, closed }
}

/** Stable id for this phone, so a reload rejoins as the same player. */
export function getPlayerId(): string {
  const key = 'game-night:player-id'
  let id = localStorage.getItem(key)
  if (!id) {
    // crypto.randomUUID only exists on HTTPS/localhost; phones on the LAN use plain HTTP.
    id = Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join('')
    localStorage.setItem(key, id)
  }
  return id
}
