# Civilian airport art and gameplay brief

Create an original fictional regional airport for the open-world game, visually inspired by the supplied public terminal photographs from Arar. This is not a geographic or operational replica: retain the game's invented site, simplified runway/taxi arrangement, entrances, distances, and routes. Do not encode real-world operational plans. The visual reference is architectural only.

## Architecture
- A low, sweeping, curved metal canopy with silver/champagne fascia, a dark soffit with recessed luminaires, ribs and a raised central skylight. Avoid the rectangular-box silhouette.
- Deep blue tinted curtainwall glass with individual framed panels, mullions and transoms, openings physically matching the playable entrance and boarding bridge. Keep visible interior behind the glass and restrained reflection rather than opaque blue blocks.
- Sculpted cylindrical columns with branched structural steel supports, satin-metal bases, ceiling truss work, clerestory and visible warm-white lighting. Rounded vestibule detailing and bilingual public wayfinding.
- Large light stone floor with subtle individual veining, tile joints and differentiated finish; entrance threshold paving and recessed mat bands.
- Modern luggage/check-in desks with curved edges, metal trim, screens, queue stanchions, flight information, planter beds, and lounge seating with shaped upholstered pads, backs, arms and legs. Preserve the existing rigged passengers, luggage, and seated IK.
- Boarding bridge: preserve the existing safe continuous ramp, collision corridor, floor height, portal, boarding trigger and aircraft movement. Improve the glass, structure, handrails and lighting without placing anything in the walking aisle.

## Public forecourt and scenery
- An invented public road loop connected to the existing game road, parking bays, marked pedestrian paths, striped curbs, landscaped planters, palm trees, lampposts, an airport name monument and decorative fencing. No exact recreation of actual site infrastructure.
- A separate small original commercial/convenience pavilion and exterior detailing, with independent collision bounds and no intrusion into aircraft stand or walkable routes.
- Model street furniture, parked compact vehicles, parking markings, signs and pavement edges as coherent objects at human scale; use a consistent palette and avoid unadorned primitive blocks.
- Day/night readability with warm and cool lighting; keep emissive surfaces discreet by day.

## Quality and performance
Use procedural geometry, beveled profiles, physically based roughness/metalness, tileable small textures, reusable geometry and instanced repeated elements. Avoid expensive per-window real-time reflection passes, oversized textures and hundreds of separate draw calls on iPhone. Use icon-first gameplay controls and preserve existing mobile controls.
Acceptance: build with actual Three.js; no nonfinite coordinates; check material and geometry parameters, door/ramp/parking access, real player locomotion, boarding/taxi/takeoff/landing, and passenger pose regressions. Verify deployed assets match the tested source. A visual preview is a render, not proof of iPhone performance.
