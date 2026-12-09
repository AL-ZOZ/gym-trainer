Rebuild public/models/anatomy-male.glb from Z-Anatomy's own Startup.blend:

1. Download https://github.com/Z-Anatomy/Models-of-human-anatomy (branch master) Z-Anatomy.zip, unzip Startup.blend to /tmp/za/Z-Anatomy/.
2. Blender 4.2: `blender -b --python scripts/anatomy/names.py` (lists object names, needs low RAM since the .blend is 300 MB), then `python3 scripts/anatomy/mapping.py`.
3. `blender -b --python scripts/anatomy/build.py -- 0.2 0.12 cache` (repeat until LEFT 0), then `... -- 0.2 0.12 build`.
4. `npx gltfpack -i zanat_raw.glb -o anatomy-male.glb -cc -kn`.

## Picking a muscle by tapping

Every one of the 26 library muscles lights up on its own. On the front of the
body the outer muscle takes the tap: the rectus abdominis sits under the
external oblique, so a tap on the belly gives `obliques_ext`; the rectus is
reached by picking it by name in the muscle list. Tap points must sit off the
midline, because the left and right meshes leave a small gap at x = 0.
