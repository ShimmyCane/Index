import pickle,re,json,sys
ROOT=__import__('os').path.abspath(__import__('os').environ.get('CODES_DIR','codes'))+'/'
ITEMS={1992:'gov.law.icbo.building.1991',2007:'gov.ca.bsc.title24.part02.vol01',2010:'gov.ca.bsc.title24.2010.part02.1',2013:'gov.ca.bsc.2013.02.1',2016:'gov.ca.bsc.title24.2016.02.1',2019:'2019californiabu01unse',2022:'2022californiabu02unse',2025:'gov.ca.bsc.building.1.2025'}
def norm(t):
    t=re.sub(r'\s+',' ',t.replace('¬','-').replace('—','-')).strip()
    t=re.sub(r'\b([ABEFHIMRSU]) ?- ?([0-9Il]\b)',lambda m:m[1]+'-'+m[2].replace('I','1').replace('l','1'),t)
    t=re.sub(r'(Group) [1l]-([1-4])',r'\1 I-\2',t)
    t=re.sub(r'([RI]-[1-4])\. ([1-9])\b',r'\1.\2',t)
    return t
def pages(y):
    P=pickle.load(open(f'{y}.pkl','rb'))
    return P,[[norm(t) for t,b in L] for W,H,L in P]
def hit(y,P,i,j,kind):
    W,H,L=P[i]; t,b=L[j]; box=list(b); quote=[t]
    for t2,b2 in L[j+1:j+3]:
        lh=max(20,b[3]-b[1])
        if 0<b2[1]-box[3]<lh*1.6 and abs(b2[0]-b[0])<W*0.08:
            box=[min(box[0],b2[0]),box[1],max(box[2],b2[2]),b2[3]]; quote.append(t2)
    q=re.sub(r'\s+',' ',' '.join(quote)).replace('¬ ','')
    return {'id':ITEMS[y],'leaf':i,'w':W,'h':H,'box':[round(box[0]/W,4),round(box[1]/H,4),round((box[2]-box[0])/W,4),round((box[3]-box[1])/H,4)],'quote':q[:220],'kind':kind}
def first(y,P,N,rng,rx,kind):
    for i in rng:
        for j,t in enumerate(N[i]):
            if re.search(rx,t) and not (kind=='def' and 'See Group' in t): return hit(y,P,i,j,kind)
def occ(y,P,N,c):
    if y<2000:
        m=re.match(r'([A-Z])(?:-([\d.]+))?$',c); g,d=m[1],m[2]
        head=[i for i,L in enumerate(N) if any(re.search(rf'^REQUIREMENTS FOR GROUP {g} OCCUPANCIES',t) for t in L)]
        if not head: return None
        rng=range(head[0],head[0]+3)
        if d: return first(y,P,N,rng,rf'Division {re.escape(d)}\.(?!\d)','def')
        return first(y,P,N,rng,rf'Group {g} Occupancies shall','def')
    e=re.escape(c); end=r'(?![\d\w-]|\.\d)'
    anchor=[i for i,L in enumerate(N) if any(re.match(r'30\d\.1 Business Group B',t) for t in L)]
    a=anchor[0] if anchor else 100
    ch=range(max(0,a-6),a+30)
    extra=[(rf'^30[4-9]\.\d(\.\d)? [A-Za-z ,-]*Group {e}{end}','def'),(rf'^{e}\.? (\[SFM\]|Residential)','def')]+([(r'^312\.1 General','def')] if c=='U' else [])
    for rx,kind in extra+[(rf'^(\[[A-Z]+\] )?\d{{3}}\.\d+(\.\d+)? .*Group {e}{end}','def'),(rf'^(Group )?{e} (Assembly|Moderate|Low|Occupancies|occupancies|uses|Residential|Storage|Institutional)','def'),(rf'Group {e}{end}.{{0,60}}(include|consist)','def'),(rf'^Group {e}{end}','def'),(rf'^\d{{3}}\.\d+(\.\d+)? .{{0,40}}\b{e}{end}','def')]:
        r=first(y,P,N,ch,rx,kind)
        if r: return r
    r=first(y,P,N,ch,rf'(Group|Groups) (\S+, )*{e}{end}','mention')
    return r or first(y,P,N,range(len(N)),rf'Group {e}{end}','mention')
