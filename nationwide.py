"""Build public/osm.json from Overpass JSON and MLIT N03. Requires shapely and pyshp."""
import json, shapefile, shapely, sys
from collections import Counter
from shapely.geometry import shape
records={}
for file in sys.argv[1:]:
    batch=json.load(open(file))
    if batch.get('remark'): raise ValueError(batch['remark'])
    for e in batch['elements']:
        t=e['tags']
        if t.get('access') in ('no','private','customers','permit','employees','members') or t.get('amenity')!='toilets':continue
        c=e.get('center',e)
        records[e['type']+'/'+str(e['id'])]=(c['lat'],c['lon'],t)
items=list(records.items())
tree=shapely.STRtree([shapely.Point(x,y) for _,(y,x,t) in items])
regions={}
for sr in shapefile.Reader('.cache/N03-20250101.shp').iterShapeRecords():
    if not len(tree.query(shapely.box(*sr.shape.bbox))):continue
    r=sr.record
    for idx in tree.query(shape(sr.shape.__geo_interface__),predicate='intersects'):
        regions[int(idx)]=(r[0],r[3]+r[4] or r[2])
out=[]
for i,(key,(lat,lon,t)) in enumerate(items):
    if i not in regions:continue
    pref,city=regions[i]
    name=t.get('name:ja') or t.get('name') or ''
    out.append([key,pref,city,lat,lon,name,t.get('wheelchair')=='yes',t.get('changing_table')=='yes' or t.get('diaper')=='yes',t.get('toilets:ostomate')=='yes',t.get('fee')=='yes'])
counts=Counter(x[1] for x in out)
print(len(out),len(counts),counts)
assert len(counts)==47 and len(out)>20000
json.dump(out,open('public/osm.json','w'),ensure_ascii=False,separators=(',',':'))
