// Baixa o catálogo de itens do CS2 (CSGO-API, de ByMykel) e gera arquivos leves em public/data.
// Roda automaticamente a cada deploy na Vercel ("buildCommand"). Se a internet falhar, mantém os dados atuais.
import { mkdir, writeFile, readFile } from 'node:fs/promises';

const BASES = [
  'https://bymykel.github.io/CSGO-API/api/en',
  'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en',
];
const PREFIX = 'https://community.akamai.steamstatic.com/economy/image/';
const OUT = new URL('../public/data/', import.meta.url);
const SNIPER = new Set(['AWP', 'SSG 08', 'SCAR-20', 'G3SG1']);

async function get(file) {
  for (const base of BASES) {
    try {
      const r = await fetch(`${base}/${file}.json`);
      if (r.ok) return await r.json();
    } catch {}
  }
  throw new Error(`não consegui baixar ${file}.json`);
}

const img = (u) => (!u ? '' : u.startsWith(PREFIX) ? u.slice(PREFIX.length) : u);
const base = (x, c) => ({ id: x.id, n: x.name, c, r: x.rarity?.name || '', rc: x.rarity?.color || '', im: img(x.image) });

function skinCat(s) {
  switch (s.category?.name) {
    case 'Knives': return 'knife';
    case 'Gloves': return 'glove';
    case 'Pistols': return 'pistol';
    case 'SMGs': return 'smg';
    case 'Heavy': return 'heavy';
    case 'Rifles': return SNIPER.has(s.weapon?.name) ? 'sniper' : 'rifle';
    default: return 'equip';
  }
}

// Desgastes possíveis de cada skin (máscara de bits), calculados pelo intervalo de float: 1=FN 2=MW 4=FT 8=WW 16=BS
const WEAR = [[1, 0, 0.07], [2, 0.07, 0.15], [4, 0.15, 0.38], [8, 0.38, 0.45], [16, 0.45, 1.0001]];
const wearMask = (lo, hi) => {
  if (lo == null || hi == null) return 0;
  let m = 0;
  for (const [b, l, h] of WEAR) if (lo < h && hi > l) m |= b;
  return m;
};

const byName = (a, b) => a.n.localeCompare(b.n);
const previous = new Map(JSON.parse(await readFile(new URL('skins.json', OUT),'utf8').catch(()=>'[]')).map(i=>[i.id,i]));
function details(s){
  const old=previous.get(s.id);
  const def=Number(s.weapon?.weapon_id||old?.def), paint=s.paint_index==null?(s.min_float==null?0:old?.paint):Number(s.paint_index);
  return {
    ...(s.min_float!=null&&s.max_float!=null?{lo:Number(s.min_float),hi:Number(s.max_float)}:{}),
    ...(Number.isInteger(def)&&def>0?{def}:{}),
    ...(Number.isInteger(paint)?{paint}:old?.kits?{kits:old.kits}:{}),
    ...(s.phase?{phase:s.phase}:{})
  };
}
const jobs = {
  skins: async () => (await get('skins')).map((s) => ({ ...base(s, skinCat(s)), ...details(s), w: s.weapon?.name || '', st: s.stattrak ? 1 : 0, sv: s.souvenir ? 1 : 0, ...(wearMask(s.min_float, s.max_float) ? { wr: wearMask(s.min_float, s.max_float) } : {}), ...(s.collections?.[0]?.name ? { co: s.collections[0].name } : {}) })),
  agents: async () => (await get('agents')).map((a) => ({ ...base(a, 'agent'), t: a.team?.name || '' })),
  stickers: async () => (await get('stickers')).map((s) => base(s, 'sticker')),
  charms: async () => (await get('keychains')).map((s) => base(s, 'charm')),
  patches: async () => (await get('patches')).map((s) => base(s, 'patch')),
  pins: async () => (await get('collectibles')).filter((c) => c.type === 'Pin').map((c) => base(c, 'pin')),
};

await mkdir(OUT, { recursive: true });
const meta = { updated: new Date().toISOString(), counts: {} };
let ok = 0;
for (const [name, job] of Object.entries(jobs)) {
  try {
    const list = (await job()).filter((x) => x.n && x.im).sort(byName);
    await writeFile(new URL(`${name}.json`, OUT), JSON.stringify(list));
    meta.counts[name] = list.length;
    ok++;
    console.log(`✔ ${name}: ${list.length} itens`);
  } catch (e) {
    console.warn(`⚠ ${name}: ${e.message} (mantendo o arquivo atual, se existir)`);
    try { meta.counts[name] = JSON.parse(await readFile(new URL(`${name}.json`, OUT))).length; } catch {}
  }
}
if (ok) await writeFile(new URL('meta.json', OUT), JSON.stringify(meta));
console.log(ok ? 'Catálogo atualizado.' : 'Nada atualizado, usando os dados que já estão no projeto.');
