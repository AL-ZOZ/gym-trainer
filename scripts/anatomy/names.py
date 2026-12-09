import bpy
with bpy.data.libraries.load('/tmp/za/Z-Anatomy/Startup.blend') as (src, dst):
    names=list(src.objects); cols=list(src.collections)
    print("NOBJ",len(names),"NCOL",len(cols))
open('/tmp/za/objnames.txt','w').write("\n".join(names))
open('/tmp/za/colnames.txt','w').write("\n".join(cols))
