<p align="center">
  <img src="src/assets/img/UIT.jpg" alt="University of Information Technology logo" width="140">
</p>

<h1 align="center">Telegram UIT Timetable Bot</h1>

A Telegram bot that answers timetable questions for UIT students. Send it your section
command and it reads the current date and time, looks at that section's timetable, and
tells you which class is next instead of making you decode a grid.

Timetables come from the database that the
[UIT Timetable Dashboard](https://github.com/NarihitoM/UIT-Timetable-Ai-Agent-Dashboard)
publishes to, so changing a class needs no commit or deploy here.

# Stacks
- Telegram Bot API (webhook, no polling)
- Groq
- LangGraph
- Redis
- Postgres (Neon) via Prisma
- Express on Vercel serverless

# Scope

What it does:
- Answers "what is my next class" for every section in the active half of the academic year
- Updates `/help` and the Telegram command menu when the active half changes
- Changes half by itself on the start dates set in the dashboard, checked on every request and once a day at 18:00 UTC (00:30 in Myanmar)
- Sends a pause message while new timetables are being added
- Remembers the last few turns per chat, so follow up questions work
- Works in private chats, groups and channels
- Rate limits each chat to one agent request every 30 seconds

What it does not do:
- Edit or upload timetables. That happens in the dashboard
- Notify or remind you. It only answers when asked
- Handle photos, voice or documents. Text commands only

# Architecture

```
Telegram → /webhook → controller → section agent → answer
                          │
                          ├─ redis: dedupes updates, rate limits per chat, remembers the command menu
                          ├─ dashboard database: active half, pause, published classes
                          └─ postgres: last 6 turns of chat memory
```

The controller matches the command against the active half's sections, so a wrong section
is a routing bug rather than a hallucination. The section agent gets only that section's
timetable in the system prompt.

The bot only reads the `dashboard` schema. Its tables and migrations belong to the
dashboard repo.

# Folder Structure

```

├── prisma/
│   ├── migrations/                     # Generated migration history
│   └── schema/
│       ├── chat.prisma                 # Chat model, one row per message
│       └── main.prisma                 # Generator and datasource
├── src/
│   ├── Agent/
│   │   ├── telegram.model.ts           # Groq model instances
│   │   ├── telegram.state.ts           # LangGraph state annotation
│   │   └── telegram.workflow.ts        # Section agent
│   ├── config/
│   │   └── env.ts                      # Loads .env
│   ├── data/                           # Old markdown timetables, no longer read by the bot
│   ├── lib/
│   │   ├── memory.ts                   # Loads and saves chat history
│   │   ├── prisma.ts                   # Prisma client
│   │   ├── redis.ts                    # Redis client
│   │   ├── telegram.ts                 # Bot instance
│   │   ├── timetable.ts                # Reads the active half and published classes
│   │   └── timetable-markdown.ts       # Turns classes into the text the agent reads
│   ├── modules/
│   │   ├── telegram.command.ts         # Fixed commands, command matching, /help text
│   │   ├── telegram.controller.ts      # Webhook handler, dedupe, rate limit
│   │   ├── telegram.menu.ts            # Keeps the Telegram command menu up to date
│   │   └── telegram.route.ts           # Route definition
│   ├── prompt/
│   │   └── systemprompt.ts             # Section agent prompts
│   ├── shared/middlewares/
│   │   └── telegramchannel.middleware.ts
│   ├── constants.ts                    # Limits and timings
│   ├── dev-server.ts                   # Local listener
│   └── index.ts                        # Express app, exported for serverless
└── vercel.json
```

Sections are added in the dashboard. Their commands show up here once their half is active.

# Commands

| Command | What it does |
|---------|--------------|
| `/start` | Intro message |
| `/help` | Lists every section command |
| `/contributors` | Credits |
| `/sourcecode` | Link to this repo |
| `/sem1_a`, `/sem5_ke`, `/master` and so on | Timetable for that section, when its half is active |

# Development

```bash
npm install
npx prisma generate
npm run dev          # local server on :3000
npm test             # vitest
npm run typecheck
```

Set `TIMETABLE_DATABASE_URL` to the dashboard's database. If it is empty, the bot looks for the
timetables in `DATABASE_URL`.

Copy `.env.example` to `.env` and fill it in. See `.env.example` for the full list.
