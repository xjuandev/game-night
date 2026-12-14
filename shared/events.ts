// Socket.io event contract shared by the server, the TV and the phones.

export const MAX_PLAYERS = 6
export const MIN_PLAYERS = 2
export const ROOM_CODE_LENGTH = 4

export type GamePhase =
  | 'LOBBY'
  | 'GENERATING'
  | 'PLAYING'
  | 'REVEAL'
  | 'SCOREBOARD'
  | 'END'

export interface PublicPlayer {
  id: string
  name: string
  score: number
  connected: boolean
}

export interface RoomState {
  code: string
  phase: GamePhase
  players: PublicPlayer[]
  tvConnected: boolean
}

export type Ack<T> = (result: { ok: true; data: T } | { ok: false; error: string }) => void

export interface ClientToServerEvents {
  /** TV creates a new room, or re-attaches to an existing one after a reload. */
  'room:host': (payload: { code?: string }, ack: Ack<{ code: string }>) => void
  /** Phone joins a room. `playerId` is kept in localStorage so a reload rejoins as the same player. */
  'room:join': (
    payload: { code: string; name: string; playerId: string },
    ack: Ack<{ code: string; playerId: string }>,
  ) => void
}

export interface ServerToClientEvents {
  'room:state': (state: RoomState) => void
  'room:closed': () => void
}
