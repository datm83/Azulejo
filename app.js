(function(){
/* =====================================================================
   RANKING ONLINE — os dados do projeto Supabase ficam no ficheiro
   config.js (versões app/PWA). Vazio desliga o ranking online.
   ===================================================================== */
const ONLINE = window.AZ_ONLINE || { url: '', key: '' };

const W = JSON.parse(document.getElementById('words').textContent);
/* v18: no build, as palavras secretas vêm baralhadas em W.sx (ver build.py). Não é segurança. */
if(!W.secret && typeof W.sx==='string'){
  const b=atob(W.sx), u=new Uint8Array(b.length); let x=0x2F6A7C31;
  for(let i=0;i<b.length;i++){ x^=x<<13; x^=x>>>17; x^=x<<5; u[i]=b.charCodeAt(i)^(x&0xFF); }
  W.secret=JSON.parse(new TextDecoder().decode(u)); delete W.sx;
}
const VALID = {}; [4,5,6,7].forEach(n=>VALID[n]=new Set(W.valid[n].split(' ')));
const SECRET = {pt:{},br:{}}; ['pt','br'].forEach(v=>[4,5,6,7].forEach(n=>SECRET[v][n]=W.secret[v][n].split(' ')));
const norm = w => w.replace(/ç/g,'c').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const LBL = {10:'Fácil',6:'Normal',4:'Difícil'}, VLBL={pt:'Portugal',br:'Brasil'};
const store = {get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const $ = id => document.getElementById(id);
const fmt = n => Number(n||0).toLocaleString('pt-PT');
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plural = (n,a,b) => n===1?a:b;
/* Segurança: tudo o que vem do localStorage ou do servidor e vai para innerHTML
   passa por esc() (texto) ou int() (números). */
const int = n => { n=Number(n); return Number.isFinite(n) ? Math.trunc(n) : 0; };
const azMsg = e => (e && typeof e.message==='string' && e.message.startsWith('AZ: ')) ? e.message.slice(4) : '';


const isObj = x => !!x && typeof x==='object' && !Array.isArray(x);
/* ---------------- v9: definições, vibração, ajuda, partilha, estatísticas ---------------- */
let revealing=0;
let settings=store.get('az-settings',null); if(!isObj(settings)) settings={cb:false, vib:true}; if(!['pt','classic'].includes(settings.kb)) settings.kb='pt';
const canVibrate = () => !!(window.Capacitor?.Plugins?.Haptics) || ('vibrate' in navigator);
function applySettings(){
  try{ if(settings.cb) document.documentElement.setAttribute('data-cb','1'); else document.documentElement.removeAttribute('data-cb'); }catch(e){}
  try{ if(settings.hc) document.documentElement.setAttribute('data-hc','1'); else document.documentElement.removeAttribute('data-hc'); }catch(e){}
  document.querySelectorAll('#setKb .choice').forEach(b=>b.setAttribute('aria-pressed', b.dataset.v===settings.kb));
  const cb=$('setCb'), vb=$('setVib'), hc=$('setHc'); if(cb) cb.checked=!!settings.cb; if(hc) hc.checked=!!settings.hc; if(vb){ vb.checked=!!settings.vib; const row=vb.closest('.toggle'); if(row) row.hidden=!canVibrate(); }
}
function buzz(kind){
  if(!settings.vib) return;
  try{ const H=window.Capacitor?.Plugins?.Haptics; if(H){ if(kind==='win') H.notification({type:'SUCCESS'}); else if(kind==='lose') H.notification({type:'ERROR'}); else H.impact({style:'LIGHT'}); return; } }catch(e){}
  try{ if(navigator.vibrate) navigator.vibrate({bad:35, win:[30,60,30,60,70], lose:[180]}[kind]||20); }catch(e){}
}
let modalReturn=null;
/* v18.2: versão e direitos no fundo do ecrã inicial e das Configurações.
   A versão vem de VERSION em assets/sw.js (o build.py troca 18.2); o ano é o do aparelho. */
const APP_VER='18.2';
['appFoot','appFoot2'].forEach(id=>{ const e=$(id); if(e) e.textContent=`Versão ${APP_VER} · © ${new Date().getFullYear()} Mitra Games`; });
const MODALS=['help','settings','lbm','fm'];   // v18.1: fm = janela dos formulários (password, grupos, nome)
let skipPop=false;   // v18: fechar uma janela no jogo não pode voltar ao início (o popstate do history.back() é ignorado)
const anyModal = () => MODALS.find(m=>{ const el=$(m); return el && !el.hidden; }) || null;
function openModal(id, focusId){
  const h=$(id); if(!h || !h.hidden) return; const cur=anyModal(); if(cur) closeModal(cur);
  modalReturn=document.activeElement; h.hidden=false;
  try{ history.pushState({az:id},''); }catch(e){}
  setTimeout(()=>{ try{ $(focusId).focus({preventScroll:true}); }catch(e){} },30);
}
function closeModal(id, fromPop){
  const h=$(id); if(!h || h.hidden) return; h.hidden=true; if(id==='help') store.set('az-onboard',1);
  if(!fromPop){ try{ if(history.state && history.state.az===id){ skipPop=true; history.back(); } }catch(e){} }
  try{ modalReturn && modalReturn.focus && modalReturn.focus({preventScroll:true}); }catch(e){}
}
const openHelp = () => openModal('help','helpClose');
const closeHelp = fromPop => closeModal('help', fromPop);
const openSettings = () => { applySettings(); openModal('settings','setClose'); };
function secsToMidnight(){
  try{ const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Lisbon',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).formatToParts(new Date());
    const g=t=>+(p.find(x=>x.type===t)||{}).value||0; return 86400-((g('hour')%24)*3600+g('minute')*60+g('second')); }catch(e){ return 0; }
}
function countdown(){ const s=Math.max(0,secsToMidnight()); const h=Math.floor(s/3600), m=Math.floor(s%3600/60), x=s%60; return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(x).padStart(2,'0')}`; }
function incDist(k,slot){ const d=store.get(k,null); const o=isObj(d)?d:{}; o[slot]=(int(o[slot])||0)+1; store.set(k,o); }
function distHTML(k,maxRows,hi,minRows){
  const d=store.get(k,null); const o=isObj(d)?d:{};
  let top=minRows||maxRows; for(let i=1;i<=maxRows;i++){ if(int(o[i])>0) top=Math.max(top,i); }
  const rows=[]; for(let i=1;i<=top;i++) rows.push(String(i)); rows.push('X');
  const mx=Math.max(1,...rows.map(r=>int(o[r])));
  if(rows.every(r=>!int(o[r]))) return '<p class="muted">Ainda não há jogos terminados.</p>';
  return rows.map(r=>{ const n=int(o[r]); const w=Math.max(8,Math.round(n*100/mx)); return `<div class="dr"><span>${r==='X'?'✕':r}</span><span class="bar${String(hi)===r?' hi':''}" style="width:${w}%">${n}</span></div>`; }).join('');
}
function siteUrl(){
  const c=(window.AZ_ONLINE && typeof window.AZ_ONLINE.site==='string') ? window.AZ_ONLINE.site.trim() : '';
  if(/^https:\/\//.test(c)) return c.replace(/\/?$/,'/');
  try{ if(location.protocol==='https:' && location.hostname!=='localhost' && !/claude|anthropic/.test(location.hostname)) return location.origin+location.pathname.replace(/index\.html$/,''); }catch(e){}
  return '';
}
async function shareOrCopy(text, url, okMsg){
  const full = url ? text+'\n'+url : text;
  try{ const P=window.Capacitor?.Plugins?.Share; if(P){ await P.share({title:'Azulejo das Palavras', text:full}); return; } }catch(e){ if(/cancel/i.test(String(e&&e.message))) return; }
  if(navigator.share){ try{ await navigator.share({title:'Azulejo das Palavras', text:full}); return; }catch(e){ if(e && e.name==='AbortError') return; } }
  copyText(full, okMsg);
}
function fitBoard(){
  if(!S || screen!=='game') return; const w=$('boardWrap'); if(!w || w.hidden) return;
  const W_=w.offsetWidth, H_=w.offsetHeight; /* offset*: não muda com a barra de deslizar */ if(!W_ || !H_) return;
  const tw=(W_-(S.len-1)*6)/S.len, th=(H_-4-(S.tries-1)*6)/S.tries;
  // v18: as casas não descem de 24 px; se as linhas não cabem, o tabuleiro desliza por dentro
  let t=Math.floor(Math.min(58,tw,th)); const scroll = t<24 && tw>=24;
  if(t<24) t=Math.max(14,Math.floor(Math.min(24,tw)));
  $('board').style.setProperty('--t2',t+'px'); w.classList.toggle('scroll',scroll);
  keepRow();
}
/* Com o tabuleiro a deslizar, mostra a linha atual (ou a última jogada) junto ao fundo. */
function keepRow(){
  const w=$('boardWrap'); if(!w || !w.classList.contains('scroll')) return;
  const rows=$('board').children; if(!rows.length || !S) return;
  const r=rows[Math.min(S.guesses.length, rows.length-1)];
  w.scrollTop=Math.max(0, r.offsetTop + r.offsetHeight - w.clientHeight + 6);
}
/* Legenda das cores: escondida; o botão com as três cores mostra-a. Aparece sozinha nos primeiros jogos. */
let legOpen=!store.get('az-legok',false);   // só no primeiro jogo, até ao fim dele
function legShow(){ const h=!legOpen; $('legend').hidden=h; $('legBtn').setAttribute('aria-expanded',String(legOpen)); }
let invite=null;
let prefs = store.get('az-prefs2',null); if(!isObj(prefs)) prefs={v:'pt',len:5,tries:6};
if(!['pt','br'].includes(prefs.v)) prefs.v='pt';
prefs.on = prefs.on===true;   // v18: Sozinho online
if(![4,5,6,7].includes(prefs.len)) prefs.len=5;
if(![4,6,10].includes(prefs.tries)) prefs.tries=6;
let mode = store.get('az-mode','solo'); if(!['solo','daily','duel','comp'].includes(mode)) mode='solo';

/* Cada modo tem o seu jogo guardado */
function okGame(g){
  try{
    if(!isObj(g) || !['pt','br'].includes(g.v) || ![4,6,10].includes(g.tries)) return false;
    if(g.srv){   // v18: palavra do dia avaliada no servidor (a palavra só se sabe no fim)
      if(g.mode!=='daily' || ![4,5,6,7].includes(g.len) || typeof g.secret!=='string' || g.secret.length>g.len+2) return false;
    } else {
      if(![4,5,6,7].includes(g.len)) return false;   // v18.1: 7 letras também no aparelho
      if(typeof g.secret!=='string' || !SECRET[g.v][g.len].includes(g.secret) || g.key!==norm(g.secret)) return false;
    }
    if(!Array.isArray(g.guesses) || g.guesses.length>g.tries) return false;
    const RES=['ok','near','off'];
    for(const x of g.guesses){ if(!x || typeof x.key!=='string' || x.key.length!==g.len || typeof x.word!=='string' || x.word.length>g.len+2 || !Array.isArray(x.res) || x.res.length!==g.len || !x.res.every(r=>RES.includes(r))) return false; }
    if(g.day!==undefined && !/^\d{4}-\d{2}-\d{2}$/.test(g.day)) return false;
    return true;
  }catch(e){ return false; }
}
const loadGame = k => { const g=store.get(k,null); return okGame(g) ? g : null; };
/* Palavra do dia: um jogo guardado por variante (antes havia só um 'az-dcur' para PT e BR) */
(function migrateDaily(){ const old=store.get('az-dcur',null); if(okGame(old) && old.day && !store.get('az-dcur-'+old.v,null)) store.set('az-dcur-'+old.v, old); })();
const G = { solo: loadGame('az-cur'), daily: null, duel: loadGame('az-dgame') };
if(G.solo && !G.solo.mode) G.solo.mode='solo';
const dailyGame = v => { const g=loadGame('az-dcur-'+v); return g && g.day ? g : null; };
const GKEY = {solo:'az-cur', daily:'az-dcur', duel:'az-dgame'};
let S = null, screen = 'home';
let RUN = store.get('az-run', null); if(!isObj(RUN) || typeof RUN.pts!=='number') RUN={pts:0, words:0};
let D = store.get('az-duel', null);           // estado do duelo
if(D && !(isObj(D) && Array.isArray(D.players) && D.players.length>=2 && D.players.every(p=>isObj(p) && typeof p.pts==='number') && [4,5,6,7].includes(D.len) && [4,6,10].includes(D.tries) && D.turn>=0 && D.turn<D.players.length)) D=null;
function save(){ if(S && S.mode!=='comp' && S.mode!=='online'){ G[S.mode]=S; store.set(S.mode==='daily' ? 'az-dcur-'+S.v : GKEY[S.mode], S); } store.set('az-run', RUN); store.set('az-duel', D); }

const BASE={4:100,5:150,6:200,7:250}, MULT={10:1,6:2,4:3};
function points(len, tries, used){ return Math.round(BASE[len]*MULT[tries]*(tries-used+1)/tries); }
function getRec(){ const R=store.get('az-rec',null); if(!isObj(R)) return {best:0,top:[]}; R.best=+R.best||0; if(!Array.isArray(R.top)) R.top=[]; return R; }

/* ---------------- Palavra do dia ---------------- */
const EPOCH='2026-01-01';
/* v18: a palavra do dia é sorteada e avaliada no servidor (daily_play / daily_guess).
   O tamanho (4 a 7) e a dificuldade mudam todos os dias; o servidor diz quais são. */
const dInfoKey = (v,k) => `az-dinfo-${v}-${k}`;
function dailyInfo(v,k){ const x=store.get(dInfoKey(v,k),null); return isObj(x) && [4,5,6,7].includes(x.len) && [4,6,10].includes(x.tries) ? x : null; }
function todayKey(){ try{ return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()); }catch(e){ return new Date().toISOString().slice(0,10); } }
function dayDiff(a,b){ return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000); }
function addDays(k,n){ const d=new Date(Date.parse(k+'T00:00:00Z')+n*86400000); return d.toISOString().slice(0,10); }
function dayNum(k){ return dayDiff(EPOCH,k)+1; }
function weekStart(k){ const wd=(new Date(Date.parse(k+'T00:00:00Z')).getUTCDay()+6)%7; return addDays(k,-wd); }
function fmtDay(k){ const [y,m,d]=k.split('-'); return `${d}/${m}/${y}`; }
function rng(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const dailyMax = r => (r && [4,6,10].includes(r.max)) ? r.max : 6;   // resultados antigos: 5 letras, 6 tentativas
function dailyRes(v,k){ return store.get(`az-dres-${v}-${k}`, null); }
function untilMidnight(){
  try{ const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Lisbon',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date()).split(':').map(Number);
    const mins=24*60-(p[0]%24)*60-p[1]; return `${Math.floor(mins/60)}h ${String(mins%60).padStart(2,'0')}min`; }catch(e){ return ''; }
}
const EMO={ok:'🟩',near:'🟨',off:'🟥'};
function shareText(r,v,k){
  const head=`Azulejo das Palavras · Dia #${dayNum(k)} (${VLBL[v]}) · ${r.won?r.tries:'X'}/${dailyMax(r)} · ${r.points} pts`;
  return head+'\n'+r.grid.split('|').map(row=>row.split('').map(c=>EMO[{g:'ok',y:'near',r:'off'}[c]]).join('')).join('\n');
}
function miniGrid(grid){ return '<div class="grid-share">'+String(grid||'').split('|').map(row=>'<div class="mini">'+row.split('').map(c=>`<i class="${{g:'ok',y:'near',r:'off'}[c]}"></i>`).join('')+'</div>').join('')+'</div>'; }

/* ---------------- Ranking online (Supabase, funções RPC) ---------------- */
const onlineOn = () => !!(ONLINE.url && ONLINE.key);
let me = store.get('az-me', null); if(!isObj(me)) me={id:null, secret:null, name:''};
let groups = store.get('az-groups', []); if(!Array.isArray(groups)) groups=[];      // [{code,name}]
groups = groups.filter(g=>isObj(g) && typeof g.code==='string');
let activeGroup = store.get('az-gactive', groups[0]?.code || null);
let rankTab = 'today', rankData = null, rankMsg = '', rankBusy = false;
function saveMe(){ store.set('az-me', me); store.set('az-groups', groups); store.set('az-gactive', activeGroup); }
function newSecret(){
  try{ return crypto.randomUUID(); }catch(e){}
  try{ const b=new Uint8Array(24); crypto.getRandomValues(b); return Array.from(b,x=>x.toString(16).padStart(2,'0')).join(''); }catch(e){}
  return 'x'+Math.random().toString(36).slice(2)+Date.now().toString(36)+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2);
}
async function rpc(fn, body){
  const h={'Content-Type':'application/json', apikey:ONLINE.key};
  if(/^eyJ/.test(ONLINE.key)) h.Authorization='Bearer '+ONLINE.key;
  const r=await fetch(ONLINE.url.replace(/\/$/,'')+'/rest/v1/rpc/'+fn,{method:'POST',headers:h,body:JSON.stringify(body)});
  const txt=await r.text(); let data=null; try{ data=txt?JSON.parse(txt):null; }catch(e){ data=txt; }
  if(!r.ok){ const err=new Error((data&&data.message)||('Erro '+r.status)); err.status=r.status; throw err; }
  return data;
}
async function ensurePlayer(){
  if(me.id) return true;
  if(!me.name) return false;
  if(!me.secret){ me.secret=newSecret(); saveMe(); }
  me.id = await rpc('register_player',{p_name:me.name, p_secret:me.secret}); saveMe(); return true;
}
/* Chamada autenticada: se o servidor já não conhece o jogador (base reposta, jogador apagado),
   regista-o de novo com um segredo novo, volta a entrar nos grupos e repete o pedido uma vez. */
async function rpcMe(fn, body){
  if(!(await ensurePlayer())) { const e=new Error('sem nome'); e.status=400; throw e; }
  try{ return await rpc(fn, {p_id:me.id, p_secret:me.secret, ...body}); }
  catch(e){
    if(!e.status || !/jogador inv/i.test(e.message)) throw e;
    if(me.acct){ const n=me.name; me={id:null, secret:null, name:'', acct:false}; groups=[]; activeGroup=null; saveMe(); auth={step:'login', name:n}; renderRank();
      const x=new Error('AZ: A sessão terminou. Entre outra vez com a sua password.'); x.status=401; throw x; }
    me.id=null; me.secret=newSecret(); saveMe(); await ensurePlayer();
    for(const g of groups){ try{ await rpc('join_group',{p_id:me.id,p_secret:me.secret,p_code:g.code}); }catch(_){} }
    return await rpc(fn, {p_id:me.id, p_secret:me.secret, ...body});
  }
}
let flushing=false;
async function flushPending(){
  if(!onlineOn() || flushing) return; flushing=true;
  try{
    if(!(await ensurePlayer())) return;
    for(;;){
      const q=store.get('az-pending',[]); if(!Array.isArray(q) || !q.length) break;
      const s=q[0];
      // Só resultados que ficaram em fila numa versão anterior (5 letras, 6 tentativas).
      // Desde a v18 a palavra do dia é avaliada no servidor e não passa por esta fila.
      await rpcMe('submit_score',{p_day:s.day,p_variant:s.v,p_points:int(s.points),p_tries:int(s.tries),p_won:!!s.won,p_grid:s.grid});
      // voltar a ler: pode ter entrado outro resultado enquanto esperávamos pelo servidor
      const q2=store.get('az-pending',[]); const i=q2.findIndex(x=>x.day===s.day && x.v===s.v);
      if(i>=0) q2.splice(i,1); store.set('az-pending',q2);
    }
  }catch(e){
    /* sem ligação ou servidor ocupado: tenta mais tarde. Recusa definitiva (4xx que
       não seja limite de pedidos nem jogador inválido): descarta esse resultado. */
    if(e && e.status>=400 && e.status<500 && e.status!==401 && e.status!==403 && !/Demasiados/.test(e.message||'')){
      const q=store.get('az-pending',[]); q.shift(); store.set('az-pending',q);
    }
  }
  finally{ flushing=false; }
}
async function loadRanking(){
  if(!onlineOn() || !activeGroup){ rankData=null; return; }
  rankBusy=true; rankMsg=''; renderRank();
  const k=todayKey(); const from = rankTab==='today'?k : rankTab==='week'?weekStart(k) : '2000-01-01';
  try{
    await flushPending();
    rankData = await rpc('group_ranking',{p_code:activeGroup,p_variant:prefs.v,p_from:from,p_to:k});
    if(!Array.isArray(rankData)){ const e=new Error('resposta inválida'); e.status=500; throw e; }
  }catch(e){ rankData=null; rankMsg = e.status ? 'Não foi possível carregar o ranking. Tente de novo.' : 'Sem ligação à internet. O ranking aparece quando voltar a ligar.'; }
  rankBusy=false; renderRank();
}
/* ---------------- Contas: ID + password (código de recuperação) ---------------- */
let auth=null;   // {step:'id'|'new'|'login'|'reset'|'code', name, code}
function applyLogin(res){
  onInfoKey=''; onInfo=null;
  me={id:res.player_id, secret:res.token, name:res.name, acct:true};
  groups=Array.isArray(res.groups)?res.groups.filter(g=>g&&typeof g.code==='string').map(g=>({code:String(g.code), name:String(g.name||g.code)})):[];
  if(!groups.some(g=>g.code===activeGroup)) activeGroup=groups[0]?.code||null;
  rankData=null; rankMsg=''; saveMe();
}
function authErr(e){ return e && e.status ? (azMsg(e)||'O servidor recusou o pedido. Tente de novo.') : 'Sem ligação à internet. Tente quando voltar a ligar.'; }
function showCode(){ setTimeout(()=>{ const b=$('authDone'); if(b){ b.scrollIntoView({block:'center',behavior:'smooth'}); try{ b.focus({preventScroll:true}); }catch(e){} } },60); }
function renderAuth(c){
  const a=auth||{step:'id', name:''};
  const N=esc(a.name||'');
  const userField=`<input type="text" name="username" autocomplete="username" value="${N}" hidden>`;
  let h='';
  if(a.step==='id') h=`<form id="authForm" novalidate><p class="muted">Escreva o seu ID. É o nome que os seus amigos vão ver no ranking.</p>
      <div class="field"><input id="authId" name="username" maxlength="20" placeholder="O seu ID" autocomplete="username" enterkeyhint="next" value="${N}" aria-label="O seu ID"><button class="btn" type="submit">Continuar</button></div></form>`;
  if(a.step==='new') h=`<form id="authForm" novalidate><p class="muted">O ID <b>${N}</b> está livre. Quer protegê-lo com uma password? Assim pode entrar noutros aparelhos e mais ninguém usa este nome.</p>${userField}
      <div class="field"><input id="authPw" type="password" autocomplete="new-password" placeholder="Password (mín. 8 caracteres)" aria-label="Password"></div>
      <div class="field"><input id="authPw2" type="password" autocomplete="new-password" placeholder="Repetir a password" aria-label="Repetir a password"></div>
      <div class="btns"><button class="btn" type="submit">Criar conta</button><button class="btn ghost" type="button" id="authSkip">Continuar sem password</button></div>
      <button class="linkbtn" type="button" id="authBack">Escolher outro ID</button></form>`;
  if(a.step==='login') h=`<form id="authForm" novalidate><p class="muted">O ID <b>${N}</b> já tem conta. Introduza a password para entrar neste aparelho.</p>${userField}
      <div class="field"><input id="authPw" type="password" autocomplete="current-password" placeholder="Password" aria-label="Password"><button class="btn" type="submit">Entrar</button></div>
      <div class="gactions"><button class="linkbtn" type="button" id="authForgot">Esqueci-me da password</button><button class="linkbtn" type="button" id="authBack">Escolher outro ID</button></div></form>`;
  if(a.step==='reset') h=`<form id="authForm" novalidate><p class="muted">Para recuperar a conta <b>${N}</b>, introduza o código de recuperação que guardou quando criou a conta e escolha uma password nova.</p>${userField}
      <div class="field"><input id="authCode" maxlength="20" placeholder="Código de recuperação (ex.: K7QM-2XPA-9RTD)" autocapitalize="characters" autocomplete="one-time-code" spellcheck="false" aria-label="Código de recuperação" style="text-transform:uppercase;letter-spacing:.08em"></div>
      <div class="field"><input id="authPw" type="password" autocomplete="new-password" placeholder="Password nova (mín. 8 caracteres)" aria-label="Password nova"></div>
      <div class="field"><input id="authPw2" type="password" autocomplete="new-password" placeholder="Repetir a password nova" aria-label="Repetir a password nova"></div>
      <div class="btns"><button class="btn" type="submit">Mudar password e entrar</button><button class="btn ghost" type="button" id="authBack">Voltar</button></div>
      <p class="muted">Sem o código de recuperação não é possível recuperar a conta. Pode sempre criar um ID novo.</p></form>`;
  if(a.step==='code') h=`<div class="invite"><b>Guarde o seu código de recuperação</b>
      <p class="muted">É a única forma de recuperar a password se a esquecer. Guarde-o num sítio seguro (por exemplo, no gestor de passwords). Não o voltamos a mostrar.</p>
      <div class="code" style="letter-spacing:.12em">${esc(a.code||'')}</div>
      <div class="btns"><button class="btn sm ghost" type="button" id="authCopy">Copiar código</button><button class="btn sm" type="button" id="authDone">Já guardei o código</button></div></div>`;
  c.innerHTML=h+'<p class="muted" id="authErr" role="alert" hidden></p>';
  const err=m=>{ const e=$('authErr'); if(e){ e.textContent=m; e.hidden=false; } };
  const busy=on=>c.querySelectorAll('button').forEach(b=>b.disabled=on);
  const back=()=>{ auth={step:'id', name:a.name}; renderRank(); setTimeout(()=>$('authId')&&$('authId').focus(),20); };
  if($('authBack')) $('authBack').onclick=back;
  if($('authForgot')) $('authForgot').onclick=()=>{ auth={step:'reset', name:a.name}; renderRank(); };
  if($('authCopy')) $('authCopy').onclick=()=>copyText(a.code,'Código copiado');
  if($('authDone')) $('authDone').onclick=()=>{ auth=null; renderRank(); loadRanking(); };
  if($('authSkip')) $('authSkip').onclick=async()=>{ busy(true);
    try{ me.name=a.name; me.acct=false; saveMe(); await ensurePlayer(); await flushPending(); auth=null; renderRank(); }
    catch(e){ me.name=''; me.id=null; saveMe(); busy(false); err(authErr(e)); } };
  const f=$('authForm'); if(!f) return;
  const first=f.querySelector('input:not([hidden])'); if(first && a.step!=='id') setTimeout(()=>first.focus({preventScroll:true}),20);
  f.addEventListener('submit',async ev=>{ ev.preventDefault(); busy(true);
    try{
      if(a.step==='id'){
        const name=($('authId').value||'').trim().replace(/\s+/g,' ');
        if(name.length<2){ busy(false); return err('O ID precisa de pelo menos 2 letras.'); }
        const exists=await rpc('account_exists',{p_username:name});
        auth={step: exists?'login':'new', name}; renderRank(); return;
      }
      const pw=$('authPw')?$('authPw').value:'', pw2=$('authPw2')?$('authPw2').value:null;
      if(pw2!==null && pw!==pw2){ busy(false); return err('As passwords não são iguais.'); }
      if(a.step==='new'){
        if(pw.length<8){ busy(false); return err('A password precisa de pelo menos 8 caracteres.'); }
        const own = me.id && me.secret && !me.acct ? {p_id:me.id, p_secret:me.secret} : {};
        const res=await rpc('account_create',{p_username:a.name, p_password:pw, ...own});
        applyLogin(res); auth={step:'code', name:res.name, code:res.recovery_code}; flushPending(); renderRank(); return;
      }
      if(a.step==='login'){
        const res=await rpc('account_login',{p_username:a.name, p_password:pw});
        if(res && res.error){ busy(false); return err(res.error); }
        applyLogin(res); auth=null; flushPending(); renderRank(); loadRanking(); toastHome('Entrou como '+res.name); return;
      }
      if(a.step==='reset'){
        if(pw.length<8){ busy(false); return err('A password precisa de pelo menos 8 caracteres.'); }
        const res=await rpc('account_reset',{p_username:a.name, p_code:$('authCode').value, p_new_password:pw});
        if(res && res.error){ busy(false); return err(res.error); }
        applyLogin(res); auth={step:'code', name:res.name, code:res.recovery_code}; renderRank(); return;
      }
    }catch(e){ busy(false); err(authErr(e)); }
  });
}
function renderRank(){
  if(mode==='solo'){ if(isOnline()) renderOnline(); return; }   // v18: o login também é usado no Sozinho online
  if(mode==='comp'){ const rc=$('rankCard'); if(rc) rc.innerHTML=''; return renderComp(); }   // v17: o login também é usado na competição
  const c=$('rankCard'); if(!c) return;
  if(!onlineOn()){ c.innerHTML=`<p class="muted">O ranking online ainda não está ligado nesta versão do jogo. A palavra do dia funciona na mesma, e pode partilhar o resultado com os amigos.</p>`; return; }
  if(auth && auth.step==='code'){ renderAuth(c); return; }
  if(!me.name){
    renderAuth(c);
    if(invite) c.insertAdjacentHTML('afterbegin','<div class="invite"><b>Convite para um grupo</b><p class="muted">Entre ou escolha primeiro o seu ID. Depois pode entrar no grupo com o código '+esc(invite)+'.</p></div>');
    return;
  }
  if(invite && groups.some(g=>g.code===invite)){ activeGroup=invite; invite=null; saveMe(); }
  const gchips = groups.map(g=>`<button class="chip" data-code="${esc(g.code)}" aria-pressed="${g.code===activeGroup}">${esc(g.name)}</button>`).join('');
  const act = groups.find(g=>g.code===activeGroup);
  let body='';
  if(!groups.length){
    body=`<p class="muted">Crie um grupo e partilhe o código com os amigos, ou entre num grupo com o código que lhe enviaram.</p>`;
  } else if(act){
    const k=todayKey();
    const rows=(rankData||[]);
    const tabs=[['today','Hoje'],['week','Semana'],['all','Total']].map(([v,l])=>`<button class="chip" data-tab="${v}" aria-pressed="${rankTab===v}">${l}</button>`).join('');
    let table;
    if(rankBusy) table='<p class="muted">A carregar…</p>';
    else if(rankMsg) table=`<p class="muted">${esc(rankMsg)}</p>`;
    else if(!rows.length) table=`<p class="muted">${rankTab==='today'?'Ainda ninguém do grupo jogou a palavra de hoje.':'Ainda não há pontos neste período.'}</p>`;
    else table=`<div class="tablewrap"><table class="rank"><thead><tr><th>#</th><th>Jogador</th><th>${rankTab==='today'?'Tentativas':'Jogos'}</th><th class="n">Pontos</th></tr></thead><tbody>`+
      rows.map((r,i)=>`<tr class="${(r.me ?? (r.name===me.name && rows.findIndex(x=>x.name===me.name)===i))?'me':''}"><td>${i+1}</td><td>${esc(r.name)}</td><td>${rankTab==='today'?(r.won?`${int(r.tries)}${dailyInfo(prefs.v,k)?'/'+dailyInfo(prefs.v,k).tries:''}`:'falhou'):`${int(r.games)} · ${int(r.wins)} ${plural(int(r.wins),'vitória','vitórias')}`}</td><td class="n">${fmt(r.points)}</td></tr>`).join('')+'</tbody></table></div>';
    body=`<div class="codebox"><div><span class="lbl">Código do grupo</span><div class="code">${esc(act.code)}</div></div><div class="btns"><button class="btn sm" id="inviteBtn">Convidar amigos</button><button class="btn sm ghost" id="copyCode">Copiar código</button></div></div>
      <div class="chips">${tabs}<button class="chip" id="rankRefresh" aria-label="Atualizar ranking">Atualizar</button></div>${table}
      <p class="muted">${rankTab==='week'?`Semana desde ${fmtDay(weekStart(k))}. `:''}Ranking da palavra do dia em ${VLBL[prefs.v]}.</p>`;
  }
  const pend=store.get('az-pending',[]).length;
  c.innerHTML=(invite?`<div class="invite"><b>Convite para um grupo</b><p class="muted">Recebeu um convite para entrar no grupo com o código <b>${esc(invite)}</b>.</p><div class="btns"><button class="btn" id="invJoin">Entrar no grupo</button><button class="btn ghost" id="invNo">Ignorar</button></div></div>`:'')+`<div class="rank-head"><span class="muted">${me.acct?'Ligado como':'A jogar como'} <b>${esc(me.name)}</b>${me.acct?' · conta protegida':''}</span><button class="linkbtn" id="rename">Mudar nome</button></div>
    ${me.acct?'':`<div class="invite"><b>Proteja o seu ID com uma password</b><p class="muted">Assim pode usar o mesmo jogador noutros aparelhos e mais ninguém fica com o nome ${esc(me.name)}.</p><div class="btns"><button class="btn sm" id="aProtect">Criar password</button></div></div>`}
    ${groups.length?`<div class="chips">${gchips}</div>`:''}
    ${body}
    ${pend?`<p class="muted">${pend} ${plural(pend,'resultado por enviar','resultados por enviar')}. É enviado quando houver internet.</p>`:''}
    <div class="gactions" id="gactions">
      <button class="btn sm ghost" id="gNew">Criar grupo</button><button class="btn sm ghost" id="gJoin">Entrar com código</button>${act?'<button class="linkbtn" id="gLeave">Sair deste grupo</button>':''}
      ${me.acct?'<button class="linkbtn" id="aPass">Mudar password</button><button class="linkbtn" id="aCode">Código de recuperação novo</button><button class="linkbtn" id="aOut">Terminar sessão</button>':''}
      <button class="linkbtn" id="gDel">Apagar os meus dados do ranking</button>
    </div>
`;
  if($('invNo')) $('invNo').onclick=()=>{ invite=null; renderRank(); };
  if($('invJoin')) $('invJoin').onclick=async()=>{ const code=invite; try{ const name=await rpcMe('join_group',{p_code:code}); if(!name){ invite=null; renderRank(); return toastHome('Esse grupo já não existe.'); } if(!groups.some(g=>g.code===code)) groups.push({code,name}); activeGroup=code; invite=null; saveMe(); renderRank(); loadRanking(); toastHome('Entrou no grupo «'+name+'»'); }catch(e){ toastHome(e.status?(azMsg(e)||'O servidor recusou o pedido.'):'Sem ligação à internet.'); } };
  c.querySelectorAll('.chip[data-code]').forEach(b=>b.onclick=()=>{ activeGroup=b.dataset.code; saveMe(); loadRanking(); });
  c.querySelectorAll('.chip[data-tab]').forEach(b=>b.onclick=()=>{ rankTab=b.dataset.tab; loadRanking(); });
  if($('rankRefresh')) $('rankRefresh').onclick=()=>loadRanking();
  if($('copyCode')) $('copyCode').onclick=()=>copyText(act.code, 'Código copiado');
  if($('inviteBtn')) $('inviteBtn').onclick=()=>{ const u=siteUrl(); shareOrCopy(`Junta-te ao meu grupo «${act.name}» na Palavra do dia do Azulejo das Palavras. Código do grupo: ${act.code}`, u ? u+'?g='+encodeURIComponent(act.code) : '', 'Convite copiado. Cole-o no WhatsApp.'); };
  $('rename').onclick=()=>gForm('rename');
  $('gNew').onclick=()=>gForm('new');
  $('gJoin').onclick=()=>gForm('join');
  if($('gLeave')) $('gLeave').onclick=()=>gForm('leave');
  $('gDel').onclick=()=>gForm('delete');
  if($('aProtect')) $('aProtect').onclick=()=>gForm('protect');
  if($('aPass')) $('aPass').onclick=()=>gForm('chpass');
  if($('aCode')) $('aCode').onclick=()=>gForm('newcode');
  if($('aOut')) $('aOut').onclick=()=>gForm('logout');
}
/* v18.1: os formulários abrem numa janela por cima do ecrã, com o cursor no 1.º campo.
   Antes apareciam no fim do cartão, fora do ecrã, e o botão parecia não fazer nada. */
const GF_T={new:'Criar grupo', join:'Entrar num grupo', rename:'Mudar o nome', leave:'Sair do grupo', protect:'Criar password',
  chpass:'Mudar password', newcode:'Código de recuperação novo', logout:'Terminar sessão', delete:'Apagar os meus dados'};
function gForm(kind){
  const f=$('gform'); let html='';
  if(kind==='new') html=`<div class="field"><input id="gIn" maxlength="30" placeholder="Nome do grupo (ex.: Família)"><button class="btn" id="gOk">Criar</button></div>`;
  if(kind==='join') html=`<div class="field"><input id="gIn" maxlength="12" placeholder="Código de 6 letras" autocapitalize="characters" style="text-transform:uppercase;letter-spacing:.15em"><button class="btn" id="gOk">Entrar</button></div>`;
  if(kind==='rename') html=`<div class="field"><input id="gIn" maxlength="20" value="${esc(me.name)}"><button class="btn" id="gOk">Guardar nome</button></div>`;
  if(kind==='leave') html=`<p class="muted">Sair do grupo? Os seus pontos continuam guardados e pode voltar a entrar com o código.</p><div class="btns"><button class="btn" id="gOk">Sair do grupo</button><button class="btn ghost" id="gNo">Cancelar</button></div>`;
  if(kind==='protect') html=`<form id="gPwForm" novalidate><input type="text" name="username" autocomplete="username" value="${esc(me.name)}" hidden><div class="field"><input id="gPw" type="password" autocomplete="new-password" placeholder="Password (mín. 8 caracteres)" aria-label="Password"></div><div class="field"><input id="gPw2" type="password" autocomplete="new-password" placeholder="Repetir a password" aria-label="Repetir a password"></div><div class="btns"><button class="btn" id="gOk" type="button">Criar password</button><button class="btn ghost" id="gNo" type="button">Cancelar</button></div></form>`;
  if(kind==='chpass') html=`<form id="gPwForm" novalidate><input type="text" name="username" autocomplete="username" value="${esc(me.name)}" hidden><div class="field"><input id="gOld" type="password" autocomplete="current-password" placeholder="Password atual" aria-label="Password atual"></div><div class="field"><input id="gPw" type="password" autocomplete="new-password" placeholder="Password nova (mín. 8 caracteres)" aria-label="Password nova"></div><div class="field"><input id="gPw2" type="password" autocomplete="new-password" placeholder="Repetir a password nova" aria-label="Repetir a password nova"></div><p class="muted">Os outros aparelhos ligados a esta conta terão de entrar outra vez.</p><div class="btns"><button class="btn" id="gOk" type="button">Mudar password</button><button class="btn ghost" id="gNo" type="button">Cancelar</button></div></form>`;
  if(kind==='newcode') html=`<form id="gPwForm" novalidate><input type="text" name="username" autocomplete="username" value="${esc(me.name)}" hidden><p class="muted">O código antigo deixa de funcionar.</p><div class="field"><input id="gOld" type="password" autocomplete="current-password" placeholder="Password" aria-label="Password"></div><div class="btns"><button class="btn" id="gOk" type="button">Gerar código novo</button><button class="btn ghost" id="gNo" type="button">Cancelar</button></div></form>`;
  if(kind==='logout') html=`<p class="muted">Terminar a sessão neste aparelho? Os seus pontos e grupos ficam guardados na conta e voltam quando entrar outra vez.</p><div class="btns"><button class="btn" id="gOk">Terminar sessão</button><button class="btn ghost" id="gNo">Cancelar</button></div>`;
  if(kind==='delete') html=`<p class="muted">Apagar do servidor o seu nome, os seus grupos, amigos, séries online e todos os seus resultados? Não pode ser desfeito. Os resultados guardados neste aparelho mantêm-se.</p><div class="btns"><button class="btn" id="gOk">Apagar os meus dados</button><button class="btn ghost" id="gNo">Cancelar</button></div>`;
  if(!/id="gNo"/.test(html)) html+='<div class="btns"><button class="btn ghost" id="gNo" type="button">Cancelar</button></div>';
  $('fmT').textContent=GF_T[kind]||'';
  f.innerHTML=html+'<p class="muted" id="gErr" role="alert" hidden></p>';
  const done=()=>{ closeModal('fm'); f.innerHTML=''; };
  $('gNo').onclick=done;
  const first=f.querySelector('input:not([hidden])');
  if($('fm').hidden) openModal('fm', first?first.id:'gOk'); else setTimeout(()=>{ try{ (first||$('gOk')).focus({preventScroll:true}); }catch(e){} },30);
  f.querySelectorAll('input[type=password]').forEach(i=>i.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); $('gOk').click(); } }));
  const inp=$('gIn'); if(inp){ inp.setAttribute('enterkeyhint','done'); inp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); $('gOk').click(); } }); }
  const err=m=>{ const e=$('gErr'); if(e){ e.textContent=m; e.hidden=false; } else toastHome(m); };
  $('gOk').onclick=async()=>{
    const val=inp?inp.value.trim():'';
    try{
      if(kind==='protect'){ const pw=$('gPw').value; if(pw!==$('gPw2').value) return err('As passwords não são iguais.'); if(pw.length<8) return err('A password precisa de pelo menos 8 caracteres.');
        if(!(await ensurePlayer())) return err('Escolha primeiro o seu nome.');
        const res=await rpc('account_create',{p_username:me.name, p_password:pw, p_id:me.id, p_secret:me.secret});
        applyLogin(res); auth={step:'code', name:res.name, code:res.recovery_code}; done(); renderRank(); showCode(); return; }
      if(kind==='chpass'){ const pw=$('gPw').value; if(pw!==$('gPw2').value) return err('As passwords não são iguais.'); if(pw.length<8) return err('A password precisa de pelo menos 8 caracteres.');
        const res=await rpc('account_change_password',{p_id:me.id, p_token:me.secret, p_old:$('gOld').value, p_new:pw}); if(res && res.error) return err(res.error);
        done(); toastHome('Password alterada'); return; }
      if(kind==='newcode'){ const res=await rpc('account_new_recovery',{p_id:me.id, p_token:me.secret, p_password:$('gOld').value}); if(res && res.error) return err(res.error);
        auth={step:'code', name:me.name, code:res.recovery_code}; done(); renderRank(); showCode(); return; }
      if(kind==='logout'){ try{ await flushPending(); }catch(_){}
        try{ await rpc('account_logout',{p_id:me.id, p_token:me.secret}); }catch(_){}
        me={id:null, secret:null, name:'', acct:false}; groups=[]; activeGroup=null; rankData=null; store.set('az-pending',[]); auth=null;
        saveMe(); done(); renderRank(); toastHome('Sessão terminada'); return; }
      if(kind==='delete'){
        if(me.id) await rpc('delete_player',{p_id:me.id,p_secret:me.secret});
        me={id:null, secret:null, name:'', acct:false}; groups=[]; activeGroup=null; rankData=null; store.set('az-pending',[]); auth=null;
        saveMe(); done(); renderRank(); toastHome('Dados do ranking apagados'); return;
      }
      if(kind==='rename'){ if(val.length<2) return err('O nome precisa de pelo menos 2 letras.'); if(me.id) await rpcMe('rename_player',{p_name:val}); me.name=val; saveMe(); if(!me.id) await ensurePlayer(); }
      else {
        if(!(await ensurePlayer())) return err('Escolha primeiro o seu nome.');
        if(kind==='new'){ if(val.length<2) return err('Dê um nome ao grupo.'); const code=await rpcMe('create_group',{p_name:val}); groups.push({code,name:val}); activeGroup=code; }
        if(kind==='join'){ const code=val.toUpperCase().replace(/[^A-Z0-9]/g,''); if(code.length!==6) return err('O código tem 6 letras ou números.');
          const name=await rpcMe('join_group',{p_code:code}); if(!name) return err('Não existe nenhum grupo com esse código.');
          if(!groups.some(g=>g.code===code)) groups.push({code,name}); activeGroup=code; }
        if(kind==='leave'){ await rpcMe('leave_group',{p_code:activeGroup}); groups=groups.filter(g=>g.code!==activeGroup); activeGroup=groups[0]?.code||null; }
      }
      saveMe(); done(); renderRank(); loadRanking();
    }catch(e){ err(e.status?(azMsg(e)||'O servidor recusou o pedido. Tente de novo.'):'Sem ligação à internet. Tente quando voltar a ligar.'); }
  };
}
function copyText(txt, okMsg){
  const done=()=>toastHome(okMsg);
  try{ navigator.clipboard.writeText(txt).then(done,()=>fallback()); }catch(e){ fallback(); }
  function fallback(){ const ta=document.createElement('textarea'); ta.value=txt; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy'); done(); }catch(e){} ta.remove(); }
}
let htT; function toastHome(m){ if(screen==='game') return toast(m); const t=$('htoast'); t.textContent=m; t.hidden=false; clearTimeout(htT); htT=setTimeout(()=>t.hidden=true,1800); }

/* ---------------- Ecrã inicial ---------------- */
function inProgress(){ const s=G.solo; return s && !s.done && s.guesses.length>0; }
function differs(){ const s=G.solo; return s && (s.v!==prefs.v || s.len!==prefs.len || s.tries!==prefs.tries); }
function renderHome(){
  { const on=isOnline();
    document.querySelectorAll('#optWhere .choice').forEach(b=>b.setAttribute('aria-pressed', (b.dataset.v==='on')===!!prefs.on));
    $('l7').hidden=false; $('optLen').className='choices c4';
    $('soloOff').hidden=on; $('soloOn').hidden=!on; $('play').hidden=false; $('optWhereBox').hidden = mode!=='solo'; }
  document.querySelectorAll('#optMode button').forEach(b=>b.setAttribute('aria-pressed', b.dataset.v===mode));
  document.querySelectorAll('#optVar .choice').forEach(b=>b.setAttribute('aria-pressed', b.dataset.v===prefs.v));
  document.querySelectorAll('#optLen .choice').forEach(b=>b.setAttribute('aria-pressed', +b.dataset.v===prefs.len));
  document.querySelectorAll('#optDiff .choice').forEach(b=>b.setAttribute('aria-pressed', +b.dataset.v===prefs.tries));
  [4,5,6,7].forEach(n=>$('n'+n).textContent = fmt(SECRET[prefs.v][n].length)+' palavras');
  $('secSolo').hidden = mode!=='solo'; $('secDaily').hidden = mode!=='daily'; $('secDuel').hidden = mode!=='duel'; $('secComp').hidden = mode!=='comp';
  $('optsLenDiff').hidden = mode==='daily' || (mode==='duel' && D && !D.finished);
  const u = Math.max(1, Math.round(prefs.tries/3));
  $('example').innerHTML = u>1
    ? `Com as opções escolhidas, acertar à ${u}.ª tentativa vale <b>${fmt(points(prefs.len,prefs.tries,u))} pontos</b>; à 1.ª vale ${fmt(points(prefs.len,prefs.tries,1))}.`
    : `Com as opções escolhidas, acertar à 1.ª tentativa vale <b>${fmt(points(prefs.len,prefs.tries,1))} pontos</b>; à última (${prefs.tries}.ª) vale ${fmt(points(prefs.len,prefs.tries,prefs.tries))}.`;
  if(mode==='solo') renderSolo(); else if(mode==='daily') renderDaily(); else if(mode==='comp') renderComp(); else renderDuelHome();
}
function renderSolo(){
  if(isOnline()){ $('warn').hidden=true; return renderOnline(); }
  const st=store.get('az-stats',{played:0,won:0,streak:0,best:0});
  $('homeStats').innerHTML = statsHTML(st);
  { const s=G.solo; $('soloDist').innerHTML=distHTML('az-dist-solo', 10, s&&s.done ? (s.won?s.guesses.length:'X') : null, 6); }
  const s=G.solo; const cont = s && !s.done && !differs();
  $('play').textContent = cont ? 'Continuar jogo' : (RUN.words ? 'Próxima palavra' : 'Jogar');
  $('warn').hidden = !(inProgress() && differs());
  const R=getRec();
  $('record').innerHTML = `<div class="record-top"><div><span>Melhor série</span><br><b>${fmt(R.best)}</b></div>
    <div class="run">Série atual: <b>${fmt(RUN.pts)} pts</b> · ${int(RUN.words)} ${plural(int(RUN.words),'palavra','palavras')}</div></div>
    ${R.top.length ? '<ol class="top">'+R.top.map((x,i)=>`<li><span class="pos">${i+1}.</span><span><b>${fmt(x.pts)}</b> pts · ${int(x.words)} ${plural(int(x.words),'palavra','palavras')}</span><span>${esc(x.date)}</span></li>`).join('')+'</ol>' : '<p class="run">Ainda não há séries terminadas. Acerte palavras seguidas para somar pontos.</p>'}`;
}
function statsHTML(st){ const pct=st.played?Math.round(st.won*100/st.played):0;
  return `<div><b>${int(st.played)}</b><span>Jogos</span></div><div><b>${int(pct)}%</b><span>Vitórias</span></div><div><b>${int(st.streak)}</b><span>Sequência</span></div><div><b>${int(st.best)}</b><span>Melhor</span></div>`; }
function dstatsKey(v){ return 'az-dstats-'+v; }
function getDstats(v){
  let ds=store.get(dstatsKey(v),null);
  if(!isObj(ds)){ const old=store.get('az-dstats',null); ds = (isObj(old) && v===(store.get('az-dstats-owner','pt'))) ? old : {played:0,won:0,streak:0,best:0,pts:0,last:null}; }
  ['played','won','streak','best','pts'].forEach(f=>ds[f]=+ds[f]||0);
  return ds;
}
function shownStreak(ds,k){ return (ds.last===k || ds.last===addDays(k,-1)) ? ds.streak : 0; }
let dLoading=false, dMsg='';
const dErr = e => e && e.status ? (azMsg(e)||'O servidor recusou o pedido. Tente de novo.') : 'Sem ligação à internet. A palavra do dia precisa de internet.';
function renderDaily(){
  const k=todayKey(), v=prefs.v, r=dailyRes(v,k), g=dailyGame(v), dc=dailyInfo(v,k);
  if(me.name && /precisa de um ID/.test(dMsg)) dMsg='';
  const playing = g && !g.done && g.day===k && g.v===v;
  let action;
  if(r){
    action=`<p class="dres">${r.won?`Acertou em <b>${int(r.tries)}/${dailyMax(r)}</b>`:'Não acertou'} · <b>${fmt(r.points)} pts</b></p>${miniGrid(r.grid)}
      <div class="btns"><button class="btn" id="dShare">Partilhar resultado</button><button class="btn ghost" id="dView">Ver tabuleiro</button></div>
      <p class="muted">Nova palavra daqui a <span class="cd">${countdown()}</span>.</p>`;
  } else if(!onlineOn()){
    action=`<p class="muted">Esta versão não está ligada ao servidor, por isso não tem palavra do dia.</p>`;
  } else {
    action=`<button class="play" id="dPlay"${dLoading?' disabled':''}>${dLoading?'A abrir…':playing?'Continuar a palavra do dia':'Jogar a palavra do dia'}</button>
      ${dMsg?`<p class="muted" role="status">${esc(dMsg)}</p>`:''}
      <p class="muted">${me.name?'':'Precisa de um ID: escolha-o no ranking, mais abaixo. '}Precisa de internet. Só tem uma tentativa por dia. Nova palavra daqui a <span class="cd">${countdown()}</span>.</p>`;
  }
  const today = dc ? `Hoje: <b>${dc.len} letras · ${LBL[dc.tries]}</b> (${dc.tries} tentativas) · ${VLBL[v]} · até ${fmt(points(dc.len,dc.tries,1))} pontos.`
                   : `${VLBL[v]} · de 4 a 7 letras.`;
  $('dailyCard').innerHTML=`<div class="dhead"><h3>Palavra do dia #${dayNum(k)}</h3><span class="muted">${fmtDay(k)}</span></div>
    <p class="muted">${today} O tamanho e a dificuldade mudam todos os dias.</p>${action}`;
  if($('dPlay')) $('dPlay').onclick=startDaily;
  if($('dShare')) $('dShare').onclick=()=>shareOrCopy(shareText(r,v,k), siteUrl(), 'Resultado copiado. Cole-o no WhatsApp.');
  if($('dView')) $('dView').onclick=()=>{ const dg=dailyGame(v); if(dg && dg.day===k){ S=dg; show('game'); } else toastHome('O tabuleiro deste dia já não está guardado neste aparelho.'); };
  const ds=getDstats(v);
  $('dailyStats').innerHTML=`<div><b>${int(ds.played)}</b><span>Dias</span></div><div><b>${ds.played?int(Math.round(ds.won*100/ds.played)):0}%</b><span>Vitórias</span></div><div><b>${shownStreak(ds,k)}</b><span>Sequência</span></div><div><b>${fmt(ds.pts)}</b><span>Pontos</span></div>`;
  $('dailyDist').innerHTML=distHTML('az-ddist-'+v, 10, r ? (r.won?r.tries:'X') : null, 6);
  renderRank();
  if(onlineOn() && activeGroup && !rankBusy && rankData===null && !rankMsg) loadRanking();
  if(!dc && !r && onlineOn() && me.name && !dLoading && !dMsg) dailyPeek();
}
/* Lê o tamanho e a dificuldade de hoje (não conta como jogar). */
async function dailyPeek(){
  const v=prefs.v, k=todayKey();
  try{ const st=await rpcMe('daily_play',{p_variant:v}); dailyStore(st); }catch(_){ return; }
  if(screen==='home' && mode==='daily' && prefs.v===v && todayKey()===k) renderDaily();
}
function dailyStore(st){
  if(!isObj(st) || !/^\d{4}-\d{2}-\d{2}$/.test(st.day||'')) return;
  if([4,5,6,7].includes(st.len) && [4,6,10].includes(st.tries)) store.set(dInfoKey(st.variant,st.day), {len:st.len, tries:st.tries});
}
/* Estado do servidor -> jogo no aparelho */
function dailyState(st){
  const res=x=>String(x||'').split('').map(c=>({g:'ok',y:'near',r:'off'}[c]||'off'));
  const guesses=(st.guesses||[]).map((k,i)=>({key:k, word:(st.shown&&st.shown[i])||disp2(st.variant,k), res:res(st.results[i])}));
  return {mode:'daily', srv:true, day:st.day, v:st.variant, len:st.len, tries:st.tries, secret:'', key:'',
          guesses, cur:Array(st.len).fill(''), pos:0, done:false, won:false};
}
async function startDaily(){
  const k=todayKey(), v=prefs.v;
  if(!onlineOn()) return;
  if(!me.name){ dMsg='Para jogar a palavra do dia precisa de um ID. Escolha-o no ranking, mais abaixo.'; renderDaily();
    const c=$('rankCard'); if(c && c.scrollIntoView) c.scrollIntoView({behavior:'smooth', block:'start'}); return; }
  if(dLoading) return;
  const dg=dailyGame(v);
  dLoading=true; dMsg=''; renderDaily();
  try{
    const st=await rpcMe('daily_play',{p_variant:v, p_day:(dg && !dg.done) ? dg.day : null});
    dailyStore(st);
    if(st.done){   // já jogado (noutro aparelho ou numa versão antiga)
      const grid=(st.results||[]).join('|'), used=(st.results||[]).length;
      if(!dailyRes(v,st.day) && grid) store.set(`az-dres-${v}-${st.day}`, {points:int(st.points), tries:used, won:!!st.won, grid, len:st.len, max:st.tries});
      if(st.guesses && st.guesses.length){ const g=dailyState(st); g.done=true; g.won=!!st.won; g.secret=st.word||''; g.key=norm(g.secret); G.daily=g; store.set('az-dcur-'+v, g); }
      dLoading=false; renderDaily(); return;
    }
    S=dailyState(st); lastEnd=null; dLoading=false; save(); show('game');
  }catch(e){ dLoading=false; dMsg=dErr(e); if(screen==='home' && mode==='daily') renderDaily(); }
}
let dSending=false;
async function dailySubmit(g){
  if(dSending) return; dSending=true;
  const me_=S;
  try{
    const r=await rpcMe('daily_guess',{p_variant:S.v,p_day:S.day,p_guess:g,p_n:S.guesses.length});
    if(S!==me_) return;
    const res=String(r.res||'').split('').map(c=>({g:'ok',y:'near',r:'off'}[c]||'off'));
    const word = r.done && r.won ? r.word : (r.shown || disp(g));
    if(r.done){ S.secret=r.word||''; S.key=norm(S.secret); }
    applyGuess(g, res, word, r);
  }catch(e){
    const m=dErr(e); toast(m, 2800); buzz('bad');
    if(e && e.status && /dicion/.test(e.message||'')) shake();
    if(e && e.status && /mudou|Já jogou/.test(e.message||'')){ dSending=false; S=null; show('home'); return startDaily(); }
  }
  finally{ dSending=false; }
}

/* ---------------- Duelo (mesmo telemóvel) ---------------- */
let duelSetup = store.get('az-duelsetup',null);
if(!isObj(duelSetup)) duelSetup={};
if(![2,3,4].includes(duelSetup.n)) duelSetup.n=2;
if(![3,5,10].includes(duelSetup.rounds)) duelSetup.rounds=3;
duelSetup.names = (Array.isArray(duelSetup.names)?duelSetup.names:[]).concat(['','','','']).slice(0,4).map(x=>typeof x==='string'?x:'');
function renderDuelHome(){
  const c=$('duelCard');
  if(D && !D.finished){
    const p=D.players[D.turn];
    c.innerHTML=`<div class="dhead"><h3>Duelo a decorrer</h3><span class="muted">Ronda ${int(D.round)} de ${int(D.rounds)}</span></div>
      <p class="muted">${int(D.len)} letras · ${esc(LBL[D.tries])} · ${esc(VLBL[D.v])}</p>${scoreboard(false)}
      <button class="play" id="duelGo">Continuar (vez de ${esc(p.name)})</button>
      <button class="linkbtn" id="duelStop">Terminar duelo</button><div id="duelConfirm"></div>`;
    $('duelGo').onclick=()=>{ S = (G.duel && D.phase!=='handoff') ? G.duel : null; show('game'); };
    $('duelStop').onclick=()=>{ $('duelConfirm').innerHTML=`<p class="muted">Terminar o duelo agora? O placar atual fica como resultado final.</p><div class="btns"><button class="btn" id="dsYes">Terminar</button><button class="btn ghost" id="dsNo">Continuar a jogar</button></div>`;
      $('dsYes').onclick=()=>{ D.finished=true; D.stopped={round:D.round, turn:D.turn}; D.phase='final'; save(); S=null; show('game'); }; $('dsNo').onclick=()=>{ $('duelConfirm').innerHTML=''; }; };
    return;
  }
  const n=duelSetup.n;
  c.innerHTML=`<h3>Novo duelo</h3>
    <p class="muted">Joguem à vez no mesmo telemóvel. Cada jogador tem a sua palavra em cada ronda, com as opções escolhidas acima. Ganha quem somar mais pontos.</p>
    <div class="opt"><h2>Jogadores</h2><div class="choices c3" id="duelN">${[2,3,4].map(x=>`<button class="choice" data-v="${x}" aria-pressed="${x===n}"><b>${x}</b><span>jogadores</span></button>`).join('')}</div></div>
    <div class="names">${Array.from({length:n},(_,i)=>`<input id="pname${i}" maxlength="16" placeholder="Jogador ${i+1}" value="${esc(duelSetup.names[i]||'')}">`).join('')}</div>
    <div class="opt"><h2>Rondas</h2><div class="choices c3" id="duelR">${[3,5,10].map(x=>`<button class="choice" data-v="${x}" aria-pressed="${x===duelSetup.rounds}"><b>${x}</b><span>${x*n} palavras no total</span></button>`).join('')}</div></div>
    <button class="play" id="duelStart">Começar duelo</button>
    ${D && D.finished ? `<div class="opt"><h2>Último duelo</h2>${scoreboard(true)}</div>`:''}`;
  const keepNames=()=>{ for(let i=0;i<duelSetup.n;i++){ const el=$('pname'+i); if(el) duelSetup.names[i]=el.value.trim(); } store.set('az-duelsetup',duelSetup); };
  c.querySelectorAll('#duelN .choice').forEach(b=>b.onclick=()=>{ keepNames(); duelSetup.n=+b.dataset.v; store.set('az-duelsetup',duelSetup); renderDuelHome(); });
  c.querySelectorAll('#duelR .choice').forEach(b=>b.onclick=()=>{ keepNames(); duelSetup.rounds=+b.dataset.v; store.set('az-duelsetup',duelSetup); renderDuelHome(); });
  $('duelStart').onclick=()=>{ keepNames(); startDuel(); };
}
function startDuel(){
  const names=Array.from({length:duelSetup.n},(_,i)=>duelSetup.names[i]||`Jogador ${i+1}`);
  D={players:names.map(name=>({name,pts:0,wins:0,log:[]})), rounds:duelSetup.rounds, round:1, turn:0, v:prefs.v, len:prefs.len, tries:prefs.tries, phase:'handoff', finished:false, used:[]};
  G.duel=null; store.set(GKEY.duel,null); S=null; save(); show('game');
}
function scoreboard(final){
  const order=D.players.map((p,i)=>({...p,i})).sort((a,b)=>b.pts-a.pts);
  const top=order[0].pts, winners=order.filter(p=>p.pts===top);
  return `<ol class="board-list">`+order.map((p,idx)=>`<li class="${final&&p.pts===top?'win':''}"><span class="pos">${idx+1}.</span><span class="nm">${esc(p.name)}${final&&p.pts===top?` <span class="newrec">${winners.length>1?'Empate':'Vencedor'}</span>`:''}</span><span class="pl">${int(p.wins)} ${plural(int(p.wins),'certa','certas')}</span><b>${fmt(p.pts)}</b></li>`).join('')+`</ol>`;
}
function duelWord(){
  const list=SECRET[D.v][D.len]; let w;
  for(let i=0;i<50;i++){ w=list[Math.floor(Math.random()*list.length)]; if(!D.used.includes(w)) break; }
  D.used.push(w); return w;
}
function duelBegin(){
  try{ document.activeElement && document.activeElement.blur(); }catch(e){}
  const secret=duelWord();
  S={mode:'duel', v:D.v, len:D.len, tries:D.tries, secret, key:norm(secret), guesses:[], cur:Array(D.len).fill(''), pos:0, done:false, won:false};
  D.phase='playing'; lastEnd=null; save(); render();
}
function duelNext(){
  D.turn++;
  if(D.turn>=D.players.length){ D.turn=0; D.round++; }
  if(D.round>D.rounds){ D.finished=true; D.phase='final'; }
  else D.phase='handoff';
  S=null; G.duel=null; store.set(GKEY.duel,null); save(); render();
}
function renderHandoff(){
  const h=$('handoff');
  if(D.phase==='final'){
    const order=D.players.slice().sort((a,b)=>b.pts-a.pts); const tie=order.length>1&&order[0].pts===order[1].pts;
    const none=D.players.every(p=>!p.log || !p.log.length);
    const title = none ? 'Duelo cancelado' : tie ? 'Empate!' : `${esc(order[0].name)} ganhou!`;
    const sub = D.stopped ? `Terminado na ronda ${int(D.stopped.round)} de ${int(D.rounds)}` : `${int(D.rounds)} ${plural(int(D.rounds),'ronda','rondas')}`;
    h.innerHTML=`<h2>${title}</h2>
      <p class="muted">${sub} · ${int(D.len)} letras · ${esc(LBL[D.tries])}</p>${scoreboard(true)}
      <div class="btns"><button class="btn" id="rematch">Revanche</button><button class="btn ghost" id="duelHome">Voltar ao início</button></div>`;
    $('rematch').onclick=()=>{ duelSetup.n=D.players.length; duelSetup.names=D.players.map(p=>p.name).concat(['','','','']).slice(0,4); duelSetup.rounds=D.rounds; store.set('az-duelsetup',duelSetup); prefs.v=D.v; prefs.len=D.len; prefs.tries=D.tries; store.set('az-prefs2',prefs); startDuel(); };
    $('duelHome').onclick=()=>show('home');
    return;
  }
  const p=D.players[D.turn];
  h.innerHTML=`<span class="lbl">Ronda ${int(D.round)} de ${int(D.rounds)}</span>
    <h2>Vez de ${esc(p.name)}</h2>
    <p class="muted">Passe o telemóvel a ${esc(p.name)}. A palavra só aparece depois de carregar em Começar.</p>
    ${scoreboard(false)}
    <button class="play" id="turnGo">Começar</button>`;
  $('turnGo').onclick=duelBegin;
}

/* ---------------- v17: Competição (até 10 jogadores, cada um no seu aparelho) ----------------
   Tudo passa pelo servidor: as palavras são sorteadas lá e cada tentativa é avaliada lá,
   por isso o cliente nunca conhece a palavra antes de a acabar. */
const C_WORDS=[5,10,20], C_DAYS={1:'1 dia',7:'1 semana',30:'1 mês'}, C_STATUS={lobby:'Sala de espera',live:'A decorrer',done:'Terminada',cancelled:'Cancelada'};
let compSetup=store.get('az-csetup',null); if(!isObj(compSetup)) compSetup={}; if(!C_WORDS.includes(compSetup.words)) compSetup.words=10; if(!C_DAYS[compSetup.days]) compSetup.days=7;
let compCur=store.get('az-ccur',null); if(typeof compCur!=='string' || !/^[A-Z0-9]{6}$/.test(compCur)) compCur=null;
let compList=null, compState=null, compMsg='', compBusy=false, compForm='', compInvite=null, compSkew=0;
const compErr = e => e && e.status ? (azMsg(e)||'O servidor recusou o pedido. Tente de novo.') : 'Sem ligação à internet. A competição precisa de internet.';
function setCompCur(c){ compCur=c; compState=null; compMsg=''; compForm=''; store.set('az-ccur',c); }
function compCfg(c){ return `${int(c.nwords)} palavras · ${esc(C_DAYS[c.days]||'')} · ${esc(VLBL[c.variant]||'')}`; }
function compLeft(iso){
  const ms=Date.parse(iso)-(Date.now()+compSkew); if(!(ms>0)) return 'a terminar';
  const m=Math.floor(ms/60000), d=Math.floor(m/1440), h=Math.floor(m%1440/60), mi=m%60;
  return d ? `${d} ${plural(d,'dia','dias')} e ${h} h` : h ? `${h} h ${String(mi).padStart(2,'0')} min` : `${Math.max(1,mi)} min`;
}
function compWhen(iso){ try{ return new Date(iso).toLocaleString('pt-PT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}); }catch(e){ return ''; } }
async function loadCompList(){
  if(!onlineOn() || !me.name) return;
  compBusy=true; compMsg='';
  try{ const r=await rpcMe('comp_list',{}); compList=Array.isArray(r)?r:[]; }
  catch(e){ compList=compList||[]; compMsg=compErr(e); }
  compBusy=false; if(mode==='comp' && screen==='home') renderComp();
}
async function loadComp(quiet){
  if(!compCur) return;
  if(!quiet){ compBusy=true; renderComp(); }
  try{
    const r=await rpcMe('comp_state',{p_code:compCur});
    if(!r){ setCompCur(null); compList=null; toastHome('Já não está nessa competição.'); }
    else { compState=r; compMsg=''; if(r.now) compSkew=Date.parse(r.now)-Date.now(); }
  }catch(e){ if(!quiet) compMsg=compErr(e); }
  compBusy=false; if(mode==='comp' && screen==='home') renderComp();
}
function renderComp(){
  const c=$('compCard'); if(!c) return;
  $('optsLenDiff').hidden = true;   // tamanho e dificuldade são sorteados por palavra
  if(!onlineOn()){ c.innerHTML='<p class="muted">A competição precisa do ranking online, que não está ligado nesta versão do jogo.</p>'; return; }
  if(!me.name || (auth && auth.step==='code')){
    const rc=$('rankCard'); if(rc) rc.innerHTML='';   // evita formulários com o mesmo id noutro separador
    c.innerHTML=`<h3>Competição</h3><p class="muted">Para criar ou entrar numa competição precisa de um ID. É o nome que os outros jogadores vão ver.</p>${compInvite?`<div class="invite"><b>Convite para uma competição</b><p class="muted">Escolha primeiro o seu ID. Depois entra na competição ${esc(compInvite)}.</p></div>`:''}<div id="compAuth"></div>`;
    renderAuth($('compAuth')); return;
  }
  if(compCur) return renderCompDetail(c);
  if(compList===null && !compBusy){ loadCompList(); }
  const items=(compList||[]).map(x=>{
    let sub='';
    if(x.status==='lobby') sub=`${int(x.players)}/10 jogadores · ${x.is_owner?'inicie quando todos entrarem':'à espera de '+esc(x.owner||'quem criou')}`;
    else if(x.status==='live') sub=x.left?'Desistiu':`${int(x.done)}/${int(x.nwords)} palavras · ${fmt(x.points)} pts · termina em ${compLeft(x.ends_at)}`;
    else if(x.status==='done') sub=`${fmt(x.points)} pts · ${int(x.players)} jogadores`;
    else sub='Não chegou a começar';
    return `<li><button data-comp="${esc(x.code)}"><span class="crow"><b>${esc(x.code)}</b><span class="ctag ${esc(x.status)}">${esc(C_STATUS[x.status]||'')}</span></span><span class="muted">${compCfg(x)}</span><span>${sub}</span></button></li>`;
  }).join('');
  const form = compForm==='new' ? `<div class="invite"><b>Nova competição</b>
      <div class="opt"><h2>Palavras</h2><div class="choices c3" id="cWords">${C_WORDS.map(n=>`<button class="choice" data-v="${n}" aria-pressed="${n===compSetup.words}"><b>${n}</b><span>palavras</span></button>`).join('')}</div></div>
      <div class="opt"><h2>Prazo</h2><div class="choices c3" id="cDays">${[1,7,30].map(n=>`<button class="choice" data-v="${n}" aria-pressed="${n===compSetup.days}"><b>${C_DAYS[n]}</b><span>a partir do início</span></button>`).join('')}</div></div>
      <p class="muted">Português de ${esc(VLBL[prefs.v])} (escolhido nas Configurações). Todos jogam as mesmas palavras pela mesma ordem; cada palavra tem o seu tamanho (4 a 6 letras) e a sua dificuldade, sorteados ao iniciar.</p>
      <div class="btns"><button class="btn" id="cCreate">Criar competição</button><button class="btn ghost" id="cNo">Cancelar</button></div></div>`
    : compForm==='join' ? `<div class="field"><input id="cCode" maxlength="12" placeholder="Código de 6 letras" autocapitalize="characters" style="text-transform:uppercase;letter-spacing:.15em" aria-label="Código da competição"><button class="btn" id="cJoin">Entrar</button></div>` : '';
  c.innerHTML=`<div class="dhead"><h3>Competição</h3><span class="muted">${me.acct?'Ligado':'A jogar'} como <b>${esc(me.name)}</b></span></div>
    ${compInvite?`<div class="invite"><b>Convite para uma competição</b><p class="muted">Recebeu um convite para a competição <b>${esc(compInvite)}</b>.</p><div class="btns"><button class="btn" id="cInvJoin">Entrar na competição</button><button class="btn ghost" id="cInvNo">Ignorar</button></div></div>`:''}
    <p class="muted">Até 10 amigos, cada um no seu telemóvel, jogam as mesmas palavras dentro de um prazo. Quem cria inicia a competição; depois disso ninguém mais entra.</p>
    ${compBusy && compList===null?'<p class="muted">A carregar…</p>':''}
    ${items?`<ul class="clist">${items}</ul>`:(compList?'<p class="muted">Ainda não está em nenhuma competição.</p>':'')}
    ${(compList||[]).some(x=>x.status==='done'||x.status==='cancelled')?'<p class="muted">No histórico ficam só as suas 5 últimas competições terminadas.</p>':''}
    ${compMsg?`<p class="muted" role="alert">${esc(compMsg)}</p>`:''}
    <div class="gactions"><button class="btn sm" id="cNew">Criar competição</button><button class="btn sm ghost" id="cJoinBtn">Entrar com código</button>${compList?'<button class="linkbtn" id="cRefresh">Atualizar</button>':''}</div>
    ${form}<p class="muted" id="cErr" role="alert" hidden></p>`;
  const err=m=>{ const e=$('cErr'); if(e){ e.textContent=m; e.hidden=false; } };
  c.querySelectorAll('[data-comp]').forEach(b=>b.onclick=()=>{ setCompCur(b.dataset.comp); renderComp(); loadComp(); window.scrollTo(0,0); });
  $('cNew').onclick=()=>{ compForm=compForm==='new'?'':'new'; renderComp(); };
  $('cJoinBtn').onclick=()=>{ compForm=compForm==='join'?'':'join'; renderComp(); setTimeout(()=>$('cCode')&&$('cCode').focus(),20); };
  if($('cRefresh')) $('cRefresh').onclick=()=>{ compList=null; renderComp(); };
  if($('cNo')) $('cNo').onclick=()=>{ compForm=''; renderComp(); };
  c.querySelectorAll('#cWords .choice').forEach(b=>b.onclick=()=>{ compSetup.words=+b.dataset.v; store.set('az-csetup',compSetup); renderComp(); });
  c.querySelectorAll('#cDays .choice').forEach(b=>b.onclick=()=>{ compSetup.days=+b.dataset.v; store.set('az-csetup',compSetup); renderComp(); });
  const busy=on=>c.querySelectorAll('button').forEach(b=>b.disabled=on);
  if($('cCreate')) $('cCreate').onclick=async()=>{ busy(true);
    try{ const code=await rpcMe('comp_create',{p_variant:prefs.v,p_words:compSetup.words,p_days:compSetup.days});
      compList=null; setCompCur(code); renderComp(); loadComp(); }
    catch(e){ busy(false); err(compErr(e)); } };
  const join=async raw=>{ const code=String(raw||'').toUpperCase().replace(/[^A-Z0-9]/g,''); if(code.length!==6) return err('O código tem 6 letras ou números.');
    busy(true);
    try{ const st=await rpcMe('comp_join',{p_code:code}); if(!st){ busy(false); compInvite=null; return err('Não existe nenhuma competição com esse código.'); }
      compInvite=null; compList=null; setCompCur(code); compState=st; renderComp(); toastHome('Entrou na competição '+code); }
    catch(e){ busy(false); compInvite=null; err(compErr(e)); } };
  if($('cJoin')){ $('cJoin').onclick=()=>join($('cCode').value); $('cCode').setAttribute('enterkeyhint','go'); $('cCode').addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); join($('cCode').value); } }); }
  if($('cInvJoin')) $('cInvJoin').onclick=()=>join(compInvite);
  if($('cInvNo')) $('cInvNo').onclick=()=>{ compInvite=null; renderComp(); };
}
function compTable(st){
  const done=st.status==='done';
  const rows=st.players.map((p,i)=>`<tr class="${p.me?'me':''}"><td>${st.status==='lobby'?'':i+1}</td><td>${esc(p.name)}${p.owner?'<span class="tag">criou</span>':''}${p.left?'<span class="tag">desistiu</span>':''}</td><td>${int(p.done)}/${int(st.nwords)}${done?` · ${int(p.wins)} ${plural(int(p.wins),'certa','certas')}`:''}</td><td class="n">${fmt(p.points)}</td></tr>`).join('');
  return `<div class="tablewrap"><table class="rank"><thead><tr><th>#</th><th>Jogador</th><th>Palavras</th><th class="n">Pontos</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function renderCompDetail(c){
  const st=compState && compState.code===compCur ? compState : null;
  const head=`<button class="linkbtn" id="cBack">← As minhas competições</button>`;
  if(!st && !compBusy && !compMsg){ compBusy=true; setTimeout(()=>loadComp(),0); }
  if(!st){ c.innerHTML=head+`<h3>Competição ${esc(compCur)}</h3><p class="muted">${compBusy?'A carregar…':esc(compMsg||'')}</p>${compMsg?'<button class="btn sm" id="cRetry">Tentar de novo</button>':''}`;
    $('cBack').onclick=()=>{ setCompCur(null); compList=null; renderComp(); }; if($('cRetry')) $('cRetry').onclick=()=>loadComp(); return; }
  const mine=st.mine||{log:[]}; const myDone=(mine.log||[]).length; const n=st.players.length;
  let body='';
  if(st.status==='lobby'){
    body=`<p class="muted">Sala de espera · <b>${n}/10</b> ${plural(n,'jogador','jogadores')}</p>
      <ul class="cplayers">${st.players.map(p=>`<li class="${p.me?'me':''}">${esc(p.name)}${p.owner?' · criou':''}</li>`).join('')}</ul>
      <div class="codebox"><div><span class="lbl">Código da competição</span><div class="code">${esc(st.code)}</div></div><div class="btns"><button class="btn sm" id="cInvite">Convidar amigos</button><button class="btn sm ghost" id="cCopy">Copiar código</button></div></div>
      ${st.is_owner?`<button class="play" id="cStart"${n<2?' disabled':''}>Iniciar competição</button><p class="muted">${n<2?'Precisa de pelo menos mais um jogador para começar. ':''}Quando iniciar, a entrada fecha e o prazo de ${esc(C_DAYS[st.days])} começa a contar.</p>`
        :`<p class="muted">À espera de que ${esc(st.owner||'quem criou')} inicie a competição. Quando começar, ninguém mais pode entrar.</p>`}
      <p class="muted">Se não for iniciada até ${esc(compWhen(st.expires_at))}, a competição é cancelada.</p>
      <div class="gactions"><button class="linkbtn" id="cReload">Atualizar</button><button class="linkbtn" id="cLeave">${st.is_owner?'Cancelar competição':'Sair da competição'}</button></div>`;
  } else if(st.status==='live'){
    const left=mine.left;
    const play = left ? '<p class="muted">Desistiu desta competição. Os pontos que fez continuam na classificação.</p>'
      : myDone>=st.nwords ? `<p class="dres">Jogou as ${int(st.nwords)} palavras · <b>${fmt(st.players.find(p=>p.me)?.points)} pts</b></p><p class="muted">A classificação final aparece quando todos acabarem ou o prazo terminar.</p>`
      : `<button class="play" id="cPlay">${myDone?`Jogar a palavra ${myDone+1} de ${int(st.nwords)}`:'Começar a jogar'}</button><p class="muted">Cada palavra conta a partir do momento em que a abre. Uma palavra a meio quando o prazo acabar vale 0.</p>`;
    body=`<p class="muted">Termina em <b>${compLeft(st.ends_at)}</b> (${esc(compWhen(st.ends_at))})</p>${play}${compTable(st)}
      <div class="gactions"><button class="linkbtn" id="cReload">Atualizar</button>${left?'':'<button class="linkbtn" id="cLeave">Desistir</button>'}</div>`;
  } else if(st.status==='done'){
    const top=st.players[0]; const tie=st.players[1] && st.players[1].points===top.points && st.players[1].wins===top.wins && st.players[1].tries===top.tries && st.players[1].secs===top.secs;
    const log=mine.log||[]; const byIdx={}; log.forEach(x=>byIdx[x.idx]=x);
    body=`<h2>${top?(tie?'Empate!':`${esc(top.name)} ganhou!`):'Terminada'}</h2>
      <p class="muted">Terminou a ${esc(compWhen(st.closed_at||st.ends_at))}.</p>${compTable(st)}
      ${Array.isArray(st.words)?`<div class="opt"><h2>As palavras</h2><div class="cwords">${st.words.map((w,i)=>`<span class="${byIdx[i]?(byIdx[i].won?'ok':'off'):''}" title="${int(w&&w.len)} letras · ${esc(LBL[w&&w.tries]||'')} · ${byIdx[i]?(byIdx[i].won?'acertou':'falhou'):'não jogou'}">${esc(w&&w.word)}</span>`).join('')}</div></div>`:''}
      <p class="muted">Desempate: palavras certas, depois menos tentativas e depois menos tempo de jogo.</p>
      <div class="btns"><button class="btn" id="cShare">Partilhar resultado</button><button class="btn ghost" id="cLeave">Tirar da lista</button></div>`;
  } else {
    body=`<p class="muted">Esta competição foi cancelada antes de começar.</p><div class="btns"><button class="btn ghost" id="cLeave">Tirar da lista</button></div>`;
  }
  c.innerHTML=`${head}<div class="dhead"><h3>Competição ${esc(st.code)}</h3><span class="ctag ${esc(st.status)}">${esc(C_STATUS[st.status]||'')}</span></div>
    <p class="muted">${compCfg(st)}</p>${body}<div id="cConfirm"></div>${compMsg?`<p class="muted" role="alert">${esc(compMsg)}</p>`:''}`;
  $('cBack').onclick=()=>{ setCompCur(null); compList=null; renderComp(); };
  if($('cReload')) $('cReload').onclick=()=>loadComp();
  if($('cCopy')) $('cCopy').onclick=()=>copyText(st.code,'Código copiado');
  if($('cInvite')) $('cInvite').onclick=()=>{ const u=siteUrl(); shareOrCopy(`Entra na minha competição no Azulejo das Palavras: ${st.nwords} palavras em ${C_DAYS[st.days]}. Código: ${st.code}`, u?u+'?c='+encodeURIComponent(st.code):'', 'Convite copiado. Cole-o no WhatsApp.'); };
  if($('cStart')) $('cStart').onclick=async()=>{ $('cStart').disabled=true;
    try{ compState=await rpcMe('comp_start',{p_code:st.code}); compList=null; renderComp(); toastHome('A competição começou!'); }
    catch(e){ compMsg=compErr(e); loadComp(true); } };
  if($('cPlay')) $('cPlay').onclick=()=>compPlayNext();
  if($('cShare')) $('cShare').onclick=()=>{ const me_=st.players.findIndex(p=>p.me); const p=st.players[me_];
    shareOrCopy(`Azulejo das Palavras · Competição ${st.code} (${st.nwords} palavras, ${C_DAYS[st.days]})\n`+st.players.slice(0,3).map((x,i)=>`${['🥇','🥈','🥉'][i]} ${x.name} ${x.points} pts`).join('\n')+(me_>2&&p?`\n${me_+1}.º ${p.name} ${p.points} pts`:''), siteUrl(), 'Resultado copiado. Cole-o no WhatsApp.'); };
  if($('cLeave')) $('cLeave').onclick=()=>{
    const txt = st.status==='lobby' ? (st.is_owner?'Cancelar a competição? Os outros jogadores deixam de poder jogar.':'Sair da sala de espera? Pode voltar a entrar com o código enquanto não começar.')
      : st.status==='live' ? 'Desistir? Fica na classificação com os pontos que já fez, mas não pode jogar mais palavras.' : 'Tirar esta competição da sua lista?';
    const okL = st.status==='lobby' ? (st.is_owner?'Cancelar competição':'Sair') : st.status==='live' ? 'Desistir' : 'Tirar da lista';
    $('cConfirm').innerHTML=`<p class="muted">${txt}</p><div class="btns"><button class="btn" id="cLYes">${okL}</button><button class="btn ghost" id="cLNo">Voltar</button></div>`;
    $('cLNo').onclick=()=>{ $('cConfirm').innerHTML=''; };
    $('cLYes').onclick=async()=>{ try{ await rpcMe('comp_leave',{p_code:st.code}); compList=null;
        if(st.status==='live'){ loadComp(); } else { setCompCur(null); renderComp(); } }
      catch(e){ compMsg=compErr(e); renderComp(); } };
  };
}
async function compPlayNext(){
  try{
    const r=await rpcMe('comp_play',{p_code:compCur});
    if(!r || r.finished){ loadComp(); return; }
    const guesses=(r.guesses||[]).map((k,i)=>({key:k, word:disp2(r.variant,k), res:String(r.results[i]||'').split('').map(c=>({g:'ok',y:'near',r:'off'}[c]||'off'))}));
    const pts=int(r.points);
    S={mode:'comp', code:compCur, v:r.variant, len:r.len, tries:r.tries, idx:r.idx, nwords:r.nwords, ends_at:r.ends_at, pts, secret:'', key:'', guesses, cur:Array(r.len).fill(''), pos:0, done:false, won:false};
    if(r.now) compSkew=Date.parse(r.now)-Date.now();
    lastEnd=null; show('game');
  }catch(e){ compMsg=compErr(e); if(screen==='game'){ toast(compMsg,2600); } else { loadComp(true); } }
}
const disp2 = (v,k) => W.disp[v][k] || W.disp.common[k] || k;
let compSending=false;
async function compSubmit(g){
  if(compSending) return; compSending=true;
  const me_=S;
  try{
    const r=await rpcMe('comp_guess',{p_code:S.code, p_guess:g, p_n:S.guesses.length});
    if(S!==me_) return;
    const res=String(r.res||'').split('').map(c=>({g:'ok',y:'near',r:'off'}[c]||'off'));
    const word = r.done && r.won ? r.word : disp(g);
    if(r.done){ S.secret=r.word||''; S.key=norm(S.secret); S.last=!!r.last; S.compStatus=r.status; }
    applyGuess(g, res, word, r);
  }catch(e){ toast(compErr(e), 2800); buzz('bad'); if(e && e.status && /mudou/.test(e.message||'')){ compSending=false; return compPlayNext(); } }
  finally{ compSending=false; }
}

/* ---------------- v18: Sozinho online (conta para o ranking global), ranking e amigos ----------------
   A palavra é sorteada e avaliada no servidor, como na Competição. Cada combinação de língua,
   letras e dificuldade tem a sua série. Só contas com password e sessão iniciada. */
const PER_LBL={week:'Semana',month:'Mês',all:'Sempre'};
let onInfo=null, onInfoKey='', onBusy=false, onMsg='';
let lbOpt=store.get('az-lbopt',null); if(!isObj(lbOpt)) lbOpt={};
if(!['points','words'].includes(lbOpt.metric)) lbOpt.metric='points';
if(!PER_LBL[lbOpt.period]) lbOpt.period='week';
if(!['all','friends'].includes(lbOpt.scope)) lbOpt.scope='all';
lbOpt.world = lbOpt.world===true;
if(![4,5,6,7].includes(lbOpt.len)) lbOpt.len=5;
if(![4,6,10].includes(lbOpt.tries)) lbOpt.tries=6;
let lbTab='rank', lbData=null, lbMsg='', lbBusy=false, frData=null, frMsg='', frBusy=false, frForm=false;
const isOnline = () => mode==='solo' && prefs.on===true;
const onKey = () => `${prefs.v}-${prefs.len}-${prefs.tries}`;
const onErr = e => e && e.status ? (azMsg(e)||'O servidor recusou o pedido. Tente de novo.') : 'Sem ligação à internet. O Sozinho online precisa de internet.';
const rpcAcct = (fn, body) => rpcMe(fn, body);   // só é chamado com me.acct (token da sessão)
async function loadOnInfo(){
  if(!onlineOn() || !me.acct) return;
  const k=onKey(); onBusy=true; onMsg='';
  try{ onInfo=await rpcAcct('run_info',{p_variant:prefs.v,p_len:prefs.len,p_tries:prefs.tries}); onInfoKey=k; }
  catch(e){ onInfo=null; onMsg=onErr(e); }
  onBusy=false; if(isOnline() && screen==='home') renderOnline();
}
function renderOnline(){
  const c=$('onlineCard'); if(!c) return;
  ['rankCard','compCard'].forEach(id=>{ const x=$(id); if(x) x.innerHTML=''; });   // evita formulários com o mesmo id
  const cfg=`${prefs.len} letras · ${LBL[prefs.tries]} · ${VLBL[prefs.v]}`;
  $('play').hidden = !(onlineOn() && me.acct && !(auth && auth.step==='code'));
  if(!onlineOn()){ c.innerHTML='<p class="muted">O Sozinho online precisa do ranking online, que não está ligado nesta versão do jogo. Pode jogar no aparelho.</p>'; return; }
  if(auth && auth.step==='code'){ renderAuth(c); return; }
  if(!me.acct){
    if(me.name){   // tem ID sem password: proteger
      c.innerHTML=`<h3>Sozinho online</h3><p class="muted">Conta para o ranking global, com amigos. Só entram IDs com password. O seu ID <b>${esc(me.name)}</b> ainda não tem password.</p>
        <div class="btns"><button class="btn sm" id="aProtect">Criar password</button></div>`;
      $('aProtect').onclick=()=>gForm('protect'); return;
    }
    c.innerHTML=`<h3>Sozinho online</h3><p class="muted">Conta para o ranking global, com amigos. Só entram IDs com password: entre na sua conta ou crie uma.</p><div id="onAuth"></div>`;
    renderAuth($('onAuth')); const sk=$('authSkip'); if(sk) sk.remove(); return;
  }
  if(onInfoKey!==onKey() && !onBusy){ onInfo=null; loadOnInfo(); }
  const b=onInfo&&onInfo.best||{points:0,words:0}, cur=onInfo&&onInfo.cur;
  $('play').textContent = cur && (cur.words||cur.midword) ? 'Continuar série online' : 'Jogar online';
  c.innerHTML=`<div class="rank-head"><span class="muted">Ligado como <b>${esc(me.name)}</b> · ${esc(cfg)}</span></div>
    ${onBusy && !onInfo ? '<p class="muted">A carregar…</p>' : onMsg ? `<p class="muted">${esc(onMsg)}</p>` : `
    <div class="onrec"><div><span>Melhor série</span><b>${fmt(b.points)}</b><small class="muted">pontos</small></div><div><span>Mais palavras seguidas</span><b>${fmt(b.words)}</b><small class="muted">sem errar</small></div></div>
    <p class="muted">${cur ? `Série atual: <b>${fmt(cur.points)} pts</b> · ${int(cur.words)} ${plural(int(cur.words),'palavra','palavras')}.` : 'Ainda não há série a decorrer nesta combinação.'} Cada combinação de letras e dificuldade tem a sua série e o seu ranking.</p>`}
    <div class="btns"><button class="btn sm" id="onRank">Ver ranking</button><button class="btn sm ghost" id="onFriends">Amigos</button></div>
    <div class="gactions"><button class="linkbtn" id="aOut">Terminar sessão</button><button class="linkbtn" id="gDel">Apagar os meus dados do ranking</button></div>`;
  $('onRank').onclick=()=>openLb('rank', true);
  $('onFriends').onclick=()=>openLb('friends');
  $('aOut').onclick=()=>gForm('logout'); $('gDel').onclick=()=>gForm('delete');
}
async function onlinePlay(){
  try{
    const r=await rpcAcct('run_play',{p_variant:prefs.v,p_len:prefs.len,p_tries:prefs.tries});
    S=onlineState(r); lastEnd=null; show('game');
  }catch(e){ const m=onErr(e); if(screen==='game') toast(m,2800); else { onMsg=m; renderOnline(); toastHome(m); } }
}
function onlineState(r){
  const guesses=(r.guesses||[]).map((k,i)=>({key:k, word:(r.shown&&r.shown[i])||disp2(r.variant,k), res:String(r.results[i]||'').split('').map(c=>({g:'ok',y:'near',r:'off'}[c]||'off'))}));
  return {mode:'online', run:r.run, v:r.variant, len:r.len, tries:r.tries, idx:r.idx, runPts:int(r.points), runWords:int(r.words),
          best:isObj(r.best)?r.best:{points:0,words:0}, secret:'', key:'', guesses, cur:Array(r.len).fill(''), pos:0, done:false, won:false};
}
let onSending=false;
async function onlineSubmit(g){
  if(onSending) return; onSending=true;
  const me_=S;
  try{
    const r=await rpcAcct('run_guess',{p_variant:S.v,p_len:S.len,p_tries:S.tries,p_guess:g,p_n:S.guesses.length});
    if(S!==me_) return;
    const res=String(r.res||'').split('').map(c=>({g:'ok',y:'near',r:'off'}[c]||'off'));
    const word = r.done && r.won ? r.word : (r.shown || disp(g));
    const prevBest=isObj(r.prev)?r.prev:{points:0,words:0};   // recorde das outras séries
    if(r.done){ S.secret=r.word||''; S.key=norm(S.secret); }
    S.runPts=int(r.run_points); S.runWords=int(r.run_words); S.ended=!!r.ended; if(isObj(r.best)) S.best=r.best;
    S.newRecord = S.ended && S.runPts>0 && S.runPts>int(prevBest.points);
    S.newWords = S.ended && S.runWords>0 && S.runWords>int(prevBest.words);
    onInfoKey='';   // o resumo do início tem de ser lido outra vez
    applyGuess(g, res, word, r);
  }catch(e){
    const m=onErr(e); toast(m, 2800); buzz('bad');
    if(e && e.status && /dicion/.test(e.message||'')) shake();
    if(e && e.status && /mudou/.test(e.message||'')){ onSending=false; return onlinePlay(); }
  }
  finally{ onSending=false; }
}
/* Ranking e amigos (janela) */
function openLb(tab, fromGame){
  lbTab=tab||'rank';
  if(fromGame || lbTab==='rank'){ lbOpt.len = S && S.mode==='online' ? S.len : prefs.len; lbOpt.tries = S && S.mode==='online' ? S.tries : prefs.tries; store.set('az-lbopt',lbOpt); }
  lbData=null; frData=null; frForm=false; renderLb(); openModal('lbm','lbClose');
  if(lbTab==='rank') loadLb(); else loadFriends();
}
async function loadLb(){
  if(!me.acct) return renderLb();
  lbBusy=true; lbMsg=''; renderLb();
  try{ lbData=await rpcAcct('leaderboard',{p_metric:lbOpt.metric,p_period:lbOpt.period,p_scope:lbOpt.scope,p_variant:lbOpt.world?null:prefs.v,p_len:lbOpt.len,p_tries:lbOpt.tries}); }
  catch(e){ lbData=null; lbMsg=onErr(e); }
  lbBusy=false; renderLb();
}
async function loadFriends(){
  if(!me.acct) return renderLb();
  frBusy=true; frMsg=''; renderLb();
  try{ frData=await rpcAcct('friend_list',{}); }catch(e){ frData=null; frMsg=onErr(e); }
  frBusy=false; renderLb();
}
function chipRow(key, opts, cur){ return `<div class="chips" role="group">`+opts.map(([v,l])=>`<button class="chip" data-k="${key}" data-v="${v}" aria-pressed="${String(cur)===String(v)}">${l}</button>`).join('')+'</div>'; }
function renderLb(){
  const body=$('lbBody'); if(!body) return;
  $('lbTabs').querySelectorAll('.chip').forEach(b=>b.setAttribute('aria-pressed', b.dataset.t===lbTab));
  $('lbT').textContent = lbTab==='rank' ? 'Ranking' : 'Amigos';
  if(!me.acct){ body.innerHTML='<p class="muted">O ranking e os amigos são só para IDs com password. Entre na sua conta no Sozinho online.</p>'; return; }
  if(lbTab==='friends') return renderFriends(body);
  const metric=lbOpt.metric==='points';
  let table;
  if(lbBusy && !lbData) table='<p class="muted">A carregar…</p>';
  else if(lbMsg) table=`<p class="muted">${esc(lbMsg)}</p>`;
  else if(!lbData || !Array.isArray(lbData.rows) || !lbData.rows.length) table=`<p class="muted">${lbOpt.scope==='friends'?'Nenhum amigo (nem você) tem séries nesta combinação e período.':'Ainda ninguém tem séries nesta combinação e período.'}</p>`;
  else table=`<div class="tablewrap"><table class="rank"><thead><tr><th>#</th><th>Jogador</th><th class="n">${metric?'Pontos':'Palavras'}</th><th class="n">${metric?'Palavras':'Pontos'}</th></tr></thead><tbody>`+
    lbData.rows.map(r=>`<tr class="${r.me?'me':''}"><td>${int(r.pos)}</td><td>${esc(r.name)}</td><td class="n">${fmt(metric?r.points:r.words)}</td><td class="n" style="font-weight:500">${fmt(metric?r.words:r.points)}</td></tr>`).join('')+'</tbody></table></div>';
  const mine = lbData && lbData.me ? `<div class="lbme"><span>A sua posição: ${int(lbData.me.pos)}.º de ${int(lbData.total)}</span><span>${fmt(metric?lbData.me.points:lbData.me.words)} ${metric?'pts':plural(int(lbData.me.words),'palavra','palavras')}</span></div>`
             : (lbData && !lbBusy && !lbMsg ? '<p class="muted">Ainda não tem séries nesta combinação e período.</p>' : '');
  body.innerHTML=`<div class="lbf">
      ${chipRow('metric',[['points','Maior pontuação'],['words','Palavras seguidas']],lbOpt.metric)}
      ${chipRow('period',[['week','Semana'],['month','Mês'],['all','Sempre']],lbOpt.period)}
      ${chipRow('scope',[['all','Todos'],['friends','Amigos']],lbOpt.scope)}
      ${chipRow('world',[['false',VLBL[prefs.v]],['true','Mundial']],lbOpt.world)}
      ${chipRow('len',[[4,'4 letras'],[5,'5'],[6,'6'],[7,'7']],lbOpt.len)}
      ${chipRow('tries',[[10,'Fácil'],[6,'Normal'],[4,'Difícil']],lbOpt.tries)}
    </div>${mine}${table}
    <p class="muted">${lbOpt.period==='week'?(lbData&&lbData.from?`Semana desde ${fmtDay(lbData.from)} (segunda a domingo). `:'Semana de segunda a domingo. '):lbOpt.period==='month'?'Mês atual. ':''}Hora de Lisboa. ${metric?'Maior pontuação de uma série':'Mais palavras acertadas seguidas sem errar'} no Sozinho online. Cada jogador aparece com a sua melhor série.</p>`;
  body.querySelectorAll('.chip[data-k]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.k, v=b.dataset.v;
    lbOpt[k] = (k==='len'||k==='tries') ? Number(v) : k==='world' ? v==='true' : v;
    store.set('az-lbopt',lbOpt); loadLb();
  });
}
function renderFriends(body){
  if(frBusy && !frData){ body.innerHTML='<p class="muted">A carregar…</p>'; return; }
  const f=frData||{friends:[],incoming:[],outgoing:[]};
  const row=(n,btns)=>`<div class="frow"><b>${esc(n)}</b><div class="btns">${btns}</div></div>`;
  const inc=(f.incoming||[]).map(n=>row(n,`<button class="btn sm" data-a="accept" data-n="${esc(n)}">Aceitar</button><button class="btn sm ghost" data-a="decline" data-n="${esc(n)}">Recusar</button>`)).join('');
  const out=(f.outgoing||[]).map(n=>row(n,`<button class="linkbtn" data-a="cancel" data-n="${esc(n)}">Cancelar pedido</button>`)).join('');
  const fr=(f.friends||[]).map(n=>row(n,`<button class="linkbtn" data-a="remove" data-n="${esc(n)}">Remover</button>`)).join('');
  body.innerHTML=`<form id="frAdd" novalidate class="stack"><p class="muted">Adicione um amigo pelo ID. A pessoa tem de aceitar. Só IDs com password.</p>
      <div class="field"><input id="frIn" maxlength="20" placeholder="ID do amigo" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="ID do amigo" enterkeyhint="send"><button class="btn" type="submit">Pedir</button></div>
      <p class="muted" id="frErr" role="alert" hidden></p></form>
    ${frMsg?`<p class="muted">${esc(frMsg)}</p>`:''}
    ${inc?`<div class="opt"><h2>Pedidos recebidos</h2>${inc}</div>`:''}
    <div class="opt"><h2>Amigos (${(f.friends||[]).length})</h2>${fr||'<p class="muted">Ainda não tem amigos. Peça a um amigo o ID dele.</p>'}</div>
    ${out?`<div class="opt"><h2>Pedidos enviados</h2>${out}</div>`:''}
    <p class="muted">O seu ID: <b>${esc(me.name)}</b></p>`;
  const err=m=>{ const e=$('frErr'); if(e){ e.textContent=m; e.hidden=false; } };
  $('frAdd').addEventListener('submit',async ev=>{ ev.preventDefault();
    const n=($('frIn').value||'').trim(); if(n.length<2) return err('Escreva o ID do amigo.');
    try{ const r=await rpcAcct('friend_request',{p_name:n}); toastHome(r==='friends'?`Agora é amigo de ${n}`:`Pedido enviado a ${n}`); await loadFriends(); }
    catch(e){ err(onErr(e)); }
  });
  body.querySelectorAll('button[data-a]').forEach(b=>b.onclick=async()=>{
    const n=b.dataset.n, a=b.dataset.a; b.disabled=true;
    try{
      if(a==='accept'||a==='decline') await rpcAcct('friend_respond',{p_name:n,p_accept:a==='accept'});
      if(a==='cancel') await rpcAcct('friend_cancel',{p_name:n});
      if(a==='remove'){ if(b.dataset.sure!=='1'){ b.dataset.sure='1'; b.disabled=false; b.textContent='Confirmar remover'; return; } await rpcAcct('friend_remove',{p_name:n}); }
      toastHome(a==='accept'?`Agora é amigo de ${n}`:a==='decline'?'Pedido recusado':a==='cancel'?'Pedido cancelado':`${n} removido dos amigos`);
      await loadFriends();
    }catch(e){ b.disabled=false; frMsg=onErr(e); renderLb(); }
  });
}
$('lbTabs').addEventListener('click',e=>{ const b=e.target.closest('.chip'); if(!b) return; lbTab=b.dataset.t; renderLb(); if(lbTab==='rank') loadLb(); else loadFriends(); });
$('lbClose').onclick=()=>closeModal('lbm');
$('fm').addEventListener('click',e=>{ if(e.target===$('fm')){ closeModal('fm'); $('gform').innerHTML=''; } });
$('lbm').addEventListener('click',e=>{ if(e.target===$('lbm')) closeModal('lbm'); });
$('optWhere').addEventListener('click',e=>{ const b=e.target.closest('.choice'); if(!b) return; prefs.on = b.dataset.v==='on'; if(!prefs.on && prefs.len===7) prefs.len=6; store.set('az-prefs2',prefs); renderHome(); });

