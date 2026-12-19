# Campus world and detailed avatars

The homepage, close-up, profile, wardrobe, shared activities, public avatar
cards and face-to-face chat use the same 17-joint character system. Seven
procedurally illustrated stock characters ship with the client. These also
serve visitors and accounts without a usable illustration. The previous rig
lives exclusively under tests/reference-rig for historical regression tests.
A device without WebGL shows an activity illustration.

## Where the data goes

- Real 2D portraits come from the saved avatar image, via the current
  account or the authorized peer endpoint. Viewing a person never calls
  image generation. Only visitors and labelled sample walkers use SVG art.
- The signed-in owner's current square illustration is fitted in a dedicated
  browser worker if no saved model is available. The worker runs
  Python with Pyodide and transfers a GLB to the renderer. Geometry and the
  original image stay on device during fitting. No AI or migration is required.
  Existing 2D generation and outfit-saving permissions and costs still apply.
- A signed-in owner can reopen the same 3D model directly, including in
  the wardrobe. The last model stays in memory for five minutes after the
  last view closes. IndexedDB stores a single encrypted owner model with
  no application expiry. Decryption requires the same signed-in account and
  exact current illustration. No raw image, decryption key, account ID or
  participant model is saved in this record. Changing the portrait, signing
  out, switching accounts or deleting the account clears the local model.
  If IndexedDB is unavailable the encrypted tab fallback lasts up to two
  hours. A valid old tab record can migrate to IndexedDB. Browser eviction,
  clearing site data, a new device or an incompatible model update may
  require fitting again. Neither storage nor fitting is needed to use
  the detailed catalogue rig.
  With separate cloud permission, a device with no cached model can load
  the owner's current fit. Participants try the authenticated model route
  before local fitting. Their models live only for the current view on
  the viewing device. Switching accounts cancels pending requests.
- Cloud sharing defaults to off. The owner can enable it under Account,
  privacy & safety and revoke it there. Initial imports require a documented
  separate grant and an exact current illustration match. The private store
  contains compressed geometry and render parameters under random keys.
  Postgres keeps the grant and the hashes of the picture and object. Owner
  uploads require a matching session and current illustration. Only the
  first structurally valid model for that image can be stored. Validation
  does not establish visual resemblance. Public URLs are never returned.
  Every peer read checks the same visibility rules as the 2D avatar.
  Revocation, a new illustration or account deletion detaches the object
  transactionally. Failed object removals remain queued for cleanup.
- Matching runs automatically on supported phones and desktops, including
  cellular and data-saving connections. It runs on demand for the open 3D
  scene, never for the entire map. A map detail card displays the same
  authorized illustration used for fitting. Cards release their temporary
  image URLs when closed. Built-in walkers have separate sample artwork.
  If artwork is missing or cannot be fitted, the detailed stock rig remains.
  The first match downloads roughly 30 MiB of uncompressed runtime packages.
  Stock GLBs and map geometry are requested on demand. The service worker
  caches public assets only. It excludes generated models, personal images,
  fitting runtime files and API responses.
- The pixel campus uses bundled OpenFreeMap / OpenMapTiles / OpenStreetMap
  geography under ODbL 1.0. See public/assets/maps/stanford/NOTICE.json.
  Anonymous walkers open illustrated sample cards. Only existing authorized
  community results can open another person's card. Visitors can try outfits,
  see the same look on the map, and play a scripted conversation. The
  sample sends no messages and resets on reload or sign-in.
- When a fit succeeds, the same hair cut, part, frame shape, skin and
  eye colours, and quantized facial measurements drive the map sprite
  and local diary. The owner's encrypted record includes these parameters.
  Other people's drawing parameters are memory-only. Before a
  fit, the map uses saved traits or the visitor's stock cast. The tiny
  sprites simplify the portrait. Other accounts use their visible profile
  until a matching authorized portrait is fitted in a shared view.
- Panning and zooming preserve nearby background walkers with their
  original route and appearance. If the owner leaves the viewport, the
  direction indicator recentres the map only when clicked.
- The activity preview uses the live scene renderer with a local choice
  of activity. It leaves schedules, encounters and chat history unchanged.
  The same room details, rig interactions and default camera framing apply
  when that activity is selected by a real schedule. The instruments and
  karaoke props are visual and never start audio playback.
- The optional seven-day planner, preferences and diary are local to this
  browser and scoped by account. Notes and opt-in cues from new, successfully
  sent human messages use bilingual rules. No chat transcript is imported.
  The plan can animate the guest world. For a signed-in account the server
  remains authoritative for activity, presence, messages and shared events.
  The planner does not post or make commitments for anyone.

## Cloud model deployment

For an existing database apply the additive SQL exported by
`lib/portrait-schema.mjs` before enabling storage. New databases provision
it when the store is configured. The production action uses only runtime
variables from the Production environment. PARALLEL_AVATAR_BUCKET names
the private bucket and PARALLEL_AVATAR_STORE is a secret containing
base64-encoded JSON with the Neon endpoint, region, accessKeyId and
secretAccessKey. Only branch storage read/write scopes are needed.
Never put these values, migration manifests or real avatars in the repo.
Without the store the app keeps rendering locally.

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
