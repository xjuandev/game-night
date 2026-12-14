# Game Night

An AI host runs a party game show on your TV. Everyone plays from their phone, and every round's interface is drawn live by the model with [OpenUI](https://openui.com).

Built for the **Burn the Chat** OpenUI Buildathon (Wildcard track).

## How it works

- The TV opens `/tv` and shows a 4-letter room code.
- Each player opens the site on their phone, enters the code and a name (2–6 players, no accounts).
- The server owns the game state, timers and scores. The model only writes the round content and the OpenUI screens for the TV and the phones. *(Rounds are in progress.)*

```text
Phones (/play) ──Socket.io──┐
                            ├── One Node process
TV (/tv) ──────Socket.io────┘     ├─ TanStack Start (SSR + routes)
                                  ├─ Socket.io on the same HTTP server
                                  ├─ Game engine
                                  └─ Round generator (TanStack AI + OpenUI)
```

## Run it locally

Requires Node 22.12 or newer.

```bash
npm install
cp .env.example .env
npm run dev
```

Vite prints a **Network** URL (for example `http://192.168.1.20:3000`). Open `/tv` from that URL on the laptop connected to the TV, so the join address shown on screen works for phones on the same Wi-Fi.

## Production

```bash
npm run build
npm start
```

`server/index.ts` serves the built assets, passes other requests to TanStack Start and hosts Socket.io on the same port (`PORT`, default 3000). Deploy to a host that keeps WebSocket connections open, such as Railway.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with Socket.io, reachable on the LAN |
| `npm run build` | Production build into `dist/` |
| `npm start` | Production server |
| `npm test` | Vitest: room logic and realtime tests |
| `npm run typecheck` | TypeScript check |

## Credits

- Scaffolded with the TanStack CLI (TanStack Start, TanStack Router).
- Libraries: React, Socket.io, Tailwind CSS, `@hono/node-server`, `sirv`, Vitest.

## AI assistance

This project is built with the help of Claude Code (Anthropic). Every change is reviewed before it is committed.

## License

[MIT](LICENSE) © 2026 xjuandev. Use it for anything; just keep the copyright notice and credit this project.
