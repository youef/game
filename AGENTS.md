# Project workflow

The owner requests completed game changes be published to `youef/game`.
After editing, test the game, review the changed files, then commit and push the intended project changes to `main`. GitHub Actions deploys the game to Pages after each push.
Use `publish-game.ps1` with a descriptive commit message when appropriate. Preserve unrelated changes and report any publication or deployment failure.

## Gameplay HUD design
Use recognizable icons rather than visible text on gameplay action buttons. Adopt version-pinned, MIT-licensed Tabler SVG icons from the bundled vendor library, keeping the controls self-contained for mobile reliability. Preserve functional numeric counters, accessible names, desktop tooltips, and descriptive text in menus and messages. New gameplay controls must follow the icon-first HUD pattern.
