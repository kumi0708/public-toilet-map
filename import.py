import csv,json,io,re,openpyxl,unicodedata,os,subprocess
from pathlib import Path
sources=json.load(open('sources.json'))
def read(i):
 p=Path(os.getenv('WC_CACHE','.cache'))/i
 p.parent.mkdir(exist_ok=True)
 if not p.exists():subprocess.run(['curl','-fsSL',sources[i][2],'-o',str(p)],check=True)
 b=p.read_bytes()
 if b.startswith(b'PK'):
  return [[str(c if c!=None else '') for c in r] for r in openpyxl.load_workbook(io.BytesIO(b),data_only=True).worksheets[int(i=='36')].values]
 try:s=b.decode('utf-16' if b.startswith(b'\xff\xfe') else 'utf-8-sig')
 except UnicodeError:s=b.decode('cp932',errors='replace')
 return list(csv.reader(io.StringIO(s)))
areas='千代田区 中央区 港区 新宿区 文京区 台東区 墨田区 江東区 品川区 目黒区 大田区 世田谷区 渋谷区 中野区 杉並区 豊島区 北区 荒川区 板橋区 練馬区 足立区 葛飾区 江戸川区 八王子市 立川市 武蔵野市 三鷹市 青梅市 府中市 昭島市 調布市 町田市 小金井市 小平市 日野市 東村山市 国分寺市 国立市 福生市 狛江市 東大和市 清瀬市 東久留米市 武蔵村山市 多摩市 稲城市 羽村市 あきる野市 西東京市 瑞穂町 日の出町 檜原村 奥多摩町 大島町 利島村 新島村 神津島村 三宅村 御蔵島村 八丈町 青ヶ島村 小笠原村'.split()
codes=dict(zip([*range(13101,13124),*range(13201,13216),*range(13218,13226),13227,13228,13229],areas))
def norm(s):return unicodedata.normalize('NFKC',s).strip()
def yes(s):return norm(s) in ('有','あり','有り','○','◯','〇','◎','設置','あり。') or bool(re.fullmatch('[1-9][0-9]*(?:.0)?',norm(s)))
out=[]
for i,(city,*_) in sources.items():
 h,*rows=read(i)
 for n,r in enumerate(rows,1):
  if not any(r):continue
  if i in ('83','84'):
   if not r[5]:continue
   addr=norm(r[7]).removeprefix('東京都')
   city=next((v for v in areas if addr.removeprefix('西多摩郡').removeprefix('八丈島').removeprefix('三宅島').startswith(v)),codes.get(int(r[0])))
   if not city:print('unknown',r[:8]);continue
   name=(r[3]+r[5]+'駅' if i=='84' else r[5])+' '+r[10]+' '+r[9]
   lat,lon=r[12],r[11]
   features=[True,yes(r[25]) or yes(r[26]),yes(r[22])]
  else:
   d=dict(zip(h,r))
   name=re.sub(r'\s','',d['名称'])
   if not name:continue
   addr=norm(d.get('所在地_連結表記',d.get('住所',''))).removeprefix('東京都')
   lat,lon=d.get('緯度',''),d.get('経度','')
   features=[any(yes(v) for k,v in d.items() if re.match(pattern,k)) for pattern in ['バリアフリー|車椅子|車いす','乳幼児|ベビー','オストメイト']]
  if city not in addr:addr=city+addr
  try:
   x,y=float(norm(lat)),float(norm(lon))
   point=[x,y] if 24<x<36 and 138.9<y<143 and (city in areas[53:] or 35.48<x<35.91 and y<140) else None
  except ValueError:point=None
  out.append(dict(id=n if i=='8' else i+'-'+str(n),source=i,city=city,name=name.strip(),addr=addr,features=features,point=point))
from collections import Counter
print(len(out),Counter(r['source'] for r in out if not r['point']))
print(set(areas)-set(r['city'] for r in out if r['point']))
json.dump(out,open('data.json','w'),ensure_ascii=False,separators=(',',':'))
