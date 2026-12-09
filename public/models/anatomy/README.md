# Anatomy model - gym trainer

A real 3D muscular anatomy model for the app: 59 muscles, 118 selectable meshes (left and right),
bilingual muscle data (English and Arabic). Two model files, both loaded by the same code path:

- `anatomy.glb` - 54 muscles from BodyParts3D, **CC BY 4.0**
- `anatomy-extra.glb` - 5 muscles BodyParts3D does not have, from Z-Anatomy, **CC BY-SA 4.0**

The two files are separate on purpose: the CC BY 4.0 file stays free of share-alike obligations.

## Files

| File | What it is |
| --- | --- |
| `anatomy.glb` | glTF 2.0 binary, 1.88 MB, 124,752 triangles, 62,675 vertices, 108 muscle meshes. CC BY 4.0. |
| `anatomy-extra.glb` | glTF 2.0 binary, 0.21 MB, 13,994 triangles, 7,025 vertices, 10 muscle meshes: latissimus dorsi, rectus abdominis, internal oblique, transversus abdominis, quadratus lumborum. CC BY-SA 4.0. |
| `muscles.json` | Muscle metadata for all 59 muscles: bilingual name, group, location, function, origin, insertion, primary movements, exercises, node ids, FMA ids, source URL, and which model file and licence each muscle belongs to. |
| `preview-front.png`, `preview-back.png` | Flat renders of `anatomy.glb`, front and back. |
| `preview-extra-front.png`, `preview-extra-back.png` | Flat renders of `anatomy-extra.glb`, front and back. |

## Licence of anatomy.glb (CC BY 4.0)

The mesh data in `anatomy.glb` is adapted from **BodyParts3D 4.0** (Database Center for Life Science, Japan), which is
licensed **CC BY 4.0**. The licence page states, verbatim:

> The license for this database is specified in the Creative Commons Attribution 4.0 International.
> If you use data from this database, please be sure attribute this database as follows:
> "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International"

- Licence page: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html (last updated 2025/02/27)
- Data: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html (file `isa_BP3D_4.0_obj_99.zip`, downloaded 2026-12-10)
- CC BY 4.0: https://creativecommons.org/licenses/by/4.0/

