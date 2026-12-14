import {
  MAX_PLAYERS,
  ROOM_CODE_LENGTH,
  type GamePhase,
  type RoomState,
} from '../shared/events.ts'

// No I or O: they read like 1 and 0 on a TV across the room.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const MAX_NAME_LENGTH = 16
/** A room with nobody connected is removed after this long. */
export const ROOM_IDLE_TTL_MS = 30 * 60 * 1000
/** A player who drops in the lobby keeps the seat this long (enough for a reload). */
export const LOBBY_GRACE_MS = 20 * 1000

export interface Player {
  id: string
  name: string
  score: number
  connected: boolean
  disconnectedAt?: number
}

export interface Room {
  code: string
  phase: GamePhase
  players: Player[]
  tvConnected: boolean
  lastActiveAt: number
}

export class RoomError extends Error {}

export class RoomStore {
  private rooms = new Map<string, Room>()
  private random: () => number
  private now: () => number

  constructor(options: { random?: () => number; now?: () => number } = {}) {
    this.random = options.random ?? Math.random
    this.now = options.now ?? Date.now
  }

  get size() {
    return this.rooms.size
  }

  get(code: string): Room | undefined {
    return this.rooms.get(normalizeCode(code))
  }

  create(): Room {
    let code = ''
    for (let attempt = 0; attempt < 50; attempt++) {
      code = Array.from(
        { length: ROOM_CODE_LENGTH },
        () => CODE_ALPHABET[Math.floor(this.random() * CODE_ALPHABET.length)],
      ).join('')
      if (!this.rooms.has(code)) break
    }
    if (this.rooms.has(code)) throw new RoomError('Could not allocate a room code')

    const room: Room = {
      code,
      phase: 'LOBBY',
      players: [],
      tvConnected: true,
      lastActiveAt: this.now(),
    }
    this.rooms.set(code, room)
    return room
  }

  /** Re-attach the TV to a room after a reload. */
  attachTv(code: string): Room {
    const room = this.require(code)
    room.tvConnected = true
    room.lastActiveAt = this.now()
    return room
  }

  detachTv(code: string) {
    const room = this.get(code)
    if (!room) return
    room.tvConnected = false
    room.lastActiveAt = this.now()
  }

  join(code: string, rawName: string, playerId: string): { room: Room; player: Player } {
    const room = this.require(code)
    const name = cleanName(rawName)
    if (!name) throw new RoomError('Pick a name')
    if (!playerId) throw new RoomError('Missing player id')

    // Same device coming back (reload, Wi-Fi drop): keep its score.
    const existing = room.players.find((p) => p.id === playerId)
    if (existing) {
      if (room.players.some((p) => p !== existing && sameName(p.name, name))) {
        throw new RoomError('That name is taken')
      }
      existing.name = name
      existing.connected = true
      existing.disconnectedAt = undefined
      room.lastActiveAt = this.now()
      return { room, player: existing }
    }

    if (room.phase !== 'LOBBY') throw new RoomError('This game already started')
    if (room.players.length >= MAX_PLAYERS) throw new RoomError('This room is full')
    if (room.players.some((p) => sameName(p.name, name))) {
      throw new RoomError('That name is taken')
    }

    const player: Player = { id: playerId, name, score: 0, connected: true }
    room.players.push(player)
    room.lastActiveAt = this.now()
    return { room, player }
  }

  disconnect(code: string, playerId: string) {
    const room = this.get(code)
    const player = room?.players.find((p) => p.id === playerId)
    if (!room || !player) return
    player.connected = false
    player.disconnectedAt = this.now()
    room.lastActiveAt = this.now()
  }

  /**
   * Free lobby seats of players gone past the grace period, and remove rooms
   * nobody has touched for a while.
   */
  prune(): { removedRooms: string[]; changedRooms: string[] } {
    const removed: string[] = []
    const changed: string[] = []
    const now = this.now()
    const cutoff = now - ROOM_IDLE_TTL_MS
    for (const room of this.rooms.values()) {
      if (room.phase === 'LOBBY') {
        const before = room.players.length
        room.players = room.players.filter(
          (p) => p.connected || now - (p.disconnectedAt ?? now) < LOBBY_GRACE_MS,
        )
        if (room.players.length !== before) changed.push(room.code)
      }
      const someoneHere = room.tvConnected || room.players.some((p) => p.connected)
      if (!someoneHere && room.lastActiveAt < cutoff) {
        this.rooms.delete(room.code)
        removed.push(room.code)
      }
    }
    return { removedRooms: removed, changedRooms: changed.filter((c) => !removed.includes(c)) }
  }

  private require(code: string): Room {
    const room = this.get(code)
    if (!room) throw new RoomError('Room not found')
    return room
  }
}

export function toRoomState(room: Room): RoomState {
  return {
    code: room.code,
    phase: room.phase,
    tvConnected: room.tvConnected,
    players: room.players.map(({ id, name, score, connected }) => ({
      id,
      name,
      score,
      connected,
    })),
  }
}

export function normalizeCode(code: string) {
  return code.trim().toUpperCase()
}

function cleanName(name: string) {
  return name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH)
}

function sameName(a: string, b: string) {
  return a.localeCompare(b, undefined, { sensitivity: 'base' }) === 0
}
