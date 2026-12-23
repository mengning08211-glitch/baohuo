// Keep only the public application document. Browser-local orders never leave the page.
const main = new URL('./', self.registration.scope);
const cacheName = 'baohuo-public-page-v1';
async function refresh(request) {
  const response = await fetch(request, {cache:'no-store'});
  if (response.ok && !response.redirected && response.headers.get('content-type')?.includes('text/html')) {
    try {
      const copy=response.clone();
      const html = await response.clone().text();
      if (html.includes('id="order-data"') && html.includes('</html>') && html.includes('BAOHUO_ARCHIVE_202606_V1_')) {
        await (await caches.open(cacheName)).put(main.href,copy);
        return response;
      }
    } catch { return response; }
  }
  throw Error('Incomplete page');
}
self.addEventListener('install', event => {
  event.waitUntil(refresh(main.href).then(()=>self.skipWaiting()));
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||request.mode!=='navigate')return;
  const url=new URL(request.url);
  if(url.origin!==main.origin||![main.pathname,main.pathname+'index.html'].includes(url.pathname))return;
  const network=refresh(request).catch(()=>null);
  event.waitUntil(network.then(()=>{}));
  event.respondWith((async()=>{
    const cached=await caches.match(main.href,{cacheName}).catch(()=>null);
    const deadline = new Promise(resolve=>setTimeout(()=>resolve(null),2500));
    const reply=cached ? await Promise.race([network,deadline]) : await network;
    if(reply)return reply;
    if(cached)return cached;
    return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><h2>暂时无法连接报货系统</h2><p>请检查网络后重试。请勿清除浏览器数据，以免丢失本机单据。</p><a href="./">重新打开</a>',{status:503,headers:{'Content-Type':'text/html;charset=utf-8'}});
  })());
});
