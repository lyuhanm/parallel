# Campus world and detailed avatars

The homepage, close-up, profile, wardrobe, shared activities, public avatar
cards and face-to-face chat use the same 17-joint character system. Seven
procedurally illustrated stock characters ship with the client. These also
serve visitors and accounts without a usable illustration. The previous rig
lives exclusively under tests/reference-rig for historical regression tests.
A device without WebGL shows an activity illustration.

## Where the data goes

- The signed-in owner's current square illustration is fitted in a dedicated
  browser worker. New illustrations enter the same path. The worker runs
  Python with Pyodide and transfers a GLB to the renderer. Geometry and the
  original image stay on device during fitting. No AI or migration is required.
  Existing 2D generation and outfit-saving permissions and costs still apply.
- Only the current owner's model is reused, keyed by session and image. The
  cache expires five minutes after the last preview closes, or immediately
  on an identity change. Participant fitting uses only visible, same-origin
  community portrait routes with matching IDs and existing server checks.
  It never reuses another participant's model in a later scene. Jobs are
  serialized. Switching accounts disposes renderers and pending jobs.
- On phones and constrained networks the owner can explicitly request
  matching. Other participants retain detailed stock models on those devices.
  The first match downloads roughly 30 MiB of uncompressed runtime packages.
  Stock GLBs and map geometry are requested on demand. The service worker
  caches public assets only. It excludes generated models, personal images,
  fitting runtime files and API responses.
- The pixel campus uses bundled OpenFreeMap / OpenMapTiles / OpenStreetMap
  geography under ODbL 1.0. See public/assets/maps/stanford/NOTICE.json.
  Anonymous ambient walkers are decoration. Only existing authorized
  community results can open another person's card. Visitors can try outfits,
  see the same look on the map, and play a scripted conversation. The
  sample sends no messages and resets on reload or sign-in.
- The optional seven-day planner, preferences and diary are local to this
  browser and scoped by account. Notes and opt-in cues from new, successfully
  sent human messages use bilingual rules. No chat transcript is imported.
  The plan can animate the guest world. For a signed-in account the server
  remains authoritative for activity, presence, messages and shared events.
  The planner does not post or make commitments for anyone.

## Verification and deployment

Use Node 24 with the locked pnpm dependencies. Run pnpm test and pnpm run
build. For local development run node scripts/build-portrait.mjs before
starting the development server and repeat after editing the fitter. The
build verifies pinned package hashes and writes generated assets to the
ignored public/portrait3d/runtime directory. Serve mjs, wasm, whl and zip
files from the application origin. Only the versioned dependency directory
is immutable. Keep the worker import, lock and cache rule in sync.

Check guest and test accounts in both languages. Try profile reload,
rotation, face and outfit cameras, a quick outfit change, gestures, map
navigation, peer selection, a chat, and switching accounts during fitting.
Disable the worker to verify the stock scene stays usable and can retry.
Verify a low-memory phone before relying on automatic fitting. Hair behind
the head and profile depth are inferred. Atypical or obscured faces can
still need review.

Deploy a clean checkout to the existing project. No schema change or new
environment variable is required. To roll back, restore the previous deployment.
