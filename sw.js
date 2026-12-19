'use strict';
const RELEASE='712ba98e00f3a00302c8';
const BASE=new URL('./',self.location.href);
const PREFIX='civicpost-web:'+BASE.pathname+':';
const CACHE=PREFIX+RELEASE;
const SHELL=["agreement.js", "analytics.js", "api-client.js", "api-ui.js", "app.js", "assets/712ba98e00f3a00302c8/developer-gps.js", "campaigns.js", "data.js", "engine.js", "flow.css", "flow.js", "icon-192.png", "icon-512.png", "icon.svg", "index.html", "legal-content.js", "legal-ui.js", "legal.css", "location.js", "manifest.webmanifest", "offline-postal.js", "postal-lookup.js", "privacy.html", "safety.html", "sharing-ui.js", "sharing.js", "sources.html", "style.css", "terms.html", "web-data.js", "web-manifest.js", "web.css"];
const EXTRA=['vendor/qrcode.js','vendor/jsQR.js','offline-postal/sources.html'];
self.addEventListener('install',event=>{
  // Stage one complete build, bypassing stale HTTP cache entries. A failed
  // fetch or mixed deployment leaves the previously active worker in place.
  const integrity={"agreement.js": "sha256-7eO82UOBQxD8D2+2fP1CMSpuADRWp+FRfwWsVbOTaKw=", "analytics.js": "sha256-rAzKIV5Z477x4TQQdNB+QD75gi4eu8kGvauuzHAZX6s=", "api-client.js": "sha256-VBiJ1AqqflYvNewvZGQhUzbFaI6xCuKHXxE2Z5VsrPo=", "api-ui.js": "sha256-uOE3UhoiiaDCAbtxH2YdW17Es2jhM5pF+SRIGO66+PU=", "app.js": "sha256-e+RFZZ4Bg95i/iAp3EaC5SZvGleaTOO8ZfkSM2ZKspo=", "assets/712ba98e00f3a00302c8/developer-gps.js": "sha256-qr6xjgiZJZ/cU42tZEamJxfGsaN7/yy/DHWsl831gsU=", "campaigns.js": "sha256-Sqo5fmsi8rYp/f+PKaSjbz0hSFHXw/ilBsaq7/V6iIs=", "data.js": "sha256-a+st7SOFKQ8lIajZTNsw4zfyko+W3paPIlogrwtUj40=", "engine.js": "sha256-G8MMQUoawfPtxAiM2FZOIfJ2xE9768ExEbYuUq7h+g0=", "flow.css": "sha256-TVCaxb9+A3uktds+CKP8KFDQY92ityARxBvanXyah9w=", "flow.js": "sha256-6ZEE6+kkfS82aEz+/owT50z5mKxVBqquoBK/u7r0Nxs=", "icon-192.png": "sha256-K/5Z8iOp872+awkIoKFxaGugyxO3Zs6PusHXsvL+6QI=", "icon-512.png": "sha256-flH29hf4WjzAZ6YSvrLaqZuPGXxsX4GShMlT5YZkM7E=", "icon.svg": "sha256-YQJzJOBA1rDlGXtHk4eQNcj3UFldUPT9DV4/ir+ELqE=", "index.html": "sha256-QcWdPmqY7N3YJJvkz11a5KacbgBNBaQ2MsGwcHS1TtU=", "legal-content.js": "sha256-bx7qbe+IHlRWfWsYpBdPnWuVZWFWlr3lMLW1IIVvHu4=", "legal-ui.js": "sha256-CgEU7iRwP6ybB9ZC2t11dyFweDiEWF/kbRW4ib0DJ7A=", "legal.css": "sha256-sBtRug+p7+/nrbUxgReY0uDuEDy5+0YnWeqG2S6i0Q0=", "location.js": "sha256-p1g6l8C3rsharVOglVlyR4ogL1J44XT+I+PQnQQ/E30=", "manifest.webmanifest": "sha256-yFI7chhJZq59QdUU0ytO8cEKM5OjN4nGJlnTh86BAE0=", "offline-postal.js": "sha256-xs0Fwg+FpBCvlb9oOU7YybiWhVgGR24rYoBvXKL2aQc=", "postal-lookup.js": "sha256-h8pvysgOkTa96ulbEAB/IERBmIlfeouSPYckoR0Ruvg=", "privacy.html": "sha256-dCzNgwxtXJ5TTQcDxkMFGZUfqnv4nWiKWq+wtjPpVKo=", "safety.html": "sha256-ZBLDr8w1FKgv1Ydn+WF9RnxofF4e2izQp/J9l1qcVis=", "sharing-ui.js": "sha256-eFwmbuEhU+A+dAi6OgurYkvz6X23egu0dbcxCn5sQm8=", "sharing.js": "sha256-qV0iaSRlxUjFtC28lXS2HzlHSvWv16FFba3mnFUf5Vs=", "sources.html": "sha256-soUDGFCf9iiNe9nPp7NRq56rvX/nnjmrUJ++U8Jh0Lc=", "style.css": "sha256-6MFa7kicud6Ne4uc37fsAZR7lVSdb22b+eyzpMgS97E=", "terms.html": "sha256-yEhxXcElJsPaPLcLB4JCXyiUJTg0ymxh0liCoPkCT3w=", "web-data.js": "sha256-aPqS/GCijNqjiEDDdzM1QsZoWpUQl6BbaJGnBmK/lTE=", "web-manifest.js": "sha256-3hgp5P229S0GfXmLU81v2//xtWi+VqeShuMjFaBZhnk=", "web.css": "sha256-jfn5dtljIby4ZwkFH3UpmAM3qw4h+r8VwTJm7X3fmVk="};
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(SHELL.map(p=>new Request(new URL(p,BASE),{
      cache:'reload',integrity:integrity[p]
    })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  const developerPage=event.request.mode==='navigate'&&url.search==='?developer=1'&&
    (url.pathname===BASE.pathname||url.pathname===BASE.pathname+'index.html');
  if(event.request.method!=='GET'||url.origin!==BASE.origin||!url.pathname.startsWith(BASE.pathname)||(url.search&&!developerPage))return;
  const relative=url.pathname.slice(BASE.pathname.length)||'index.html';
  if(!SHELL.includes(relative)&&!EXTRA.includes(relative)&&!relative.startsWith('data/'+RELEASE+'/'))return;
  const key=new URL(relative,BASE).href;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE),hit=await cache.match(key);
    if(hit)return hit;
    const response=await fetch(event.request);
    if(response.ok&&response.type!=='opaque'){
      try{await cache.put(key,response.clone());}catch{/* Reading still works when storage is full. */}
    }
    return response;
  })());
});
