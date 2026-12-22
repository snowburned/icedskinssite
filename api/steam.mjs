import { readFile } from 'node:fs/promises';
const conditions=['Factory New','Minimal Wear','Field-Tested','Well-Worn','Battle-Scarred'];
const cache=new Map();
let catalog, cooldown=0;
async function query(name){
  if(Date.now()<cooldown)return null;
  const url=new URL('https://steamcommunity.com/market/priceoverview/');
  url.search=new URLSearchParams({appid:'730',currency:'7',country:'BR',market_hash_name:name});
  const r=await fetch(url,{signal:AbortSignal.timeout(5500),redirect:'error'});
  if(r.status===429)cooldown=Date.now()+60000;
  if(!r.ok)return null;
  const data=await r.json();
  const price=String(data.lowest_price||'').replace(/\s/g,'');
  if(!data.success||!/^R\$\d[\d.,]*[.,]\d{2}$/.test(price))return null;
  const cents=Number(price.replace(/\D/g,''));
  return Number.isSafeInteger(cents)&&cents>0?cents:null;
}
export async function GET(request){
  const params=new URL(request.url).searchParams;
  const id=params.get('id'),wear=params.get('wear'),type=params.get('type')||'normal';
  if(!catalog){
    const rows=JSON.parse(await readFile(new URL('../public/data/skins.json',import.meta.url),'utf8'));
    catalog=new Map(rows.map(x=>[x.id,x]));
  }
  const item=catalog.get(id),i=conditions.indexOf(wear);
  if(!item||!['normal','st','sv'].includes(type)||(type!=='normal'&&!item[type])||
    (item.wr?i<0||!(item.wr&(1<<i)):!!wear))return new Response(null,{status:400});
  const base=type==='st'?item.n.replace(/^(★ )?/,'$1StatTrak™ '):type==='sv'?'Souvenir '+item.n:item.n;
  const name=base+(wear?' ('+wear+')':'');
  let entry=cache.get(name);
  if(!entry||entry.until<=Date.now()){
    if(cache.size>=800)cache.delete(cache.keys().next().value);
    entry={until:Date.now()+900000,promise:query(name).catch(()=>null)};
    cache.set(name,entry);
    entry.promise.then(v=>{if(!v)entry.until=Date.now()+60000});
  }
  const cents=await entry.promise;
  const ttl=Math.max(0,Math.floor((entry.until-Date.now())/1000));
  return Response.json({name,cents},{headers:{'Cache-Control':'public, max-age='+Math.min(60,ttl),'Vercel-CDN-Cache-Control':'public, max-age='+ttl}});
}
