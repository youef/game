# اللعب دون إنترنت | Offline single-player

1. Open the game while connected. On iPhone, use Safari's **Add to Home Screen** first and open the installed game. Safari and installed web apps may have separate browser storage.
2. In the lobby choose **اللعب بدون إنترنت** and explicitly confirm the full download (Wi-Fi recommended). Keep the game/app foregrounded. It shows the actual package size and verified progress.
3. Interrupted downloads can resume using completed files. A green/teal completion indicator appears only after every asset is downloaded, SHA-256 checked, and committed.
4. Select **ادخل العالم بدون إنترنت**. Later, an ordinary game launch without a connection automatically falls back to the complete offline package. Account/multiplayer require internet.
5. The local profile, wardrobe, vehicles, inventory, save/checkpoint and settlement backup use an independent offline namespace/database. Offline changes are never automatically imported into or uploaded to the online account. Returning to online mode reloads the regular authentication flow.
6. Storage limits and eviction depend on the device/browser. If the browser removes assets, the next status check reports incomplete and the download can be restored. Do not delete site data if you want to keep the offline save.
7. Game updates require joining a connection temporarily. Unchanged SHA-256-matching assets are reused; the old complete pack stays usable while the new pack downloads, including already-open clients pinned to the previous version.

## Deployment / local verification

GitHub Pages' static workflow copies the runtime and runs `python3 tools/build-offline-manifest.py _site`. The generated manifest includes all deployed runtime `assets/`, `vendor/`, index, world, manifest, and service worker, excluding three unused historical duplicate assets. It includes future brand art/cinematic media automatically, if deployed in assets/. Run the same generator for a localhost test server; service workers require HTTPS or localhost. The raw Blender source, tests and documentation are not part of the offline package.

`node tools/test-offline-cache.cjs` verifies integrity, range support, automatic offline navigation, old-pack pinning, unchanged asset reuse, server isolation, and eviction detection. The runtime uses the same original game models and world scripts; an offline mode does not generate a duplicate mini-game.
