Rebuild public/models/anatomy-male.glb from Z-Anatomy's own Startup.blend:

1. Download https://github.com/Z-Anatomy/Models-of-human-anatomy (branch master) Z-Anatomy.zip, unzip Startup.blend to /tmp/za/Z-Anatomy/.
2. Blender 4.2: `blender -b --python scripts/anatomy/names.py` (lists object names, needs low RAM since the .blend is 300 MB), then `python3 scripts/anatomy/mapping.py`.
3. `blender -b --python scripts/anatomy/build.py -- 0.2 0.12 cache` (repeat until LEFT 0), then `... -- 0.2 0.12 build`.
4. `npx gltfpack -i zanat_raw.glb -o anatomy-male.glb -cc -kn`.
