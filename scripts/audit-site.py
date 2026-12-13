#!/usr/bin/env python3
"""Read-only quality audit. Reports legacy issues without silently changing public content."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote
import json,re,xml.etree.ElementTree as ET,datetime
ROOT=Path(__file__).resolve().parents[1]
cfg=json.loads((ROOT/'assets/mrr-business.json').read_text())
class Page(HTMLParser):
    def __init__(self):
        super().__init__();self.ids=[];self.refs=[];self.title=False;self.description=False;self.canonical=[];self.h1=0;self.images=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if a.get('id'):self.ids.append(a['id'])
        if tag=='title':self.title=True
        if tag=='h1':self.h1+=1
        if tag=='meta' and a.get('name')=='description':self.description=bool(a.get('content'))
        if tag=='link' and a.get('rel')=='canonical':self.canonical.append(a.get('href',''))
        if tag in ('a','link','script','img','source'):
            val=a.get('href') or a.get('src')
            if val:self.refs.append((tag,val))
        if tag=='img' and 'alt' not in a:self.images.append(a.get('src',''))
def target(path,link):
    u=urlsplit(link)
    if u.scheme and u.scheme not in ('http','https'):return None
    if u.netloc and u.netloc!='michigan-rv-repair.com':return None
    if not u.path:return path
    p=ROOT/unquote(u.path.lstrip('/')) if u.path.startswith('/') or u.netloc else path.parent/unquote(u.path)
    if p.is_dir():p=p/'index.html'
    if not p.exists() and not p.suffix:p=p/'index.html'
    return p
def main():
    issues=[];pages={}
    for p in sorted(ROOT.rglob('*.html')):
        if any(x.startswith('.') for x in p.relative_to(ROOT).parts) or p.relative_to(ROOT).parts[0] in ('tools','classic-site','preview'):continue
        parser=Page();parser.feed(p.read_text());pages[p.resolve()]=parser
    for p,a in pages.items():
        label=str(p.relative_to(ROOT))
        if not a.title:issues.append((label,'missing title'))
        if not a.description:issues.append((label,'missing description'))
        if len(a.canonical)!=1:issues.append((label,'canonical count '+str(len(a.canonical))))
        if a.h1!=1:issues.append((label,'H1 count '+str(a.h1)))
        for i in sorted(set(a.ids)):
            if a.ids.count(i)>1:issues.append((label,'duplicate id '+i))
        for img in a.images:issues.append((label,'image missing alt: '+img))
        for tag,link in a.refs:
            dest=target(p,link)
            if dest is None:continue
            if not dest.exists():issues.append((label,'missing '+tag+' '+link))
            elif tag=='a' and urlsplit(link).fragment and dest.resolve() in pages and unquote(urlsplit(link).fragment) not in pages[dest.resolve()].ids:issues.append((label,'missing anchor '+link))
    ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
    locs=[x.text for x in ET.parse(ROOT/'sitemap.xml').findall('.//s:loc',ns)]
    for l in locs:
        p=target(ROOT/'index.html',l)
        if p is None or not p.exists():issues.append(('sitemap.xml','missing target '+str(l)))
    if len(set(locs))!=len(locs):issues.append(('sitemap.xml','duplicate URLs'))
    for i in cfg['repairs']:
        if i.get('referenceDate') and (datetime.date.today()-datetime.date.fromisoformat(i['referenceDate'])).days>30:issues.append(('assets/mrr-business.json','review stale supplier reference: '+i['name']))
    critical=[]
    for f in ['index.html','services/index.html','repair-pricing/index.html','emergency-rv-repair/index.html','payments/index.html','get-a-repair-quote/index.html']:
        if not (ROOT/f).exists():critical.append('Missing critical page '+f)
    if len(cfg['repairs'])!=25:critical.append('Repair data must contain 25 rows')
    if cfg['rates']['emergency']!=2*cfg['rates']['standard'] or cfg['rates']['holiday']!=3*cfg['rates']['standard']:critical.append('Rate multiplier mismatch')
    for label in issues:print(*label,sep=': ')
    for error in critical:print('CRITICAL:',error)
    print(f'Audited {len(pages)} pages; {len(issues)} advisory findings; {len(critical)} critical errors')
    return int(bool(critical))
if __name__=='__main__':raise SystemExit(main())
