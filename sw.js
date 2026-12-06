const C="ascend-v46",M="ascend-media";const A=["./", "./index.html", "./three.min.js", "./manifest.json", "./icon-180.png", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./icon-32.png", "./lottie.min.js"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(A.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting()));});
// old app caches (and the old "forma-media" video store) are deleted; demo videos live in "ascend-media"
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C&&k!==M).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
// demo videos: saved whole once, then served from the phone (iPhone asks for byte ranges when playing video).
// "?rv=" (sent by the app after an update) re-checks a saved file with the server and replaces it only if it changed.
async function media(req){const u=new URL(req.url);const rv=u.searchParams.has("rv");u.search="";const key=u.href;const mc=await caches.open(M);let full=await mc.match(key);
 if(full&&rv){try{const h={};const et=full.headers.get("ETag"),lm=full.headers.get("Last-Modified");if(et)h["If-None-Match"]=et;else if(lm)h["If-Modified-Since"]=lm;
   const r=await fetch(key,{headers:h,cache:"no-store"});if(r.status===200){await mc.put(key,r.clone());full=r;}}catch(err){}}
 if(!full){const r=await fetch(key);if(!r.ok)return r;await mc.put(key,r.clone());full=r;}
 const range=req.headers.get("range");if(!range)return full;
 const buf=await full.arrayBuffer();const m=/bytes=(\d*)-(\d*)/.exec(range);const n=buf.byteLength;
 let s=m&&m[1]?+m[1]:0,en=m&&m[2]?+m[2]:n-1;if(m&&!m[1]&&m[2]){s=Math.max(0,n-+m[2]);en=n-1;}en=Math.min(en,n-1);
 return new Response(buf.slice(s,en+1),{status:206,headers:{"Content-Type":full.headers.get("Content-Type")||"video/mp4","Content-Range":"bytes "+s+"-"+en+"/"+n,"Content-Length":String(en-s+1),"Accept-Ranges":"bytes"}});}
// opening the app: try the network for up to 3 seconds (so updates arrive), otherwise use the saved copy.
// Weak gym signal or a Wi-Fi login page never blocks the app.
function page(req){const saved=()=>caches.match("./index.html").then(r=>r||caches.match("./"));
 const net=fetch(req).then(r=>{if(!r.ok||r.redirected)throw new Error("bad");const c=r.clone();caches.open(C).then(x=>x.put("./index.html",c));return r;});
 return new Promise(res=>{let done=false;
  const t=setTimeout(()=>{saved().then(r=>{if(!done&&r){done=true;res(r);}});},3000);
  net.then(r=>{if(!done){done=true;clearTimeout(t);res(r);}}).catch(()=>{clearTimeout(t);saved().then(r=>{if(!done){done=true;res(r||Response.error());}});});});}
self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;const u=new URL(e.request.url);if(u.origin!==location.origin)return;
// calendar files go straight to the network, never into the app cache
if(/\/cal\//.test(u.pathname))return;
// only app pages are cached as the app shell
if(e.request.mode==="navigate"&&/\/(index\.html)?$/.test(u.pathname)){e.respondWith(page(e.request));return;}
if(/\/(videos\/[^/]+\.(mp4|jpg)|anim\/[^/]+\.(json|jpg))$/.test(u.pathname)){e.respondWith(media(e.request).catch(()=>new Response("",{status:504})));return;}
e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(e.request,cp));}return res;})));});