/* ---------------- Escolhas ---------------- */
function choose(id, field, parse){ $(id).addEventListener('click',e=>{ const b=e.target.closest('.choice'); if(!b) return; prefs[field]=parse(b.dataset.v); store.set('az-prefs2',prefs); if(field==='v'){ rankData=null; rankMsg=''; } renderHome(); }); }
choose('optVar','v',x=>x); choose('optLen','len',Number); choose('optDiff','tries',Number);
$('optMode').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; mode=b.dataset.v; store.set('az-mode',mode); if(mode==='comp'){ compList=null; compState=null; } renderHome(); if(mode==='comp' && compCur) loadComp(); });
$('play').onclick=()=>{
  if(isOnline()) return onlinePlay();
  const s=G.solo;
  if(s && !s.done && !differs()){ S=s; return show('game'); }
  const lost = inProgress() ? forfeit() : null;
  newGame();
  if(lost) toast(lost.finalPts>0 ? `Série terminada: ${fmt(lost.finalPts)} pts${lost.newRecord?' · novo recorde!':''}` : 'Palavra anterior contada como falhada', 2600);
};
$('back').onclick=()=>show('home');
/* Histórico: entrar no jogo cria uma entrada, para o botão voltar (Android/browser) regressar ao início em vez de sair */
const inGameState = () => { try{ return !!(history.state && history.state.az==='game'); }catch(e){ return false; } };
window.addEventListener('popstate',()=>{ if(skipPop){ skipPop=false; return; } const m=anyModal(); if(m){ closeModal(m,true); return; } if(screen==='game') show('home',true); });
function show(s, fromPop){
  try{
    if(!fromPop && s==='game' && !inGameState()) history.pushState({az:'game'},'');
    if(!fromPop && s==='home' && inGameState()){ history.back(); return; }   // o popstate trata do resto
  }catch(e){}
  screen=s; $('home').hidden = s!=='home'; $('game').hidden = s!=='game'; document.body.classList.toggle('ingame', s==='game'); if(s==='game'){ try{ document.activeElement && document.activeElement.blur(); }catch(e){} }
  if(s==='home'){ if(S && S.mode) mode = S.mode==='online'?'solo':S.mode; store.set('az-mode',mode); renderHome(); } else render();
  window.scrollTo(0,0);
}

