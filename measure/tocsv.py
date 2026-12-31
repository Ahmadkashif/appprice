# xlsx to a small csv without a library: invoice, code, qty, day, price in pence, country
import sys, zipfile, csv, re, datetime
from xml.etree.ElementTree import iterparse
N='{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
z=zipfile.ZipFile(sys.argv[1]); shared=[]
for _,e in iterparse(z.open('xl/sharedStrings.xml')):
    if e.tag==N+'si': shared.append(''.join(t.text or '' for t in e.iter(N+'t'))); e.clear()
w=csv.writer(open(sys.argv[2],'w')); n=0
for name in sorted(x for x in z.namelist() if x.startswith('xl/worksheets/sheet')):
    first=True
    for _,e in iterparse(z.open(name)):
        if e.tag!=N+'row': continue
        c={}
        for x in e:
            v=x.find(N+'v'); 
            if v is None: continue
            c[re.match('[A-Z]+',x.get('r')).group()]=shared[int(v.text)] if x.get('t')=='s' else v.text
        e.clear()
        if first: print(name,c); first=False; continue
        try: d=(datetime.date(1899,12,30)+datetime.timedelta(days=int(float(c['E'])))).isoformat()
        except Exception: d=c.get('E','')
        w.writerow([c.get('A',''),c.get('B',''),c.get('D',''),d,round(float(c.get('F',0))*100),c.get('H','')]); n+=1
print(n)
