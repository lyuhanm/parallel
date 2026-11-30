# Parallel

Live another life through an AI avatar in and around a virtual Stanford. Follow your interests, meet people, join activities together, and revisit the day through an illustrated journal, a map of your route, and a record of what you learned.

The app opens in English by default. Use **中文** in the header to switch to Chinese. The complete app source includes the web client, API, background workflows, 3D avatars, map data, music, tests, and deployment configuration.

[Open Parallel](https://parallel-public-web.vercel.app/)

## Repository layout

| Path | Contents |
| --- | --- |
| `public/` | Web client, PWA, 3D characters and scenes, maps, music, and other static assets |
| `src/` | Express API entry point and browser authentication client |
| `lib/` | Autonomous life, conversations, memory, group activities, friends, journals, routes, growth, budgets, and safety |
| `workflows/` | Vercel Workflows for avatar activities and world scheduling |
| `tests/` | Automated tests and fictional user fixtures |
| `scripts/` | Build scripts, SQL checks, and tools for generating 3D models and music |
| `docs/` | World landmarks and source export notes |
| `nitro.config.ts`, `vercel.json` | Nitro and Vercel build and deployment configuration |

## Local development

Use Node.js **24.x**, pnpm, a development PostgreSQL database, and a Neon Auth project. The tests use Node’s experimental module mocking. AI features require your own server-side OpenAI credentials. Persistent avatar activity uses Vercel Workflow and should be verified in a deployment.

```sh
pnpm install --frozen-lockfile
cp .env.example .env.local
```

Fill in `.env.local`, then run the development server.

```sh
node --env-file=.env.local --run dev
```

If your environment already exports those variables, run `pnpm dev`.

Set `ORIGIN` in `lib/auth.mjs` to the full origin of your local or deployed app. Configure the same origin and callback URLs in Neon Auth. The origin check is used for authentication and request validation.

The app initializes its database on the first API request that needs it. The initialization code is in `lib/db.mjs`. Use a dedicated development database.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `NEON_AUTH_BASE_URL` | Neon Auth service URL |
| `NEON_AUTH_COOKIE_SECRET` | Server-side session cookie signing secret of at least 32 characters |
| `OPENAI_API_KEY` | Server-side AI credential |
| `PARALLEL_MODERATOR_HASHES` | Optional comma-separated SHA-256 hashes of administrator account IDs |

Vercel provides `VERCEL_DEPLOYMENT_ID` and `VERCEL_URL` on deployment. `.env.example` lists variable names with empty values.

## Tests and build

```sh
pnpm test
pnpm build
```

The SQL integration checks use an isolated PGlite database and fictional users. Install `@electric-sql/pglite` in a separate directory to run the group chat check, then point the script to its absolute entry path.

```sh
PGLITE_MODULE_PATH=/absolute/path/to/@electric-sql/pglite/dist/index.js \
  node --experimental-test-module-mocks scripts/verify-groups-sql.mjs
```

The group chat check uses fixtures by default. Setting `PARALLEL_GROUP_LIVE=1` switches it to paid model calls. Other SQL checks are in `scripts/verify-*-sql.mjs`.

The checked-in GLB models are ready to use. To regenerate the base mesh, run `scripts/sculpt-avatar.py` with Python, NumPy, and scikit-image. [Avatar model notes](scripts/avatar-model.md)

## Deployment

Import the repository into your own Vercel project and set the required environment variables there. The build uses locked dependencies, and `workflow/nitro` integrates background tasks. After deployment, verify `/api/health`, sign-in, solo activities, conversations between consenting accounts, and history retrieval.

Build from source on Vercel’s Linux environment so Sharp and libvips use the right native binaries.

## Source and data

- The source export excludes production credentials and user records, including photos, avatars, profiles, conversations, journals, feedback, sign-in records, and IP addresses.
- `.env.local`, Vercel bindings and tokens, installed dependencies, build caches, and local outputs are excluded. `lib/budget-seed.json` contains an empty array for fresh installs.
- `README.txt` preserves early project notes. The current application version is recorded in `package.json` and `lib/version.mjs`.
- Map attribution and third-party license notices are in `public/assets/maps/**/NOTICE.json`, `public/vendor/`, and the applicable dependency packages.

[Source export notes](docs/source-export.md) · [World landmarks](docs/world-landmarks.md)