/* ---------------- Pontuação (modo sozinho) ---------------- */
let lastEnd = null;
function endRun(){
  const res={finalPts:RUN.pts, finalWords:RUN.words, newRecord:false};
  if(RUN.pts>0){
    const R=getRec(); res.newRecord = RUN.pts>R.best;
    const date=new Date().toLocaleDateString('pt-PT',{day:'2-digit',month:'2-digit',year:'numeric'});
    R.top.push({pts:RUN.pts, words:RUN.words, date}); R.top.sort((a,b)=>b.pts-a.pts); R.top=R.top.slice(0,5);
    R.best=Math.max(R.best,RUN.pts); store.set('az-rec',R);
  }
  RUN={pts:0,words:0}; return res;
}
function recordStats(won){
  const st=store.get('az-stats',{played:0,won:0,streak:0,best:0});
  st.played++; if(won){ st.won++; st.streak++; st.best=Math.max(st.best,st.streak); } else st.streak=0;
  store.set('az-stats',st);
}
function forfeit(){ recordStats(false); const r=endRun(); G.solo.done=true; store.set(GKEY.solo,G.solo); store.set('az-run',RUN); return r; }

/* ---------------- Jogo ---------------- */
function newGame(){
  const list = SECRET[prefs.v][prefs.len];
  const last = store.get('az-last',[]); let secret;
  for(let i=0;i<30;i++){ secret = list[Math.floor(Math.random()*list.length)]; if(!last.includes(secret)) break; }
  store.set('az-last',[secret,...last].slice(0,60));
  S = {mode:'solo', v:prefs.v, len:prefs.len, tries:prefs.tries, secret, key:norm(secret), guesses:[], cur:Array(prefs.len).fill(''), pos:0, done:false, won:false};
  lastEnd=null; save();
  show('game');
}
const disp = k => W.disp[S.v][k] || W.disp.common[k] || k;

