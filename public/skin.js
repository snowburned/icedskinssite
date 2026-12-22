(()=>{
'use strict';
// CS2 CEconItemPreviewDataBlock, plain preview format.
function inspectHex(def,paint,seed,wear,rarity,quality){
  const bytes=[0],view=new DataView(new ArrayBuffer(4));
  function field(id,value){
    bytes.push(id<<3);
    while(value>127){bytes.push(128|(value&127));value>>>=7}
    bytes.push(value);
  }
  field(3,def);field(4,paint);
  if(rarity)field(5,rarity);
  if(quality)field(6,quality);
  view.setFloat32(0,wear);
  field(7,view.getUint32(0));field(8,seed);
  let crc=-1;
  for(const b of bytes){
    crc^=b;
    for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  crc=~crc;
  view.setUint32(0,(crc&65535)^Math.imul(bytes.length-1,crc));
  return [...bytes,...new Uint8Array(view.buffer)].map(b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
}
const dlg=document.createElement('dialog');
dlg.id='skin-detail';dlg.setAttribute('aria-labelledby','sd-title');document.body.append(dlg);
const bounds=[0,.07,.15,.38,.45,1],labels=['Nova de Fábrica','Pouco Usada','Testada em Campo','Bem Desgastada','Veterana de Guerra'],codes=['FN','MW','FT','WW','BS'];
const grade={'Consumer Grade':1,'Industrial Grade':2,'Mil-Spec Grade':3,Restricted:4,Classified:5,Covert:6,Contraband:7,Extraordinary:6};
const icons={
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 expand:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',
 copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10h2"/>',
 game:'<path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="1"/>',
 out:'<path d="M5 19 19 5M6 5h13v13"/>',
 heart:'<path d="M20.8 5.6c-2.5-2.5-6.4-2-8.8.6-2.4-2.6-6.3-3.1-8.8-.6C-1 10 4 16 12 21c8-5 13-11 8.8-15.4Z"/>',
 cart:'<path d="M2 3h3l3 12h11l3-9H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>',
 layers:'<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>'
};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[k]}</svg>`;
const logo=document.querySelector('img[alt="ICED SKINS"]').src,steam=document.querySelector('[aria-label*="grupo da Iced na Steam" i] img').src;
const get=k=>document.getElementById('sd-'+k);
let current,req,wait,command='',choice,returnFocus,requestId=0;
const isSkin=it=>it?.w||['knife','rifle','sniper','glove','pistol','smg','heavy','equip'].includes(it?.c);
function close(){
  if(dlg.open)return;
  clearTimeout(wait);req?.abort();requestId++;current=null;
  document.documentElement.classList.remove('sd-open');
  dlg.classList.remove('sd-zoom');
  if(returnFocus?.isConnected&&location.hash!=='#carrinho')returnFocus.focus({preventScroll:true});
}
dlg.addEventListener('close',close);
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
window.addEventListener('hashchange',()=>{if(dlg.open)dlg.close()});
function setZoom(on){
  dlg.classList.toggle('sd-zoom',on);
  get('zoom').setAttribute('aria-label',on?'Reduzir imagem':'Ampliar imagem');
  get('zoom').setAttribute('aria-pressed',on);
}
dlg.oncancel=e=>{if(dlg.classList.contains('sd-zoom')){e.preventDefault();setZoom(false)}};
function steamPrice(item,wear,type,name){
  const link='https://steamcommunity.com/market/listings/730/'+encodeURIComponent(name);
  get('market').href=get('price').href=link;
  clearTimeout(wait);req?.abort();const id=++requestId;
  const fallback=()=>{get('price').textContent='Consultar na Steam ↗';get('price').classList.add('sd-link')};
  if(location.protocol==='file:'){fallback();return}
  get('price').classList.remove('sd-link');get('price').textContent='Consultando…';
  wait=setTimeout(async()=>{
    const controller=req=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
    try{
      const r=await fetch('/api/steam?'+new URLSearchParams({id:item.id,wear,type}),{signal:controller.signal});
      if(!r.ok)throw Error();
      const j=await r.json();
      if(id!==requestId)return;
      if(j.name!==name||!Number.isSafeInteger(j.cents)||j.cents<=0){fallback();return}
      get('price').textContent=brl(j.cents/100);
    }catch{if(id===requestId&&dlg.open)fallback()}finally{clearTimeout(timeout)}
  },330);
}
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
function show(item,filters,selected){
  current=item;command='';choice=null;
  const [weapon,title]=nm(item),validFloat=Number.isFinite(item.lo)&&Number.isFinite(item.hi)&&item.hi>item.lo;
  const lo=item.lo??0,hi=item.hi??1,mask=item.wr||0,hasWear=!!mask;
  const kits=item.kits||[item.paint],canInspect=!!item.def&&Number.isInteger(kits[0])&&(!hasWear||validFloat);
  const color=/^#[a-f0-9]{6}$/i.test(item.rc)?item.rc:'#5ebaff';
  const variants=[['normal','Normal'],...(item.st?[['st','StatTrak™']]:[]),...(item.sv?[['sv','Souvenir']]:[])];
  const options=variants.map(([v,t])=>`<option value="${v}">${t}</option>`).join('');
  const active=filters?state.wear&mask:0;
  let index=hasWear?WEARS.findIndex(([b])=>(active||((mask&2)||mask))&b):-1;
  const saved=WEARS.findIndex(([b,n])=>n===selected?.wear&&(mask&b));
  if(saved>=0)index=saved;
  let prev='';
  dlg.classList.remove('sd-zoom');
  dlg.innerHTML=`<div class="sd-shell">
    <button id="sd-close" type="button" aria-label="Fechar detalhes" autofocus>${icon('close')}</button>
    <div class="sd-photo">
      <div id="sd-stage">
        <div class="sd-orbit" aria-hidden="true"></div>
        <div class="sd-rarity" style="--rar:${color}"><i></i>${esc(item.r||LBL[item.c])}</div>
        <img class="sd-logo" alt="" src="${logo}">
        <img id="sd-art" src="${esc(thumb(item.im,true))}" alt="${esc(item.n)}" fetchpriority="high">
        <button type="button" id="sd-zoom" aria-label="Ampliar imagem">${icon('expand')}</button>
      </div>
      <div class="sd-tools">
        <a id="sd-game" class="sd-btn sd-game">${icon('game')}Ver no CS2</a>
        <button type="button" id="sd-copy" class="sd-btn">${icon('copy')}Copiar comando</button>
      </div>
      <div class="sd-note">${icon('info')}<span id="sd-note" role="status"></span></div>
      <input id="sd-manual" aria-label="Comando de inspeção" readonly hidden>
    </div>
    <section class="sd-info">
      <div class="sd-weapon">${esc(item.w||weapon)}${item.phase?' · '+esc(item.phase):''}</div>
      <h2 id="sd-title">${esc(title)}</h2>
      <div class="sd-version"><span id="sd-condition"></span><select aria-label="Versão" id="sd-type" ${variants.length<2?'hidden':''}>${options}</select></div>
      <div class="sd-market"><img src="${steam}" alt=""><div><span>Menor preço na Steam</span>
      <a id="sd-price" target="_blank" rel="noopener" aria-live="polite"></a></div></div>
      ${hasWear?`<div class="sd-float">
        ${validFloat?`<div class="sd-head"><label for="sd-value">Float da prévia</label><input id="sd-value" type="number" step=".000001" min="${lo}" max="${hi}"></div>
        <div class="sd-track" style="--low:${lo*100}%;--high:${hi*100}%">
          <input type="range" aria-label="Ajustar float" id="sd-slider" step=".000001" min="${lo}" max="${hi}">
        </div>
        <div class="sd-ends"><span>Mín. <b>${lo.toFixed(2).replace('.',',')}</b></span><span>Máx. <b>${hi.toFixed(2).replace('.',',')}</b></span></div>`:'<div class="sd-head">Desgaste</div>'}
        <div class="sd-wears">${WEARS.map(([bit,l],i)=>`<button type="button" title="${l}" aria-label="${labels[i]}" data-wi="${i}" ${mask&bit?'':'disabled'}>${codes[i]}</button>`).join('')}</div>
      </div>`:''}
      <div class="sd-specs">
        ${canInspect&&hasWear?`<label>Pattern <input id="sd-seed" type="number" min="0" max="1000" step="1" value="1"></label>`:''}
        ${canInspect&&hasWear?`<label>Pintura ${kits.length>1?`<select id="sd-kit">${kits.map(n=>`<option value="${n}">#${n}</option>`).join('')}</select>`:`<strong>#${kits[0]}</strong>`}</label>`:''}
        <div>${item.co?'Coleção':'Categoria'}<strong>${icon('layers')}${esc(item.co||LBL[item.c]||weapon)}</strong></div>
      </div>
    </section>
    <footer class="sd-footer"><a id="sd-market" target="_blank" rel="noopener"><img src="${steam}" alt="">Mercado Steam ${icon('out')}</a>
      <button type="button" class="sd-btn" id="sd-heart" aria-label="Favoritar skin" aria-pressed="${isFav(item.n)}">${icon('heart')}</button>
      <button type="button" class="sd-btn" id="sd-add">${icon('cart')}${inCart(item.n)?'Ver carrinho':'Adicionar à cotação'}</button>
    </footer></div>`;
  const art=get('art');
  art.onerror=()=>{if(current!==item)return;if(art.src!==full(item.im)){art.src=full(item.im);return}
    art.hidden=true;get('zoom').hidden=true;
    const retry=document.createElement('button');retry.className='sd-btn sd-reload';retry.textContent='Recarregar imagem';
    retry.onclick=()=>{retry.remove();art.hidden=get('zoom').hidden=false;art.src=thumb(item.im,true)};
    get('stage').append(retry);
  };
  get('close').onclick=()=>dlg.close();
  get('zoom').onclick=()=>setZoom(!dlg.classList.contains('sd-zoom'));
  art.onclick=()=>get('zoom').click();
  const note=canInspect?(hasWear?'O float e o pattern são simulados no CS2. A imagem acima é ilustrativa.':'Abra a Steam no computador para inspecionar esta faca no CS2.'):'Abra o anúncio no Mercado Steam para inspecionar uma unidade disponível.';
  get('note').textContent=note;
  if(!canInspect)get('game').parentElement.hidden=true;
  const type=get('type');
  if(selected?.type&&variants.some(([v])=>v===selected.type))type.value=selected.type;
  else if(filters&&state.stt&&item.st)type.value='st';
  else if(filters&&state.sv&&item.sv)type.value='sv';
  function update(value,keepInput=false){
    if(validFloat&&hasWear){
      value=clamp(value,lo,hi);
      index=clamp(bounds.findIndex(b=>b>value)-1,0,4);
      if(value>=hi||value===1)index=31-Math.clz32(mask);
      get('slider').value=value;
      if(!keepInput)get('value').value=value.toFixed(6);
    }
    dlg.querySelectorAll('[data-wi]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.wi===index));
    get('condition').textContent=labels[index]||'Vanilla';
    const wear=WEARS[index]?.[1]||'';
    const name=(type.value==='st'?item.n.replace(/^(★ )?/,'$1StatTrak™ '):type.value==='sv'?'Souvenir '+item.n:item.n)+(wear?' ('+wear+')':'');
    if(name!==prev){steamPrice(item,wear,type.value,name);prev=name}
    choice={type:type.value,wear};
    get('note').textContent=note;get('manual').hidden=true;
    if(canInspect){
      const seed=clamp(Math.round(Number(get('seed')?.value)||0),0,1000);
      const paint=Number(get('kit')?.value??kits[0]);
      const quality=type.value==='st'?9:type.value==='sv'?12:['knife','glove'].includes(item.c)?3:4;
      command='csgo_econ_action_preview '+inspectHex(item.def,paint,seed,value,grade[item.r],quality);
      get('game').href='steam://run/730//+'+command.replace(' ','%20');
    }
  }
  function preset(i){
    index=i;const min=Math.max(lo,bounds[i]),max=Math.min(hi,bounds[i+1]);
    update(i<0?0:Number(((min+max)/2).toFixed(6)));
  }
  const reload=()=>update(Number(get('slider')?.value)||0);
  dlg.querySelectorAll('[data-wi]').forEach(b=>b.onclick=()=>preset(+b.dataset.wi));
  type.onchange=reload;
  if(get('kit'))get('kit').onchange=reload;
  if(get('seed')){
    get('seed').oninput=reload;
    get('seed').onchange=e=>{e.target.value=clamp(Math.round(+e.target.value||0),0,1000);reload()};
  }
  if(get('slider')){
    get('slider').oninput=reload;
    get('value').oninput=e=>{if(e.target.value!=='')update(e.target.valueAsNumber,true)};
    get('value').onchange=reload;get('value').onblur=reload;
  }
  get('game').onclick=()=>{get('note').textContent='Confirme a abertura da Steam. Se o CS2 não abrir, copie o comando e cole no console do jogo.'};
  get('copy').onclick=async()=>{
    const text=command;
    try{await navigator.clipboard.writeText(text);
      if(current===item&&text===command)get('note').textContent='Comando copiado. Cole no console do CS2 e pressione Enter.';
    }catch{
      if(current!==item||text!==command)return;
      get('manual').hidden=false;get('manual').value=text;get('manual').select();
      get('note').textContent='Copie o comando abaixo e cole no console do CS2.';
    }
  };
  get('heart').onclick=()=>{
    CARDS.set(item.n,item);
    toggleFavorite(item.n,item);
    get('heart').setAttribute('aria-pressed',isFav(item.n));
  };
  get('add').onclick=()=>{
    if(inCart(item.n)){dlg.close();openCart();return}
    CARDS.set(item.n,item);addCart(item.n,choice);dlg.close();
  };
  preset(index);
  dlg.showModal();document.documentElement.classList.add('sd-open');dlg.scrollTop=0;
}
document.addEventListener('click',async e=>{
  const card=e.target.closest('article.card[data-details]');
  if(e.defaultPrevented||!card||e.target.closest('button:not(.sd-open-item),a,input,.cart-actions'))return;
  const target=card.querySelector('.sd-open-item');
  const id=card.dataset.details,name=card.querySelector('[data-fav]').dataset.fav;
  const choices=await load('skins');
  if(!card.isConnected||dlg.open)return;
  const item=choices?.find(it=>it.id===id)||choices?.find(it=>it.n===name)||CARDS.get(name);
  if(!isSkin(item)){cToast('Não foi possível carregar a skin. Tente novamente.');return}
  returnFocus=target;target?.focus({preventScroll:true});
  show(item,!!card.closest('#cgrid'),card.closest('#pg-cart')?CART.find(x=>x.n===item.n)?.choice:null);
});
})();

