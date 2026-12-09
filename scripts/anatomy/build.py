import bpy, bmesh, json, re, sys, gc
SRC='/tmp/za/Z-Anatomy/Startup.blend'
allnames=[n for n in open('/tmp/za/objnames.txt').read().split('\n')]
M=json.load(open('/tmp/za/map.json'))
ORD='First|Second|Third|Fourth|Fifth|Sixth|Seventh|Eighth|Ninth|Tenth|Eleventh|Twelfth'
bone_re=re.compile(r'^(Ulna|Tibia|Scapula|Radius|Patella|Humerus|Hip bone|Fibula|Femur|Clavicle)\.[lr]$|^(Sacrum|Coccyx|Mandible|Manubrium of sternum|Body of sternum|Xiphoid process)$|^Vertebra [CTL]\d+$|^(%s) rib\.[lr]$|^(Frontal|Parietal|Occipital|Zygomatic|Nasal|Maxilla|Temporal|Sphenoid) bone(\.[lr])?$|^Maxilla(\.[lr])?$'%ORD)
bones=[n for n in allnames if bone_re.search(n)]
RATIO=float(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else 0.2
BRATIO=float(sys.argv[sys.argv.index('--')+2]) if '--' in sys.argv else 0.12
groups={}  # out name -> (system, [src names])
for mid,lst in M.items():
    for side in ('l','r'):
        s=[n for n in lst if n.endswith('.'+side)]
        if s: groups[f'{mid}_{side}']=('muscles',s,RATIO)
for n in bones:
    key=re.sub(r'[^A-Za-z0-9]+','_',n).strip('_').lower()
    groups['bone_'+key]=('skeleton',[n],BRATIO)
print('groups',len(groups),'bones',len(bones))
for c in list(bpy.data.collections): bpy.data.collections.remove(c)
scene=bpy.context.scene
muscles=bpy.data.objects.new('muscles',None); skeleton=bpy.data.objects.new('skeleton',None)
parents={'muscles':muscles,'skeleton':skeleton}

import os,time
T0=time.time(); os.makedirs('/tmp/za/cache',exist_ok=True)
MODE=sys.argv[sys.argv.index('--')+3]
def process(gname,srcs,ratio):
    verts=[];faces=[];tin=0
    with bpy.data.libraries.load(SRC,link=False) as (src,dst):
        want=[n for n in srcs if n in src.objects]
        dst.objects=want
    for ob in dst.objects:
        if ob is None: continue
        scene.collection.objects.link(ob)
    dgraph=bpy.context.evaluated_depsgraph_get()
    for ob in list(dst.objects):
        if ob is None or ob.type!='MESH': continue
        me=bpy.data.meshes.new_from_object(ob.evaluated_get(dgraph))
        if len(me.polygons)==0: continue
        tin+=len(me.polygons)
        me.transform(ob.matrix_world)
        if ob.matrix_world.determinant()<0: me.flip_normals()
        bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm,faces=bm.faces[:]); bm.to_mesh(me); bm.free()
        tgt=max(120,int(len(me.polygons)*ratio))
        tmp=bpy.data.objects.new('t',me); scene.collection.objects.link(tmp)
        me2=me
        if len(me.polygons)>tgt:
            md=tmp.modifiers.new('d','DECIMATE'); md.ratio=tgt/len(me.polygons)
            me2=bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        base=len(verts)
        verts+=[[round(c,5) for c in v.co] for v in me2.vertices]
        faces+=[[i+base for i in p.vertices] for p in me2.polygons]
    json.dump({'v':verts,'f':faces,'tin':tin},open(f'/tmp/za/cache/{gname}.json','w'))
if MODE=='cache':
    for gname,(system,srcs,ratio) in groups.items():
        if os.path.exists(f'/tmp/za/cache/{gname}.json'): continue
        if time.time()-T0>80: print('TIMEUP'); break
        process(gname,srcs,ratio); print('did',gname,round(time.time()-T0))
        for ob in list(bpy.data.objects): bpy.data.objects.remove(ob)
        for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)
        for im in list(bpy.data.images): bpy.data.images.remove(im)
        for ma in list(bpy.data.materials): bpy.data.materials.remove(ma)
        gc.collect()
    left=[g for g in groups if not os.path.exists(f'/tmp/za/cache/{g}.json')]
    print('LEFT',len(left))
else:
    for ob in list(bpy.data.objects):
        if ob.name not in ('muscles','skeleton'): bpy.data.objects.remove(ob)
    stats={'in':0,'out':0}
    scene.collection.objects.link(muscles); scene.collection.objects.link(skeleton)
    for gname,(system,srcs,ratio) in groups.items():
        p=f'/tmp/za/cache/{gname}.json'
        if not os.path.exists(p): continue
        d=json.load(open(p))
        mesh=bpy.data.meshes.new(gname); mesh.from_pydata(d['v'],[],d['f']); mesh.update()
        o=bpy.data.objects.new(gname,mesh); o.parent=parents[system]; scene.collection.objects.link(o)
        for q in mesh.polygons: q.use_smooth=True
        stats['in']+=d['tin']; stats['out']+=len(mesh.polygons)
    print('STATS',stats)
    xs=[];ys=[];zs=[]
    for o in bpy.data.objects:
        if o.type=='MESH':
            for v in o.data.vertices: xs.append(v.co.x);ys.append(v.co.y);zs.append(v.co.z)
    print('BOUNDS',min(xs),max(xs),min(ys),max(ys),min(zs),max(zs))
    bpy.ops.export_scene.gltf(filepath='/tmp/za/zanat_raw.glb',export_format='GLB',export_yup=True,export_normals=True,export_materials='NONE')
    print('EXPORTED')
