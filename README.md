# Krikbuzz Live

**Every ball. Every moment.** Krikbuzz Live is a mobile-friendly cricket match centre with a live scoreboard, sequenced ball feed, next-over predictions, fan leaderboard, chat, and an AI match assistant. The repository includes an always-running simulated India vs Australia T20 demo match with the fixed id `demo`.

> The demo uses generated cricket deliveries; it is not connected to an official match-data provider. Gemini, MongoDB, and Redis require their own service accounts and environment values. Do not commit those credentials.

## What the app includes

- Live score, wickets, legal-ball overs, run rate, current batting and bowling figures
- Ball-by-ball commentary and replay after reconnect
- Optional spoken live commentary through the browser’s speech synthesis support
- Authenticated fan accounts and server-enforced admin role
- Next-over run predictions, locked at the first delivery, including a wide or no-ball
- Scoring of 10 points for the exact bucket and 3 for an adjacent bucket
- Leaderboard, persistent chat history, realtime chat messages, chat rate limits, and moderation
- Ask the Match answers calculated from stored match data, with unsupported questions refused
- Optional Gemini commentary, moderation, Q&A phrasing, and innings highlights
- Optional MongoDB persistence and Redis Pub/Sub for multiple API instances
- PWA manifest and responsive layouts

## Product screenshots and walkthrough

The images and recording below are copied into this repository, so they remain available when the README is viewed from GitHub or another computer.

### Home page

![Krikbuzz Live home page with the live match card](docs/media/krikbuzz-home.png)

### Live match centre

![India vs Australia scoreboard, scorecard, Ask the Match, leaderboard, and fan chat](docs/media/krikbuzz-match-centre.png)

### Ball feed and predictions

![Ball-by-ball feed with voice control, fan chat, and next-over prediction buckets](docs/media/krikbuzz-match-details.png)

### Screen recording

