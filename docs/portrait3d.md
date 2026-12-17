# Detailed avatar previews

The profile and outfit modal fit the signed-in owner's existing square 2D
illustration in a dedicated browser worker. New images use the same fitter
when they become the current illustration. Existing accounts need no data
migration. The map, other users' public cards, shared scenes, 2D image
generation and outfit saving keep their existing paths and billing behavior.

The fitter reads the current artwork from memory, runs the Python geometry
code with Pyodide, and transfers a validated GLB back to the viewer. It does
not upload the illustration or GLB, call an AI endpoint, or save a model
in browser storage. One model is shared across previews of the same image
during a login session. Closing the last preview expires it after five
minutes. An identity change clears it immediately.

## Running and testing

Use Node 24 and the project's locked dependencies. Run `pnpm test` and
`pnpm run build`. For local development, run `node scripts/build-portrait.mjs`
before starting the development server, and repeat after editing the fitter.
The build verifies SHA-256 hashes for the pinned public runtime packages
and writes generated assets to the ignored public/portrait3d/runtime directory.
Serve the emitted files from the app origin, including mjs, wasm, whl and zip.
Only the versioned dependency directory is immutable. Keep the worker import,
lock and cache rule in sync when changing versions.

- With test credentials and a test database, check an owner with a saved WebP
  portrait and one without a portrait. Inspect face, full, upper, lower and
  shoes, open the wardrobe, change a colour without saving, and close it.
- Confirm both preview stages reuse the same completed model. Switch accounts
  during fitting and verify the first account's result never appears.
- Block the runtime in the browser. The basic scene should stay usable.
  Re-enable the runtime and retry. Test a phone and a data-saving connection.
- To roll back, restore the previous production deployment. No model rows,
  schema changes or new environment variables are involved.

## Limits

The first load requires roughly 30 MiB of uncompressed runtime files plus
generic clothing geometry. Phones and constrained connections prompt before
starting. The fallback covers unavailable WebAssembly or WebGL, missing
packages, invalid drawings and fitting failures. Low-memory devices can
still struggle. The fitter targets square, front-facing campus illustrations.
Occluded or atypical faces may fit poorly. Profile depth and the back of the
hair are inferred. Browser fitting omits the offline lip render refinement.