def con(y,P,N,c):
    if y<2000:
        num={'I-F.R.':r'TYPE I FIRE.?RESISTIVE','II-F.R.':r'TYPE II .*(FIRE.?RESISTIVE|BUILDINGS)','II one-hour':r'TYPE II ','II-N':r'TYPE II ','III one-hour':r'TYPE III ','III-N':r'TYPE III ','IV H.T.':r'TYPE[ -]*IV\b','V one-hour':r'TYPE V ','V-N':r'TYPE V '}[c]
        return first(y,P,N,range(80,len(N)//2),r'(REQUIREMENTS FOR |^)'+num if 'IV' not in c else num,'def')
    if c.startswith('IV-') and c!='IV-HT':
        return first(y,P,N,range(len(N)),rf'^(\[[A-Z]+\] )?602\.4\.[1-3] (Type )?{c}\b','def') or first(y,P,N,range(len(N)),rf'Type {c}\b','mention')
    t={'IA':'(Type|Types) I','IB':'(Type|Types) I','IIA':'(Type|Types) I','IIB':'(Type|Types) I','IIIA':'Type III','IIIB':'Type III','IV-HT':'Type IV','VA':'Type V','VB':'Type V'}[c]
    sec={'I':2,'II':2,'III':3,'IV':4,'V':5}[t.split()[-1]]
    return first(y,P,N,range(len(N)),rf'^602\.{sec} ','def') or first(y,P,N,range(len(N)),rf'^(\[[A-Z]+\] )?602\.[2-5] {t.replace(' ',' ?')}( and II)?(?![IV])','def')
data=json.loads(__import__('subprocess').run(['node','-e',f'global.window={{}};require({json.dumps(ROOT+"codes-data.js")});console.log(JSON.stringify(window.CODES))'],capture_output=True,text=True).stdout)
def codes(label):
    out=[]
    for part in label.split(', '):
        m=re.match(r'([A-Z])-(\d) to [A-Z]-(\d)$',part)
        out+=[f'{m[1]}-{n}' for n in range(int(m[2]),int(m[3])+1)] if m else [part]
    return out
EV={}
for y in ITEMS:
    P,N=pages(y); col=2 if y<1995 else 4
    for rows,fn in ((data['occupancy'],occ),(data['construction'],con)):
        for r in rows:
            if len(r)>5 and r[5] and [e['year'] for e in data['editions']].index(y)<r[5]: continue
            if not r[col]: continue
            for c in codes((r[6] if len(r)>6 else {}).get(str(y),r[col])):
                h=fn(y,P,N,c)
                EV[f'{y}|{c}']=h
    miss=[k.split('|')[1] for k,v in EV.items() if k.startswith(str(y)) and not v]; men=[k.split('|')[1] for k,v in EV.items() if k.startswith(str(y)) and v and v['kind']=='mention']
    print(y,'missing',miss,'mention only',men)
json.dump(EV,open('ev.json','w'))

# hand-placed boxes where the scan text is too garbled to search (checked against the page image)
def hand(leaf,y0,y1,x0,x1,q):
    P=pickle.load(open('1992.pkl','rb'));W,H,_=P[leaf]
    return {'id':ITEMS[1992],'leaf':leaf,'w':W,'h':H,'box':[round(x0/1541,4),round(y0/2380,4),round((x1-x0)/1541,4),round((y1-y0)/2380,4)],'quote':q,'kind':'def'}
for k,a in {'B-1':(87,565,740,240,1370,'Division 1. Repair garages ... motor vehicle fuel-dispensing stations and parking garages ...'),
 'B-2':(87,745,945,235,1350,'Division 2. Drinking and dining establishments ... less than 50, wholesale and retail stores, office buildings ...'),
 'B-3':(87,1030,1120,225,1340,'Division 3. Aircraft hangars where no repair work is done except exchange of parts and maintenance ...'),
 'B-4':(87,1240,1295,250,1330,'Division 4. Ice plants, power plants, pumping plants, cold storage and creameries.'),
 'E-1':(97,575,665,240,1370,'Division 1. Any building used for educational purposes through the 12th grade by 50 or more persons ...'),
 'E-2':(97,665,765,240,1370,'Division 2. Any building used for educational purposes through the 12th grade by less than 50 persons ...'),
 'E-3':(97,785,865,235,1360,'Division 3. Any building or portion thereof used for day-care purposes for more than six persons.')}.items():
    EV['1992|'+k]=hand(*a)
def at(y,leaf,j,kind,n=3):
    P,_=pages(y); W,H,L=P[leaf]
    return hit(y,P,leaf,j,kind)
EV['2010|note-I-1']=at(2010,103,62,'def')
EV['2025|note-I-2.1']=at(2025,13,8,'def')
EV['2010|R-2.1']=at(2010,105,[t for t,b in pages(2010)[0][105][2]].index([t for t,b in pages(2010)[0][105][2] if t.startswith('R-2A')][0]),'def')
P,N=pages(2010); h=first(2010,P,N,[105],r'^R-3[,.]1 ','def'); EV['2010|R-3.1']=h or EV.get('2010|R-3.1')
P,N=pages(2007); h=first(2007,P,N,range(len(N)),r'Group L (occupancy|occupancies) (shall|include)|^443\.1','def'); EV['2007|L']=h or EV['2007|L']
hv=hand(169,0,0,0,0,'Chapter 21 - Type IV Buildings')
_P=pickle.load(open('1992.pkl','rb'));W,H,L=_P[169]; bx=[b for t,b in L if t.split()[:2]==['Sec.','2101.']][0]
hv['box']=[round(bx[0]/W,4),round((bx[1]-40)/H,4),round((bx[2]-bx[0])/W,4),0.07]; EV['1992|IV H.T.']=hv
for y in [2007,2010,2013,2016,2019,2022,2025]:
    P,N=pages(y); tb=None
    for i,L in enumerate(N):
        for j,t in enumerate(L):
            if re.match(r'TABLE 601\b',t) and any(re.search('FIRE.?RESISTANCE RATING',x) for x in L[j:j+4]) and not tb: tb=(i,j)
    if not tb: print('no table',y); continue
    i,j=tb; W,H,L=P[i]; b=L[j][1]
    for k,v in EV.items():
        if v and k.startswith(f'{y}|') and k.split('|')[1] in ('IA','IB','IIA','IIB','IIIA','IIIB','IV-HT','IV-A','IV-B','IV-C','VA','VB'):
            x0=min(l[1][0] for l in L[j:j+12]); x1=max(l[1][2] for l in L[j:j+12])
            EV[k]={'id':ITEMS[y],'leaf':i,'w':W,'h':H,'box':[0.07,round(b[1]/H,4),0.86,round(min(0.34,1-b[1]/H-0.02),4)],'quote':'Table 601: fire-resistance ratings by building element, one column per type of construction','kind':'table','text':v}
EV['2007|L']=at(2007,159,40,'def')
EV['2010|U']=at(2010,108,[t for t,b in pages(2010)[0][108][2]].index('SECTION 312')+2,'def') if False else EV['2010|U']
for j,t in enumerate(pages(2010)[1][108]):
    if re.search(r'^31[0-9 ]\.?[1lI] General|General\. Build',t) and j>69: EV['2010|U']=at(2010,108,j,'def'); break
P,N=pages(2010); EV['2010|U']=first(2010,P,N,[108],r'^312[,.]1 ','def') or EV['2010|U']
json.dump(EV,open('ev.json','w'))
miss={k for k,v in EV.items() if not v}; print('total',len(EV),'found',len(EV)-len(miss),'missing',sorted(miss),'mention',sorted(k for k,v in EV.items() if v and v['kind']=='mention'))
