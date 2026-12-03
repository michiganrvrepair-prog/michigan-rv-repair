/* MRR Michigan Campgrounds | Search via MRR's read-only Netlify/Supabase API.
 * Does not request external ArcGIS data for each visitor.
 * Starter examples only show if the server endpoint is unavailable.
 */
'use strict';
(() => {
  const root = document.querySelector('#mrr-michigan-main');
  if (!root) return;
  const $ = (s) => root.querySelector(s);
  const safe = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const verifiedUrl = (s) => { try { const u = new URL(s); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };
  const DNR = 'https://www.michigan.gov/recsearch/locator';
  const BOOK = 'https://www.midnrreservations.com/';
  const results = $('#mi-campground-results'), status = $('#mi-status'), sourceStatus = $('#mi-source-status');
  const search = $('#mi-search'), category = $('#mi-category'), region = $('#mi-region');
  const prev = $('#mi-prev'), next = $('#mi-next'), pageLabel = $('#mi-page-label');
  const PER = 18;
  let page = 1, total = 0, mode = 'starting', current = [], offline = [], timer = null, runNumber = 0;
  function mapUrl(x) {
    const lat = Number(x.latitude ?? x.lat), lon = Number(x.longitude ?? x.lon);
    const has = Number.isFinite(lat) && Number.isFinite(lon) && lat >= 41 && lat <= 49 && lon >= -91 && lon <= -82;
    const loc = has ? `${lat.toFixed(5)},${lon.toFixed(5)}` : `${x.name}, ${x.city || ''}, Michigan`;
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(loc);
  }
  function adapt(row) {
    return {
      name: row.name || 'Unidentified campground', city: row.city || '', category: row.category || 'other',
      categoryName: row.category_label || ({'state-park':'State park campground','state-forest':'State forest campground'}[row.category] || 'Campground / RV park'),
      region: row.region || 'unknown', lat: row.latitude, lon: row.longitude,
      site: verifiedUrl(row.website_url), booking: verifiedUrl(row.booking_url),
      map: mapUrl(row), source: row.source_name || 'MRR campground listing',
      sourceUrl: verifiedUrl(row.source_url), isUnverified: row.verification_status === 'unverified',
      searchText: [row.name, row.city, row.county, row.postal_code].join(' ').toLowerCase()
    };
  }
  const specificBooking = {"Sun Outdoors Petoskey Bay Harbor":"https://www.sunoutdoors.com/book/checkavailability/222/michigan/sun-outdoors-petoskey-bay-harbor","Sleepy Hollow State Park":"https://midnrreservations.com/create-booking/results?transactionLocationId=-2147483526&resourceLocationId=-2147483357&mapId=-2147483106&bookingCategoryId=0&isReserving=true","Silver Lake State Park":"https://midnrreservations.com/create-booking/results?resourceLocationId=-2147483360&mapId=-2147483121&searchTabGroupId=0&bookingCategoryId=0&isReserving=true"};
  const parkInfo = {"Holland State Park":"https://www.michigan.gov/recsearch/parks/Holland","Grand Haven State Park":"https://www.michigan.gov/recsearch/parks/grandhaven"};
  function renderCard(x) {
    let links = `<a href="${safe(verifiedUrl(x.map))}" target="_blank" rel="noopener noreferrer" class="mi-link mi-primary">Locate campground ↗</a>`;
    if (x.site) links += `<a href="${safe(x.site)}" target="_blank" rel="noopener noreferrer" class="mi-link">Campground website ↗</a>`;
    const booking = specificBooking[x.name] || (x.booking && !/^https?:\/\/(www\.)?midnrreservations\.com\/?$/i.test(x.booking) ? x.booking : '');
    if (booking) links += `<a href="${safe(booking)}" target="_blank" rel="noopener noreferrer" class="mi-link">Reserve this campground ↗</a>`;
    else if (parkInfo[x.name]) links += `<a href="${safe(parkInfo[x.name])}#stay-overnight" target="_blank" rel="noopener noreferrer" class="mi-link">${safe(x.name)} camping &amp; reservations ↗</a>`;
    else if (x.category === 'state-park') links += `<a href="${BOOK}" target="_blank" rel="noopener noreferrer" class="mi-link">State booking portal — select ${safe(x.name)} ↗</a>`;
    if (x.category === 'state-park' || x.category === 'state-forest') links += `<a href="${DNR}" target="_blank" rel="noopener noreferrer" class="mi-link">DNR directory ↗</a>`;
    if (x.sourceUrl) links += `<a href="${safe(x.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="mi-link">Listing source ↗</a>`;
    links += `<a class="mi-link" href="/roadlife/trips/?campground=${encodeURIComponent(x.name)}&city=${encodeURIComponent(x.city||'')}&state=MI">Plan stay / request booking help ↗</a>`;
    return `<article class="mi-result-card"><div class="mi-result-top"><span>${safe(x.categoryName)}</span></div><h3>${safe(x.name)}</h3><p class="mi-location">${safe([x.city,'Michigan'].filter(Boolean).join(', '))}</p><p class="mi-source-label">Source: ${safe(x.source)}</p>${x.isUnverified ? '<p class="mi-source-label">Details not recently verified</p>' : ''}<div class="mi-result-links">${links}</div></article>`;
  }
  function display(data) {
    const pages = Math.max(1, Math.ceil(total / PER));
    page = Math.min(page, pages);
    results.innerHTML = data.length ? data.map(renderCard).join('') : '<div class="mi-empty"><h3>No listings found</h3><p>Try another destination or category, or use the official Michigan resources below.</p></div>';
    pageLabel.textContent = `Page ${page} of ${pages}`;
    prev.disabled = page <= 1;
    next.disabled = page >= pages;
    const label = mode === 'database' ? 'campground listings' : 'illustrative Michigan examples';
    status.textContent = `${total.toLocaleString()} matching ${label} · page ${page}`;
  }
  async function loadExamples() {
    try {
      const r = await fetch('/assets/mrr-michigan-featured.json');
      if (!r.ok) throw new Error('Local starter file missing');
      const arr = await r.json();
      offline = arr.map(x => ({
        ...x, category: /Independent/i.test(x.category) ? 'other' : 'state-park',
        categoryName: x.category, site: verifiedUrl(x.site || ''), booking: '',
        isUnverified: true, searchText: [x.name, x.city, x.region].join(' ').toLowerCase(),
        sourceUrl: '',
        region: x.region === 'Upper Peninsula' ? 'up' : x.region === 'Northern Lower Peninsula' ? 'northern' :
          ['West Michigan','Eastern Lower Peninsula','South Central Michigan'].includes(x.region) ? 'central' : 'southern'
      }));
    } catch { offline = []; }
  }
  // Load complete source collections once; search and paginate the merged inventory locally.
  const sources=[
    {url:'https://www.mcgi.state.mi.us/maps/rest/services/MDOT/DEGR_MapService2/MapServer/23',name:'Michigan MDOT All Campgrounds',category:'other'},
    {url:'https://services3.arcgis.com/Jdnp1TjADvSDxMAX/ArcGIS/rest/services/dnrParksAndRecreation/FeatureServer/2',name:'Michigan DNR State Park Campgrounds',category:'state-park'},
    {url:'https://services3.arcgis.com/Jdnp1TjADvSDxMAX/ArcGIS/rest/services/dnrParksAndRecreation/FeatureServer/3',name:'Michigan DNR State Forest Campgrounds',category:'state-forest'}
  ];
  let inventory=[],loaded=false,sourceReport='';
  const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  async function getJSON(url,headers={}){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),25000);try{const r=await fetch(url,{headers,signal:controller.signal});if(!r.ok)throw Error('Source unavailable');const j=await r.json();if(j.error)throw Error('Source error');return j}finally{clearTimeout(timer)}}
  async function arc(source){
    const rows=[];let offset=0;
    while(true){const p=new URLSearchParams({where:'1=1',outFields:'*',outSR:'4326',returnGeometry:'true',f:'json',resultOffset:String(offset),resultRecordCount:'1000',orderByFields:'OBJECTID ASC'});
      const j=await getJSON(source.url+'/query?'+p);if(!Array.isArray(j.features))throw Error('Invalid source');
      for(const f of j.features){const a=Object.fromEntries(Object.entries(f.attributes||{}).map(([k,v])=>[k.toLowerCase(),v]));const name=a.name||a.facility||a.campground||a.campground_name;if(!name)continue;
        const lat=f.geometry?.y,lon=f.geometry?.x;const type=String(a.type||a.ownership||'');const cat=source.category==='other'&&/state forest/i.test(type)?'state-forest':source.category==='other'&&/state park/i.test(type)?'state-park':source.category;
        const county=a.county||'';const region=/^(alger|baraga|chippewa|delta|dickinson|gogebic|houghton|iron|keweenaw|luce|mackinac|marquette|menominee|ontonagon|schoolcraft)$/i.test(county)||lat>=46||lon< -87.6&&lat>45?'up':lat>=44.5?'northern':lat>=43?'central':lat?'southern':'unknown';
        rows.push(adapt({name,city:a.city,county,postal_code:a.zip,category:cat,category_label:cat==='other'?(type||'Public / private campground'):undefined,region,latitude:lat,longitude:lon,website_url:a.website||a.web_url||a.url,booking_url:a.booking_url,source_name:source.name,source_url:source.url,verification_status:'unverified'}));
      }offset+=j.features.length;if(!j.exceededTransferLimit&&j.features.length<1000)break;if(!j.features.length)break;
    }return rows;
  }
  async function db(){const rows=[];for(let offset=0;;offset+=500){const u=new URL('https://qxolqdrdypfjtkqgbmoi.supabase.co/rest/v1/mrr_campground_directory');u.search=new URLSearchParams({select:'*',state:'eq.MI',listing_status:'eq.published',order:'id.asc',offset:String(offset),limit:'500'});const j=await getJSON(u,{apikey:'sb_publishable_owYCTZ04rHA-keIw16413Q_CVdiW9t6'});if(!Array.isArray(j))throw Error('Invalid database');rows.push(...j.map(adapt));if(j.length<500)break}return rows}
  async function initialize(){status.textContent='Loading statewide campground sources…';const jobs=[db(),...sources.map(arc)];const sets=await Promise.allSettled(jobs);const names=['MRR database',...sources.map(x=>x.name)];const merged=new Map();for(const x of [...offline,...sets.flatMap(z=>z.status==='fulfilled'?z.value:[])]){const key=norm(x.name);if(!key)continue;const old=merged.get(key);if(!old){merged.set(key,x);continue}if(old.city&&x.city&&norm(old.city)!==norm(x.city)){merged.set(key+'|'+norm(x.city),x);continue}merged.set(key,{...old,...x,city:x.city||old.city,site:x.site||old.site,booking:x.booking||old.booking,lat:x.lat??old.lat,lon:x.lon??old.lon,searchText:old.searchText+' '+x.searchText});}inventory=[...merged.values()].sort((a,b)=>a.name.localeCompare(b.name));loaded=true;mode='database';sourceReport=sets.map((z,i)=>names[i]+': '+(z.status==='fulfilled'?z.value.length+' records':'unavailable')).join(' · ');query();}
  function query(){if(!loaded)return;const needle=search.value.trim().toLowerCase();const matches=inventory.filter(x=>(category.value==='all'||category.value===x.category)&&(region.value==='all'||region.value===x.region)&&(!needle||x.searchText.includes(needle)));total=matches.length;current=matches.slice((page-1)*PER,page*PER);sourceStatus.textContent=sourceReport+' · '+inventory.length+' merged listings; coverage and operation not guaranteed';display(current);}
  function schedule() { page = 1; clearTimeout(timer); timer = setTimeout(query, 180); }
  $('#mi-search-form').addEventListener('submit', e => { e.preventDefault(); page = 1; query(); });
  [search,category,region].forEach(el => el.addEventListener(el === search ? 'input' : 'change', schedule));
  root.querySelectorAll('[data-mi-city]').forEach(button => button.addEventListener('click', () => {
    search.value = button.dataset.miCity || ''; category.value = 'all'; region.value = 'all'; page = 1; query();
    $('#michigan-directory').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  prev.addEventListener('click', () => { if (page > 1) { page--; query(); $('#michigan-directory').scrollIntoView({behavior:'smooth'}); } });
  next.addEventListener('click', () => { if (page * PER < total) { page++; query(); $('#michigan-directory').scrollIntoView({behavior:'smooth'}); } });
  loadExamples().then(initialize);
})();