BodyParts3D was previously published under CC BY-SA 2.1 Japan. The archive's notice of 2026-11-26
(https://dbarchive.biosciencedbc.jp/update_histories/180) says the download data is now CC BY 4.0 and
that some OBJ header comments still carry the old wording. The licence in force for the data used here
is CC BY 4.0, so the meshes can ship in the app and live in this public repository.

**Attribution to display in the app** (about screen or model credits):

> BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International

## Licence of anatomy-extra.glb (CC BY-SA 4.0)

`anatomy-extra.glb` holds latissimus dorsi, rectus abdominis, internal oblique, transversus abdominis
and quadratus lumborum taken from **Z-Anatomy**, the community continuation of BodyParts3D, through the
**Ecorche** build of it (github.com/Charleeh/ecorche, model/ecorche.glb, downloaded 2026-12-10).
Z-Anatomy is licensed **CC BY-SA 4.0**, so this file and any adaptation of it must be shared under
CC BY-SA 4.0. That obligation covers this file only; `anatomy.glb` stays CC BY 4.0.

- Z-Anatomy: https://github.com/Z-Anatomy/Models-of-human-anatomy (CC BY-SA 4.0)
- Ecorche: https://github.com/Charleeh/ecorche (CC BY-SA 4.0, model built from BodyParts3D and Z-Anatomy)
- CC BY-SA 4.0: https://creativecommons.org/licenses/by-sa/4.0/

**Attribution to display in the app** for the extra muscles:

> Z-Anatomy - The libre 3D atlas of anatomy - CC BY-SA 4.0, by Gauthier Kervyn and contributors.
> Ecorche (github.com/Charleeh/ecorche), CC BY-SA 4.0. Based on BodyParts3D, (c) The Database Center
> for Life Science, CC BY 4.0.

Changes made to the extra meshes: selected the ten muscle meshes, mirrored X into the frame used by
`anatomy.glb`, shifted them by 78 mm down and 78.5 mm forward to line up with the BodyParts3D frame,
welded vertices, simplified to 14k triangles in total, rebuilt normals.

## What was done to the source data

- Selected 54 muscles from the IS-A tree, one mesh per muscle per side. Muscles that the dataset splits
  into heads or parts (deltoid, pectoralis major, biceps, triceps, trapezius, gastrocnemius, biceps
  femoris, iliocostalis, longissimus, semispinalis, forearm flexors and extensors, deep hip rotators)
  are merged into one mesh each, so a tap selects the whole muscle.
- Converted millimetres to metres, rotated the Z-up source to glTF Y-up, and set the body to face +Z.
- Welded duplicate vertices, then simplified each muscle with meshoptimizer's quadric simplifier
  (error bound 2 percent, borders locked), keeping a floor of ~260 triangles per muscle so small
  muscles such as coracobrachialis and teres minor stay recognisable.
- Rebuilt vertex normals after simplification. Positions are float32; normals are int16 normalised;
  indices are uint16 per mesh. No compression extensions, so any glTF loader reads it without a decoder.
- One base material per muscle group (15), double-sided. Override colour per node for selection.

## Using it in the app

Both files use the same frame (metres, Y up, +Z front, subject's right on +X, soles at y = 0) and the
same contract, so one loader and one highlight path handle both. Node naming is `<muscleId>.<side>`,
for example `deltoid.left`, `gluteus_maximus.right`, so a node id matches a `muscles.json` entry plus
its side. Each `muscles.json` entry names its `file` and `licence`. Each node also carries `extras`:

```json
{ "muscleId": "deltoid", "side": "left", "group": "shoulders", "nameEn": "Deltoid", "source": "BodyParts3D" }
```

three.js exposes that as `object.userData`. To highlight a muscle:

```js
const gltf = await new GLTFLoader().loadAsync('/models/anatomy/anatomy.glb');
const byMuscle = new Map();
gltf.scene.traverse(o => {
  if (o.isMesh && o.userData.muscleId) {
    byMuscle.set(`${o.userData.muscleId}.${o.userData.side}`, o);
  }
});
const hit = byMuscle.get('deltoid.left');
hit.material = hit.material.clone();
hit.material.color.set('#ffcc00');
```

Front and back views are just camera positions (the model is a single static mesh, so the app rotates
it freely): front camera on +Z, back camera on -Z. For tapping on a phone, raycast against the meshes;
each is its own node, so `intersect.object.userData.muscleId` gives the muscle directly.

The figure is a single adult male in the anatomical position, arms at the sides, soles at y = 0,
height 1.57 m to the top of the trapezius (there is no head mesh). Scale it to the scene as needed.

## Anatomy data sources

`muscles.json` carries a `source` URL per muscle. Origin, insertion and action were taken from the
English Wikipedia article for each muscle, whose infobox cites standard anatomy references (Gray's
Anatomy, Moore's Clinically Oriented Anatomy, Thieme Atlas). Arabic names come from the Arabic
Wikipedia article title or, where none exists, the Wikidata Arabic label. Exercise suggestions follow
from each muscle's primary movements and standard resistance-training practice; they are app-level
programming data, not anatomy facts.

## Known gaps

Still absent from both files:

- **Multifidus** and the small **rotatores** of the spine
- Facial muscles (masseter, temporalis)
- No skeleton, skull or head: the figure ends at the neck

The extra muscles come from a different dataset than the rest, so their surfaces sit against rather
than merge with the neighbouring muscles; a few millimetres of overlap at the edges of the latissimus
and the obliques is expected and invisible in normal viewing. Do not use either file as a clinical
reference.