function score(guess, key){
  const n = key.length, res = Array(n).fill('off'), cnt = {};
  for(let i=0;i<n;i++){ if(guess[i]===key[i]) res[i]='ok'; else cnt[key[i]]=(cnt[key[i]]||0)+1; }
  for(let i=0;i<n;i++){ if(res[i]!=='ok' && cnt[guess[i]]>0){ res[i]='near'; cnt[guess[i]]--; } }
  return res;
}
let toastT;
function toast(msg, ms=1800){ const t=$('toast'); t.textContent=msg; t.hidden=false; clearTimeout(toastT); if(ms) toastT=setTimeout(()=>t.hidden=true,ms); }

function render(flipRow=-1){
  const handoff = !S && D && (D.phase==='handoff' || D.phase==='final');
  $('handoff').hidden=!handoff;
  ['boardWrap','kb'].forEach(id=>$(id).hidden=handoff);
  document.querySelectorAll('#game .status').forEach(el=>el.hidden=handoff);
  $('legend').hidden = handoff || !legOpen;
  if(handoff){ $('end').hidden=true; $('back').textContent='← Início'; renderHandoff(); return; }
  if(!S){ show('home'); return; }
  fixCur();
  const b=$('board'); b.style.setProperty('--cols',S.len); b.style.setProperty('--rows',S.tries);
  b.innerHTML='';
  for(let r=0;r<S.tries;r++){
    const row=document.createElement('div'); row.className='row';
    const g=S.guesses[r]; const active = !S.done && r===S.guesses.length;
    if(active) row.classList.add('active');
    for(let c=0;c<S.len;c++){
      const t=document.createElement('div'); t.className='tile';
      if(g){ t.textContent=g.word[c]; t.classList.add(g.res[c]); t.setAttribute('aria-label', `${g.word[c].toUpperCase()}: ${RES_LBL[g.res[c]]}`); if(r===flipRow){ t.classList.add('flip'); t.style.animationDelay=(c*110)+'ms'; } }
      else if(active){ const ch=S.cur[c]; if(ch){ t.textContent=ch; t.classList.add('filled'); } if(c===S.pos) t.classList.add('cur'); t.dataset.col=c; t.setAttribute('role','button'); t.setAttribute('aria-label','Posição '+(c+1)); }
      row.appendChild(t);
    }
    b.appendChild(row);
  }
  keepRow();
  $('left').innerHTML = S.done ? '' : `Faltam <b>${int(S.tries - S.guesses.length)}</b> de ${int(S.tries)}`;
  if(S.mode==='daily'){
    $('info').innerHTML = `<b>Palavra do dia #${dayNum(S.day)}</b> · ${VLBL[S.v]}`;
    const ds=getDstats(S.v);
    $('runPts').textContent = `até ${fmt(points(S.len,S.tries,1))} pts`; $('runWords').textContent = fmtDay(S.day); $('recLine').innerHTML = `Sequência <b>${shownStreak(ds,todayKey())}</b>`;
  } else if(S.mode==='comp'){
    $('info').innerHTML = `<b>Competição ${esc(S.code)}</b> · Palavra ${int(S.idx)+1}/${int(S.nwords)}`;
    $('runPts').textContent = fmt(S.pts + (S.done && lastEnd ? lastEnd.gain : 0))+' pts';
    $('runWords').textContent = `${S.len} letras · ${LBL[S.tries]}`;
    $('recLine').innerHTML = S.ends_at ? `Termina em <b>${compLeft(S.ends_at)}</b>` : '';
  } else if(S.mode==='online'){
    $('info').innerHTML = `<b>Online</b> · ${S.len} letras · ${LBL[S.tries]} · ${VLBL[S.v]}`;
    $('runPts').textContent = fmt(S.runPts)+' pts';
    $('runWords').textContent = S.runWords ? `série de ${S.runWords} ${plural(S.runWords,'palavra','palavras')}` : 'nova série';
    $('recLine').innerHTML = `Recorde <b>${fmt(Math.max(int(S.best&&S.best.points), S.runPts))}</b>`;
  } else if(S.mode==='duel'){
    const p=D.players[D.turn];
    $('info').innerHTML = `<b>${esc(p.name)}</b> · Ronda ${int(D.round)}/${int(D.rounds)}`;
    $('runPts').textContent = fmt(p.pts)+' pts';
    $('runWords').textContent = `${S.len} letras · ${LBL[S.tries]}`;
    $('recLine').innerHTML = D.players.filter((_,i)=>i!==D.turn).map(x=>`${esc(x.name)} <b>${fmt(x.pts)}</b>`).join(' · ');
  } else {
    $('info').innerHTML = `<b>${S.len} letras</b> · ${LBL[S.tries]} · ${VLBL[S.v]}`;
    $('runPts').textContent = fmt(RUN.pts)+' pts';
    $('runWords').textContent = RUN.words ? `série de ${RUN.words} ${plural(RUN.words,'palavra','palavras')}` : 'nova série';
    $('recLine').innerHTML = `Recorde <b>${fmt(getRec().best)}</b>`;
  }
  $('back').textContent = (S.mode==='solo'||S.mode==='online') ? '← Opções' : S.mode==='comp' ? '← Competição' : '← Início';
  renderKb(); renderEnd(); requestAnimationFrame(fitBoard);
}
const ROWS=['qwertyuiop','asdfghjklç','zxcvbnm'];
const RES_LBL={ok:'lugar certo', near:'existe noutro lugar', off:'não existe'};
const ICON_BKSP='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 5H8.5L2 12l6.5 7H21a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z"/><path d="M17 9.5l-5 5M12 9.5l5 5"/></svg>';
const ICON_ENTER='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 5v7a3 3 0 0 1-3 3H5"/><path d="M9 11l-4 4 4 4"/></svg>';
/* Teclado em grelha de 23 meias-colunas e 3 linhas (como um teclado português):
   ⌫ no fim da 1.ª linha; Enviar alto à direita da 2.ª e da 3.ª linha. */
