# سهل ٨٥ | Sahl 85

![القارب أثناء التسارع في اللعبة](sailing.jpg)

## مقارنة المجسّم

التقطنا الصورتين بكاميرا وإضاءة ثابتتين في مشهد اختبار منفصل، لعرض الفرق بين مجسّم القارب في النسخة `8c788fd` والمجسّم الجديد.

| قبل | بعد |
| --- | --- |
| ![القارب السابق](before.jpg) | ![القارب الجديد](after.jpg) |

![المحركان ومنصتا السباحة](transom.jpg)

## من داخل اللعبة

في مرسى المدينة، اقترب من القارب الصغير ذي المظلّة الكحلية واضغط زر الركوب. يشتغل المحرّكان بعد الوصول للمقود. استخدم العصا للتوجيه والسهم العلوي للتسارع. اضغط السهم السفلي للفرملة واستمر بالضغط للرجوع. يبدّل زر الكاميرا بين ستة مناظير. في المنظور الحر اسحب على المشهد لتدوير الكاميرا. زر المفتاح يوقف المحرّكين أو يشغّلهما، وزر البرق للكشّاف. تتوفر الملاحة الآلية عبر زر البوصلة في قاربي الرحلة بين المرسَيَين. حرّك العصا لاسترجاع القيادة اليدوية.

| لوحة المفاتيح | الوظيفة |
| --- | --- |
| W / S | تسارع أو عكس الدفع |
| A / D | توجيه |
| Space | فرملة |
| V | المنظور التالي |
| I / L | تشغيل المحرّكين أو إيقافهما / الكشّاف |
| E | ركوب أو نزول |

| عند المرسى | قمرة القيادة |
| --- | --- |
| ![عند المرسى](day.jpg) | ![قمرة القيادة](bridge.jpg) |
| جانب القارب | المحرّكان ليلًا |
| ![جانب القارب](sides.jpg) | ![الكشّاف والإضاءة الليلية](motor.jpg) |

## Implementation and QA

The game retains its bundled Three.js r128 renderer. The small boat uses a shared procedural mesh library in `assets/marine-craft.js`. `assets/rideable-ship.js` integrates the existing characters, vessel packets, routes and ferry. `assets/marine-dynamics.js` contains the water shader extension, wave sampling, substeps, instruments and cameras. `assets/marine-fx.js` handles the reflection probe and wake. `assets/marine-console.js` and its stylesheet manage boarding and touch controls. `assets/world-effects.js` synthesizes motor, intake and water sound through the existing Web Audio volume and mute bus.

The original texture generator in `tools/marine-textures.py` uses Python, NumPy, Pillow and the Basis Universal CLI. The three atlases store sRGB colour, tangent normals derived from surface height, and linear occlusion, roughness and metalness channels. Each atlas packs four surface families. The mobile 1024, desktop 2048 and Ultra 4096 Basis files were loaded in Chromium. The Ultra files each expose 13 mip levels. WebP is the 1024 fallback. Three.js and Basis Universal licenses are in `vendor/basis`.

### Measured results

Chromium with ANGLE Vulkan SwiftShader software rendering, 896 × 480, antialiasing, 2048 atlases. The isolated scene contains one boat, an instrument plane, a sea plane, directional and hemisphere lights and a static cubemap. The timed loop ran ten updates and renders per tier after a warm-up, with one synchronous pixel read per frame. The table shows the isolated run. A separate run alongside the world test measured 0.81, 1.65, 2.08 and 4.02 frames/s. Neither run measures phone or hardware GPU performance.

| Detail | Boat triangles | Scene draw calls | Shared vertex and index bytes | Software frames/s |
| --- | ---: | ---: | ---: | ---: |
| LOD0 | 61,876 | 43 | 1,891,704 | 1.61 |
| LOD1 | 30,892 | 42 | 1,034,760 | 1.89 |
| LOD2 | 13,316 | 41 | 499,608 | 3.16 |
| LOD3 | 3,664 | 29 | 149,216 | 5.09 |

The byte counts cover unique typed arrays in each cached model. They exclude textures, GPU copies and other world assets. The four models reused the same geometry references over 40 switches. In a separate 780 × 375 mobile emulation run, a daytime pier frame reported 373 draw calls, 624,632 triangles, 174 geometries and 38 textures across the scene. More world resources stream in during play.

Gameplay screenshots use the real world renderer with a test clock for day and night and scripted travel to the pier. The browser run exercised touch ignition, acceleration, camera buttons, the searchlight, reverse, braking and exit. Touch control bounds were checked from 568 × 320 to 1366 × 768. Hardware iOS Safari, Android, live multiplayer and sustained frame rates remain unverified.

### Repeatable checks

Run these from the repository root with Node.js.

```sh
node tools/test-marine-craft.cjs
node tools/test-ship-pilot.cjs
node tools/test-rideable-ship.cjs
node tools/test-remote-vessels.cjs
node tools/test-aquatic-life.cjs
node tools/test-marine-discovery.cjs
node tools/test-adventure-journal.cjs
node tools/test-play-hud.cjs
node tools/test-mobile-controls.cjs
node tools/test-adaptive-quality.cjs
```

The pilot suite covers three GLB heroes, two vessel types, three headings and five steering positions, plus right-hand throttle checks on the speedboat. The route test samples the actual terrain and both piers. Network coverage uses simulated clients. The save schema and existing vessel packet format are unchanged.

### Scope

Buoyancy is a damped five-point approximation, with a separate clearance test. Reflections use a low-resolution sky and sea probe plus water shading. The audio is procedural. Boarding and helm animation use the existing skeleton, scripted motion and two-link IK. The character assets retain their existing hair and hand geometry. The upholstery uses shaped static bolsters. There is no individual finger solver, strand simulation or pressure-driven seat deformation. The fuel state belongs to the current session.
