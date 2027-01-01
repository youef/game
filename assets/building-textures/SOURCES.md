# Construction surface assets — Blender Institute Archive (CC0)

These are downscaled, locally served WebP derivatives of the [Blender Institute texture archive](https://download.blender.org/archive/textures/), which states that archive textures are CC0. The mineral color is luminance-normalized to preserve the game's existing plaster tint. The original meshes, UV artwork where present, collision dimensions, recipes and saved world records are unchanged. Grayscale timber bump is derived from the source's actual color details; it is an approximation, not an original measured height map. Texture loading failure leaves the original game material intact.

| Local files | Original texture | Construction use |
| --- | --- | --- |
| timber-color-512, timber-bump-256 | [wood solid 03](https://download.blender.org/archive/textures/wood/wood_solid_03/) | varnished collection-tool handles, cedar grain, wood cabinetry |
| plaster-color-512, plaster-normal-256 | [concrete wall 01](https://download.blender.org/archive/textures/concrete/concrete_wall_01/) | plaster and clay micro-surface relief, neutral building shell detail |
| rock-color-512, rock-bump-256 | [rock 26](https://download.blender.org/archive/textures/rocks/rock_26/) | stone paving and stone coping |
 
The construction finish library also shares the project's existing CC0 metal, marble, ceramic floor and fabric texture assets in `../airport-textures/` (see its SOURCES.md). Color textures use 512-pixel resolution and detail maps 256 pixels, regardless of device; they are cached once per game engine.
