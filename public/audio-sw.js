// Offline storage is opt-in and scoped to /audio.html only.
const REVISION = "ba44d9312556";
const CACHE = "kairos-twb-audio-ba44d9312556-aa788458";
const FILES = [
  "/audio.html",
  "/audio/tracks/01-intro.m4a?v=2e3fa06803e0",
  "/audio/tracks/02-problem.m4a?v=d8373433cc46",
  "/audio/tracks/03-solution.m4a?v=d866411f8f8d",
  "/audio/tracks/04-business-model.m4a?v=227b8e77a9db",
  "/audio/tracks/05-demo.m4a?v=fb2944dfae6f",
  "/audio/tracks/06-responsible-operation.m4a?v=afce3dfd1e07",
  "/audio/tracks/07-what-runs-today.m4a?v=6a0a18f2d28f",
  "/audio/tracks/08-where-we-start.m4a?v=04d2de33c11d",
  "/audio/tracks/09-meet-the-team.m4a?v=2d8104976888",
  "/audio/tracks/10-conclusion.m4a?v=945c28b71da1",
  "/audio/all.m4a?v=6ba6e2d23cec",
  "/audio/without-demo.m4a?v=77f6af60f495"
];
const COMPLETE = '/audio/.complete?cache=' + CACHE;
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
const tell = (client, data) => client?.postMessage({ ...data, revision: REVISION });
let saving = null;
async function save(client) {
 try {
  const cache = await caches.open(CACHE);
  await cache.delete(COMPLETE);
  for(let i=0; i<FILES.length; i++) {
   const response = await fetch(FILES[i], {cache:'reload'});
   if(!response.ok || response.status!==200) throw new Error('Download failed');
   await cache.put(FILES[i],response);
   tell(client,{type:'progress',done:i+1,total:FILES.length});
  }
  await cache.put(COMPLETE,new Response('complete'));
  for(const name of await caches.keys())if(name.startsWith('kairos-twb-audio-')&&name!==CACHE)await caches.delete(name);
  tell(client,{type:'saved'});
 } catch {
  tell(client,{type:'failed'});
 }
}
self.addEventListener('message',event=>{
 if(event.data?.revision!==REVISION)return;
 if(event.data.type==='save'){
  if(!saving)saving=save(event.source).finally(()=>{saving=null;});
  event.waitUntil(saving);
 }
 if(event.data.type==='status')event.waitUntil((async()=>{const cache=await caches.open(CACHE);if(await cache.match(COMPLETE))tell(event.source,{type:'saved'});})());
});
async function ranged(request,cached){
 const range=request.headers.get('range');
 if(!range)return cached;
 const bytes=await cached.arrayBuffer(),size=bytes.byteLength;
 const match=/^bytes=(\d*)-(\d*)$/.exec(range);
 if(!match || (!match[1]&&!match[2]))return new Response(null,{status:416,headers:{'Content-Range':`bytes */${size}`}});
 let start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
 let end=match[1]?(match[2]?Math.min(Number(match[2]),size-1):size-1):size-1;
 if(start>=size||end<start)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${size}`}});
 const headers=new Headers(cached.headers);headers.set('Content-Range',`bytes ${start}-${end}/${size}`);headers.set('Content-Length',String(end-start+1));headers.set('Accept-Ranges','bytes');
 return new Response(bytes.slice(start,end+1),{status:206,statusText:'Partial Content',headers});
}
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
 if(url.pathname!=='/audio.html'&&!url.pathname.startsWith('/audio/'))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  if(url.pathname==='/audio.html'){
   try{return await fetch(event.request);}catch{const saved=await cache.match('/audio.html');if(saved)return saved;throw new Error('Page not saved');}
  }
  const cached=await cache.match(event.request.url);
  return cached?await ranged(event.request,cached):fetch(event.request);
 })());
});