function shapeEnter(){
  if($('kb').classList.contains('classic')) return;
  const e=document.querySelector('#kb .key.send'); if(!e) return;
  const w=e.offsetWidth, h=e.offsetHeight; if(!w || !h) return;
  const cs=getComputedStyle($('kb')); const cg=parseFloat(cs.columnGap)||4, rg=parseFloat(cs.rowGap)||6;
  const x0=Math.round(w/2+cg/2), y0=Math.round(h/2+rg/2), r=9, ri=6;
  // L invertido com cantos arredondados (o canto interior fica em (x0,y0))
  const d=`M${x0+r},0 H${w-r} Q${w},0 ${w},${r} V${h-r} Q${w},${h} ${w-r},${h} H${r} Q0,${h} 0,${h-r} V${y0+r} Q0,${y0} ${r},${y0} H${x0-ri} Q${x0},${y0} ${x0},${y0-ri} V${r} Q${x0},0 ${x0+r},0 Z`;
  e.style.clipPath=`path('${d}')`;
  e.style.paddingLeft='0'; e.style.paddingTop=(y0)+'px';
}
function renderKb(){
  const st={}; const rank={off:1,near:2,ok:3};
  const shown = (revealing && Date.now()<revealing) ? S.guesses.slice(0,-1) : S.guesses;
  shown.forEach(g=>g.key.split('').forEach((ch,i)=>{ const v=g.res[i]; if(!st[ch]||rank[v]>rank[st[ch]]) st[ch]=v; }));
  const kb=$('kb'); kb.innerHTML='';
  if(settings.kb==='classic'){ kb.classList.add('classic');
    ROWS.forEach((r,ri)=>{ const row=document.createElement('div'); row.className='kr';
      if(ri===2){ const e=mk('Enter','Enviar','wide send'); row.appendChild(e); }
      r.split('').forEach(ch=>{ const k=mk(ch,ch.toUpperCase()); const s=st[ch==='ç'?'c':ch]; if(s){ k.classList.add(s); k.setAttribute('aria-label',`Letra ${ch.toUpperCase()}, ${RES_LBL[s]}`); } row.appendChild(k); });
      if(ri===2){ const b=mk('Backspace','','wide bksp'); b.innerHTML=ICON_BKSP; row.appendChild(b); }
      kb.appendChild(row); });
    return; }
  kb.classList.remove('classic');
  const startCol=[1,1,4];
  ROWS.forEach((r,ri)=>{
    r.split('').forEach((ch,ci)=>{ const k=mk(ch,ch.toUpperCase()); const s=st[ch==='ç'?'c':ch]; if(s){ k.classList.add(s); k.setAttribute('aria-label',`Letra ${ch.toUpperCase()}, ${RES_LBL[s]}`); }
      k.style.gridRow=String(ri+1); k.style.gridColumn=`${startCol[ri]+ci*2} / span 2`; kb.appendChild(k); });
  });
  const b=mk('Backspace','','bksp'); b.innerHTML=ICON_BKSP; b.style.gridRow='1'; b.style.gridColumn='21 / span 3'; kb.appendChild(b);
  // Enviar em forma de L: à direita do Ç na 2.ª linha e, na 3.ª linha, desde o M até à direita.
  const e=mk('Enter','','send'); e.innerHTML='<span>Enviar</span>'+ICON_ENTER; e.style.gridRow='2 / span 2'; e.style.gridColumn='18 / span 6'; kb.insertBefore(e, kb.firstChild);
  requestAnimationFrame(shapeEnter);
  function mk(v,label,cls){ const k=document.createElement('button'); k.className='key'+(cls?' '+cls:''); k.textContent=label; k.dataset.k=v; k.tabIndex=-1; k.setAttribute('aria-label',v==='Backspace'?'Apagar letra':v==='Enter'?'Enviar palavra':'Letra '+label); return k; }
}
function renderEnd(){
  const e=$('end');
  $('hint').hidden=true;
  if(!S.done || (revealing && Date.now()<revealing)){ e.hidden=true; $('kb').hidden=false; return; }
  const L=lastEnd||S.lastEnd||null; let body;
  if(S.mode==='daily'){
    const r=dailyRes(S.v,S.day);
    body = `<h2>${S.won?'Acertou!':'Não foi desta.'}</h2>
      <p>A palavra do dia era <span class="word">${esc(S.secret)}</span>.</p>
      ${r?`<div><span class="gain">${r.points?'+'+fmt(r.points):'0'} pts</span>${r.won?`<div class="calc">${BASE[S.len]} (${S.len} letras) × ${MULT[S.tries]} (${LBL[S.tries]}) × ${S.tries-r.tries+1}/${S.tries} (tentativas)</div>`:''}</div>`:''}
      <div class="btns"><button class="btn" id="dShare2">Partilhar resultado</button><button class="btn ghost" id="opts">Ver ranking</button></div>
      <p class="muted">Nova palavra daqui a <span class="cd">${countdown()}</span>.</p>`;
  } else if(S.mode==='comp'){
    const more = !S.last && S.idx+1 < S.nwords && S.compStatus==='live';
    body = `<h2>${S.won?'Acertou!':'Não foi desta.'}</h2>
      ${S.secret?`<p>A palavra ${int(S.idx)+1} era <span class="word">${esc(S.secret)}</span>.</p>`:'<p>A palavra fica secreta até ao fim da competição, para não ajudar ninguém.</p>'}
      ${L?`<div><span class="gain">${L.gain?'+'+fmt(L.gain):'0'} pts</span>${L.calc?`<div class="calc">${esc(L.calc)}</div>`:''}</div>`:''}
      ${more?'':`<p>${S.compStatus==='done'?'A competição terminou. Veja a classificação final.':`Jogou as ${int(S.nwords)} palavras. A classificação final aparece quando todos acabarem ou o prazo terminar.`}</p>`}
      <div class="btns">${more?`<button class="btn" id="again">Palavra ${int(S.idx)+2} de ${int(S.nwords)}</button>`:''}<button class="btn${more?' ghost':''}" id="opts">Ver classificação</button></div>`;
  } else if(S.mode==='online'){
    body = S.won ? `<h2>Acertou!</h2>
      <p>A palavra era <span class="word">${esc(S.secret)}</span>, descoberta em ${int(S.guesses.length)} de ${int(S.tries)} tentativas.</p>
      ${L?`<div><span class="gain">+${fmt(L.gain)} pts</span><div class="calc">${esc(L.calc)}</div></div>`:''}
      <p>Série online: <b>${fmt(S.runPts)} pts</b> em ${int(S.runWords)} ${plural(int(S.runWords),'palavra','palavras')}. Continue para somar mais.</p>
      <div class="btns"><button class="btn" id="again">Próxima palavra</button><button class="btn ghost" id="lbBtn">Ver ranking</button></div>`
    : `<h2>Não foi desta.</h2>
      <p>A palavra era <span class="word">${esc(S.secret)}</span>.</p>
      ${S.runPts>0 ? `<p>Fim da série online: <b>${fmt(S.runPts)} pts</b> em ${int(S.runWords)} ${plural(int(S.runWords),'palavra','palavras')}. ${S.newRecord?'<span class="newrec">Novo recorde</span>':`Recorde: ${fmt(int(S.best&&S.best.points))} pts.`}${S.newWords&&!S.newRecord?' <span class="newrec">Mais palavras seguidas</span>':''}</p>` : '<p>A série volta a começar do zero.</p>'}
      <div class="btns"><button class="btn" id="again">Nova série</button><button class="btn ghost" id="lbBtn">Ver ranking</button><button class="btn ghost" id="opts">Mudar opções</button></div>`;
  } else if(S.mode==='duel'){
    const p=D.players[D.turn]; const last=D.round===D.rounds && D.turn===D.players.length-1;
    const nx = last ? null : D.players[(D.turn+1)%D.players.length];
    body = `<h2>${S.won?`${esc(p.name)} acertou!`:`${esc(p.name)} não acertou.`}</h2>
      <p>A palavra era <span class="word">${esc(S.secret)}</span>.</p>
      ${L?`<div><span class="gain">+${fmt(L.gain)} pts</span>${L.calc?`<div class="calc">${esc(L.calc)}</div>`:''}</div>`:''}
      ${scoreboard(false)}
      <div class="btns"><button class="btn" id="again">${last?'Ver resultado final':`Passar a vez a ${esc(nx.name)}`}</button></div>`;
  } else if(S.won){
    body = `<h2>Acertou!</h2>
      <p>A palavra era <span class="word">${esc(S.secret)}</span>, descoberta em ${int(S.guesses.length)} de ${int(S.tries)} tentativas.</p>
      ${L?`<div><span class="gain">+${fmt(L.gain)} pts</span><div class="calc">${esc(L.calc)}</div></div>`:''}
      <p>Série: <b>${fmt(RUN.pts)} pts</b> em ${int(RUN.words)} ${plural(int(RUN.words),'palavra','palavras')}. Continue para somar mais.</p>
      <div class="btns"><button class="btn" id="again">Próxima palavra</button><button class="btn ghost" id="opts">Mudar opções</button></div>`;
  } else {
    body = `<h2>Não foi desta.</h2>
      <p>A palavra era <span class="word">${esc(S.secret)}</span>.</p>
      ${L && L.finalPts>0 ? `<p>Fim da série: <b>${fmt(L.finalPts)} pts</b> em ${int(L.finalWords)} ${plural(int(L.finalWords),'palavra','palavras')}. ${L.newRecord?'<span class="newrec">Novo recorde</span>':`Recorde: ${fmt(getRec().best)} pts.`}</p>` : '<p>A série volta a começar do zero.</p>'}
      <div class="btns"><button class="btn" id="again">Nova série</button><button class="btn ghost" id="opts">Mudar opções</button></div>`;
  }
  e.innerHTML = body; e.hidden=false; $('kb').hidden=true;
  if($('again')) $('again').onclick=()=>{ if(S.mode==='duel') duelNext(); else if(S.mode==='comp') compPlayNext(); else if(S.mode==='online') onlinePlay(); else newGame(); };
  if($('lbBtn')) $('lbBtn').onclick=()=>openLb('rank', true);
  if($('opts')) $('opts').onclick = S.mode==='comp' ? ()=>{ compState=null; show('home'); loadComp(); } : ()=>show('home');
  if($('dShare2')) $('dShare2').onclick=()=>{ const r=dailyRes(S.v,S.day); if(r) shareOrCopy(shareText(r,S.v,S.day), siteUrl(), 'Resultado copiado. Cole-o no WhatsApp.'); };
  const f=$('again')||$('dShare2'); if(f) f.focus({preventScroll:true});
}
function shake(){ const r=$('board').children[S.guesses.length]; if(!r) return; r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); }
function fixCur(){
  if(typeof S.cur==='string'){ const s=S.cur; S.cur=Array(S.len).fill(''); s.split('').slice(0,S.len).forEach((c,i)=>S.cur[i]=c); S.pos=Math.min(s.length,S.len-1); }
  if(!Array.isArray(S.cur)||S.cur.length!==S.len) S.cur=Array(S.len).fill('');
  if(typeof S.pos!=='number') S.pos=S.cur.findIndex(c=>!c); if(S.pos<0) S.pos=S.len-1;
}
function press(k){
  if(!S || S.done || screen!=='game' || anyModal()) return;
  fixCur();
  if(k==='Enter') return submit();
  if(k==='ArrowLeft'){ S.pos=Math.max(0,S.pos-1); return render(); }
  if(k==='ArrowRight'){ S.pos=Math.min(S.len-1,S.pos+1); return render(); }
  if(k==='Home'){ S.pos=0; return render(); }
  if(k==='End'){ S.pos=S.len-1; return render(); }
  if(k==='Backspace'){
    if(S.cur[S.pos]) S.cur[S.pos]='';
    else if(S.pos>0){ S.pos--; S.cur[S.pos]=''; }
    save(); return render();
  }
  if(k==='Delete'){ S.cur[S.pos]=''; save(); return render(); }
  const ch=norm(k.toLowerCase());
  if(/^[a-z]$/.test(ch)){
    S.cur[S.pos]=ch;
    let nx=-1; for(let i=S.pos+1;i<S.len;i++){ if(!S.cur[i]){ nx=i; break; } }
    if(nx<0) nx=S.cur.findIndex(c=>!c);
    S.pos = nx>=0 ? nx : Math.min(S.pos+1, S.len-1);
    save(); render();
  }
}
function submit(){
  if(S.cur.some(c=>!c)){ toast('Preencha todas as casas'); S.pos=S.cur.findIndex(c=>!c); render(); return shake(); }
  const g=S.cur.join('');
  if(VALID[S.len] && !VALID[S.len].has(g)){ toast('Essa palavra não está no dicionário'); buzz('bad'); return shake(); }   // 7 letras: o servidor verifica
  if(S.mode==='comp') return compSubmit(g);   // v17: avaliado no servidor
  if(S.mode==='online') return onlineSubmit(g);   // v18: avaliado no servidor
  if(S.mode==='daily' && S.srv) return dailySubmit(g);   // v18: palavra do dia no servidor
  const res=score(g,S.key);
  const word = g===S.key ? S.secret : disp(g);
  applyGuess(g, res, word, null);
}
function applyGuess(g, res, word, srv){
  S.guesses.push({key:g, word, res}); S.cur=Array(S.len).fill(''); S.pos=0;
  const row=S.guesses.length-1;
  if(res.every(x=>x==='ok')){ S.done=true; S.won=true; }
  else if(S.guesses.length>=S.tries){ S.done=true; }
  if(S.done){
    if(!store.get('az-legok',false)){ store.set('az-legok',true); legOpen=false; }
    const used=S.guesses.length, gain=S.won?points(S.len,S.tries,used):0;
    const calc=`${BASE[S.len]} (${S.len} letras) × ${MULT[S.tries]} (${LBL[S.tries]}) × ${S.tries-used+1}/${S.tries} (tentativas)`;
    if(S.mode==='solo'){
      recordStats(S.won); incDist('az-dist-solo', S.won?used:'X');
      if(S.won){ RUN.pts+=gain; RUN.words++; lastEnd={gain, calc}; } else lastEnd=endRun();
    } else if(S.mode==='daily'){
      const grid=S.guesses.map(x=>x.res.map(c=>({ok:'g',near:'y',off:'r'}[c])).join('')).join('|');
      const dg = srv ? int(srv.points) : gain;   // v18: os pontos vêm do servidor
      const r={points:dg, tries:used, won:S.won, grid, len:S.len, max:S.tries};
      store.set(`az-dres-${S.v}-${S.day}`, r); incDist('az-ddist-'+S.v, S.won?used:'X');
      const ds=getDstats(S.v);
      ds.played++; ds.pts+=dg;
      if(S.won){ ds.won++; ds.streak = (ds.last===addDays(S.day,-1)) ? ds.streak+1 : 1; ds.best=Math.max(ds.best,ds.streak); ds.last=S.day; } else { ds.streak=0; ds.last=null; }
      store.set(dstatsKey(S.v),ds);
      rankData=null;   // o servidor já registou o resultado para o ranking dos grupos
    } else if(S.mode==='online'){
      lastEnd={gain: srv ? int(srv.points) : 0, calc: S.won ? calc : ''};
    } else if(S.mode==='comp'){
      const sg = srv ? int(srv.points) : 0;
      lastEnd={gain:sg, calc:S.won?`${BASE[S.len]} (${S.len} letras) × ${MULT[S.tries]} (${LBL[S.tries]}) × ${S.tries-used+1}/${S.tries} (tentativas)`:''};
    } else if(S.mode==='duel'){
      const p=D.players[D.turn]; p.pts+=gain; if(S.won) p.wins++; p.log.push({word:S.secret, won:S.won, tries:used, pts:gain});
      lastEnd={gain, calc:S.won?calc:''}; D.phase='result';
    }
    S.lastEnd=lastEnd;
  }
  save();
  const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : S.len*110+450;
  revealing = delay ? Date.now()+delay : 0;
  render(row);
  const wasDone=S.done, won=S.won, me_=S;
  setTimeout(()=>{ revealing=0; if(S!==me_ || screen!=='game') return; render();
    if(wasDone){ buzz(won?'win':'lose'); const e=$('end'); if(e && !e.hidden && e.getBoundingClientRect().bottom>innerHeight) e.scrollIntoView({block:'end', behavior:'smooth'}); } }, delay);
}
$('board').addEventListener('click',e=>{ const t=e.target.closest('.tile[data-col]'); if(!t||!S||S.done) return; S.pos=+t.dataset.col; render(); });
$('legBtn').addEventListener('click',()=>{ legOpen=!legOpen; store.set('az-legok',true); legShow(); });
$('kb').addEventListener('click',e=>{ const k=e.target.closest('.key'); if(k) press(k.dataset.k); });
document.addEventListener('keydown',e=>{
  { const m=anyModal(); if(m){ if(e.key==='Escape'){ e.preventDefault(); closeModal(m); } return; } }
  if(screen!=='game' || !S || e.ctrlKey||e.metaKey||e.altKey) return;
  if(e.target.closest && e.target.closest('input,textarea')) return;
  if(e.target.closest && e.target.closest('button:not(.key)')) { if(e.key==='Enter'||e.key===' ') return; }
  if(['Enter','Backspace','Delete','ArrowLeft','ArrowRight','Home','End'].includes(e.key)){ e.preventDefault(); press(e.key); }
  else if(e.key.length===1) press(e.key);
});
let lastDay=todayKey();
/* v15: só redesenha o início quando o dia muda. Antes redesenhava a cada minuto e ao voltar à app,
   o que apagava formulários a meio (ex.: criar password, entrar na conta). */
