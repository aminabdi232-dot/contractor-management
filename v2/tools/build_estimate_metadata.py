"""Build chapter names from the installed 1404 workbooks and the 1394/04/30 regional circular.
Run: python tools/build_estimate_metadata.py
"""
import collections, json, re, unicodedata
from pathlib import Path
import fitz, openpyxl
ROOT=Path(__file__).resolve().parents[1]
src=ROOT/'public/price-books/1404'
def clean(s):
    return ' '.join(unicodedata.normalize('NFKC',str(s)).replace('ي','ی').replace('ك','ک').replace('\u200c',' ').replace('\u200f','').replace('\xad','').split())
chapters={}
for b in json.loads((src/'index.json').read_text()):
    f=src/'documents'/f"{b['code']}.xlsx"
    if not f.exists():continue
    groups=collections.defaultdict(collections.Counter)
    w=openpyxl.load_workbook(f,read_only=True,data_only=True)
    for r in w.active.values:
        if len(r)>4 and str(r[3]).isdigit() and len(str(r[3]))>=5:groups[str(r[3]).zfill(6)[:2]][clean(r[2])]+=1
    chapters[b['code']]={k:v.most_common(1)[0][0] for k,v in groups.items()}
    w.close()
chapters['26']={} # do not infer unverified titles
(ROOT/'src/estimateChapters.json').write_text(json.dumps(chapters,ensure_ascii=False,separators=(',',':'))+'\n')
doc=fitz.open(src/'documents/regional-94.pdf')
regions=[];counts=collections.defaultdict(list)
for i in range(3,107):
    blocks=doc[i].get_text('blocks')
    provinces=[clean(b[4]) for b in blocks if 160<b[0]<196 and 300<b[1]<500 and 'فهرست' not in clean(b[4])]
    assert len(provinces)==1,(i+1,provinces)
    province=provinces[0]
    for j,b in enumerate(blocks):
        t=unicodedata.normalize('NFKC',b[4]).strip()
        if not re.match(r'^\d+[^\d\s/]',t): continue
        if not re.search(r'\d+/\d+',t):
            t+=' '+unicodedata.normalize('NFKC',blocks[j+1][4]).strip()
        m=re.fullmatch(r'(\d+)([^\d\n]+)\n(.+?)\s*(\d+/\d+)\s+(\d+/\d+)\s+(\d+/\d+)\s+(\d+/\d+)\s+(\d+/\d+)\s+(\d+/\d+)',t,re.S)
        assert m,(i+1,t)
        row,county,district,*values=m.groups()
        counts[province].append(int(row))
        regions.append([province,clean(county),clean(district),*[v.replace('/','.') for v in values],i+1])
for p,rows in counts.items():assert rows==list(range(1,len(rows)+1)),(p,rows)
assert len(counts)==31 and len(regions)==1080,(len(counts),len(regions))
(ROOT/'src/estimateRegions.json').write_text(json.dumps(regions,ensure_ascii=False,separators=(',',':'))+'\n')
print('Chapters',sum(map(len,chapters.values())),'regional records',len(regions))
