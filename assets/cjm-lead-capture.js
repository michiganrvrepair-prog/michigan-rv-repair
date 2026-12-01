/* Public lead capture integration. No private API credentials. */
(function(){'use strict';
var endpoint='https://app.cloudjobmanager.com/api/v1/engagement/public/contacts/capture?token=UEwSmIV4dmMcW_MbhOquStvqgp1G7q6cAFJ9c8uyLi4';
var siteKey='6LfaB4IsAAAAAFpwNAdQn7nNi79gAYeSvhrrTtZ3';
function captcha(){
 return new Promise(function(resolve,reject){
  var timer=setTimeout(function(){reject(new Error('Security verification timed out'));},12000);
  function finish(fn,v){clearTimeout(timer);fn(v);}
  function run(){try{window.grecaptcha.ready(function(){try{window.grecaptcha.execute(siteKey,{action:'lead_capture'}).then(function(token){if(token)finish(resolve,token);else finish(reject,new Error('Empty security token'));},function(e){finish(reject,e);});}catch(e){finish(reject,e);}});}catch(e){finish(reject,e);}}
  if(window.grecaptcha&&window.grecaptcha.ready){run();return;}
  var script=document.createElement('script');script.src='https://www.google.com/recaptcha/api.js?render='+encodeURIComponent(siteKey);script.async=true;script.onload=run;script.onerror=function(){script.remove();finish(reject,new Error('Security verification unavailable'));};document.head.appendChild(script);
 });
}
var form=document.querySelector('form[data-cjm-lead]');if(!form)return;
var busy=false,accepted=false,fallback=false;
var button=form.querySelector('button[type="submit"]');
var status=document.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');button.after(status);
var alternate=document.createElement('button');alternate.type='button';alternate.className=button.className;alternate.hidden=true;alternate.textContent='Send by email instead';status.after(alternate);
function unlock(){busy=false;button.disabled=false;}
function payload(fd,path){
 var get=function(k){var v=fd.get(k);return typeof v==='string'?v.trim():'';};
 var full=get('name').split(/\s+/),first=get('firstName')||get('first_name')||full.shift()||'',last=get('lastName')||get('last_name')||full.join(' ');
 var lines=['MRR website service request','Page: '+path];
 var labels={location:'Location',location_type:'Location type',service_address:'Service address',city:'City',zip:'ZIP',rv_location_zip:'RV location / ZIP',rvYear:'RV year',rvModel:'Make / model',rvType:'RV type',rv_type:'RV type',rv_details:'RV details',service:'Service',service_type:'Service',preferredDate:'Preferred date',preferred_date:'Preferred date',preferredTime:'Preferred time',preferred_time:'Preferred time',notes:'Issue',message:'Issue',referral:'How heard',how_heard:'How heard',lead_source:'Lead source',utm_campaign:'Campaign',contact_consent:'Contact consent'};
 Object.keys(labels).forEach(function(k){if(get(k))lines.push(labels[k]+': '+get(k));});
 if(!get('lead_source')){var q=new URLSearchParams(location.search);var source=(q.get('source')||q.get('utm_source')||'').toLowerCase();lines.push('Lead source: '+(source==='google'?'Google / Maps':source==='bing'?'Bing':source==='nextdoor'?'Nextdoor':'Website / direct'));}
 var files=Array.from(fd.values()).filter(function(v){return typeof v!=='string'&&v.size>0;});
 if(files.length)lines.push('Photos: '+files.length+' selected; delivered separately by email, not attached to this CRM record.');
 var attribution={landing_page_url:location.origin+location.pathname};
 var qs=new URLSearchParams(location.search);
 ['utm_source','utm_medium','utm_campaign','utm_term','utm_content'].forEach(function(k){var v=qs.get(k);if(v)attribution[k]=v.slice(0,500);});
 if(document.referrer){try{var ref=new URL(document.referrer);attribution.referrer=(ref.origin+ref.pathname).slice(0,500);}catch(e){}}
 return {firstName:first,lastName:last,email:get('email'),phone:get('phone'),message:lines.join('\n'),website:get('_honey'),consent:!!get('contact_consent'),attribution:attribution};
}
function sendEmail(){fallback=true;form.requestSubmit();fallback=false;}
alternate.addEventListener('click',function(){if(!busy)sendEmail();});
form.addEventListener('submit',async function(e){
 if(e.defaultPrevented)return;
 if(busy){e.preventDefault();return;}
 if(fallback){if(form.elements._honey.value){e.preventDefault();return;}return;}
 e.preventDefault();
 if(accepted){return;}
 var fd=new FormData(form);if(String(fd.get('_honey')||'').trim()){status.textContent='Unable to submit. Please contact MRR directly.';return;}
 var files=Array.from(fd.values()).filter(function(v){return typeof v!=='string'&&v.size>0;});
 if(files.reduce(function(n,f){return n+f.size;},0)>10*1024*1024||files.some(function(f){return !['image/jpeg','image/png','image/webp'].includes(f.type);})){status.textContent='Please select JPG, PNG or WebP photos totaling 10 MB or less.';return;}
 busy=true;button.disabled=true;alternate.hidden=true;status.textContent='Sending your request…';
 var timer,stage='security verification',httpStatus=0,apiDetail='';
 try{
 var data=payload(fd,location.pathname);
 if(!data.consent)throw new Error('Consent missing');
 data.recaptchaToken=await captcha();
 stage='lead submission';
 var controller=new AbortController();timer=setTimeout(function(){controller.abort();},15000);
 var response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(data),signal:controller.signal,credentials:'omit',redirect:'error'});
 httpStatus=response.status;
 var result=await response.json().catch(function(){return {};});
 if(!response.ok||!result||result.success===false||result.ok===false||result.error||result.errors||result.status==='error'||result.status==='failed'||Number(result.statusCode)>=400){
 var detail=result&&(result.message||result.error);
 if(Array.isArray(detail))detail=detail.filter(function(v){return typeof v==='string';}).join('; ');
 if(typeof detail==='string')apiDetail=detail.replace(/[\x00-\x1f\x7f]/g,' ').slice(0,400);
 throw new Error('API failure');
 }
 accepted=true;
 status.textContent='Your request was accepted by our lead system. MRR will contact you to confirm service availability.';
 if(files.length){status.textContent+=' Sending your photos separately by email…';unlock();sendEmail();button.disabled=true;alternate.textContent='Send photos by email';alternate.hidden=false;}
 }catch(err){status.textContent=(stage==='security verification'?'Security verification could not be completed.':'We could not confirm receipt in our lead system'+(httpStatus?' (HTTP '+httpStatus+')':'')+'.')+(apiDetail?' Cloud Job Manager response: '+apiDetail+'.':'')+' Your details are still here. Send by email instead or call 616-290-3592. Please mention if you already tried submitting.';alternate.hidden=false;unlock();}
 finally{clearTimeout(timer);}
});
})();