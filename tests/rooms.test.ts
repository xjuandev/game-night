import { describe, expect, it } from 'vitest'
import { MAX_PLAYERS } from '../shared/events.ts'
import { LOBBY_GRACE_MS, ROOM_IDLE_TTL_MS, RoomError, RoomStore, toRoomState } from '../server/rooms.ts'

function makeStore() {
  let t = 1_000
  const clock = { advance: (ms: number) => (t += ms) }
  const store = new RoomStore({ now: () => t })
  return { store, clock }
}

describe('RoomStore', () => {
  it('creates rooms with unique 4-letter codes without I or O', () => {
    const { store } = makeStore()
    const codes = new Set(Array.from({ length: 200 }, () => store.create().code))
    expect(codes.size).toBe(200)
    for (const code of codes) expect(code).toMatch(/^[A-HJ-NP-Z]{4}$/)
  })

  it('lets players join with any letter case and lists them', () => {
    const { store } = makeStore()
    const { code } = store.create()
    store.join(code.toLowerCase(), '  Ana  ', 'p1')
    store.join(code, 'Luis', 'p2')
    expect(toRoomState(store.get(code)!).players.map((p) => p.name)).toEqual(['Ana', 'Luis'])
  })

  it('rejects unknown rooms, empty names and duplicate names', () => {
    const { store } = makeStore()
    const { code } = store.create()
    store.join(code, 'Ana', 'p1')
    expect(() => store.join('ZZZZ', 'Bo', 'p2')).toThrow(RoomError)
    expect(() => store.join(code, '   ', 'p2')).toThrow('Pick a name')
    expect(() => store.join(code, 'ana', 'p2')).toThrow('That name is taken')
  })

  it(`caps the room at ${MAX_PLAYERS} players`, () => {
    const { store } = makeStore()
    const { code } = store.create()
    for (let i = 0; i < MAX_PLAYERS; i++) store.join(code, `P${i}`, `id${i}`)
    expect(() => store.join(code, 'Extra', 'extra')).toThrow('This room is full')
  })

  it('rejoins the same player id instead of adding a new seat', () => {
    const { store } = makeStore()
    const { code } = store.create()
    store.join(code, 'Ana', 'p1')
    const room = store.get(code)!
    room.phase = 'PLAYING'
    room.players[0].score = 300
    store.disconnect(code, 'p1')
    expect(room.players[0].connected).toBe(false)

    const { player } = store.join(code, 'Ana', 'p1')
    expect(player.connected).toBe(true)
    expect(player.score).toBe(300)
    expect(room.players).toHaveLength(1)
  })

  it('keeps a lobby seat through a reload, then frees it after the grace period', () => {
    const { store, clock } = makeStore()
    const { code } = store.create()
    store.join(code, 'Ana', 'p1')
    store.join(code, 'Bo', 'p2')
    store.disconnect(code, 'p1')
    clock.advance(LOBBY_GRACE_MS - 1)
    expect(store.prune().changedRooms).toEqual([])
    store.join(code, 'Ana', 'p1') // reload
    expect(store.get(code)!.players.map((p) => p.name)).toEqual(['Ana', 'Bo'])

    store.disconnect(code, 'p2')
    clock.advance(LOBBY_GRACE_MS)
    expect(store.prune().changedRooms).toEqual([code])
    expect(store.get(code)!.players.map((p) => p.name)).toEqual(['Ana'])
  })

  it('blocks new players once the game started', () => {
    const { store } = makeStore()
    const { code } = store.create()
    store.get(code)!.phase = 'PLAYING'
    expect(() => store.join(code, 'Late', 'p9')).toThrow('This game already started')
  })

  it('prunes rooms only when nobody is connected and they went idle', () => {
    const { store, clock } = makeStore()
    const { code } = store.create()
    clock.advance(ROOM_IDLE_TTL_MS + 1)
    expect(store.prune().removedRooms).toEqual([]) // TV still connected

    store.detachTv(code)
    clock.advance(ROOM_IDLE_TTL_MS - 1)
    expect(store.prune().removedRooms).toEqual([])
    clock.advance(2)
    expect(store.prune().removedRooms).toEqual([code])
    expect(store.get(code)).toBeUndefined()
  })
})