let dayDirty=false;
function dayTick(){ const k=todayKey(); if(k!==lastDay){ lastDay=k; rankData=null; rankMsg=''; dayDirty=true; } if(dayDirty && screen==='home' && !document.hidden){ dayDirty=false; renderHome(); } }
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) dayTick(); });
setInterval(()=>{ if(screen==='home' && mode==='daily') dayTick(); }, 60000);
/* v17: a sala de espera e a classificação atualizam-se sozinhas enquanto estão abertas */
setInterval(()=>{ if(screen==='home' && mode==='comp' && compCur && !document.hidden && compState && ['lobby','live'].includes(compState.status) && !document.querySelector('#compCard #cConfirm button')) loadComp(true); }, 15000);
window.addEventListener('online',()=>{ flushPending().then(()=>{ if(screen==='home'&&mode==='daily') loadRanking(); }); });

window.claude?.hot?.snapshot?.(()=>({S,screen,RUN,lastEnd,D,mode}));
function start(data){
  if(data && data.S && data.S.secret){ S=data.S; if(data.RUN) RUN=data.RUN; if(data.D) D=data.D; lastEnd=data.lastEnd||null; show(data.screen||'game'); return; }
  if(data && data.D){ D=data.D; }
  if(data && data.screen==='game' && D && !data.S && (D.phase==='handoff'||D.phase==='final')){ show('game'); return; }
  if(G.solo && !G.solo.secret) G.solo=null;
  try{ if(inGameState() || (history.state && MODALS.includes(history.state.az))) history.replaceState(null,''); }catch(e){}
  try{ const m=/[?&]c=([A-Za-z0-9]{6})(?:&|$)/.exec(location.search); if(m){ compInvite=m[1].toUpperCase(); mode='comp'; store.set('az-mode',mode); setCompCur(null); history.replaceState(null,'',location.pathname); } }catch(e){}
  try{ const m=/[?&]g=([A-Za-z0-9]{6})(?:&|$)/.exec(location.search); if(m){ invite=m[1].toUpperCase(); mode='daily'; store.set('az-mode',mode); history.replaceState(null,'',location.pathname); } }catch(e){}
  flushPending();
  show('home');
  if(!store.get('az-onboard',0)) openHelp();
}
['helpHome','helpHome2','helpGame'].forEach(id=>{ const b=$(id); if(b) b.onclick=openHelp; });
['setHome','setHome2','setGame'].forEach(id=>{ const b=$(id); if(b) b.onclick=openSettings; });
$('setClose').onclick=()=>closeModal('settings');
$('settings').addEventListener('click',e=>{ if(e.target===$('settings')) closeModal('settings'); });
$('setKb').addEventListener('click',e=>{ const b=e.target.closest('.choice'); if(!b) return; settings.kb=b.dataset.v; store.set('az-settings',settings); applySettings(); if(screen==='game' && S) render(); });
$('helpClose').onclick=()=>closeHelp();
$('help').addEventListener('click',e=>{ if(e.target===$('help')) closeHelp(); });
$('setCb').onchange=e=>{ settings.cb=e.target.checked; store.set('az-settings',settings); applySettings(); if(screen==='game') render(); };
$('setHc').onchange=e=>{ settings.hc=e.target.checked; store.set('az-settings',settings); applySettings(); };
$('setVib').onchange=e=>{ settings.vib=e.target.checked; store.set('az-settings',settings); if(settings.vib) buzz('bad'); };
applySettings();
if(window.ResizeObserver){ new ResizeObserver(()=>fitBoard()).observe($('boardWrap')); new ResizeObserver(()=>shapeEnter()).observe($('kb')); } else window.addEventListener('resize',fitBoard);
setInterval(()=>{ const els=document.querySelectorAll('.cd'); if(!els.length) return; const s=countdown(); els.forEach(el=>{ if(!el.closest('[hidden]')) el.textContent=s; }); if(secsToMidnight()>=86399 || todayKey()!==lastDay) dayTick(); }, 1000);
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
})();
