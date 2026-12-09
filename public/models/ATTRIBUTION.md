# Anatomy model credits

`anatomy-male.glb` is built from the **Z-Anatomy** Blender template
(https://github.com/Z-Anatomy/Models-of-human-anatomy, https://www.z-anatomy.com),
licensed CC BY-SA 4.0. Z-Anatomy's models derive from **BodyParts3D**,
(c) The Database Center for Life Science, licensed CC BY 4.0.

This file is an adapted work, shared under CC BY-SA 4.0. Changes: the 26 muscles
of this app's library (every head of each muscle merged per side) and 85 bones
were taken from Startup.blend, triangulated, simplified with Blender's decimate
modifier, merged into one mesh per muscle and side, and compressed with
gltfpack (meshopt). Script: `scripts/build-anatomy.md` describes the steps.

Licences:
- https://creativecommons.org/licenses/by-sa/4.0/
- https://creativecommons.org/licenses/by/4.0/

## Human figure

`human.glb` is the **Superhero Male** body from **Universal Base Characters** by
Quaternius (https://quaternius.com/packs/universalbasecharacters.html,
https://quaternius.itch.io/universal-base-characters), dedicated to the public
domain under CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/).
Source file: `Base Characters/Godot - UE/Superhero_Male_FullBody.gltf` from the
free Standard pack. Changes here: materials replaced with one vertex-coloured
material (skin, shorts, top painted from the skin weights), mesh and skeleton
otherwise unchanged. The skeleton is driven from this app's own solved joints.
