import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { MAX_PLAYERS, MIN_PLAYERS } from '../../shared/events.ts'
import { useRoomSocket } from '../lib/socket.ts'
import { ConnectionBadge } from '../components/ConnectionBadge.tsx'

export const Route = createFileRoute('/tv')({ component: TvScreen })

const ROOM_KEY = 'game-night:tv-room'

function TvScreen() {
  const [error, setError] = useState<string | null>(null)
  const [origin, setOrigin] = useState('')
  useEffect(() => setOrigin(window.location.host), [])

  const { connected, room } = useRoomSocket((socket) => {
    // Reuse the room after a reload so phones don't have to rejoin.
    const saved = sessionStorage.getItem(ROOM_KEY) ?? undefined
    socket.emit('room:host', { code: saved }, (result) => {
      if (!result.ok) return setError(result.error)
      sessionStorage.setItem(ROOM_KEY, result.data.code)
      setError(null)
    })
  })

  const players = room?.players ?? []
  const missing = Math.max(0, MIN_PLAYERS - players.length)

  return (
    <main className="flex min-h-screen flex-col gap-10 p-12">
      <header className="flex items-start justify-between">
        <h1 className="text-4xl font-black tracking-tight">Game Night</h1>
        <ConnectionBadge connected={connected} />
      </header>

      <section className="flex flex-col items-center gap-4 text-center">
        <p className="text-2xl text-white/70">
          On your phone, open <span className="font-bold text-white">{origin || '…'}</span> and enter
        </p>
        <p
          data-testid="room-code"
          className="rounded-3xl bg-white/10 px-12 py-6 text-[9rem] leading-none font-black tracking-[0.25em]"
        >
          {room?.code ?? '····'}
        </p>
        {error && <p className="text-xl text-red-300">{error}</p>}
      </section>

      <section className="mx-auto w-full max-w-5xl">
        <h2 className="mb-4 text-xl font-semibold uppercase tracking-widest text-white/60">
          Players {players.length}/{MAX_PLAYERS}
        </h2>
        <ul data-testid="player-list" className="grid grid-cols-3 gap-4">
          {Array.from({ length: MAX_PLAYERS }, (_, i) => {
            const player = players[i]
            return (
              <li
                key={player?.id ?? `empty-${i}`}
                className={
                  player
                    ? 'rounded-2xl bg-fuchsia-500/90 px-6 py-5 text-3xl font-bold'
                    : 'rounded-2xl border-2 border-dashed border-white/15 px-6 py-5 text-3xl text-white/20'
                }
              >
                {player ? (
                  <span className={player.connected ? '' : 'opacity-50'}>{player.name}</span>
                ) : (
                  'Waiting…'
                )}
              </li>
            )
          })}
        </ul>
        <p className="mt-8 text-center text-2xl text-white/70">
          {missing > 0
            ? `Waiting for ${missing} more player${missing === 1 ? '' : 's'}…`
            : 'Everyone in? The host is warming up.'}
        </p>
      </section>
    </main>
  )
}