[![Watch the video](https://drive.google.com/file/d/1NlJTlW21bUk_fpNy8rsRe0wX1Pum_LuV/view?usp=drive_link)]([https://youtu.be](https://drive.google.com/file/d/1NlJTlW21bUk_fpNy8rsRe0wX1Pum_LuV/view?usp=drive_link))

The recording demonstrates the live match experience in a browser. The images are static captures from the same local demo session.

## Architecture

```mermaid
flowchart LR
  Browser[React browser client] <-->|HTTP API| API[Express API]
  Browser <-->|WebSocket replay and live events| Hub[WebSocket hub]
  API --> Store[(MongoDB or local JSON)]
  Simulator[Simulator leader] --> Store
  Simulator --> Hub
  Hub <-->|Optional Pub/Sub| Redis[(Redis)]
  Simulator -. optional .-> Gemini[Gemini API]
  API -. optional .-> Gemini
```

The simulator stores each ball and updates the match before broadcasting it. A WebSocket connection joins the room in replay mode, loads stored deliveries after the client’s last sequence number, and then sends live events buffered during replay. Ball messages include a match snapshot so connected clients can update the score without one HTTP request per fan per ball. Commentary runs after the ball is broadcast and is saved when available.

### Technology

- **Client:** React 18, Vite, React Router, Axios, Framer Motion, Lucide React
- **API:** Node.js, Express, Zod, JWT, bcryptjs
- **Realtime:** native WebSocket server using `ws`
- **Database:** MongoDB with Mongoose; a JSON file store is available for single-process local development
- **AI:** Gemini REST API when `GEMINI_API_KEY` is set; deterministic fallbacks otherwise
- **Scale-out:** optional Redis Pub/Sub and a simulator leader lease
- **Tests:** Node test runner, Supertest, and a 50-client WebSocket contract test

## Repository layout

```text
.
├── backend/
│   ├── src/
│   │   ├── config/          # Environment and database setup
│   │   ├── controllers/     # Auth, match, prediction, chat, and AI handlers
│   │   ├── middleware/      # Authentication, admin, validation errors, limits
│   │   ├── models/          # User, match, ball, prediction, and chat schemas
│   │   ├── routes/          # HTTP routes
│   │   ├── services/        # Persistence, simulation, sockets, AI, match Q&A
│   │   ├── tests/           # Contract and realtime tests
│   │   └── utils/           # Cricket calculations
│   └── .env.example
├── frontend/
│   ├── public/              # PWA manifest and icon
│   └── src/
│       ├── components/      # Navigation, match cards, scoreboard
│       ├── context/         # Auth state
│       ├── hooks/           # Reconnecting, replay-aware live match hook
│       ├── pages/           # Home, match centre, auth
│       └── services/        # API client
├── docs/media/             # Screenshots and walkthrough recording
├── render.yaml             # Render backend Blueprint
├── vercel.json             # Vercel static frontend build and SPA routing
└── package.json            # Workspace commands
```

## Requirements

- Node.js 20 or newer (Node 22 LTS is a good choice)
- npm 10 or newer
- Git for cloning or deploying from GitHub
- MongoDB is optional for local development. Without it, data is written to `backend/data/demo.json`.
- Gemini and Redis are optional integrations. Their functionality requires credentials and a reachable service.

Check installed versions:

```sh
node --version
npm --version
git --version
```

## Run locally on this computer

From the repository root, install dependencies, create the backend environment file, then start both development servers:

```sh
npm install
cp backend/.env.example backend/.env
npm run dev
```

On Windows PowerShell, use this copy command instead:

```powershell
Copy-Item backend/.env.example backend/.env
```

Open the frontend at <http://localhost:5173>. The API is at <http://localhost:4000>, and the health endpoint is <http://localhost:4000/api/health>. Keep the terminal running while you use the app. Press **Ctrl+C** to stop both services.

The development frontend proxies `/api` and `/ws` to the local API. You normally do not need to set `VITE_API_URL` or `VITE_WS_URL` for local use.

### Local admin account

Open `backend/.env` and change `ADMIN_EMAIL` to the email address you intend to use for your first admin account. Sign up with that exact email through the app. That account receives the `admin` role; other new accounts receive the `fan` role. Do not use the sample value in a public deployment.

### Optional local services

To use MongoDB locally, put a reachable MongoDB URI in `backend/.env` as `MONGODB_URI`. When the variable is empty, the app uses the persistent JSON development store. For Gemini, put a provider key in `GEMINI_API_KEY`. For Redis, set `REDIS_URL` to a Redis connection URL.

## Open the development app on another device on the same Wi-Fi

This lets a phone, tablet, or another computer access the development server hosted on your computer. It is for local testing, not a public deployment.

1. Connect both devices to the same Wi-Fi network.
2. Find the development computer’s **local IPv4 address**. On macOS, open **System Settings → Wi-Fi → Details** or run `ipconfig getifaddr en0` in Terminal. On Windows, run `ipconfig` and read the IPv4 address for the active Wi-Fi adapter. On Linux, run `hostname -I`.
3. Start the app from the repository root:

   ```sh
   npm run dev
   ```

4. On the phone or other device, open `http://<computer-ip>:5173`. For example, if the computer address is `192.168.1.24`, open `http://192.168.1.24:5173`.
5. If the page does not load, allow incoming connections to ports **5173** and **4000** in the computer’s firewall, and confirm both devices are on the same network. Some guest Wi-Fi networks isolate devices from each other.

Vite is configured to listen on `0.0.0.0`, so it accepts connections from the local network. Its API and WebSocket proxy forwards app traffic to port 4000 on the same development computer. Do not share this development server over public Wi-Fi or the internet.

## Environment variables

Use `backend/.env.example` as the local backend template and `frontend/.env.example` for frontend build variables. Keep `.env` files out of Git.

| Variable                | Used by        | Purpose                                                                                |
| ----------------------- | -------------- | -------------------------------------------------------------------------------------- |
| `PORT`                  | Backend        | HTTP and WebSocket port; defaults to `4000`.                                           |
| `FRONTEND_URL`          | Backend        | Allowed frontend origin for CORS.                                                      |
| `MONGODB_URI`           | Backend        | MongoDB connection string. Empty means use the local JSON store.                       |
| `JWT_SECRET`            | Backend        | Secret used to sign bearer tokens. Use a long random secret outside local development. |
| `JWT_EXPIRES_IN`        | Backend        | Token lifetime; defaults to `7d`.                                                      |
| `ADMIN_EMAIL`           | Backend        | Email that receives the admin role when signing up.                                    |
| `GEMINI_API_KEY`        | Backend        | Gemini API key for provider-backed AI features. Keep it server-side.                   |
| `GEMINI_MODEL`          | Backend        | Gemini model name; defaults to the value in `.env.example`.                            |
| `REDIS_URL`             | Backend        | Optional Redis connection URL for multi-instance fan-out and simulator leadership.     |
| `SIMULATOR_INTERVAL_MS` | Backend        | Delivery interval; defaults to 2400 ms.                                                |
| `DATA_FILE`             | Backend        | Optional JSON store file path. Used only when MongoDB is unset.                        |
| `VITE_API_URL`          | Frontend build | API origin when frontend and API are hosted separately.                                |
| `VITE_WS_URL`           | Frontend build | WebSocket origin, using `wss://` for HTTPS deployments.                                |

In production, the backend requires `MONGODB_URI`, a non-default `JWT_SECRET`, and `ADMIN_EMAIL`. Set provider secrets in the hosting provider’s environment/secret settings. `VITE_` variables are embedded into client JavaScript at build time; never put database passwords, JWT secrets, or Gemini keys in them.

## Build, format, and tests

```sh
npm run format:check
npm run build
npm test
```

Run `npm run format` to apply the shared Prettier rules. The contract suite currently covers health, auth/roles, sequenced ball storage and replay, legal-ball scoring, prediction locks and scoring, chat authorization/moderation/rate limits, grounded Q&A, and fan-out/replay with 50 WebSocket clients. It uses a temporary JSON store; it does not prove capacity at very large scale or verify a hosted two-instance deployment.

## API reference

All match endpoints use the match id `demo` for this simulator. Examples below use `http://localhost:4000` as the local API origin.

### Public endpoints

| Method | Path                                         | Response or body                                                                 |
| ------ | -------------------------------------------- | -------------------------------------------------------------------------------- |
| `GET`  | `/api/health`                                | `{ "status": "ok" }`                                                             |
| `GET`  | `/api/matches`                               | Match list with score snapshots.                                                 |
| `GET`  | `/api/matches/:id`                           | Match state and current innings player stats.                                    |
| `GET`  | `/api/matches/:id/balls?since=10&limit=1000` | `{ "balls": [...] }`, ordered by increasing sequence after `since`.              |
| `GET`  | `/api/matches/:id/leaderboard`               | Ranked prediction totals.                                                        |
| `GET`  | `/api/matches/:id/chat`                      | Recent persisted fan messages.                                                   |
| `POST` | `/api/matches/:id/ask`                       | Body `{ "question": "Who is the top scorer?" }`; response `{ "answer": "..." }`. |

### Authenticated endpoints

Send `Authorization: Bearer <token>` for these routes.

| Method | Path                           | Body                                                               |
| ------ | ------------------------------ | ------------------------------------------------------------------ |
| `POST` | `/api/auth/signup`             | `{ "email": "fan@example.com", "password": "...", "name": "Fan" }` |
| `POST` | `/api/auth/login`              | `{ "email": "fan@example.com", "password": "..." }`                |
| `POST` | `/api/matches/:id/predictions` | `{ "innings": 1, "over": 1, "bucket": "0-5" }`                     |
| `GET`  | `/api/matches/:id/predictions` | Current user’s prediction history.                                 |
| `POST` | `/api/matches/:id/chat`        | `{ "text": "Great shot!" }`                                        |

Only an authenticated admin can call `POST /api/matches/:id/simulate`. Signup and login responses include a bearer token and a safe user object. Password hashes are never returned. Typical errors include `401` for missing/invalid auth, `403` for a fan attempting admin action, `409` for duplicate/locked predictions, `422` for moderated chat, and `429` for rate limits.

Example health check:

```sh
curl http://localhost:4000/api/health
```

### WebSocket contract

Connect to:

```text
ws://localhost:4000/ws?matchId=demo&since=10
```

Use `wss://` on HTTPS hosting. The client stores the highest processed `seq` and reconnects with that value. The server replays balls in increasing sequence order before flushing buffered live events. Each ball event uses JSON with `type: "ball"`, integer `seq`, match/ball fields, and a score snapshot. The server closes slow consumers above its buffered-output threshold; clients should reconnect with their last sequence to catch up.

## Match simulation and scoring

The simulator runs every 2.4 seconds by default and loops through T20 innings. It generates legal balls, wides, no-balls, byes, leg-byes, batter runs, and wickets. Wides and no-balls add extras without advancing legal-ball count. Overs and run rate use legal balls. An innings ends after 10 wickets or 20 legal overs.

Each stored delivery gets a monotonically increasing match sequence number. Predictions target the next unstarted over and lock on its first delivery, including an illegal delivery. After an over, the API scores exact bucket predictions at 10 points, adjacent buckets at 3, and other buckets at 0. MongoDB enforces the one-prediction-per-user/innings/over constraint with a unique index.

## AI and voice behavior

- **Ball commentary:** the ball is committed and broadcast first; Gemini commentary is requested asynchronously from delivery fields only. A concise factual template is used if Gemini is not configured or unavailable.
- **Ask the Match:** supported facts are calculated from stored balls and match state. Unsupported questions are refused. Gemini may phrase an answer from those facts; output numbers and relevant player/team names are checked, with deterministic answers used as fallback.
- **Chat moderation:** messages are moderated before persistence and broadcast. Gemini moderation requires `GEMINI_API_KEY`. With no key, the app uses a small local abusive-language rule; this fallback is not equivalent to a full provider moderation service.
- **Voice:** the match centre’s **Voice** button uses the browser Web Speech synthesis API to speak visible commentary as it arrives. Speech support and voice availability depend on the browser and device. The button is user-activated and can be switched off to cancel queued speech.
- **Innings summary:** three factual highlights are emitted at innings end. Gemini-generated phrasing is optional; fallback highlights are deterministic.

## Deploy the frontend and backend

The frontend is a static Vite build suited to Vercel. The Express API and persistent WebSocket server run as a separate long-running Node service; do not deploy the socket hub as a short-lived static-only Vercel site. The repo includes `vercel.json` and `render.yaml` as starting configurations.

### 1. Push the project to GitHub

Create a repository and push the project. If the folder is not already a Git repository, run the following from its root and replace the remote URL:

```sh
git init
git add .
git commit -m "Prepare Krikbuzz Live for deployment"
git branch -M main
git remote add origin YOUR_GITHUB_REPOSITORY_URL
git push -u origin main
```

### 2. Prepare MongoDB Atlas

Create a cluster and database user. Add the backend host’s permitted outbound IPs to the Atlas access list. Copy the application connection string into the backend environment as `MONGODB_URI`; use a strong database password and URL-encode any special characters in it. Atlas’s official walkthrough is [Deploy a Free Cluster](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/).

### 3. Deploy the API on Render

1. In Render, choose **New → Blueprint** and connect the GitHub repository.
2. Render reads the root `render.yaml`. Select the available instance plan and create the `krikbuzz-live-api` service.
3. Set `MONGODB_URI`, `ADMIN_EMAIL`, and `FRONTEND_URL`. Add `GEMINI_API_KEY` for provider AI. Add `REDIS_URL` when using Redis-based multi-instance fan-out. Keep all secret values in Render’s environment settings.
4. Deploy and copy the service URL, for example `https://krikbuzz-live-api.onrender.com`.
5. Check `https://<render-service>/api/health` returns `{ "status": "ok" }`.

Render documents Node services at [Deploy a Node Express App](https://render.com/docs/deploy-node-express-app) and environment secrets at [Environment Variables and Secrets](https://render.com/docs/configure-environment-variables).

### 4. Deploy the frontend on Vercel

1. Import the same GitHub repository into Vercel.
2. Keep the repository root as the project root so it uses the root `vercel.json`.
3. Set these Production environment variables, substituting your Render URL:

   ```text
   VITE_API_URL=https://krikbuzz-live-api.onrender.com
   VITE_WS_URL=wss://krikbuzz-live-api.onrender.com
   ```

4. Deploy and copy the Vercel URL, for example `https://your-project.vercel.app`.

### 5. Set CORS and redeploy

In Render, set `FRONTEND_URL` to the exact Vercel origin (scheme and hostname, no route path), save, and redeploy the backend. If you change Vercel environment variables, redeploy the frontend too; Vite reads `VITE_` values at build time. See [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite) and [Vercel Environment Variables](https://vercel.com/docs/environment-variables).

### 6. Verify the hosted app

- Open the Vercel page and reload `/match/demo` directly.
- Confirm the score changes and the connection indicator says live.
- Check the browser’s network tools for an open WebSocket connection to the Render `wss://` endpoint.
- Test signup/login, one prediction, chat moderation, and Ask the Match.
- If Redis is configured, run the same smoke checks against both backend instances and verify each connected fan receives the same event.

### Free-tier availability warning

Free tiers can change and do not promise continuous uptime. Render currently documents that Free web services can spin down after 15 minutes without inbound HTTP requests or incoming WebSocket messages, then take about a minute to wake. Free instance hours and other service limits also apply. The simulator’s outbound ball events alone do not guarantee that the service remains awake. A Vercel frontend URL can remain reachable while its Render backend is waking or unavailable. For a firm continuous-availability requirement through a specific date, select an always-on backend plan and verify all database and Redis service limits for that period. See [Render Free](https://render.com/docs/free).

## Running on multiple API instances

Set the same `REDIS_URL` on each API instance. Redis Pub/Sub distributes match events to each process, and a Redis lease elects one simulator leader. MongoDB remains the durable replay source. Each instance maintains its own WebSocket connections, so use a WebSocket-aware load balancer and reconnect logic. The current local 50-client test is not a benchmark for 100,000 clients; large-scale deployment needs managed WebSocket capacity, monitoring, reconnect-storm tests, and database/load testing.

## Troubleshooting

| Symptom                                  | Things to check                                                                                                                 |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev` cannot start               | Confirm Node/npm versions, run `npm install` from the repo root, and check whether ports 5173 or 4000 are already in use.       |
| Local page loads but match fails         | Keep both dev processes running; check the API health endpoint and terminal logs.                                               |
| Another device cannot open the local app | Use the host computer’s LAN IP, not `localhost`; confirm same Wi-Fi, Vite is bound to `0.0.0.0`, and firewall allows port 5173. |
| API requests fail after deployment       | Check `VITE_API_URL`, Render service status, CORS `FRONTEND_URL`, and whether the backend is still waking from an idle period.  |
| WebSocket shows disconnected             | Check `VITE_WS_URL` begins with `wss://` on HTTPS, Render URL is correct, and backend logs show no upgrade/proxy errors.        |
| MongoDB connection fails                 | Check URI encoding, database user/password, Atlas network access, and backend logs.                                             |
| AI uses template answers                 | Configure a valid server-side `GEMINI_API_KEY`, redeploy, and check backend logs/provider limits.                               |
| Data disappears after a restart          | Local JSON is for local use; use MongoDB for deployed persistence. Render’s service filesystem is not the persistent database.  |
| Voice button does not speak              | Check browser speech synthesis support, device audio output, and whether a speech voice is available.                           |

## Known limitations

- No hosted production URL is included in this repository. A local development session is not a public deployment.
- Provider-backed AI requires a valid Gemini key; deterministic fallbacks keep local development usable without it.
- JSON-file persistence and the local rate-limit counter are single-process development facilities. Use shared services for a multi-instance deployment.
- A passing 50-client local test confirms a contract scenario, not 100,000-client capacity or guaranteed sub-second behavior on every hosting plan.
- The match is simulated; there is no official score feed or push notification service.
