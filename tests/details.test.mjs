import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {GET} from '../api/steam.mjs';
const skins=JSON.parse(await readFile(new URL('../public/data/skins.json',import.meta.url)));
const code=await readFile(new URL('../public/skin.js',import.meta.url),'utf8');
const inspect=vm.runInNewContext('('+code.slice(code.indexOf('function inspectHex'),code.indexOf('const dlg='))+')');
test('inspeção compatível com o vetor público cs2-masked-inspect-js',()=>{
  assert.equal(inspect(60,440,353,0.005411375779658556,5),'00183C20B803280538E9A3C5DD0340E102C246A0D1');
});
test('catálogo local e dados para todas as inspeções',()=>{
  for(const s of skins){
    assert.ok(Number.isInteger(s.def)&&s.def>0,s.n);
    assert.ok(Number.isInteger(s.paint)||s.kits?.length,s.n);
    if(s.wr)assert.ok(s.lo>=0&&s.hi<=1&&s.hi>s.lo,s.n);
    const hex=inspect(s.def,s.paint??s.kits[0],1,s.lo||0,6,4);
    assert.match(hex,/^00[A-F0-9]+$/);
  }
});
test('Steam BRL, variantes, cache e indisponibilidade',async t=>{
  const original=global.fetch;t.after(()=>{global.fetch=original});
  const ak=skins.find(s=>s.n==='AK-47 | Frontside Misty');
  const knife=skins.find(s=>s.n==='★ Bayonet');
  const get=(id,wear='',type='normal')=>GET(new Request('https://loja.test/api/steam?'+new URLSearchParams({id,wear,type})));
  const calls=[];
  global.fetch=async url=>{calls.push(url);return Response.json({success:true,lowest_price:'R$ 1.234,56'})};
  assert.equal((await get('bad','Minimal Wear')).status,400);
  assert.equal((await get(knife.id,'Field-Tested')).status,400);
  assert.equal((await get(ak.id,'x')).status,400);
  const [a,b]=await Promise.all([get(ak.id,'Minimal Wear'),get(ak.id,'Minimal Wear')]);
  assert.equal((await a.json()).cents,123456);assert.equal((await b.json()).name,ak.n+' (Minimal Wear)');
  assert.equal(calls.length,1);assert.equal(calls[0].searchParams.get('currency'),'7');
  assert.equal(calls[0].searchParams.get('market_hash_name'),ak.n+' (Minimal Wear)');
  assert.equal((await (await get(knife.id,'','st')).json()).name,'★ StatTrak™ Bayonet');
  global.fetch=async()=>Response.json({success:true,lowest_price:'$100.00'});
  assert.equal((await (await get(ak.id,'Field-Tested')).json()).cents,null);
  global.fetch=async()=>{throw Error('offline')};
  assert.equal((await (await get(ak.id,'Well-Worn')).json()).cents,null);
});
