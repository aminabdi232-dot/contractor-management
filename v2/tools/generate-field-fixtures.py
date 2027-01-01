"""Deterministic synthetic field shorthand test cases, no client data.
Codes are sampled before inference and kept disjoint from the earlier tests.
CSV input omits the answer; labelled JSON is for offline evaluation only.
"""
import collections,random,re,json,gzip,base64,csv
from pathlib import Path
root=Path(__file__).resolve().parents[1]
rng=random.Random(14041123)
def load(p):return json.loads(gzip.decompress(base64.b64decode(p.read_bytes())))
used=set()
for p in (root/'tools/match-fixtures').glob('*.b64'):
 for d,c,*_ in load(p):used.add((d,c))
# Existing catalog terms translated to shorthand; no code-specific patterns.
replacements=[
(r'تهیه و نصب','نصب'),(r'تهیه و اجرای','اجرای'),(r'تهیه مصالح و اجرای','اجرا'),
(r'تهیه وسایل و',''),(r'بریدن، خم کردن و کار گذاشتن','آرماتوربندی'),
(r'قالب[‌ ]بندی','قالب گیری'),(r'به انضمام','همراه'),(r'کوبیدن','تراکم'),
(r'کندن زمین','خاکبرداری'),(r'سطوح قائم','دیوار'),(r'سطوح افقی','کف'),
(r'مقاومت فشاری مشخصه','رده مقاومت'),(r'قطر نامی','سایز اسمی'),
(r'قطر خارجی','قطر بیرونی'),(r'میلی[‌ ]متر',' mm '),(r'سانتی[‌ ]متر',' cm '),
(r'متر[‌ ]مربع',' m2 '),(r'متر[‌ ]مکعب',' m3 '),(r'کیلو[‌ ]گرم',' kg '),
(r'به ضخام[ـت]ت|به ضخامت','ضخامت'),(r'حداکثر','ماکزیمم'),(r'حداقل','مینیمم'),
(r'پلی[‌ .]اتی[لـ]+ن','پلی اتیلن'),(r'پی[.‌ ]*وی[.‌ ]*سی','PVC'),
(r'دنده[‌ ]ای','رزوه ای'),(r'الکترو[‌ ]پمپ','الکتروپمپ'),(r'شیرفلکه','شیر فلکه'),
(r'فرش کف','کفپوش'),(r'عایق[‌ ]کاری','عایقکاری'),(r'رنگ[‌ ]آمیزی','رنگ کاری'),
(r'کار گذاشتن','نصب'),(r'به فاصله','فاصله'),(r'به عرض','عرض'),(r'به ارتفاع','ارتفاع'),
(r'به ظرفیت','ظرفیت'),(r'به قدرت','توان'),(r'قدرت موتور','توان موتور'),
(r'با استفاده از','با'),(r'روکش ترموپلاستیک','روکش ترمو پلاستیک'),
(r'برچیدن','بازکردن'),(r'گالوانیزه','گالوانیزه'),(r'آب[‌ ]پاشی','آبپاشی')]
def shorthand(s,style):
 d=s.strip(' .،؛')
 for a,b in replacements:d=re.sub(a,b,d)
 d=re.sub(r'به (?:طور|صورت) کامل|در محل مصرف|کلیه وسایل لازم|مربوط به آن|با تمام وسایل لازم','',d)
 # Remove function words only; preserve constraints like بیش/تا/بدون and every number.
 d=re.sub(r'(?<!\S)(?:از|برای|مربوطه|مربوط|جهت|آن|این|است|باشد|شده)(?!\S)',' ',d)
 d=re.sub(r'\s+',' ',d).strip(' .،؛')
 parts=[p.strip() for p in re.split('[،؛]',d) if p.strip()]
 if style%3==0 and len(parts)>1:parts=parts[1:]+parts[:1]
 # Reordering chunks imitates site notation, not arbitrary removal of specification.
 d=(' / ' if style%2 else '، ').join(parts)
 if style%4==0:d=d.replace('ی','ي').replace('ک','ك')
 if style%5==0:d=d.translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹','0123456789'))
 return d
chapters=json.loads((root/'src/estimateChapters.json').read_text())
samples=[]
for disc in ['11','12','13','21']:
 arr=load(root/f'public/price-books/1404/{disc}.json.gz.b64')
 cand=[r for r in arr if (disc,r[0]) not in used and r[2] and r[3] and float(r[3])>0 and r[0][:2] not in ['98','99'] and 'درصد' not in r[2] and not re.search(r'مصالح\s*پای\s*کار',chapters[disc].get(r[0][:2],'')) and not r[1].startswith(('اضافه','کسر')) and not re.search(r'ردیف\s*[۰-۹0-9]{5,6}',r[1]) and len(r[1])>20]
 rng.shuffle(cand)
 # Independent cases sampled randomly (no scoring or similarity-based cherry picking).
 for i,r in enumerate(cand[:150]):
  c,d,u,*_=r;samples.append((i%10,disc,c,shorthand(d,i%10),u,round(rng.uniform(2,300),2)))
 assert len(cand)>=150
for i in range(10):
 rows=[x[1:] for x in samples if x[0]==i];rng.shuffle(rows)
 with open(root/f'tools/field-fixtures/field-{i+1:02}.csv','w',encoding='utf-8',newline='') as f:
  w=csv.writer(f,lineterminator="\n");w.writerow(['شرح','واحد','مقدار']);w.writerows([x[2:] for x in rows])
 (root/f'tools/field-fixtures/field-{i+1:02}.json').write_text(json.dumps(rows,ensure_ascii=False),encoding='utf-8')
print('10 files',len(samples),'rows')
existing={(d,c) for _,d,c,*_ in samples}
lookup={(disc,r[0]):r for disc in ['11','12','13','21'] for r in load(root/f'public/price-books/1404/{disc}.json.gz.b64')}
added=0
for d,c,desc in json.loads((root/'tools/field-fixtures/handwritten.json').read_text()):
 if (d,c) in existing:continue
 p=root/f'tools/field-fixtures/field-{added%10+1:02}.json'
 row=[d,c,desc,lookup[d,c][2],16.5]
 rows=json.loads(p.read_text());rows.append(row);p.write_text(json.dumps(rows,ensure_ascii=False))
 with p.with_suffix('.csv').open('a',encoding='utf8',newline='') as f:csv.writer(f,lineterminator="\n").writerow(row[2:])
 added+=1
print('Manually paraphrased examples included:',added)
