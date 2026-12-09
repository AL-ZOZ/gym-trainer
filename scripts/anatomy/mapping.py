import re,json
names=[n for n in open('/tmp/za/objnames.txt').read().split('\n') if re.search(r'\.[lr]$',n)]
bad=re.compile(r'bursa|arter|ligament|fascia|nerve|vein|tendon|sheath|retinac|plexus|branch|aponeur|gland|node|sulcus|artery|vessel|region|raphe|trunk|tract|fossa|groove|process|bone|head of (femur|humerus)',re.I)
names=[n for n in names if not bad.search(n)]
M={
'pec_major':r'pectoralis major',
'pec_minor':r'pectoralis minor',
'delt_ant':r'clavicular part of deltoid',
'delt_lat':r'acromial part of deltoid',
'delt_post':r'spinal part of deltoid',
'traps':r'trapezius',
'lats':r'latissimus dorsi',
'rhomboids':r'rhomboid',
'biceps':r'biceps brachii',
'triceps':r'triceps brachii',
'brachialis':r'^brachialis',
'forearm_flex':r'flexor carpi|flexor digitorum superficialis|flexor digitorum profundus|palmaris longus|pronator teres',
'forearm_ext':r'extensor carpi|extensor digitorum\.|extensor digiti minimi|brachioradialis',
'rectus_abdominis':r'rectus abdominis',
'obliques_ext':r'external abdominal oblique',
'obliques_int':r'internal abdominal oblique',
'transversus':r'transversus abdominis',
'erector':r'iliocostalis (lumb|thor)|longissimus thoracis|spinalis thoracis',
'quads':r'rectus femoris|vastus|quadriceps femoris',
'hamstrings':r'biceps femoris|semitendinosus|semimembranosus',
'glute_max':r'gluteus maximus',
'glute_med':r'gluteus medius',
'adductors':r'adductor (longus|magnus|brevis)|gracilis|pectineus',
'gastroc':r'gastrocnemius',
'soleus':r'^soleus',
'tib_ant':r'tibialis anterior',
}
out={}
for k,p in M.items():
    out[k]=[n for n in names if re.search(p,n,re.I)]
    print(k,len(out[k]),out[k][:8])
json.dump(out,open('/tmp/za/map.json','w'),indent=1)
