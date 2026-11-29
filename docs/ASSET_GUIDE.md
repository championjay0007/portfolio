# Asset Guide

## Existing assets

The campus uses procedural Three.js geometry and on-screen canvas signage. It does not require external 3D model downloads.

Existing portfolio assets remain in:

- `assets/images/`
- `assets/icons/`
- `assets/models/`

## Recommended future replacements

For licensed production-grade campus assets, replace procedural buildings gradually with compressed GLB models. Keep model scale in campus units and define physical bounds in `js/campus-config.js`.

Requirements for replacement assets:

- Draco or Meshopt compression where appropriate.
- Embedded or locally controlled PBR textures.
- KTX2/Basis textures for large models.
- Frustum culling and LOD geometry.
- No rights-restricted or unlicensed models.
