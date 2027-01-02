import json
E=json.load(open('ev.json'))
items={};out={}
def slim(v): return {'leaf':v['leaf'],'w':v['w'],'h':v['h'],'box':v['box'],'quote':v['quote'][:160],'kind':v['kind']}
for k,v in E.items():
    if not v: continue
    y,c=k.split('|',1); items[y]=v['id']
    o=slim(v)
    if y=='1992':
        o['quote']=' '.join(o['quote'].split()) if not c.startswith(('I-F','II','III','IV','V')) else o['quote']
        if c in ('I-F.R.','II-F.R.','II one-hour','II-N','III one-hour','III-N','IV H.T.','V one-hour','V-N'): o['kind']='head'
    if v['kind']=='table' and v.get('text'): o['text']=slim(v['text'])
    out[k]=o
head='''/* Page evidence for the code map. Built from the word positions in archive.org's scans (2027-01-02).
   Nothing is copied from the codes except a short line per entry: the page images load from archive.org.
   key "year|code": leaf = page number in the scan, box = [x, y, width, height] as fractions of the page,
   kind: def (the definition), table (Table 601), head (chapter heading only), mention (weaker). */
'''
open(__import__('os').environ.get('CODES_DIR','codes')+'/evidence-data.js','w').write(head+'window.EVIDENCE='+json.dumps({'items':items,'pages':out},separators=(',',':'),ensure_ascii=False)+';\n')
print(len(out))
