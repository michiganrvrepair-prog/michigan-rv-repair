#!/usr/bin/env python3
"""Regenerate shared navigation and pricing tables in the static source tree.
Run from repository root. No third-party dependencies or credentials."""
import json,re,html
from pathlib import Path
from decimal import Decimal
ROOT=Path(__file__).resolve().parents[1]
cfg=json.loads((ROOT/'assets/mrr-business.json').read_text())
rates=cfg['rates']
NAV=(ROOT/'tools/shared-navigation.html').read_text().strip()
NAV_RE=re.compile(r'<nav aria-label="Main navigation"[^>]*>[\s\S]*?</nav>')
def money(n):
    d=Decimal(str(n))
    return f'${d:,.0f}' if d==d.to_integral() else f'${d:,.2f}'
def span(values, monetary=True, cents=False):
    fmt=(lambda x: f'${Decimal(str(x)):,.2f}') if cents else (money if monetary else lambda x: str(x).removesuffix('.0'))
    return fmt(values[0]) if len(values)==1 or values[0]==values[-1] else fmt(values[0])+'–'+fmt(values[-1])
def row_values(item):
    h,p=item['hours'],item['parts']
    labor=[Decimal(str(v))*rates['standard'] for v in h]
    regular=[labor[0]+Decimal(str(p[0])),labor[-1]+Decimal(str(p[-1]))]
    priority=[Decimal(str(h[0]))*rates['emergency']+Decimal(str(p[0])),Decimal(str(h[-1]))*rates['emergency']+Decimal(str(p[-1]))]
    exact=bool(item.get('referenceDate'))
    return span(h,False),span(labor),span(p,cents=exact),span(regular,cents=exact),span(priority,cents=exact)
def service_row(item):
    h,l,p,s,e=row_values(item)
    return f'<tr><th scope="row">{html.escape(item["name"])}</th><td data-label="Labor hours">{h}</td><td data-label="Parts">{p}</td><td data-label="Regular total"><strong>{s}</strong></td><td data-label="Next-day total"><strong>{e}</strong></td></tr>'
def print_row(item):
    h,l,p,s,e=row_values(item)
    return f'<tr><td>{item["id"]}</td><th scope="row">{html.escape(item["name"])}</th><td>{h}</td><td>{l}</td><td>{p}</td><td><strong>{s}</strong></td><td><strong>{e}</strong></td></tr>'
def sync(text,path):
    if NAV_RE.search(text) and 'classic-site' not in path.parts and 'preview' not in path.parts:
        active='/' if path==ROOT/'index.html' else '/'+path.relative_to(ROOT).parent.as_posix()+'/'
        nav=NAV
        nav=re.sub(r'<a(\s[^>]*?)? href="'+re.escape(active)+r'">',lambda m:m.group(0)[:-1]+' aria-current="page">',nav,count=1)
        text=NAV_RE.sub(lambda _:nav,text,count=1)
        if '/assets/mrr-shared.css' not in text:
            text=text.replace('</head>','<link rel="stylesheet" href="/assets/mrr-shared.css"></head>',1)
    if path==ROOT/'services/index.html':
        for item in cfg['repairs']:
            pattern=r'<tr><th scope="row">'+re.escape(html.escape(item['name']))+r'</th><td data-label="Labor hours">[\s\S]*?</tr>'
            text,n=re.subn(pattern,lambda _:service_row(item),text,count=1)
            if n!=1: raise ValueError('Missing service row: '+item['name'])
    if path==ROOT/'repair-pricing/index.html':
        for item in cfg['repairs']:
            pattern=r'<tr><td>'+str(item['id'])+r'</td><th scope="row">[\s\S]*?</tr>'
            text,n=re.subn(pattern,lambda _:print_row(item),text,count=1)
            if n!=1: raise ValueError('Missing print row: '+item['name'])
    return text
def main():
    import argparse
    p=argparse.ArgumentParser()
    p.add_argument('--check',action='store_true')
    args=p.parse_args()
    changed=[]
    for path in sorted(ROOT.rglob('index.html')):
        if any(part.startswith('.') for part in path.relative_to(ROOT).parts): continue
        old=path.read_text()
        new=sync(old,path)
        if old!=new:
            changed.append(str(path.relative_to(ROOT)))
            if not args.check: path.write_text(new)
    print(f'{len(changed)} pages '+('need sync' if args.check else 'updated'))
    for name in changed: print(name)
    if args.check and changed: raise SystemExit(1)
if __name__=='__main__': main()
