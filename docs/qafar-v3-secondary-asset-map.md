# QAFAR V3 secondary interface mapping

This is a real runtime binding inventory. Runtime files and state mapping below use the original transparent PNGs under `assets/qafar-redesign-ui-kit-v3-realistic/`. Existing localized DOM, data, accessibility labels, click handlers, input/save functions remain live. Other V3 files are installed separately; those which contain static example data or duplicate a semantic glyph are not placed on unrelated screens.

| Screen / live control | Normal state PNG | Actual selected state PNG |
|---|---|---|
| `#gameMenu:not(.tuning-open) .menu-tab[data-tab=characters]` | icons/teal-icon-account.png | icons/gold-icon-account.png |
| `#gameMenu:not(.tuning-open) .menu-tab[data-tab=world]` | icons/teal-icon-map.png | icons/gold-icon-map.png |
| `#gameMenu:not(.tuning-open) .menu-tab[data-tab=garage]` | icons/teal-icon-car.png | icons/gold-icon-car.png |
| `#gameMenu:not(.tuning-open) .menu-tab[data-tab=tuning]` | icons/teal-icon-garage.png | icons/gold-icon-garage.png |
| `#gameMenu:not(.tuning-open) .menu-tab[data-tab=store]` | icons/teal-icon-shop.png | icons/gold-icon-shop.png |
| `#gameMenu:not(.tuning-open) .menu-tab[data-tab=quests]` | icons/teal-icon-missions.png | icons/gold-icon-missions.png |
| `#frontierLobby .df-panel:not(.df-garage-panel) nav button[data-page=account]` | icons/teal-icon-account.png | icons/gold-icon-account.png |
| `#frontierLobby .df-panel:not(.df-garage-panel) nav button[data-page=graphics]` | icons/teal-icon-camera.png | icons/gold-icon-camera.png |
| `#frontierLobby .df-panel:not(.df-garage-panel) nav button[data-page=controls]` | icons/teal-icon-hand.png | icons/gold-icon-hand.png |
| `#frontierLobby .df-panel:not(.df-garage-panel) nav button[data-page=audio]` | icons/teal-icon-sound.png | icons/gold-icon-sound.png |
| `#frontierLobby .df-panel:not(.df-garage-panel) nav button[data-page=server]` | icons/teal-icon-home.png | icons/gold-icon-home.png |
| World game menu semantic card `data-qf-icon=plane` | icons/teal-icon-plane.png | icons/gold-icon-plane.png |
| World game menu semantic card `data-qf-icon=car` | icons/teal-icon-car.png | icons/gold-icon-car.png |
| World game menu semantic card `data-qf-icon=camera` | icons/teal-icon-camera.png | icons/gold-icon-camera.png |
| World game menu semantic card `data-qf-icon=audio` | icons/teal-icon-sound.png | icons/gold-icon-sound.png |
| World game menu semantic card `data-qf-icon=map` | icons/teal-icon-map.png | icons/gold-icon-map.png |
| World game menu semantic card `data-qf-icon=compass` | icons/teal-icon-compass.png | icons/gold-icon-compass.png |

| Additional usage | Exact PNG | States |
|---|---|---|
| Settings title | icons/gold-icon-settings.png | Heading, existing SVG hidden |
| Offline download title | icons/gold-icon-download.png | Heading, existing SVG hidden where present |
| Settings save and wardrobe apply | buttons/btn-primary-blank-md.png | Normal; actual CSS :active dims, disabled native control retains original disabled style, not fake state |
| Inactive secondary settings/menu tabs | buttons/v1-btn-bg-glass-stretch.png | Native rounded glass; actual active tabs retain gold selection and gold symbol; disabled retains disabled control |
| Game-menu, settings, survival and airport heading divider | identity/v1-divider-gold.png | Decorative native aspect line; text remains live |

## Screen coverage and unused asset reasons

- Loading and cinematics: approved existing original logo, film, real progress and dynamic text retained. V3 fixed-percentage progress images are not substituted for actual continuously changing progress.
- Login/account, room/cities/locations: current responsive glass cards and live real text/inputs remain. V3 account and room panels contain example/baked content and are not used as live data, so they cannot misrepresent sign-in or room status. Profile and room settings tabs use exact source glyphs.
- Store, quests, maps, garage menu entries: exact source symbols on relevant actual tabs. Map canvas remains live; flat sample map artwork not inserted. Camera/car/airports/world maps/compass/sound cards use source symbols.
- Airport, services, shop, cabin, cockpit, survival workshop, construction, exploration, passport, hospital, pause/death/recovery, custody/lawyer: current actual responsive navy glass theme and controls remain; heading divider art on airport/survival. Existing unique route/role, instrument, passport stamp, locator, recovery and action glyphs are retained only because the kit has no semantically matching unlabeled art for each live state; no visually false data or mismatched borrowed symbol.
- Wardrobe: true apply button uses blank orange source art with live text; exact labels/colors/slider inputs and corrected camera controls retained.
- Settings and menu state colors: active uses actual current/selected/pressed attributes and gold source glyph; normal uses teal source glyph. Disabled and :active preserve original native state plus CSS treatment; printed start/launch/save-specific images cannot represent different dialogs or English labels.
- Panel frames and labeled button images: not used to stretch arbitrary responsive containers because raster edges, shadows, angled frame crops, example text and distorted border-images caused user-visible defects in the prior release. Approved V3 artwork is used where its size, glyph and dynamic state match the screen.

Unique secondary PNG references: 29. No claim of visual verification of all unique UI flows from source inspection alone; integrated browser capture/testing required separately.
