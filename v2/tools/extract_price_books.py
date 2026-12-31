"""Extract the published row tables. Numeric glyphs are decoded from embedded font cmaps,
not the faulty PDF ToUnicode mapping. Preserve blank/unpriced rows as null.
Run with Python 3, pymupdf and fonttools.
"""
import fitz, re, json, hashlib, sys, unicodedata, pathlib, collections, concurrent.futures, io, time
from fontTools.ttLib import TTFont
ROOT=pathlib.Path(__file__).parent
OUT=ROOT/'extracted'
OUT.mkdir(exist_ok=True)
def norm(s):
 return re.sub(r'\s+',' ',s.replace('ي','ی').replace('ك','ک').replace('\u200e','').replace('\u200f','')).strip()
def name_key(s):return re.sub(r'^[A-Z]{6}\+','',s).replace(' ','').lower()
def glyph_maps(doc,p,cache):
 maps={}
 for font in p.get_fonts():
  xref=font[0]; name=name_key(font[3])
  if xref not in cache:
   table={}
   try:
    _,_,_,data=doc.extract_font(xref)
    if data:
     ft=TTFont(io.BytesIO(data)); cm=ft.getBestCmap() or {}
     # Prefer actual Persian glyphs; Arabic glyphs can have different shape but same digit.
     for zero in (48,0x660,0x6f0):
      for n in range(10):
       g=cm.get(zero+n)
       if g:table[ft.getGlyphID(g)]=str(n)
     for uni,correct in [(44,','),(0x66c,','),(0x66b,'.'),(46,'.'),(45,'-'),(0x2212,'-')]:
      g=cm.get(uni)
      if g:table[ft.getGlyphID(g)]=correct
   except Exception:pass
   cache[xref]=table
  if cache[xref]:maps.setdefault(name,{}).update(cache[xref])
 return maps
def position(x,y):return (round(x,1),round(y,1))
def page_chars(doc,p,cache):
 maps=glyph_maps(doc,p,cache); fixed={}; changes=0
 for s in p.get_texttrace():
  gm=maps.get(name_key(s['font']),{})
  for c,g,origin,bbox in s['chars']:
   if g in gm:
    actual=gm[g]
    fixed[position(*origin)]=actual
    if chr(c)!=actual:changes+=1
 # RAWDICT retains logical RTL character order, unlike find_tables().extract()
 lines=[]
 for b in p.get_text('rawdict')['blocks']:
  for line in b.get('lines',[]):
   result=[]
   for span in line['spans']:
    for ch in span['chars']:
     x0,y0,x1,y1=ch['bbox'];orig=position(*ch['origin']);v=fixed.get(orig,ch['c'])
     try:
      if v.isdigit():v=str(unicodedata.digit(v))
     except Exception:pass
     result.append(((x0+x1)/2,(y0+y1)/2,v))
   if result:lines.append(result)
 return lines,changes
def cell(lines,rect):
 if not rect:return ''
 x0,y0,x1,y1=rect
 vals=[]
 for l in lines:
  v=''.join(c for x,y,c in l if x0-0.15<x<x1+0.15 and y0-0.25<y<y1+0.25)
  if v.strip():vals.append(v.strip())
 return norm(' '.join(vals))
def clean_price(t):
 s=re.sub(r'[\s,٬،۹]',lambda m:'۹' if m.group()=='۹' else '',t)
 # A remaining nonASCII digit would have been normalized in page_chars.
 if not s or s in ('-','—','–'):return None
 if re.fullmatch(r'[0-9]+(?:\.[0-9]+)?-',s):s='-'+s[:-1]
 if re.fullmatch(r'-?[0-9]+(?:\.[0-9]+)?',s):return str(int(s)) if '.' not in s else s
 return None
def extract_file(file):
 start=time.time(); doc=fitz.open(file); cache={}; rows=[]; pages=0; correction=0; invalid=[]; dup=[]; seen={}
 code=file.name.split('-')[0] if re.match(r'\d+-',file.name) else '11'
 sourcehash=hashlib.sha256(file.read_bytes()).hexdigest()
 title=norm(doc[0].get_text())[:1600]
 for idx,p in enumerate(doc):
  text=norm(p.get_text())
  if not (('شرح' in text and 'واحد' in text and ('شماره' in text or 'ردیف' in text)) and ('بهای' in text or 'قیمت' in text)):continue
  try:tables=p.find_tables().tables
  except Exception as e:invalid.append([idx+1,'table error']);continue
  if not tables:continue
  lines,changes=page_chars(doc,p,cache); correction+=changes
  for tb in tables:
   if not 4<=tb.col_count<=10:continue
   headers=[cell(lines,r) for r in tb.rows[0].cells]
   ci=next((i for i,s in enumerate(headers) if 'شماره' in s or 'ردیف' in s or s=='کد'),None)
   di=next((i for i,s in enumerate(headers) if 'شرح' in s),None)
   ui=next((i for i,s in enumerate(headers) if norm(s)=='واحد' or 'واحد اندازه' in s),None)
   pi=next((i for i,s in enumerate(headers) if ('بهای' in s or 'قیمت' in s) and 'واحد' in s),None)
   if None in (ci,di,ui,pi) or len(set((ci,di,ui,pi)))!=4:continue
   pages+=1
   for r in tb.rows[1:]:
    code_text=cell(lines,r.cells[ci]); rowcode=re.sub(r'\s+','',code_text)
    if not re.fullmatch(r'\d{5,12}',rowcode):continue
    desc=cell(lines,r.cells[di]);unit=cell(lines,r.cells[ui]); price_text=cell(lines,r.cells[pi]); price=clean_price(price_text)
    if not desc or not unit:invalid.append([idx+1,rowcode,'missing desc/unit']);continue
    # Introductory example tables use letter placeholders rather than published rates.
    if price is None and re.fullmatch(r'[آ-ی]+',price_text.strip()):continue
    if price is None and price_text.strip() not in ('','-','—','–','*'):invalid.append([idx+1,rowcode,'unparsed price',price_text])
    row={'code':rowcode,'description':desc,'unit':unit,'price':price,'page':idx+1,'chapter':rowcode[:2]}
    if rowcode in seen:
     if (seen[rowcode]['description'],seen[rowcode]['unit'],seen[rowcode]['price']) != (desc,unit,price):dup.append([rowcode,seen[rowcode]['page'],idx+1])
     continue
    seen[rowcode]=row;rows.append(row)
 result={'discipline':code,'file':file.name,'sha256':sourcehash,'pages':len(doc),'table_pages':pages,'glyph_corrections':correction,'row_count':len(rows),'priced_count':sum(r['price'] is not None for r in rows),'issues':invalid,'duplicate_conflicts':dup,'title':title,'rows':rows}
 (OUT/(code+'.json')).write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
 return {k:v for k,v in result.items() if k not in ['rows','title','issues','duplicate_conflicts']}|{'issues':len(invalid),'duplicate_conflicts':len(dup),'seconds':round(time.time()-start,1)}
if __name__=='__main__':
 files=[pathlib.Path(x) for x in sys.argv[1:]] or sorted(ROOT.glob('*.pdf'))
 with concurrent.futures.ProcessPoolExecutor(max_workers=4) as pool:
  for r in pool.map(extract_file,files):print(json.dumps(r,ensure_ascii=False),flush=True)
