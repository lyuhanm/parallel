# Public virtual activity landmarks

The catalog contains 57 distinct public landmark IDs. The owner's private virtual `home` is added at runtime and is excluded from the count. `lib/catalog.json`, `public/catalog.json` and `public/app.js` carry the same public list.

The expanded area includes Stanford, Palo Alto, Menlo Park and Mountain View. All destinations are settings for virtual experiences. A pin does not claim real event admission, reservations, opening hours or a real user's location.

Campus building centroids and dining landmarks were checked on 2026-10-16 against [Stanford's public map](https://campus-map.stanford.edu/) and its public map search/category data. Each new catalog entry includes its official reference. Nearby parks, gardens and neighborhood points are approximate virtual area centers (`virtualArea: true`), with the destination's official city/venue page as reference. They are not room-level or user coordinates.

`activities` describes suitable virtual activities at a venue. The free simulator chooses compatible destinations, favors nearby/new stops, leaves actual walking time and at least ten minutes for an activity (twenty for meals), and checks the return-home cutoff. Private cooking, sleeping and room activities remain in `home`. Ordinary activities allow up to 45 minutes of travel; longer nearby outings allow up to 135 minutes when meals and home routines permit. The server excludes destinations that would conflict with the next meal before starting a walk. The AI sees venue activity tags, region and walking minutes, and its proposed ordinary activities use the same 45-minute travel limit.

Mandatory lunch and dinner use the expanded dining venues while retaining their original random windows and 20–120 minute eating durations. Day replay and archived footprints use recorded event positions, not the list of possible places.
