#!/usr/bin/env python3
"""Limited read-only checks, no scraping, no price publication, no form submissions."""
import json
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.error import HTTPError,URLError
from urllib.parse import urlsplit
cfg=json.loads((Path(__file__).resolve().parents[1]/'assets/mrr-business.json').read_text())
urls=[cfg['booking'],*cfg['partners'].values(),*(r['referenceUrl'] for r in cfg['repairs'] if r.get('referenceUrl')),'https://rvgoparts.com/pages/policies','https://integrityrvparts.com/pages/frequently-asked-questions','https://pioneerrvparts.com/pages/policies']
for url in dict.fromkeys(urls):
    try:
        with urlopen(Request(url,method='HEAD',headers={'User-Agent':'MRR-Link-Review/1.0'}),timeout=8) as response:
            print(response.status,url)
    except (HTTPError,URLError,TimeoutError) as e:
        print('::warning::Manual review required:',url,str(e))
print('HEAD responses do not verify inventory, checkout, actual delivery, or current prices.')
