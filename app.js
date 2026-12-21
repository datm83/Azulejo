(function(){
/* =====================================================================
   RANKING ONLINE — os dados do projeto Supabase ficam no ficheiro
   config.js (versões app/PWA). Vazio desliga o ranking online.
   ===================================================================== */
const ONLINE = window.AZ_ONLINE || { url: '', key: '' };

const W = JSON.parse(document.getElementById('words').textContent);
const VALID = {}; [4,5,6].forEach(n=>VALID[n]=new Set(W.valid[n].split(' ')));
const SECRET = {pt:{},br:{}}; ['pt','br'].forEach(v=>[4,5,6].forEach(n=>SECRET[v][n]=W.secret[v][n].split(' ')));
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
const MODALS=['help','settings'];
const anyModal = () => MODALS.find(m=>{ const el=$(m); return el && !el.hidden; }) || null;
function openModal(id, focusId){
  const h=$(id); if(!h || !h.hidden) return; const cur=anyModal(); if(cur) closeModal(cur);
  modalReturn=document.activeElement; h.hidden=false;
  try{ history.pushState({az:id},''); }catch(e){}
  setTimeout(()=>{ try{ $(focusId).focus({preventScroll:true}); }catch(e){} },30);
}
function closeModal(id, fromPop){
  const h=$(id); if(!h || h.hidden) return; h.hidden=true; if(id==='help') store.set('az-onboard',1);
  if(!fromPop){ try{ if(history.state && history.state.az===id) history.back(); }catch(e){} }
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
  const W_=w.clientWidth, H_=w.clientHeight; if(!W_ || !H_) return;
  let t=Math.min(58,(W_-(S.len-1)*6)/S.len,(H_-(S.tries-1)*6)/S.tries); t=Math.max(20,Math.floor(t));
  $('board').style.setProperty('--t2',t+'px');
}
let invite=null;
let prefs = store.get('az-prefs2',null); if(!isObj(prefs)) prefs={v:'pt',len:5,tries:6};
if(!['pt','br'].includes(prefs.v)) prefs.v='pt';
if(![4,5,6].includes(prefs.len)) prefs.len=5;
if(![4,6,10].includes(prefs.tries)) prefs.tries=6;
let mode = store.get('az-mode','solo'); if(!['solo','daily','duel'].includes(mode)) mode='solo';

/* Cada modo tem o seu jogo guardado */
function okGame(g){
  try{
    if(!isObj(g) || !['pt','br'].includes(g.v) || ![4,5,6].includes(g.len) || ![4,6,10].includes(g.tries)) return false;
    if(typeof g.secret!=='string' || !SECRET[g.v][g.len].includes(g.secret) || g.key!==norm(g.secret)) return false;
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
if(D && !(isObj(D) && Array.isArray(D.players) && D.players.length>=2 && D.players.every(p=>isObj(p) && typeof p.pts==='number') && [4,5,6].includes(D.len) && [4,6,10].includes(D.tries) && D.turn>=0 && D.turn<D.players.length)) D=null;
function save(){ if(S){ G[S.mode]=S; store.set(S.mode==='daily' ? 'az-dcur-'+S.v : GKEY[S.mode], S); } store.set('az-run', RUN); store.set('az-duel', D); }

const BASE={4:100,5:150,6:200}, MULT={10:1,6:2,4:3};
function points(len, tries, used){ return Math.round(BASE[len]*MULT[tries]*(tries-used+1)/tries); }
function getRec(){ const R=store.get('az-rec',null); if(!isObj(R)) return {best:0,top:[]}; R.best=+R.best||0; if(!Array.isArray(R.top)) R.top=[]; return R; }

/* ---------------- Palavra do dia ---------------- */
const DAILY_LEN=5, DAILY_TRIES=6, EPOCH='2026-01-01';
function todayKey(){ try{ return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()); }catch(e){ return new Date().toISOString().slice(0,10); } }
function dayDiff(a,b){ return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000); }
function addDays(k,n){ const d=new Date(Date.parse(k+'T00:00:00Z')+n*86400000); return d.toISOString().slice(0,10); }
function dayNum(k){ return dayDiff(EPOCH,k)+1; }
function weekStart(k){ const wd=(new Date(Date.parse(k+'T00:00:00Z')).getUTCDay()+6)%7; return addDays(k,-wd); }
function fmtDay(k){ const [y,m,d]=k.split('-'); return `${d}/${m}/${y}`; }
const PERM={};
function rng(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function dailyWord(v,k){
  if(!PERM[v]){ const arr=SECRET[v][DAILY_LEN].slice(); const r=rng(v==='pt'?20260101:20260102); for(let i=arr.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [arr[i],arr[j]]=[arr[j],arr[i]]; } PERM[v]=arr; }
  const n=dayNum(k); const L=PERM[v].length; return PERM[v][((n-1)%L+L)%L];
}
function dailyRes(v,k){ return store.get(`az-dres-${v}-${k}`, null); }
function untilMidnight(){
  try{ const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Lisbon',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date()).split(':').map(Number);
    const mins=24*60-(p[0]%24)*60-p[1]; return `${Math.floor(mins/60)}h ${String(mins%60).padStart(2,'0')}min`; }catch(e){ return ''; }
}
const EMO={ok:'🟩',near:'🟨',off:'🟥'};
function shareText(r,v,k){
  const head=`Azulejo das Palavras · Dia #${dayNum(k)} (${VLBL[v]}) · ${r.won?r.tries:'X'}/${DAILY_TRIES} · ${r.points} pts`;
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
      await rpcMe('submit_score',{p_day:s.day,p_variant:s.v,p_points:s.points,p_tries:s.tries,p_won:s.won,p_grid:s.grid});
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
  me={id:res.player_id, secret:res.token, name:res.name, acct:true};
  groups=Array.isArray(res.groups)?res.groups.filter(g=>g&&typeof g.code==='string').map(g=>({code:String(g.code), name:String(g.name||g.code)})):[];
  if(!groups.some(g=>g.code===activeGroup)) activeGroup=groups[0]?.code||null;
  rankData=null; rankMsg=''; saveMe();
}
function authErr(e){ return e && e.status ? (azMsg(e)||'O servidor recusou o pedido. Tente de novo.') : 'Sem ligação à internet. Tente quando voltar a ligar.'; }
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
      rows.map((r,i)=>`<tr class="${(r.me ?? (r.name===me.name && rows.findIndex(x=>x.name===me.name)===i))?'me':''}"><td>${i+1}</td><td>${esc(r.name)}</td><td>${rankTab==='today'?(r.won?`${int(r.tries)}/${DAILY_TRIES}`:'falhou'):`${int(r.games)} · ${int(r.wins)} ${plural(int(r.wins),'vitória','vitórias')}`}</td><td class="n">${fmt(r.points)}</td></tr>`).join('')+'</tbody></table></div>';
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
    <div id="gform"></div>`;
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
  if(kind==='delete') html=`<p class="muted">Apagar do servidor o seu nome, os seus grupos e todos os seus resultados? Não pode ser desfeito. Os resultados guardados neste aparelho mantêm-se.</p><div class="btns"><button class="btn" id="gOk">Apagar os meus dados</button><button class="btn ghost" id="gNo">Cancelar</button></div>`;
  f.innerHTML=html+'<p class="muted" id="gErr" hidden></p>';
  if($('gNo')) $('gNo').onclick=()=>{ f.innerHTML=''; };
  const inp=$('gIn'); if(inp){ inp.focus(); inp.setAttribute('enterkeyhint','done'); inp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); $('gOk').click(); } }); }
  const err=m=>{ const e=$('gErr'); if(e){ e.textContent=m; e.hidden=false; } else toastHome(m); };
  $('gOk').onclick=async()=>{
    const val=inp?inp.value.trim():'';
    try{
      if(kind==='protect'){ const pw=$('gPw').value; if(pw!==$('gPw2').value) return err('As passwords não são iguais.'); if(pw.length<8) return err('A password precisa de pelo menos 8 caracteres.');
        if(!(await ensurePlayer())) return err('Escolha primeiro o seu nome.');
        const res=await rpc('account_create',{p_username:me.name, p_password:pw, p_id:me.id, p_secret:me.secret});
        applyLogin(res); auth={step:'code', name:res.name, code:res.recovery_code}; f.innerHTML=''; renderRank(); return; }
      if(kind==='chpass'){ const pw=$('gPw').value; if(pw!==$('gPw2').value) return err('As passwords não são iguais.'); if(pw.length<8) return err('A password precisa de pelo menos 8 caracteres.');
        const res=await rpc('account_change_password',{p_id:me.id, p_token:me.secret, p_old:$('gOld').value, p_new:pw}); if(res && res.error) return err(res.error);
        f.innerHTML=''; toastHome('Password alterada'); return; }
      if(kind==='newcode'){ const res=await rpc('account_new_recovery',{p_id:me.id, p_token:me.secret, p_password:$('gOld').value}); if(res && res.error) return err(res.error);
        auth={step:'code', name:me.name, code:res.recovery_code}; f.innerHTML=''; renderRank(); return; }
      if(kind==='logout'){ try{ await flushPending(); }catch(_){}
        try{ await rpc('account_logout',{p_id:me.id, p_token:me.secret}); }catch(_){}
        me={id:null, secret:null, name:'', acct:false}; groups=[]; activeGroup=null; rankData=null; store.set('az-pending',[]); auth=null;
        saveMe(); f.innerHTML=''; renderRank(); toastHome('Sessão terminada'); return; }
      if(kind==='delete'){
        if(me.id) await rpc('delete_player',{p_id:me.id,p_secret:me.secret});
        me={id:null, secret:null, name:'', acct:false}; groups=[]; activeGroup=null; rankData=null; store.set('az-pending',[]); auth=null;
        saveMe(); f.innerHTML=''; renderRank(); toastHome('Dados do ranking apagados'); return;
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
      saveMe(); f.innerHTML=''; renderRank(); loadRanking();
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
  document.querySelectorAll('#optMode button').forEach(b=>b.setAttribute('aria-pressed', b.dataset.v===mode));
  document.querySelectorAll('#optVar .choice').forEach(b=>b.setAttribute('aria-pressed', b.dataset.v===prefs.v));
  document.querySelectorAll('#optLen .choice').forEach(b=>b.setAttribute('aria-pressed', +b.dataset.v===prefs.len));
  document.querySelectorAll('#optDiff .choice').forEach(b=>b.setAttribute('aria-pressed', +b.dataset.v===prefs.tries));
  [4,5,6].forEach(n=>$('n'+n).textContent = fmt(SECRET[prefs.v][n].length)+' palavras');
  $('secSolo').hidden = mode!=='solo'; $('secDaily').hidden = mode!=='daily'; $('secDuel').hidden = mode!=='duel';
  $('optsLenDiff').hidden = mode==='daily' || (mode==='duel' && D && !D.finished);
  const u = Math.max(1, Math.round(prefs.tries/3));
  $('example').innerHTML = u>1
    ? `Com as opções escolhidas, acertar à ${u}.ª tentativa vale <b>${fmt(points(prefs.len,prefs.tries,u))} pontos</b>; à 1.ª vale ${fmt(points(prefs.len,prefs.tries,1))}.`
    : `Com as opções escolhidas, acertar à 1.ª tentativa vale <b>${fmt(points(prefs.len,prefs.tries,1))} pontos</b>; à última (${prefs.tries}.ª) vale ${fmt(points(prefs.len,prefs.tries,prefs.tries))}.`;
  if(mode==='solo') renderSolo(); else if(mode==='daily') renderDaily(); else renderDuelHome();
}
function renderSolo(){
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
function renderDaily(){
  const k=todayKey(), v=prefs.v, r=dailyRes(v,k), g=dailyGame(v);
  const playing = g && !g.done && g.day===k && g.v===v;
  let action;
  if(r){
    action=`<p class="dres">${r.won?`Acertou em <b>${int(r.tries)}/${DAILY_TRIES}</b>`:'Não acertou'} · <b>${fmt(r.points)} pts</b></p>${miniGrid(r.grid)}
      <div class="btns"><button class="btn" id="dShare">Partilhar resultado</button><button class="btn ghost" id="dView">Ver tabuleiro</button></div>
      <p class="muted">Nova palavra daqui a <span class="cd">${countdown()}</span>.</p>`;
  } else {
    action=`<button class="play" id="dPlay">${playing?'Continuar a palavra do dia':'Jogar a palavra do dia'}</button>
      <p class="muted">Só tem uma tentativa por dia. Nova palavra daqui a <span class="cd">${countdown()}</span>.</p>`;
  }
  $('dailyCard').innerHTML=`<div class="dhead"><h3>Palavra do dia #${dayNum(k)}</h3><span class="muted">${fmtDay(k)}</span></div>
    <p class="muted">5 letras · Normal (6 tentativas) · ${VLBL[v]} · até 300 pontos</p>${action}`;
  if($('dPlay')) $('dPlay').onclick=startDaily;
  if($('dShare')) $('dShare').onclick=()=>shareOrCopy(shareText(r,v,k), siteUrl(), 'Resultado copiado. Cole-o no WhatsApp.');
  if($('dView')) $('dView').onclick=()=>{ const dg=dailyGame(v); if(dg && dg.day===k){ S=dg; show('game'); } else toastHome('O tabuleiro deste dia já não está guardado neste aparelho.'); };
  const ds=getDstats(v);
  $('dailyStats').innerHTML=`<div><b>${int(ds.played)}</b><span>Dias</span></div><div><b>${ds.played?int(Math.round(ds.won*100/ds.played)):0}%</b><span>Vitórias</span></div><div><b>${shownStreak(ds,k)}</b><span>Sequência</span></div><div><b>${fmt(ds.pts)}</b><span>Pontos</span></div>`;
  $('dailyDist').innerHTML=distHTML('az-ddist-'+v, DAILY_TRIES, r ? (r.won?r.tries:'X') : null);
  renderRank();
  if(onlineOn() && activeGroup && !rankBusy && rankData===null && !rankMsg) loadRanking();
}
function startDaily(){
  const k=todayKey(), v=prefs.v;
  const dg=dailyGame(v); if(dg && dg.day===k){ S=dg; return show('game'); }
  const secret=dailyWord(v,k);
  S={mode:'daily', day:k, v, len:DAILY_LEN, tries:DAILY_TRIES, secret, key:norm(secret), guesses:[], cur:Array(DAILY_LEN).fill(''), pos:0, done:false, won:false};
  lastEnd=null; save(); show('game');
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

/* ---------------- Escolhas ---------------- */
function choose(id, field, parse){ $(id).addEventListener('click',e=>{ const b=e.target.closest('.choice'); if(!b) return; prefs[field]=parse(b.dataset.v); store.set('az-prefs2',prefs); if(field==='v'){ rankData=null; rankMsg=''; } renderHome(); }); }
choose('optVar','v',x=>x); choose('optLen','len',Number); choose('optDiff','tries',Number);
$('optMode').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; mode=b.dataset.v; store.set('az-mode',mode); renderHome(); });
$('play').onclick=()=>{
  const s=G.solo;
  if(s && !s.done && !differs()){ S=s; return show('game'); }
  const lost = inProgress() ? forfeit() : null;
  newGame();
  if(lost) toast(lost.finalPts>0 ? `Série terminada: ${fmt(lost.finalPts)} pts${lost.newRecord?' · novo recorde!':''}` : 'Palavra anterior contada como falhada', 2600);
};
$('back').onclick=()=>show('home');
/* Histórico: entrar no jogo cria uma entrada, para o botão voltar (Android/browser) regressar ao início em vez de sair */
const inGameState = () => { try{ return !!(history.state && history.state.az==='game'); }catch(e){ return false; } };
window.addEventListener('popstate',()=>{ const m=anyModal(); if(m){ closeModal(m,true); return; } if(screen==='game') show('home',true); });
function show(s, fromPop){
  try{
    if(!fromPop && s==='game' && !inGameState()) history.pushState({az:'game'},'');
    if(!fromPop && s==='home' && inGameState()){ history.back(); return; }   // o popstate trata do resto
  }catch(e){}
  screen=s; $('home').hidden = s!=='home'; $('game').hidden = s!=='game'; document.body.classList.toggle('ingame', s==='game'); if(s==='game'){ try{ document.activeElement && document.activeElement.blur(); }catch(e){} }
  if(s==='home'){ if(S && S.mode) mode = S.mode==='duel'?'duel':S.mode; store.set('az-mode',mode); renderHome(); } else render();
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
  document.querySelectorAll('#game .legend, #game .status').forEach(el=>el.hidden=handoff);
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
  $('left').innerHTML = S.done ? '' : `Faltam <b>${int(S.tries - S.guesses.length)}</b> de ${int(S.tries)}`;
  if(S.mode==='daily'){
    $('info').innerHTML = `<b>Palavra do dia #${dayNum(S.day)}</b> · ${VLBL[S.v]}`;
    const ds=getDstats(S.v);
    $('runPts').textContent = 'até 300 pts'; $('runWords').textContent = fmtDay(S.day); $('recLine').innerHTML = `Sequência <b>${shownStreak(ds,todayKey())}</b>`;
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
  $('back').textContent = S.mode==='solo' ? '← Opções' : '← Início';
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
      ${r?`<div><span class="gain">${r.points?'+'+fmt(r.points):'0'} pts</span>${r.won?`<div class="calc">300 × ${DAILY_TRIES-r.tries+1}/${DAILY_TRIES} (tentativas)</div>`:''}</div>`:''}
      <div class="btns"><button class="btn" id="dShare2">Partilhar resultado</button><button class="btn ghost" id="opts">Ver ranking</button></div>
      <p class="muted">Nova palavra daqui a <span class="cd">${countdown()}</span>.</p>`;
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
  if($('again')) $('again').onclick=()=>{ if(S.mode==='duel') duelNext(); else newGame(); };
  if($('opts')) $('opts').onclick=()=>show('home');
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
  if(!VALID[S.len].has(g)){ toast('Essa palavra não está no dicionário'); buzz('bad'); return shake(); }
  const res=score(g,S.key);
  const word = g===S.key ? S.secret : disp(g);
  S.guesses.push({key:g, word, res}); S.cur=Array(S.len).fill(''); S.pos=0;
  const row=S.guesses.length-1;
  if(res.every(x=>x==='ok')){ S.done=true; S.won=true; }
  else if(S.guesses.length>=S.tries){ S.done=true; }
  if(S.done){
    const used=S.guesses.length, gain=S.won?points(S.len,S.tries,used):0;
    const calc=`${BASE[S.len]} (${S.len} letras) × ${MULT[S.tries]} (${LBL[S.tries]}) × ${S.tries-used+1}/${S.tries} (tentativas)`;
    if(S.mode==='solo'){
      recordStats(S.won); incDist('az-dist-solo', S.won?used:'X');
      if(S.won){ RUN.pts+=gain; RUN.words++; lastEnd={gain, calc}; } else lastEnd=endRun();
    } else if(S.mode==='daily'){
      const grid=S.guesses.map(x=>x.res.map(c=>({ok:'g',near:'y',off:'r'}[c])).join('')).join('|');
      const r={points:gain, tries:used, won:S.won, grid};
      store.set(`az-dres-${S.v}-${S.day}`, r); incDist('az-ddist-'+S.v, S.won?used:'X');
      const ds=getDstats(S.v);
      ds.played++; ds.pts+=gain;
      if(S.won){ ds.won++; ds.streak = (ds.last===addDays(S.day,-1)) ? ds.streak+1 : 1; ds.best=Math.max(ds.best,ds.streak); ds.last=S.day; } else { ds.streak=0; ds.last=null; }
      store.set(dstatsKey(S.v),ds);
      if(onlineOn()){ const q=store.get('az-pending',[]); q.push({day:S.day, v:S.v, points:gain, tries:used, won:S.won, grid}); store.set('az-pending',q); }
      rankData=null; flushPending();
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
window.addEventListener('online',()=>{ flushPending().then(()=>{ if(screen==='home'&&mode==='daily') loadRanking(); }); });

window.claude?.hot?.snapshot?.(()=>({S,screen,RUN,lastEnd,D,mode}));
function start(data){
  if(data && data.S && data.S.secret){ S=data.S; if(data.RUN) RUN=data.RUN; if(data.D) D=data.D; lastEnd=data.lastEnd||null; show(data.screen||'game'); return; }
  if(data && data.D){ D=data.D; }
  if(data && data.screen==='game' && D && !data.S && (D.phase==='handoff'||D.phase==='final')){ show('game'); return; }
  if(G.solo && !G.solo.secret) G.solo=null;
  try{ if(inGameState() || (history.state && MODALS.includes(history.state.az))) history.replaceState(null,''); }catch(e){}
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
