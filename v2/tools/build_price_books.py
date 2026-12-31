"""Build portable, per-discipline, gzip/base64 price catalog from the downloaded
1404 workbooks and optional independently extracted circular PDFs.
Input: folder of XLSX files in original or numbered archive filenames; PDF extraction
JSON folder. No credentials. No private company data. Run with Python/openpyxl.
"""
import argparse, base64, gzip, hashlib, json, pathlib, re
from decimal import Decimal
import openpyxl
NAMES={"11":"ابنیه","12":"تأسیسات مکانیکی","13":"تأسیسات برقی","16":"مرمت بناهای تاریخی","21":"راه، راه‌آهن و باند فرودگاه","22":"راهداری","23":"نگهداری، تعمیر روسازی و ابنیه خطوط راه‌آهن","24":"کارهای دریایی و ساحلی","26":"کلان راه‌سازی","27":"علائم الکتریکی خطوط ریلی","31":"خطوط انتقال آب","32":"شبکه توزیع آب","33":"چاه","34":"آبیاری و زهکشی","35":"سدسازی","37":"شبکه جمع‌آوری و انتقال فاضلاب","38":"انتقال و توزیع آب روستایی","39":"ساخت و ترمیم قنات","41":"آبیاری تحت فشار","42":"آبخیزداری و منابع طبیعی","81":"خطوط زمینی انتقال و فوق توزیع نیروی برق","82":"خطوط هوایی انتقال و فوق توزیع نیروی برق","83":"پست‌های انتقال و فوق توزیع نیروی برق","84":"نگهداری شبکه انتقال و فوق توزیع نیروی برق","85":"توزیع نیروی برق","92":"حفاری اکتشافی","101":"فضای سبز","102":"پسماند","103":"ترمیم و بازسازی نوار حفاری در معابر","211":"بهره‌برداری و نگهداری تأسیسات آب شرب","214":"تجهیزات آب و فاضلاب","215":"بهره‌برداری و نگهداشت تجهیزات برقی، کنترلی و ابزار دقیق آب و فاضلاب","218":"بهره‌برداری و نگهداری از شبکه جمع‌آوری و انتقال فاضلاب"}
ARCHIVE="https://www.saeedasgarii.ir/downloads/02-Zavabete-Sazman-barnameh/01-a/Fahares-1404.rar"
BASE="https://www.saeedasgarii.ir/downloads/02-Zavabete-Sazman-barnameh/01-a/"
def rate(p):
 if p is None:return None
 if isinstance(p,bool) or not isinstance(p,(int,float,Decimal)):raise ValueError(f"Invalid rate: {p}")
 return format(Decimal(str(p)).normalize(),"f")
def clean(s):return re.sub(r"\s+"," ",str(s or "").replace("\u00ad","").replace("\u200e","").replace("\u200f","")).strip()
def build(excel,pdf,out):
 out.mkdir(parents=True,exist_ok=True);index=[]
 files={}
 for p in excel.glob("*.xlsx"):
  m=re.search(r"(?:^|-)(\d+)-[A-Za-z]",p.name)
  if m and m[1] in NAMES:files[m[1]]=p
 for code,name in NAMES.items():
  p=files.get(code);raw=pdf/(code+".json");pd=json.loads(raw.read_text()) if raw.exists() else None
  lookup={r["code"]:r for r in pd["rows"]} if pd else {};checked=0;conflicts=[];rows=[];seen=set()
  src=ARCHIVE;pdfurl=BASE+(pd["file"] if pd and code!="26" else "KalanRah1404.pdf") if pd else None
  if p:
   book=openpyxl.load_workbook(p,read_only=True,data_only=True);sheet=book.active;values=list(sheet.values)
   assert "1404" in str(values[1][0]) and values[4][3:7]==("شماره","شرح","واحد","بهای واحد (ریال)"),p
   for i,r in enumerate(values[5:],6):
    c=str(r[3]).strip();desc=clean(r[4]);unit=clean(r[5]);price=rate(r[6])
    assert re.fullmatch(r"\d{6}",c) and desc and c not in seen,(p,i)
    seen.add(c);pr=lookup.get(c);page=None
    if pr:
     if price!=pr["price"]:conflicts.append([c,price,pr["price"]]);price=None
     else:checked+=1;page=pr["page"]
    rows.append([c,desc,unit,price,page,i])
   # Include independently extracted valid PDF-only rows, but never overwrite workbook conflicts.
   if pd:
    for c,r in lookup.items():
     if c not in seen and not any(x[0]==c for x in pd["duplicate_conflicts"]):
      rows.append([c,r["description"],r["unit"],r["price"],r["page"],None])
   book.close()
  elif pd and pd["rows"]:
   src=pdfurl
   for c,r in lookup.items():
    if any(x[0]==c for x in pd["duplicate_conflicts"]):continue
    rows.append([c,r["description"],r["unit"],r["price"],r["page"],None])
  if conflicts:print("RATE CONFLICT",code,conflicts)
  if not rows:
   index.append({"code":code,"name":name,"source":BASE+"KalanRah1404.pdf","status":"missing"});continue
  rows.sort(key=lambda x:x[0])
  data=json.dumps(rows,ensure_ascii=False,separators=(",",":")).encode()
  target=code+".json.gz.b64"
  (out/target).write_text(base64.b64encode(gzip.compress(data,compresslevel=9,mtime=0)).decode())
  meta={"code":code,"name":name,"source":src,"sourceType":"xlsx" if p else "pdf","file":target,"sha256":hashlib.sha256(p.read_bytes() if p else data).hexdigest(),"status":"available","count":len(rows),"priced":sum(r[3] is not None for r in rows),"issues":len(conflicts)+sum(not r[2] for r in rows)}
  if pd:meta.update(pdfSource=pdfurl,crossChecked=checked,pages=pd["pages"],pdfSha256=pd["sha256"])
  if p:meta.update(sourceWorkbook=re.sub(r"^\d+-(?=\d+-)","",p.name),sheet=sheet.title)
  index.append(meta);print(code,len(rows),meta["priced"],"crosschecked",checked,"issues",meta["issues"],"bytes",(out/target).stat().st_size)
 (out/"index.json").write_text(json.dumps(index,ensure_ascii=False,indent=2)+"\n")
 print("TOTAL",sum(b.get("count",0) for b in index),sum(b.get("priced",0) for b in index),sum(b.get("crossChecked",0) for b in index),sum(b["status"]=="available" for b in index))
if __name__=="__main__":
 a=argparse.ArgumentParser();a.add_argument("excel",type=pathlib.Path);a.add_argument("pdf",type=pathlib.Path);a.add_argument("output",type=pathlib.Path);args=a.parse_args();build(args.excel,args.pdf,args.output)
