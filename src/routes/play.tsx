import { createFileRoute, Link } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import { ROOM_CODE_LENGTH } from '../../shared/events.ts'
import { getPlayerId, getSocket, useRoomSocket, type GameSocket } from '../lib/socket.ts'
import { ConnectionBadge } from '../components/ConnectionBadge.tsx'

export const Route = createFileRoute('/play')({
  validateSearch: (search: Record<string, unknown>): { code: string } => ({
    code: typeof search.code === 'string' ? search.code.trim().toUpperCase() : '',
  }),
  component: PhoneScreen,
})

const NAME_KEY = 'game-night:name'
const joinedKey = (code: string) => `game-night:joined:${code}`

function PhoneScreen() {
  const { code } = Route.useSearch()
  const [name, setName] = useState(() =>
    typeof window === 'undefined' ? '' : (localStorage.getItem(NAME_KEY) ?? ''),
  )
  const [joined, setJoined] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // The last name that joined successfully, used to rejoin after a reconnect.
  const joinedName = useRef<string | null>(null)

  const join = (socket: GameSocket, playerName: string) => {
    setBusy(true)
    socket.emit('room:join', { code, name: playerName, playerId: getPlayerId() }, (result) => {
      setBusy(false)
      if (!result.ok) {
        setJoined(false)
        sessionStorage.removeItem(joinedKey(code))
        joinedName.current = null
        return setError(result.error)
      }
      localStorage.setItem(NAME_KEY, playerName)
      sessionStorage.setItem(joinedKey(code), playerName)
      joinedName.current = playerName
      setError(null)
      setJoined(true)
    })
  }

  const { connected, room, closed } = useRoomSocket((socket) => {
    // Rejoin after a reconnect, or after a reload of this tab.
    joinedName.current ??= sessionStorage.getItem(joinedKey(code))
    if (joinedName.current) join(socket, joinedName.current)
  })

  if (code.length !== ROOM_CODE_LENGTH) {
    return (
      <Shell connected={connected}>
        <p className="text-xl">That room code doesn't look right.</p>
        <Link to="/" className="text-fuchsia-300 underline">
          Try again
        </Link>
      </Shell>
    )
  }

  if (closed) {
    return (
      <Shell connected={connected}>
        <p className="text-xl">This room has closed.</p>
        <Link to="/" className="text-fuchsia-300 underline">
          Join another game
        </Link>
      </Shell>
    )
  }

  if (!joined) {
    return (
      <Shell connected={connected}>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim()) join(getSocket(), name.trim())
          }}
        >
          <p className="text-sm font-semibold uppercase tracking-widest text-white/60">
            Room <span className="text-white">{code}</span>
          </p>
          <label htmlFor="name" className="text-3xl font-black">
            What's your name?
          </label>
          <input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={16}
            autoComplete="nickname"
            className="rounded-2xl bg-white/10 px-5 py-4 text-2xl font-bold outline-none ring-2 ring-transparent focus:ring-fuchsia-400"
          />
          <button
            type="submit"
            disabled={!name.trim() || busy || !connected}
            className="rounded-2xl bg-fuchsia-500 px-5 py-4 text-xl font-bold disabled:opacity-40"
          >
            {busy ? 'Joining…' : "I'm in"}
          </button>
          {error && <p className="text-lg text-red-300">{error}</p>}
        </form>
      </Shell>
    )
  }

  const me = room?.players.find((p) => p.id === getPlayerId())
  return (
    <Shell connected={connected}>
      <p className="text-sm font-semibold uppercase tracking-widest text-white/60">Room {code}</p>
      <p className="text-4xl font-black">You're in, {me?.name ?? joinedName.current}!</p>
      <p className="text-xl text-white/70">Look at the TV. The game starts when everyone is here.</p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {room?.players.map((p) => (
          <li key={p.id} className="rounded-full bg-white/10 px-4 py-1 text-lg">
            {p.name}
          </li>
        ))}
      </ul>
    </Shell>
  )
}

function Shell({ connected, children }: { connected: boolean; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 p-6">
      <header className="flex items-center justify-between">
        <span className="text-lg font-black">Game Night</span>
        <ConnectionBadge connected={connected} />
      </header>
      <div className="flex flex-1 flex-col justify-center gap-4">{children}</div>
    </main>
  )
}
