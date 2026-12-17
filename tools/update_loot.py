#!/usr/bin/env python3
"""Erzeugt data/map-loot.json aus der tarkov.dev JSON-API (json.tarkov.dev):
pro Map alle Items, die als Loose Loot (feste Spawn-Punkte) vorkommen, mit Anzahl Spots und Preis.
Aufruf: python3 tools/update_loot.py"""
import json, collections, urllib.request, datetime, pathlib, os
ROOT = pathlib.Path(__file__).resolve().parent.parent
def get(path):
    req = urllib.request.Request('https://json.tarkov.dev/regular/' + path, headers={'User-Agent': 'tarkov-bingo-loot-updater/1.0'})
    with urllib.request.urlopen(req, timeout=300) as r: return json.load(r)
M=get('maps')['data']['maps']
I=get('items')['data']; T=get('items_en')['data']
items=I['items']; cats=I['itemCategories']
tr=lambda k: T.get(k, k)
GROUPS={'gz':['ground-zero','ground-zero-21'],'factory':['factory','night-factory'],'customs':['customs'],'woods':['woods'],
 'shoreline':['shoreline'],'interchange':['interchange'],'reserve':['reserve'],'lighthouse':['lighthouse'],
 'streets':['streets-of-tarkov'],'labs':['the-lab','the-lab-dark'],'laby':['the-labyrinth']}
byNorm={m['normalizedName']:m for m in M.values()}
out={'maps':{}, 'items':{}}
for g,norms in GROUPS.items():
  cnt=collections.Counter(); spots=0
  for n in norms:
    m=byNorm.get(n)
    if not m: print('missing',n); continue
    seen=set()
    for L in m['lootLoose']:
      p=L['position']; key=(round(p['x'],1),round(p['y'],1),round(p['z'],1))
      if key in seen: continue
      seen.add(key); spots+=1
      for i in set(L['items']): cnt[i]+=1
  out['maps'][g]={'spots':spots,'items':dict(cnt)}
  for i in cnt: out['items'][i]=None
def price(x):
  return x.get('avg24hPrice') or x.get('lastLowPrice') or 0
for i in list(out['items']):
  x=items.get(i)
  if not x: del out['items'][i]; continue
  c=x['categories'][0] if x.get('categories') else None
  out['items'][i]={'n':tr(x['name']),'s':tr(x['shortName']),'c':tr(cats[c]['name']) if c and c in cats else '','p':price(x),'b':x.get('basePrice') or 0,
    'nf':'noFlea' in (x.get('types') or []),'w':x['width']*x['height'],'l':x.get('link',''),'ic':x.get('iconLink','')}
for g in out['maps']:
  out['maps'][g]['items']={k:v for k,v in out['maps'][g]['items'].items() if k in out['items']}
out['generated']=datetime.date.today().isoformat()
dst=ROOT/'data'/'map-loot.json'
json.dump(out,open(dst,'w',encoding='utf-8'),separators=(',',':'),ensure_ascii=False)
print('size', os.path.getsize(dst))
for g,v in out['maps'].items(): print(g, v['spots'],'spots', len(v['items']),'items')
print('unique items', len(out['items']))
