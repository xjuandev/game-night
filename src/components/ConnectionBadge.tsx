export function ConnectionBadge({ connected }: { connected: boolean }) {
  return (
    <span
      className={`rounded-full px-4 py-1 text-sm font-semibold ${
        connected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
      }`}
    >
      {connected ? 'Connected' : 'Reconnecting…'}
    </span>
  )
}
