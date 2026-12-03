import json, urllib.request, urllib.parse, pathlib
sources=[
("Michigan MDOT All Campgrounds","https://www.mcgi.state.mi.us/maps/rest/services/MDOT/DEGR_MapService2/MapServer/23","other"),
("Michigan DNR State Park Campgrounds","https://services3.arcgis.com/Jdnp1TjADvSDxMAX/ArcGIS/rest/services/dnrParksAndRecreation/FeatureServer/2","state-park"),
("Michigan DNR State Forest Campgrounds","https://services3.arcgis.com/Jdnp1TjADvSDxMAX/ArcGIS/rest/services/dnrParksAndRecreation/FeatureServer/3","state-forest")]
rows=[]
for label,url,category in sources:
    offset=0
    while True:
        q=urllib.parse.urlencode(dict(where="1=1",outFields="*",outSR=4326,returnGeometry="true",f="json",resultOffset=offset,resultRecordCount=1000,orderByFields="OBJECTID ASC"))
        with urllib.request.urlopen(url+"/query?"+q,timeout=90) as response:
            data=json.load(response)
        features=data["features"]
        for f in features:
            a={k.lower():v for k,v in f["attributes"].items()}
            name=a.get("name") or a.get("facility") or a.get("campground")
            if not name: continue
            g=f.get("geometry") or {}
            lat,lon=g.get("y"),g.get("x")
            cat=category
            if cat=="other":
                typ=str(a.get("type") or "")+" "+str(a.get("ownership") or "")
                if "state forest" in typ.lower(): cat="state-forest"
                elif "state park" in typ.lower(): cat="state-park"
            rows.append(dict(name=name,city=a.get("city"),address=a.get("address") or a.get("addr1"),postal_code=a.get("zip"),county=a.get("county"),category=cat,latitude=lat,longitude=lon,source_name=label,source_url=url,verification_status="unverified",region="unknown"))
        offset+=len(features)
        if not features or (len(features)<1000 and not data.get("exceededTransferLimit")): break
    print(label,offset)
if len(rows)<100: raise RuntimeError("Refusing to replace inventory with incomplete data")
pathlib.Path("assets/mrr-michigan-inventory.json").write_text(json.dumps(rows,ensure_ascii=False,separators=(",",":"))+"\n")
