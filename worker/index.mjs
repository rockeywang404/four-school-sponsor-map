// Deploy separately. The ORS secret is never sent to the browser.
export default {
 async fetch(request, env) {
  const origin=request.headers.get('Origin')||'';
  const allowed=(env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
  const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'};
  const reply=(status,message)=>new Response(JSON.stringify({error:message}),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store'}});
  if(!allowed.includes(origin)) return new Response('Origin not allowed',{status:403});
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(request.method!=='POST')return reply(405,'Use POST');
  if(!env.ORS_API_KEY||!env.RATE_LIMITER)return reply(503,'Routing service is not configured');
  // CORS is not authentication. IP-based throttling is an additional mitigation, not a guarantee.
  const ip=request.headers.get('CF-Connecting-IP')||'unknown';
  const client=await env.RATE_LIMITER.limit({key:'client:'+ip});
  const global=await env.RATE_LIMITER.limit({key:'project'});
  if(!client.success||!global.success)return reply(429,'Too many requests');
  let payload;
  try{const body=await request.text(); if(body.length>2000)return reply(413,'Request too large');payload=JSON.parse(body)}catch{return reply(400,'Invalid JSON')}
  const coordinates=payload?.coordinates;
  if(!Array.isArray(coordinates)||coordinates.length!==2||!coordinates.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90))return reply(400,'Two valid coordinate pairs are required');
  const [[lng1,lat1],[lng2,lat2]]=coordinates;
  if(Math.abs(lng1-lng2)>.3||Math.abs(lat1-lat2)>.3)return reply(400,'Please add closer waypoints');
  try{
   const res=await fetch('https://api.openrouteservice.org/v2/directions/foot-walking/geojson',{method:'POST',headers:{Authorization:env.ORS_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({coordinates,instructions:false}),signal:AbortSignal.timeout(12000)});
   if(!res.ok)return reply(res.status===429?429:502,'Walking routing failed');
   const data=await res.json(),feature=data.features?.[0];
   if(!feature?.geometry?.coordinates)return reply(502,'No walking geometry returned');
   return new Response(JSON.stringify({features:[{geometry:feature.geometry,properties:{summary:feature.properties?.summary}}]}),{headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store'}});
  }catch{return reply(502,'Routing unavailable')}
 }
}
