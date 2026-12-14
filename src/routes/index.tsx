import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { ROOM_CODE_LENGTH } from '../../shared/events.ts'

export const Route = createFileRoute('/')({ component: Home })

function Home() {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const ready = code.trim().length === ROOM_CODE_LENGTH

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-10 p-6">
      <header className="text-center">
        <h1 className="text-5xl font-black tracking-tight">Game Night</h1>
        <p className="mt-3 text-lg text-white/70">
          An AI host runs a party game on your TV. Everyone plays from their phone.
        </p>
      </header>

      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready) navigate({ to: '/play', search: { code: code.trim().toUpperCase() } })
        }}
      >
        <label htmlFor="code" className="text-sm font-semibold uppercase tracking-widest text-white/60">
          Join a game
        </label>
        <input
          id="code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
          maxLength={ROOM_CODE_LENGTH}
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="ABCD"
          className="rounded-2xl bg-white/10 px-5 py-4 text-center text-4xl font-black tracking-[0.4em] outline-none ring-2 ring-transparent focus:ring-fuchsia-400"
        />
        <button
          type="submit"
          disabled={!ready}
          className="rounded-2xl bg-fuchsia-500 px-5 py-4 text-xl font-bold disabled:opacity-40"
        >
          Join
        </button>
      </form>

      <div className="text-center">
        <Link to="/tv" className="text-white/70 underline underline-offset-4 hover:text-white">
          Host a game on this screen (TV)
        </Link>
      </div>
    </main>
  )
}
