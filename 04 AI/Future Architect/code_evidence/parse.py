import xml.etree.ElementTree as ET,pickle,re
for y in [1992,2007,2010,2013,2016,2019,2022,2025]:
    pages=[]
    for ev,el in ET.iterparse(f'{y}.xml'):
        if el.tag=='OBJECT':
            W,H=int(el.get('width')),int(el.get('height')); lines=[]
            for ln in el.iter('LINE'):
                ws=[(w.text or '',[int(v) for v in w.get('coords').split(',')[:4]]) for w in ln.iter('WORD')]
                if not ws: continue
                x0=min(c[0] for t,c in ws); x1=max(c[2] for t,c in ws); y1=max(c[1] for t,c in ws); y0=min(c[3] for t,c in ws)
                lines.append((' '.join(t for t,c in ws),(x0,y0,x1,y1)))
            pages.append((W,H,lines)); el.clear()
    pickle.dump(pages,open(f'{y}.pkl','wb')); print(y,len(pages))
