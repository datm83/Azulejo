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
const fmt = n => Number(n||0).toLocaleString(LINGUA[prefs.v]);
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plural = (n,a,b) => n===1?a:b;
/* Segurança: tudo o que vem do localStorage ou do servidor e vai para innerHTML
   passa por esc() (texto) ou int() (números). */
const int = n => { n=Number(n); return Number.isFinite(n) ? Math.trunc(n) : 0; };
const azMsg = e => (e && typeof e.message==='string' && e.message.startsWith('AZ: ')) ? txt(e.message.slice(4)) : '';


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
let modalReturn={};   // v20: por janela, porque a escolha do ranking abre por cima do ranking
/* v18.2: versão e direitos no fundo do ecrã inicial e das Configurações.
   A versão vem de VERSION em assets/sw.js (o build.py troca 0.320); o ano é o do aparelho. */
const APP_VER='0.320';
['appFoot','appFoot2','appFoot3'].forEach(id=>{ const e=$(id); if(e) e.textContent=`Versão ${APP_VER} · © ${new Date().getFullYear()} Mitra Games`; });
/* v19: contacto para reportar erros. Vazio esconde a ligação do rodapé. */
const BUG_EMAIL='';
if(BUG_EMAIL && $('bugMail')){ $('bugMail').href=`mailto:${BUG_EMAIL}?subject=${encodeURIComponent('Azulejo das Palavras: erro na versão '+APP_VER)}`; $('bugMail').hidden=false; }
const MODALS=['priv','lbp','cqd','cqm','help','settings','lbm','fm'];   // v20: lbp = escolha do ranking, abre por cima do ranking (lbm); v18.1: fm = janela dos formulários (password, grupos, nome)
let skipPop=false;   // v18: fechar uma janela no jogo não pode voltar ao início (o popstate do history.back() é ignorado)
const anyModal = () => MODALS.find(m=>{ const el=$(m); return el && !el.hidden; }) || null;
function openModal(id, focusId){
  const h=$(id); if(!h || !h.hidden) return; const cur=anyModal(); if(cur && id!=='lbp' && id!=='priv' && id!=='cqd') closeModal(cur);
  modalReturn[id]=document.activeElement; h.hidden=false;
  try{ history.pushState({az:id},''); }catch(e){}
  setTimeout(()=>{ try{ $(focusId).focus({preventScroll:true}); }catch(e){} },30);
}
function closeModal(id, fromPop){
  const h=$(id); if(!h || h.hidden) return; h.hidden=true; if(id==='help' && $('lang').hidden) store.set('az-onboard',1);
  if(id==='fm') gateClosed();
  if(id==='lbm') lbNew=0;
  if(id==='cqm' && screen==='home' && view==='menu') renderMenu();
  if(!fromPop){ try{ if(history.state && history.state.az===id){ skipPop=true; history.back(); } }catch(e){} }
  try{ const r=modalReturn[id]; r && r.focus && r.focus({preventScroll:true}); }catch(e){}
}
/* Fecha e só depois continua: abrir outro ecrã antes de o history.back() acabar trocava o histórico. */
function closeThen(id, fn){ closeModal(id); if(skipPop) window.addEventListener('popstate',()=>fn(),{once:true}); else fn(); }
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
const idiomaDoAparelho = () => /^pt-br/i.test((navigator.languages||[])[0]||navigator.language||'') ? 'br' : 'pt';
let prefs = store.get('az-prefs2',null); const semIdioma=!isObj(prefs); if(semIdioma) prefs={v:idiomaDoAparelho(),len:5,tries:6};
if(!['pt','br'].includes(prefs.v)) prefs.v='pt';
/* ---------------- Idiomas da app (0.320) ----------------
   O código tem os textos em português de Portugal. Os outros idiomas estão em idiomas/<código>.json: a chave é o texto de Portugal,
   com {} no lugar dos valores, e só entra o que muda. O que faltar aparece como em Portugal. O build.py junta-os aqui e confere as chaves.
   Texto novo que mude no Brasil: passa pela função txt, aqui no código, e a tradução vai para o ficheiro. */
const TEXTOS={"br":{"Passa o comando":"Passa o controle","Jogar um Duelo até à última ronda.":"Jogar um Duelo até a última rodada.","Acertar uma palavra de 5 ou mais letras até à 3.ª tentativa.":"Acertar uma palavra de 5 ou mais letras até a 3ª tentativa.","Fiada de dez":"Fileira de dez","Por enviar para a sua conta. Segue quando houver internet.":"Falta enviar para a sua conta. Segue quando houver internet.","Guardadas na conta":"Salvas na conta","Guardadas só neste aparelho.":"Salvas só neste aparelho.","Criar password":"Criar senha","Por ganhar":"Falta ganhar","A uso no seu azulejo":"Em uso no seu azulejo","AZ: A sessão terminou. Entre outra vez com a sua password.":"AZ: A sessão expirou. Entre de novo com a sua senha.","A sessão terminou. Entre outra vez com a sua password.":"A sessão expirou. Entre de novo com a sua senha.","AZ: O ID mudou noutro separador. Tente outra vez.":"AZ: O ID mudou em outra aba. Tente de novo.","O ID {} tem agora uma password. Entre com ela ou escolha outro ID.":"O ID {} tem agora uma senha. Entre com ela ou escolha outro ID.","O ID {} deixou de estar ligado a este aparelho. Escreva-o outra vez ou escolha outro.":"O ID {} deixou de estar conectado a este aparelho. Digite-o de novo ou escolha outro.","O ID {} já não existia no servidor: sem password, é apagado após 90 dias sem uso. Foi criado de novo, sem pontos.":"O ID {} já não existia no servidor: sem senha, é apagado após 90 dias sem uso. Foi criado de novo, sem pontos.","Sem ligação à internet. Tente quando voltar a ligar.":"Sem conexão com a internet. Tente quando voltar a conectar.","Esconder password":"Esconder senha","Mostrar password":"Mostrar senha","Sem password, qualquer pessoa que escreva este ID pode entrar nele ou ficar com ele. Após 90 dias sem se ligar, o ID e os pontos são apagados.":"Sem senha, qualquer pessoa que escreva este ID pode entrar nele ou ficar com ele. Após 90 dias sem se conectar, o ID e os pontos são apagados.","Pelo menos 8 caracteres. Não use só números, o seu ID nem uma password comum. Três palavras juntas funcionam bem.":"Pelo menos 8 caracteres. Não use só números, o seu ID nem uma senha comum. Três palavras juntas funcionam bem.","Crie uma password para aparecer no ranking":"Crie uma senha para aparecer no ranking","Crie uma password para":"Crie uma senha para","Aqui precisa também de uma password.":"Aqui precisa também de uma senha.","A password é opcional.":"A senha é opcional.","Se já tem um, escreva-o para entrar.":"Se já tem um, digite-o para entrar.","Escreva o seu ID. É o nome que os outros jogadores vão ver no ranking.":"Digite o seu ID. É o nome que os outros jogadores vão ver no ranking.","Quer protegê-lo com uma password?":"Quer protegê-lo com uma senha?","Continuar sem password":"Continuar sem senha","Joga na mesma, mas os pontos ficam fora do ranking até criar uma.":"Dá para jogar, mas os pontos ficam fora do ranking até criar uma.","já existe, sem password.":"já existe, sem senha.","Se é você, recomendamos criar uma password.":"Se é você, recomendamos criar uma senha.","Sou eu, criar password":"Sou eu, criar senha","Sou eu, continuar sem password":"Sou eu, continuar sem senha","pts guardados":"pts salvos","só para IDs com password.":"só para IDs com senha.","Password (mín. 8 caracteres)":"Senha (mín. 8 caracteres)","Password":"Senha","Repetir a password":"Repetir a senha","Se foi agora que criou a password, ela ficou guardada: entre com ela.":"Se foi agora que criou a senha, ela ficou salva: entre com ela.","Introduza a password para entrar neste aparelho.":"Digite a senha para entrar neste aparelho.","Esqueci-me da password":"Esqueci a senha",", introduza o código de recuperação que guardou quando criou a conta e escolha uma password nova.":", digite o código de recuperação que guardou quando criou a conta e escolha uma senha nova.","Password nova (mín. 8 caracteres)":"Senha nova (mín. 8 caracteres)","Password nova":"Senha nova","Repetir a password nova":"Repetir a senha nova","Mudar password e entrar":"Mudar senha e entrar","É a única forma de recuperar a password se a esquecer. Guarde-o num sítio seguro (por exemplo, no gestor de passwords). Não o voltamos a mostrar.":"É a única forma de recuperar a senha caso a esqueça. Guarde-o em um lugar seguro (por exemplo, no gerenciador de senhas). Ele não será mostrado de novo.","O ID {} já está a ser usado. Escolha outro.":"O ID {} já está em uso. Escolha outro.","As passwords não são iguais.":"As senhas não são iguais.","A password precisa de pelo menos 8 caracteres.":"A senha precisa de pelo menos 8 caracteres.","guardar as conquistas":"salvar as conquistas","Guardar as conquistas na conta é":"Salvar as conquistas na conta é","Os {} pts que tinha guardados já contam.":"Os {} pts que tinha salvos já contam.","O ranking online ainda não está ligado nesta versão do jogo. A palavra do dia funciona na mesma, e pode partilhar o resultado com os amigos.":"O ranking online ainda não está ativo nesta versão do jogo. A palavra do dia funciona do mesmo jeito, e pode compartilhar o resultado com os amigos.","Ligado como":"Login feito como","A jogar como":"Jogando como","Os pontos de cada dia somam-se sempre. Veja os melhores da semana, do mês, do ano e desde sempre.":"Os pontos de cada dia são sempre somados. Veja os melhores da semana, do mês, do ano e desde sempre.","Crie uma password para entrar no ranking":"Crie uma senha para entrar no ranking","como {}, fora do ranking. Aparecem assim que criar a password.":"como {}, fora do ranking. Aparecem assim que criar a senha.","Joga na mesma, mas os pontos ficam guardados fora do ranking até criar uma.":"Dá para jogar, mas os pontos ficam salvos fora do ranking até criar uma.","resultado por enviar":"resultado a enviar","resultados por enviar":"resultados a enviar","Mudar password":"Mudar senha","Terminar sessão":"Sair da conta","Guardar nome":"Salvar nome","Password atual":"Senha atual","Os outros aparelhos ligados a esta conta terão de entrar outra vez.":"Os outros aparelhos conectados a esta conta precisarão entrar de novo.","Terminar a sessão neste aparelho? Os seus pontos ficam guardados na conta e voltam quando entrar outra vez.":"Sair da conta neste aparelho? Os seus pontos ficam salvos na conta e voltam quando entrar de novo.","Deixar de usar o ID {} neste aparelho? Para voltar, escreva-o outra vez.":"Parar de usar o ID {} neste aparelho? Para voltar, digite-o de novo.","Apagar do servidor o seu ID, os amigos, as séries online, os grupos antigos e todos os seus resultados? Não pode ser desfeito. Os resultados guardados neste aparelho mantêm-se.":"Apagar do servidor o seu ID, os amigos, as séries online, os grupos antigos e todos os seus resultados? Não pode ser desfeito. Os resultados salvos neste aparelho continuam salvos.","Password alterada":"Senha alterada","Sessão terminada":"Você saiu da conta","Já não está a usar esse ID":"Você não usa mais esse ID","Hoje não acertou. Amanhã há outra.":"Hoje não acertou. Amanhã tem outra.","pts guardados, fora do ranking":"pts salvos, fora do ranking","Sem password: joga fora do ranking":"Sem senha: joga fora do ranking","Partilhar resultado":"Compartilhar resultado","a decorrer":"em andamento","2 a 4, à vez":"2 a 4, um por vez","Elétrico":"Bonde","Não foi possível abrir esta imagem. Experimente outra.":"Não foi possível abrir esta imagem. Tente outra.","Não há espaço neste aparelho para guardar a foto.":"Não há espaço neste aparelho para salvar a foto.","Foto guardada neste aparelho":"Foto salva neste aparelho","Arraste a foto para a centrar. De perto vê-se melhor.":"Arraste a foto para centralizar. De perto fica melhor.","Sem sessão":"Sem login","Com sessão":"Login feito","Sem sessão iniciada. Entrar ou criar conta":"Sem login. Entrar ou criar conta","Sessão iniciada como {}. Abrir a conta":"Login feito como {}. Abrir a conta","A jogar como {}, sem password. Abrir a conta":"Jogando como {}, sem senha. Abrir a conta","Os outros jogadores ainda veem o desenho anterior. Muda para a letra quando houver ligação.":"Os outros jogadores ainda veem o desenho anterior. Muda para a letra quando houver conexão.","Não foi possível guardar a {}.":"Não foi possível salvar a {}.","Sem ligação à internet. A {} não mudou.":"Sem conexão com a internet. A {} não mudou.","Esta versão do jogo não está ligada ao servidor, por isso não tem contas.":"Esta versão do jogo não está conectada ao servidor, por isso não tem contas.","Sessão iniciada":"Login feito","A jogar sem password":"Jogando sem senha","Proteja o seu ID com uma password":"Proteja o seu ID com uma senha",", com os {} pts que já tem guardados":", com os {} pts que já tem salvos","Com as opções escolhidas, acertar à {}.ª tentativa vale":"Com as opções escolhidas, acertar na {}ª tentativa vale","; à 1.ª vale {}.":"; na 1ª vale {}.","Com as opções escolhidas, acertar à 1.ª tentativa vale":"Com as opções escolhidas, acertar na 1ª tentativa vale","; à última ({}.ª) vale {}.":"; na última ({}ª) vale {}.","Sem ligação à internet. A palavra do dia precisa de internet.":"Sem conexão com a internet. A palavra do dia precisa de internet.","Esta versão não está ligada ao servidor, por isso não tem palavra do dia.":"Esta versão não está conectada ao servidor, por isso não tem palavra do dia.","A abrir…":"Abrindo…","Resultado copiado. Cole-o no WhatsApp.":"Resultado copiado. Cole no WhatsApp.","O tabuleiro deste dia já não está guardado neste aparelho.":"O tabuleiro deste dia já não está salvo neste aparelho.","Duelo a decorrer":"Duelo em andamento","Ronda {} de":"Rodada {} de","Terminar duelo":"Encerrar duelo","Terminar o duelo agora? O placar atual fica como resultado final.":"Encerrar o duelo agora? O placar atual fica como resultado final.","Terminar":"Encerrar","Joguem à vez no mesmo telemóvel. Cada jogador tem a sua palavra em cada ronda, com as opções escolhidas acima. Ganha quem somar mais pontos.":"Joguem um por vez no mesmo celular. Cada jogador tem a sua palavra em cada rodada, com as opções escolhidas acima. Ganha quem somar mais pontos.","Rondas":"Rodadas","Terminado na ronda {} de":"Encerrado na rodada {} de","ronda":"rodada","rondas":"rodadas","Passe o telemóvel a {}. A palavra só aparece depois de carregar em Começar.":"Passe o celular a {}. A palavra só aparece depois de tocar em Começar.","A decorrer":"Em andamento","Sem ligação à internet. A competição precisa de internet.":"Sem conexão com a internet. A competição precisa de internet.","A competição precisa do ranking online, que não está ligado nesta versão do jogo.":"A competição precisa do ranking online, que não está ativo nesta versão do jogo.","Para criar ou entrar numa competição precisa de um ID. É o nome que os outros jogadores vão ver.":"Para criar ou entrar em uma competição precisa de um ID. É o nome que os outros jogadores vão ver.","Ligado":"Login feito","A jogar":"Jogando","Até 10 amigos, cada um no seu telemóvel, jogam as mesmas palavras dentro de um prazo. Quem cria inicia a competição; depois disso ninguém mais entra.":"Até 10 amigos, cada um no seu celular, jogam as mesmas palavras dentro de um prazo. Quem cria inicia a competição; depois disso ninguém mais entra.","A carregar…":"Carregando…","Cada palavra conta a partir do momento em que a abre. Uma palavra a meio quando o prazo acabar vale 0.":"Cada palavra conta a partir do momento em que a abre. Uma palavra em andamento quando o prazo acabar vale 0.","Tirar da lista":"Remover da lista","Entra na minha competição no Azulejo das Palavras: {} palavras em {}.":"Entre na minha competição no Azulejo das Palavras: {} palavras em {}.","Convite copiado. Cole-o no WhatsApp.":"Convite copiado. Cole no WhatsApp.","Cancelar a competição? Os outros jogadores deixam de poder jogar.":"Cancelar a competição? Os outros jogadores não poderão mais jogar.","Tirar esta competição da sua lista?":"Remover esta competição da sua lista?","A tentativa anterior já tinha ficado registada.":"A tentativa anterior já tinha ficado registrada.","A palavra anterior já ficou registada. Esta é a seguinte.":"A palavra anterior já ficou registrada. Esta é a seguinte.","Sem ligação à internet. O Sozinho online precisa de internet.":"Sem conexão com a internet. O Sozinho online precisa de internet.","O Sozinho online precisa do ranking online, que não está ligado nesta versão do jogo. Pode jogar no aparelho.":"O Sozinho online precisa do ranking online, que não está ativo nesta versão do jogo. Pode jogar no aparelho.","Conta para o ranking global, com amigos. Só entram IDs com password. O seu ID":"Conta para o ranking global, com amigos. Só entram IDs com senha. O seu ID","ainda não tem password.":"ainda não tem senha.","Conta para o ranking global, com amigos. Só entram IDs com password: entre na sua conta ou crie uma.":"Conta para o ranking global, com amigos. Só entram IDs com senha: entre na sua conta ou crie uma.","Ainda não há série a decorrer nesta combinação.":"Ainda não há série em andamento nesta combinação.","Sem ligação à internet. O ranking aparece quando voltar a ligar.":"Sem conexão com a internet. O ranking aparece quando voltar a conectar.","O ranking e os amigos são só para IDs com password. Entre na sua conta no menu.":"O ranking e os amigos são só para IDs com senha. Entre na sua conta no menu.","Experimente outra escolha em «Mudar».":"Tente outra escolha em “Mudar”.","Os pontos de cada dia somam-se sempre.":"Os pontos de cada dia são sempre somados.","A sua foto só aparece a si:":"A sua foto só aparece para você:","Adicione um amigo pelo ID. A pessoa tem de aceitar. Só IDs com password.":"Adicione um amigo pelo ID. A pessoa precisa aceitar. Só IDs com senha.","Escreva o ID do amigo.":"Digite o ID do amigo.","· Ronda {}/":"· Rodada {}/","existe noutro lugar":"existe em outro lugar","Não foi desta.":"Não foi desta vez.","Pontos guardados, fora do ranking.":"Pontos salvos, fora do ranking.","Crie uma password e os {} pts de {} passam a aparecer.":"Crie uma senha e os {} pts de {} passam a aparecer.","Crie uma password para aparecer.":"Crie uma senha para aparecer.","A palavra fica secreta até ao fim da competição, para não ajudar ninguém.":"A palavra fica secreta até o fim da competição, para não ajudar ninguém.",": a letra existe, mas noutro lugar.":": a letra existe, mas em outro lugar.","Toque numa casa para escrever nessa posição. O botão ⌫ apaga a letra selecionada e":"Toque em uma casa para escrever nessa posição. O botão ⌫ apaga a letra selecionada e","começa logo e os outros modos abrem primeiro as opções. Com uma série a meio,":"começa logo e os outros modos abrem primeiro as opções. Com uma série em andamento,",": as mesmas regras, mas a palavra vem do servidor e a série conta para o ranking (semana, mês, ano e desde sempre; todos ou só amigos). Precisa de um ID com password e de internet.":": as mesmas regras, mas a palavra vem do servidor e a série conta para o ranking (semana, mês, ano e desde sempre; todos ou só amigos). Precisa de um ID com senha e de internet.",": a mesma palavra para todos, uma vez por dia. O tamanho (4 a 7 letras) e a dificuldade mudam todos os dias, e os pontos seguem a mesma fórmula do Sozinho. A palavra é sorteada e avaliada no servidor, por isso precisa de internet e de um ID. Os pontos somam-se sempre, e o ranking mostra os melhores da semana, do mês, do ano e desde sempre. Para aparecer no ranking, o ID precisa de password: sem ela, os pontos ficam guardados e entram quando a criar.":": a mesma palavra para todos, uma vez por dia. O tamanho (4 a 7 letras) e a dificuldade mudam todos os dias, e os pontos seguem a mesma fórmula do Sozinho. A palavra é sorteada e avaliada no servidor, por isso precisa de internet e de um ID. Os pontos são sempre somados, e o ranking mostra os melhores da semana, do mês, do ano e desde sempre. Para aparecer no ranking, o ID precisa de senha: sem ela, os pontos ficam salvos e entram quando a criar.","ID sem password":"ID sem senha",": qualquer pessoa que escreva esse ID pode entrar nele, ou criar a password e ficar com ele. Passados 90 dias sem se ligar, é apagado com todos os pontos.":": qualquer pessoa que escreva esse ID pode entrar nele, ou criar a senha e ficar com ele. Depois de 90 dias sem se conectar, é apagado com todos os pontos.",": 2 a 4 jogadores à vez no mesmo telemóvel. Cada um tem a sua palavra em cada ronda e ganha quem somar mais pontos.":": 2 a 4 jogadores, um por vez, no mesmo celular. Cada um tem a sua palavra em cada rodada e ganha quem somar mais pontos.",": até 10 amigos, cada um no seu telemóvel, jogam as mesmas 5, 10 ou 20 palavras, pela mesma ordem e com tamanho e dificuldade variados, dentro de um prazo (1 dia, 1 semana ou 1 mês). Quem cria a competição inicia-a quando todos tiverem entrado; a partir daí ninguém mais entra. Ganha quem somar mais pontos.":": até 10 amigos, cada um no seu celular, jogam as mesmas 5, 10 ou 20 palavras, pela mesma ordem e com tamanho e dificuldade variados, dentro de um prazo (1 dia, 1 semana ou 1 mês). Quem cria a competição a inicia quando todos tiverem entrado; a partir daí ninguém mais entra. Ganha quem somar mais pontos.",": 13 peças para ganhar em qualquer modo. Com password, ficam guardadas na sua conta. Sem password, só neste aparelho.":": 13 peças para ganhar em qualquer modo. Com senha, ficam salvas na sua conta. Sem senha, só neste aparelho.","Toque numa peça":"Toque em uma peça","Muda os textos da app, as palavras de todos os modos e os rankings que vê.":"Muda os textos do app, as palavras de todos os modos e os rankings que você vê.","Modo daltónico":"Modo daltônico","Há um jogo a meio. Mudar as opções conta como palavra falhada e termina a série.":"Há um jogo em andamento. Mudar as opções conta como palavra falhada e termina a série.","Reportar erro":"Relatar erro","Existe, noutro lugar":"Existe, em outro lugar","A app Azulejo das Palavras é feita e mantida pela":"O app Azulejo das Palavras é feito e mantido pela","Os modos Sozinho (no aparelho) e Duelo funcionam sem registo e sem internet. O progresso, as estatísticas, as conquistas e as definições ficam guardados no aparelho e não são enviados para o nosso servidor. A exceção são as conquistas de quem tem um ID com password (ponto 3).":"Os modos Sozinho (no aparelho) e Duelo funcionam sem cadastro e sem internet. O progresso, as estatísticas, as conquistas e as configurações ficam salvos no aparelho e não são enviados para o nosso servidor. A exceção são as conquistas de quem tem um ID com senha (ponto 3).","no seu azulejo, ela fica só neste aparelho: não a enviamos, e os outros jogadores veem só a letra do seu ID. A app só recebe a imagem que escolher e guarda apenas o recorte. Sai ao tocar em «Apagar a foto», ao terminar a sessão ou ao apagar a conta.":"no seu azulejo, ela fica só neste aparelho: não a enviamos, e os outros jogadores veem só a letra do seu ID. O app só recebe a imagem que escolher e guarda apenas o recorte. Sai ao tocar em “Apagar a foto”, ao sair da conta ou ao apagar a conta.","Em Android, se tiver a cópia de segurança do Google ligada, estes dados podem ir para a sua conta Google, cifrados de ponta a ponta. Não temos acesso a essa cópia. Pode desligá-la nas definições do telemóvel.":"No Android, se tiver o backup do Google ativado, estes dados podem ir para a sua conta Google, criptografados de ponta a ponta. Não temos acesso a esse backup. Pode desativá-lo nas configurações do celular.","A Palavra do dia, a Competição, o Sozinho online, o ranking e os amigos precisam de internet e de um ID. Só ao usá-los é que a app envia para o servidor:":"A Palavra do dia, a Competição, o Sozinho online, o ranking e os amigos precisam de internet e de um ID. Só ao usá-los é que o app envia para o servidor:","(nome de jogador). Escolha uma alcunha, não o seu nome completo. Se tiver conta, também a cor e o desenho do seu azulejo e a data da última ligação.":"(nome de jogador). Escolha um apelido, não o seu nome completo. Se tiver conta, também a cor e o desenho do seu azulejo e a data da última conexão.","Se criar uma password:":"Se criar uma senha:","a password e o código de recuperação, guardados de forma que ninguém os consegue ler, nem nós (bcrypt), e as sessões abertas em cada aparelho.":"a senha e o código de recuperação, salvos de forma que ninguém os consegue ler, nem nós (bcrypt), e as sessões abertas em cada aparelho.","(só IDs com password): as que ganhou e o dia, quantas palavras acertou e quantas Palavras do dia terminou em cada aparelho, em todos os modos, e um código aleatório por aparelho. Só o próprio vê a lista. Se usar no azulejo um desenho ganho com uma conquista, os outros jogadores veem esse desenho.":"(só IDs com senha): as que ganhou e o dia, quantas palavras acertou e quantas Palavras do dia terminou em cada aparelho, em todos os modos, e um código aleatório por aparelho. Só o próprio vê a lista. Se usar no azulejo um desenho ganho com uma conquista, os outros jogadores veem esse desenho.","as palavras que tentar, o dia, o idioma, os pontos, o número de tentativas, a grelha de cores e o tempo que demorou.":"as palavras que tentar, o dia, o idioma, os pontos, o número de tentativas, a grade de cores e o tempo que demorou.","criados em versões antigas: código, nome e membros. Já não aparecem na app.":"criados em versões antigas: código, nome e membros. Já não aparecem no app.","Para travar abusos, o servidor guarda durante cerca de 2 dias um resumo do endereço IP, feito com uma chave secreta. O IP em si não fica guardado na nossa base de dados.":"Para travar abusos, o servidor guarda durante cerca de 2 dias um resumo do endereço IP, feito com uma chave secreta. O IP em si não fica salvo na nossa base de dados.","Não pedimos e-mail, telefone, localização nem contactos. Não há publicidade, estatísticas de utilização, perfis nem venda de dados.":"Não pedimos e-mail, telefone, localização nem contatos. Não há publicidade, estatísticas de uso, perfis nem venda de dados.","(só IDs com password): o seu ID, o seu azulejo (a cor e a letra ou o desenho, nunca a foto), os pontos somados na Palavra do dia, os dias jogados e as suas melhores séries. Veem-no os outros jogadores com conta.":"(só IDs com senha): o seu ID, o seu azulejo (a cor e a letra ou o desenho, nunca a foto), os pontos somados na Palavra do dia, os dias jogados e as suas melhores séries. Quem vê são os outros jogadores com conta.","quem escrever o seu ID pode enviar-lhe um pedido. Pode recusá-lo. Nos pedidos e na lista de amigos, a outra pessoa vê o seu ID e o seu azulejo.":"quem escrever o seu ID pode enviar um pedido a você. Pode recusá-lo. Nos pedidos e na lista de amigos, a outra pessoa vê o seu ID e o seu azulejo.","Para lhe prestar o serviço que pediu ao jogar online (artigo 6.º, n.º 1, alínea b) do RGPD). O resumo do IP serve o nosso interesse legítimo de proteger o servidor (alínea f)).":"Para prestar o serviço que pediu ao jogar online (artigo 6.º, n.º 1, alínea b) do RGPD e, no Brasil, artigo 7.º, V, da LGPD). O resumo do IP serve o nosso interesse legítimo de proteger o servidor (alínea f) do RGPD e artigo 7.º, IX, da LGPD).",", em servidores na Irlanda (União Europeia), com ligações que passam pela rede da Cloudflare. Tratam os dados por nossa conta. Eventuais transferências para fora da União Europeia estão cobertas pelo EU-US Data Privacy Framework ou por cláusulas contratuais-tipo.":", em servidores na Irlanda (União Europeia), com conexões que passam pela rede da Cloudflare. Tratam os dados por nossa conta. Eventuais transferências para fora da União Europeia estão cobertas pelo EU-US Data Privacy Framework ou por cláusulas contratuais-tipo.","ID sem password:":"ID sem senha:","é apagado, com tudo o que tem, após 90 dias sem se ligar. Até lá, qualquer pessoa que escreva esse ID pode entrar nele, ver os pontos e as competições, ou criar uma password e ficar com ele.":"é apagado, com tudo o que tem, após 90 dias sem se conectar. Até lá, qualquer pessoa que escreva esse ID pode entrar nele, ver os pontos e as competições, ou criar uma senha e ficar com ele.","ID com password:":"ID com senha:","fica guardado até o apagar.":"fica salvo até o apagar.","no menu, toque na sua conta (no canto de cima) e em «Apagar a conta e os dados». O ID, os resultados, as conquistas e os amigos saem logo do servidor. Os dados que estão só no aparelho saem ao desinstalar a app.":"no menu, toque na sua conta (no canto de cima) e em “Apagar a conta e os dados”. O ID, os resultados, as conquistas e os amigos saem logo do servidor. Os dados que estão só no aparelho saem ao desinstalar o app.","pode mudar o ID em «Mudar nome», na sua conta.":"pode mudar o ID em “Mudar nome”, na sua conta.","Pedir uma cópia, limitar ou opor-se,":"Pedir uma cópia, limitar ou se opor,","ou apagar se já não tiver a app: use o contacto do ponto 1.":"ou apagar se já não tiver o app: use o contato do ponto 1.","Pode apresentar queixa à Comissão Nacional de Proteção de Dados (CNPD).":"Pode apresentar reclamação à Agência Nacional de Proteção de Dados (ANPD), no Brasil, ou à Comissão Nacional de Proteção de Dados (CNPD), em Portugal.","A app não pede a idade. Quem tiver menos de 13 anos deve jogar online só com autorização dos pais e sempre com uma alcunha.":"O app não pede a idade. Quem tiver menos de 13 anos deve jogar online só com autorização dos pais e sempre com um apelido.","Todas as ligações são cifradas (HTTPS). O servidor só aceita pedidos por funções próprias, com limites de utilização, e ninguém acede às tabelas diretamente. Se esta política mudar, a nova versão aparece aqui, com a data no topo.":"Todas as conexões são criptografadas (HTTPS). O servidor só aceita pedidos por funções próprias, com limites de uso, e ninguém acessa as tabelas diretamente. Se esta política mudar, a nova versão aparece aqui, com a data no topo.","A palavra do dia mudou. Abra a palavra outra vez.":"A palavra do dia mudou. Abra a palavra de novo.","A password atual está incorreta.":"A senha atual está incorreta.","A password está incorreta.":"A senha está incorreta.","A password não pode ser igual ao ID, nem ao ID com números.":"A senha não pode ser igual ao ID, nem ao ID com números.","A password não pode ter só números. Junte letras.":"A senha não pode ter só números. Junte letras.","A password é demasiado longa (máximo 72 caracteres).":"A senha é longa demais (máximo 72 caracteres).","Demasiadas tentativas. Tente daqui a 15 minutos.":"Muitas tentativas. Tente daqui a 15 minutos.","Demasiados pedidos. Tente de novo mais tarde.":"Muitos pedidos. Tente de novo mais tarde.","Essa password é fácil de adivinhar. Experimente juntar três palavras.":"Essa senha é fácil de adivinhar. Tente juntar três palavras.","Esse ID já está a ser usado. Escolha outro.":"Esse ID já está em uso. Escolha outro.","Esse ID já tem conta. Entre com a password.":"Esse ID já tem conta. Entre com a senha.","Esse ID já é de uma conta. Entre com a password ou escolha outro ID.":"Esse ID já é de uma conta. Entre com a senha ou escolha outro ID.","ID ou password incorretos.":"ID ou senha incorretos.","Já existe alguém com esse nome num dos seus grupos.":"Já existe alguém com esse nome em um dos seus grupos.","Já há um jogador com o seu nome nesta competição. Mude de nome e tente outra vez.":"Já há um jogador com o seu nome nesta competição. Mude de nome e tente de novo.","Não está a jogar esta competição.":"Você não está jogando esta competição.","Não há nenhuma conta com esse ID. Só se podem adicionar IDs com password.":"Não há nenhuma conta com esse ID. Só se podem adicionar IDs com senha.","O jogo desta palavra mudou (outro aparelho ou falha de ligação). Abra a palavra outra vez.":"O jogo desta palavra mudou (outro aparelho ou falha de conexão). Abra a palavra de novo.","O nome precisa de pelo menos 2 letras de A a Z ou algarismos.":"O nome precisa de pelo menos 2 letras de A a Z ou números.","Precisa de um ID com password para jogar online, ver o ranking e ter amigos.":"Precisa de um ID com senha para jogar online, ver o ranking e ter amigos.","Use só letras, algarismos, espaços e . _ ":"Use só letras, números, espaços e . _ ",", sem fins comerciais. Contacto: o e-mail indicado na página da app, na loja onde a instalou.":", sem fins comerciais. Contato: o e-mail indicado na página do app, na loja onde o instalou.",", sem fins comerciais. Contacto:":", sem fins comerciais. Contato:"}};
const LINGUA={pt:'pt-PT',br:'pt-BR'};   // para os números, as datas e o leitor de ecrã
function txt(s,...x){
  const k=typeof s==='string'?s:s.join('{}'), r=(TEXTOS[prefs.v]||{})[k]||k; let i=0;
  return x.length ? r.replace(/\{\}/g,()=>x[i++]) : r;
}
let fixos=null, idiomaPosto='';
function lerFixos(){
  fixos=[]; const tem=k=>Object.values(TEXTOS).some(t=>k in t), w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  while(w.nextNode()){ const n=w.currentNode, k=n.nodeValue.trim(); if(k && tem(k) && !n.parentElement.closest('script,style')) fixos.push([k,n.nodeValue,v=>{ n.nodeValue=v; }]); }
  document.querySelectorAll('[aria-label],[placeholder]').forEach(e=>['aria-label','placeholder'].forEach(a=>{ const k=e.getAttribute(a); if(k && tem(k)) fixos.push([k,k,v=>e.setAttribute(a,v)]); }));
}
function aplicaIdioma(){
  if(idiomaPosto===prefs.v) return; if(!fixos) lerFixos(); idiomaPosto=prefs.v;
  document.querySelectorAll('.flnow use').forEach(u=>u.setAttribute('href','#fl-'+prefs.v));
  document.documentElement.lang=LINGUA[prefs.v]; fixos.forEach(([k,o,poe])=>poe(o.replace(k,()=>txt(k))));
}
aplicaIdioma();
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
const dailyGame = v => { const g=loadGame('az-dcur-'+v); return g && g.day && (!g.owner || g.owner===me.id) ? g : null; };
const GKEY = {solo:'az-cur', daily:'az-dcur', duel:'az-dgame'};
let S = null, screen = 'home';
/* 0.200: vários separadores (ou a app instalada e o browser) partilham o armazenamento do aparelho.
   az-me, az-run e az-duel vivem em memória, por isso cada separador lembra-se do que leu e do que gravou:
   só grava o que ele próprio mudou, e syncTabs() traz o que os outros mudaram. */
const visto={}, gravado={};
const cru = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
function lerPart(k){ const v=store.get(k,null); visto[k]=cru(k); return v; }
function guardaPart(k,v){ const t=JSON.stringify(v); if(gravado[k]===t) return; gravado[k]=t; store.set(k,v); visto[k]=cru(k); }
const mudouFora = k => { const t=cru(k); return t!==null && t!==visto[k]; };
function okRun(x){ return isObj(x) && typeof x.pts==='number' ? x : {pts:0, words:0}; }
function okDuel(D){ return isObj(D) && Array.isArray(D.players) && D.players.length>=2 && D.players.every(p=>isObj(p) && typeof p.pts==='number') && [4,5,6,7].includes(D.len) && [4,6,10].includes(D.tries) && D.turn>=0 && D.turn<D.players.length ? D : null; }
let RUN = okRun(lerPart('az-run')); gravado['az-run']=JSON.stringify(RUN);
let D = okDuel(lerPart('az-duel')); gravado['az-duel']=JSON.stringify(D);           // estado do duelo
function save(){ if(S && S.mode!=='comp' && S.mode!=='online'){ G[S.mode]=S; store.set(S.mode==='daily' ? 'az-dcur-'+S.v : GKEY[S.mode], S); } guardaPart('az-run', RUN); guardaPart('az-duel', D); }

/* ---------------- 0.300: conquistas ----------------
   ID com password: ficam na conta, no servidor (achievements_sync), com uma cópia no aparelho (az-conq-ID) para jogar sem internet.
   Sem password, ou sem ID: ficam só no aparelho (az-conq). Quando a pessoa entra numa conta, passam para ela, uma única vez.
   Uma conquista ganha nunca se perde. Nenhuma pede dias seguidos. A 13.ª ganha-se com as outras 12.
   A lista serve para Portugal e Brasil; os nomes que mudam estão em idiomas/br.json. */
const CQ=[
  ['peca','Primeira peça','f','Acertar uma palavra, em qualquer modo.','<text x="32" y="44" font-size="34">A</text>'],
  ['dia','Bom dia','f','Terminar uma Palavra do dia, certa ou errada.','<circle cx="32" cy="33" r="8.5" fill="currentColor"/><path d="M32 14v6M32 46v6M13 33h6M45 33h6M18.6 19.6l4.2 4.2M41.2 42.2l4.2 4.2M18.6 46.4l4.2-4.2M41.2 23.8l4.2-4.2"/>'],
  ['linha','Três em linha','f','Acertar 3 palavras seguidas no Sozinho.','<path d="M12 26h10v12H12zM27 26h10v12H27zM42 26h10v12H42z" fill="currentColor" stroke-width="1.5"/>'],
  ['passa','Passa o comando','f','Jogar um Duelo até à última ronda.','<path d="M22 21h20c8 0 11 9 11 17 0 7-6 9-10 4l-3-4H24l-3 4c-4 5-10 3-10-4 0-8 3-17 11-17Z"/><path d="M23 26v7M19.5 29.5h7"/><g fill="currentColor" stroke="none"><circle cx="39" cy="31.500" r="2.300"/><circle cx="43.500" cy="27" r="2.300"/></g>'],
  ['medidas','Quatro medidas','f','Acertar uma palavra de 4 letras, uma de 5, uma de 6 e uma de 7.','<path d="M17 20h15M17 28h19.5M17 36h24.5M17 44h30" stroke-width="5"/>'],
  ['olho','Olho certeiro','m','Acertar uma palavra de 5 ou mais letras até à 3.ª tentativa.','<circle cx="32" cy="32" r="17"/><circle cx="32" cy="32" r="9"/><circle cx="32" cy="32" r="2.6" fill="currentColor"/>'],
  ['fio','Por um fio','m','Acertar na última tentativa.','<path d="M32 10v20"/><path d="M22 30h20v20H22z" fill="currentColor"/>'],
  ['manhas','Vinte manhãs','m','Terminar 20 Palavras do dia, em quaisquer dias.','<rect x="15" y="18" width="34" height="30" rx="4"/><path d="M15 27h34M24 13v8M40 13v8"/><text x="32" y="43.5" font-size="14.5">20</text>',['d',20]],
  ['cem','Cem peças','m','Acertar 100 palavras, em qualquer modo.','<text x="32" y="40.5" font-size="24">100</text>',['w',100]],
  ['fiada','Fiada de dez','d','Acertar 10 palavras seguidas no Sozinho.','<text x="32" y="36" font-size="26">10</text><path d="M16 45h32" stroke-width="4" stroke-dasharray="1.5 6"/>'],
  ['rede','Sem rede','d','Acertar uma palavra de 7 letras no Difícil, só com 4 tentativas.','<text x="32" y="37" font-size="27">7</text><g fill="currentColor" stroke="none"><circle cx="18.5" cy="46" r="3"/><circle cx="27.5" cy="46" r="3"/><circle cx="36.5" cy="46" r="3"/><circle cx="45.5" cy="46" r="3"/></g>'],
  ['parede','Parede inteira','d','Acertar 500 palavras, em qualquer modo.','<path d="M14 18h36v28H14zM14 27.3h36M14 36.6h36M26 18v9.3M38 18v9.3M20 27.3v9.3M32 27.3v9.3M44 27.3v9.3M26 36.6V46M38 36.6V46"/>',['w',500]],
  ['tudo','Mestre azulejador','o','Ganhar as outras 12 conquistas.','<path d="M32 13l5.600 12.200 13.300 1.500-9.900 9 2.700 13.100L32 42.200l-11.700 6.600 2.700-13.100-9.900-9 13.300-1.500Z" fill="currentColor"/>',['tudo',12]]
].map(([id,nome,nivel,cond,ic,conta])=>({id,get nome(){ return txt(nome); },nivel,get cond(){ return txt(cond); },ic,conta}));
const CQ_ESC='fio', CQ_NIVEL={f:'fácil',m:'média',d:'difícil',o:'final'};
const cqMem={};   // última leitura de cada chave: se o armazenamento estiver bloqueado, vale durante a sessão
const cqChave = () => me.acct && me.id && onlineOn() ? 'az-conq-'+me.id : 'az-conq';
const cqVazio = () => ({w:0, d:0, ow:0, od:0, len:[], got:{}, novas:[], dev:newSecret(), sujo:false});
function cqBruto(k){
  const x=store.get(k,null) || cqMem[k]; if(!isObj(x)) return null; const n=v=>Math.max(0,int(v));
  return {w:n(x.w), d:n(x.d), ow:n(x.ow), od:n(x.od), len:Array.isArray(x.len)?x.len.filter(n=>[4,5,6,7].includes(n)):[],
          got:isObj(x.got)?x.got:{}, novas:Array.isArray(x.novas)?x.novas.filter(i=>CQ.some(c=>c.id===i)):[],
          dev:/^[\w-]{8,80}$/.test(x.dev||'')?x.dev:newSecret(), sujo:!!x.sujo};
}
function cqLer(){
  const k=cqChave(), solto=cqBruto('az-conq') || cqInicio(); if(k==='az-conq') return solto;
  const q=cqBruto(k) || cqVazio();
  if(solto.w || solto.d || solto.len.length || Object.keys(solto.got).length){   // o que foi ganho sem conta passa para a conta
    q.w+=solto.w; q.d+=solto.d; solto.len.forEach(n=>{ if(!q.len.includes(n)) q.len.push(n); });
    Object.keys(solto.got).forEach(i=>{ if(!q.got[i]){ q.got[i]=solto.got[i]; if(solto.novas.includes(i)) q.novas.push(i); } });
    cqDar(q, []); q.sujo=true; cqGuardar(q,k); cqGuardar(cqVazio(),'az-conq');
  }
  return q;
}
const cqTotal = (q,c) => c==='tudo' ? CQ.filter(x=>x.id!=='tudo' && q.got[x.id]).length : q[c]+q['o'+c];
function cqInicio(){
  const q=cqVazio(), st=store.get('az-stats',null), ids=[];
  if(isObj(st)){ q.w+=Math.max(0,int(st.won)); if(int(st.best)>=3) ids.push('linha'); if(int(st.best)>=10) ids.push('fiada'); }
  let ks=[]; try{ ks=Object.keys(localStorage); }catch(e){}
  ks.filter(k=>/^az-dstats-(pt|br)(-|$)/.test(k)).forEach(k=>{ const x=store.get(k,null); if(isObj(x)){ q.w+=Math.max(0,int(x.won)); q.d+=Math.max(0,int(x.played)); } });
  ks.filter(k=>/^az-dres-(pt|br)-/.test(k)).forEach(k=>{ const x=store.get(k,null); if(isObj(x) && x.won) cqPalavra(q, ids, String(x.grid||'').split('|')[0].length, dailyMax(x), int(x.tries)); });
  cqDar(q, ids); cqGuardar(q,'az-conq'); return q;
}
function cqGuardar(q, k=cqChave()){ cqMem[k]=q; store.set(k,q); }
let cqEnvio=null;
function cqSync(){ return cqEnvio || (cqEnvio=cqTroca().finally(()=>{ cqEnvio=null; })); }
async function cqTroca(){
  for(let volta=0; volta<3; volta++){
    if(!onlineOn() || !me.acct || !me.id) return;
    const k=cqChave(), q=cqLer(), foto=cqFoto(q); cqGuardar(q,k); let r;
    try{ r=await rpcAcct('achievements_sync',{p_dev:q.dev, p_w:q.w, p_d:q.d, p_lens:q.len.join(''), p_got:Object.keys(q.got).map(i=>i+':'+q.got[i]).join(',')}); }catch(e){ cqMostra(); return; }
    if(!isObj(r) || !isObj(r.got)) return;
    const n=cqBruto(k); if(!n) continue; const igual=cqFoto(n)===foto;
    n.ow=Math.max(0,int(r.w)); n.od=Math.max(0,int(r.d)); String(r.lens||'').split('').map(Number).forEach(x=>{ if([4,5,6,7].includes(x) && !n.len.includes(x)) n.len.push(x); });
    CQ.forEach(c=>{ const dia=r.got[c.id]; if(dia && !n.got[c.id]){ n.got[c.id]=String(dia); if(Array.isArray(r.novas) && r.novas.includes(c.id)) n.novas.push(c.id); } });
    if(igual) n.sujo=false; cqGuardar(n,k); cqMostra();
    if(igual && cqChave()===k) return;
  }
}
const cqFoto = q => [q.w, q.d, q.len.slice().sort().join(''), Object.keys(q.got).sort().join()].join('|');
function cqMostra(){ const g=$('galCq'); if(g && +g.dataset.n!==DESENHOS.filter(d=>d[3] && cqLer().got[d[3]]).length) renderAcct();   // galeria aberta: abre os cadeados
  if(!$('cqm').hidden) cqDesenha(); else if(screen==='home' && view==='menu') renderMenu(); }
function cqPalavra(q, ids, len, tries, used){
  if([4,5,6,7].includes(len) && !q.len.includes(len)) q.len.push(len);
  if(len>=5 && used>=1 && used<=3) ids.push('olho');
  if(used===tries) ids.push('fio');
  if(len===7 && tries===4) ids.push('rede');
}
function cqDar(q, ids){
  if(cqTotal(q,'w')>0) ids.push('peca'); if(cqTotal(q,'d')>0) ids.push('dia'); if(q.len.length===4) ids.push('medidas');
  CQ.forEach(c=>{ if(c.conta && cqTotal(q,c.conta[0])>=c.conta[1]) ids.push(c.id); });
  const n=CQ.filter(c=>ids.includes(c.id) && !q.got[c.id]).map(c=>c.id), da=i=>{ q.got[i]=todayKey(); q.novas.push(i); };
  n.forEach(da); if(!q.got.tudo && cqTotal(q,'tudo')===12){ n.push('tudo'); da('tudo'); }   // a última das 12 dá também a final
  return n;
}
function cqFim(won, len, tries, used, serie, diaria){
  const q=cqLer(), ids=[];
  if(won){ q.w++; cqPalavra(q, ids, len, tries, used); }
  if(diaria) q.d++;
  if(serie>=3) ids.push('linha'); if(serie>=10) ids.push('fiada');
  const n=cqDar(q, ids); if(won || diaria || n.length) q.sujo=true; cqGuardar(q); cqSync(); return n;
}
function cqDuelo(){ const q=cqLer(), n=cqDar(q, ['passa']); if(n.length) q.sujo=true; cqGuardar(q); cqSync(); return n; }
function cqPeca(c, on){
  const ic = !on && c.id===CQ_ESC ? '<text x="32" y="44" font-size="34">?</text>' : c.ic;
  return `<span class="cqp ${c.nivel}${on?' on':''}" aria-hidden="true">${on?'<svg class="cn" viewBox="0 0 64 64"><path d="M5 5h15A15 15 0 0 1 5 20zM59 5v15A15 15 0 0 1 44 5zM5 59V44a15 15 0 0 1 15 15zM59 59H44a15 15 0 0 1 15-15z"/></svg>':''}<svg class="ic" viewBox="0 0 64 64">${ic}</svg></span>`;
}
const cqBarra = (n,t) => `<span class="cqb" aria-hidden="true"><i style="width:${Math.min(100,n*100/t)}%"></i></span>`;
function cqAviso(ids){
  const cs=CQ.filter(c=>Array.isArray(ids) && ids.includes(c.id)); if(!cs.length) return '';
  return `<button type="button" class="cqav" data-cq>${cqPeca(cs[0],true)}<span><small>${cs.length>1?'Conquistas novas · desenhos novos':'Conquista nova · desenho novo'}</small><b>${cs.map(c=>c.nome).join(', ')}</b></span></button>`;
}
function cqLiga(el){ const b=el.querySelector('[data-cq]'); if(b) b.onclick=openCq; }
let cqVistas=[];
function openCq(){ cqVistas=[]; const q=cqLer(); if(cqDar(q,[]).length){ q.sujo=true; cqGuardar(q); } cqDesenha(); openModal('cqm','cqClose'); $('cqm').scrollTop=0; cqSync(); }
function cqDesenha(){
  const q=cqLer(); if(q.novas.length){ cqVistas=cqVistas.concat(q.novas); cqGuardar({...q, novas:[]}); }
  const novas=cqVistas, foco=document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.i : null;
  const n=CQ.filter(c=>q.got[c.id]).length;
  $('cqN').textContent=`${n} de ${CQ.length}`;
  $('cqL').innerHTML=CQ.map((c,i)=>{ const on=!!q.got[c.id], esc_=!on && c.id===CQ_ESC, p=c.conta && !on ? c.conta : null, v=p?Math.min(cqTotal(q,p[0]),p[1]):0;
    return `<li${c.nivel==='o'?' class="fim"':''}><button type="button" data-i="${i}" aria-label="${esc_?'Escondida':c.nome}, ${on?'ganha':p?`${v} de ${p[1]}`:'por ganhar'}">${cqPeca(c,on)}<b>${esc_?'Escondida':c.nome}</b>${p?cqBarra(v,p[1])+`<small>${v} de ${p[1]}</small>`:novas.includes(c.id)?'<small class="nv">Nova</small>':''}</button></li>`; }).join('');
  $('cqL').querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>cqDetalhe(CQ[+b.dataset.i]));
  if(foco!=null){ const b=$('cqL').querySelector(`[data-i="${foco}"]`); if(b) b.focus({preventScroll:true}); }
  const conta=me.acct && onlineOn();
  $('cqOnde').innerHTML = conta ? (q.sujo ? txt('Por enviar para a sua conta. Segue quando houver internet.') : `${txt`Guardadas na conta`} <b>${esc(me.name)}</b>.`)
    : onlineOn() ? `${txt`Guardadas só neste aparelho.`} <button type="button" class="linkbtn" id="cqConta">${me.name?txt('Criar password'):'Entrar ou criar conta'}</button>` : txt('Guardadas só neste aparelho.');
  if($('cqConta')) $('cqConta').onclick=()=>{ closeThen('cqm',()=>openGate('conq',openCq)); };
}
function cqDetalhe(c){
  const q=cqLer(), on=q.got[c.id], esc_=!on && c.id===CQ_ESC, p=c.conta && !on ? c.conta : null, v=p?Math.min(cqTotal(q,p[0]),p[1]):0;
  const falta = c.id==='medidas' && !on && q.len.length ? [4,5,6,7].filter(n=>!q.len.includes(n)) : [];
  $('cqdT').textContent = esc_ ? 'Escondida' : c.nome;
  $('cqdI').innerHTML = cqPeca(c,!!on);
  $('cqdP').textContent = esc_ ? 'A condição só aparece depois de a ganhar.' : c.cond;
  const dia = on && /^\d{4}-\d{2}-\d{2}$/.test(on) ? `Ganha em ${fmtDay(on)}` : on ? 'Ganha' : p ? `${v} de ${p[1]}` : falta.length ? `Falta${falta.length>1?'m':''}: ${falta.join(', ')} letras` : txt('Por ganhar');
  $('cqdS').innerHTML = `<div><b>${esc(dia)}</b><span>Conquista ${CQ_NIVEL[c.nivel]}</span></div>${p?cqBarra(v,p[1]):''}${esc_?'':cqPremio(c,!!on)}`;
  if($('cqdUsa')) $('cqdUsa').onclick=()=>{ const f=lerFoto(); if(f && f.on) gravaFoto({...f,on:false}); setTile({img:cqDes(c.id)[0]}); acctTab=null; renderSess(); if(view==='acct') renderAcct(); $('cqdPr').outerHTML=cqPremio(c,true); $('cqdOk').focus({preventScroll:true}); };
  openModal('cqd','cqdOk');
}
function cqPremio(c, on){
  const d=cqDes(c.id), f=lerFoto(), uso=on && me.name && minhaImg()===d[0] && !(f && f.on);
  const nota = !on ? 'Ganha-se com esta conquista' : uso ? txt('A uso no seu azulejo') : me.name ? 'Já é seu' : 'Escolha um ID para o usar no azulejo';
  return `<div id="cqdPr" class="cqpr">${azImagem(me.color,d[0])}<p><b>${txt(d[1])}</b><span>${nota}</span></p>${on && me.name && !uso ? '<button type="button" class="btn sm" id="cqdUsa">Usar</button>' : ''}</div>`;
}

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
function dailyRes(v,k){ const r=store.get(`az-dres-${v}-${k}`, null); return isObj(r) && (!r.owner || r.owner===me.id) ? r : null; }
function untilMidnight(){
  try{ const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Lisbon',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date()).split(':').map(Number);
    const mins=24*60-(p[0]%24)*60-p[1]; return `${Math.floor(mins/60)}h ${String(mins%60).padStart(2,'0')}min`; }catch(e){ return ''; }
}
function fmtT(x){ x=int(x); const d=n=>String(n).padStart(2,'0'); return x<1?'':x<60?`${x} s`:x<3600?`${Math.floor(x/60)} min ${d(x%60)} s`:`${Math.floor(x/3600)} h ${d(Math.floor(x%3600/60))} min`; }
const EMO={ok:'🟩',near:'🟨',off:'🟥'};
function shareText(r,v,k){
  const head=`Azulejo das Palavras · Dia #${dayNum(k)} (${VLBL[v]}) · ${r.won?r.tries:'X'}/${dailyMax(r)} · ${r.points} pts${r.secs?' · '+fmtT(r.secs):''}`;
  return head+'\n'+r.grid.split('|').map(row=>row.split('').map(c=>EMO[{g:'ok',y:'near',r:'off'}[c]]).join('')).join('\n');
}
function miniGrid(grid){ return '<div class="grid-share">'+String(grid||'').split('|').map(row=>'<div class="mini">'+row.split('').map(c=>`<i class="${{g:'ok',y:'near',r:'off'}[c]}"></i>`).join('')+'</div>').join('')+'</div>'; }

/* ---------------- Ranking online (Supabase, funções RPC) ---------------- */
const onlineOn = () => !!(ONLINE.url && ONLINE.key);
const CORES=[['azul','Azul','#1F4E9C','#fff'],['verde','Verde','#2F8A57','#fff'],['amarelo','Amarelo','#C9901F','#fff'],['rosa','Rosa','#E9918C','#fff'],['ceu','Azul claro','#8DBDF3','#1F4E9C'],['branco','Branco','#fff','#1F4E9C']];
let me = lerPart('az-me'); if(!isObj(me)) me={id:null, secret:null, name:''};
adoptStats();
/* v20: a Palavra do dia já não tem grupos. Os grupos antigos continuam guardados no servidor
   (az_groups, az_members) e no aparelho (az-groups, az-gactive); a app só deixou de os mostrar. */
function saveMe(){ guardaPart('az-me', me); adoptStats(); renderSess(); }
function syncTabs(){
  let novo=false;
  if(mudouFora('az-me')){ const x=lerPart('az-me'); if(isObj(x)){ if(x.id!==me.id || x.secret!==me.secret){ onInfoKey=''; onInfo=null; } me=x; gravado['az-me']=JSON.stringify(me); novo=true; } }
  if(mudouFora('az-run')){ RUN=okRun(lerPart('az-run')); gravado['az-run']=JSON.stringify(RUN); novo=true; }
  if(!(screen==='game' && S && S.mode==='solo')) G.solo=loadGame(GKEY.solo);
  if(mudouFora('az-duel') && !(screen==='game' && (!S || S.mode==='duel'))){ D=okDuel(lerPart('az-duel')); gravado['az-duel']=JSON.stringify(D); G.duel=loadGame(GKEY.duel); novo=true; }
  if(!novo) return;
  renderSess();
  const a=document.activeElement;
  if(screen==='home' && !anyModal() && !auth && !(a && /^(INPUT|TEXTAREA)$/.test(a.tagName))) renderHome();
}
function newSecret(){
  try{ return crypto.randomUUID(); }catch(e){}
  try{ const b=new Uint8Array(24); crypto.getRandomValues(b); return Array.from(b,x=>x.toString(16).padStart(2,'0')).join(''); }catch(e){}
  return 'x'+Math.random().toString(36).slice(2)+Date.now().toString(36)+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2);
}
async function rpc(fn, body){
  const h={'Content-Type':'application/json', apikey:ONLINE.key};
  if(/^eyJ/.test(ONLINE.key)) h.Authorization='Bearer '+ONLINE.key;
  const r=await fetch(ONLINE.url.replace(/\/$/,'')+'/rest/v1/rpc/'+fn,{method:'POST',headers:h,body:JSON.stringify(body)});
  const corpo=await r.text(); let data=null; try{ data=corpo?JSON.parse(corpo):null; }catch(e){ data=corpo; }
  if(!r.ok){ const err=new Error((data&&data.message)||('Erro '+r.status)); err.status=r.status; throw err; }
  return data;
}
let regP=null, lostP=null;
function ensurePlayer(){ return regP || (regP=registar().finally(()=>{ regP=null; })); }
async function registar(){
  if(me.id) return true;
  if(!me.name) return false;
  if(!me.secret){ me.secret=newSecret(); saveMe(); }
  me.id = await rpc('register_player',{p_name:me.name, p_secret:me.secret}); saveMe(); return true;
}
function erroSessao(){ const x=new Error(txt('AZ: A sessão terminou. Entre outra vez com a sua password.')); x.status=401; return x; }
function fimSessao(){
  const n=me.name; me={id:null, secret:null, name:'', acct:false}; saveMe(); auth={step:'login', name:n}; renderRank();
  if(screen==='home' && view==='menu') renderMenu();
  toastHome(txt('A sessão terminou. Entre outra vez com a sua password.'),7000);
}
/* Chamada autenticada: se o servidor já não conhece o jogador (base reposta, jogador apagado),
   regista-o de novo com um segredo novo e repete o pedido uma vez.
   0.200: podem falhar vários pedidos ao mesmo tempo. Só o primeiro trata do problema; os outros esperam e
   repetem com o ID novo. Sem isto, o segundo via o ID já limpo e dizia que tinha sido apagado. */
async function rpcMe(fn, body){
  if(!(await ensurePlayer())) { const e=new Error('sem nome'); e.status=400; throw e; }
  const id=me.id, sec=me.secret, nome=me.name;
  try{ return await rpc(fn, {p_id:id, p_secret:sec, ...body}); }
  catch(e){
    // 0.310: conta que já não existe no servidor (apagada noutro aparelho, base reposta): a sessão acabou
    if(!e.status || !(/jogador inv/i.test(e.message) || (me.acct && /Precisa de um ID com password/.test(e.message)))) throw e;
    if(!lostP) syncTabs();                       // outro separador pode ter entrado ou criado a password
    if(lostP) await lostP;
    if(me.id===id && me.secret===sec){
      if(me.acct){ fimSessao(); throw erroSessao(); }
      await (lostP=lostId().finally(()=>{ lostP=null; }));
    }
    if(!me.id) throw erroSessao();
    if(me.name!==nome){ const x=new Error(txt('AZ: O ID mudou noutro separador. Tente outra vez.')); x.status=409; throw x; }
    return await rpc(fn, {p_id:me.id, p_secret:me.secret, ...body});
  }
}
/* O servidor já não aceita este ID sem password: alguém criou a password, ou esteve 90 dias parado e foi apagado. */
async function lostId(){
  const n=me.name, velho=me.id; let st='free'; try{ st=(await idStatus(n)).status; }catch(e){ if(!e.status) throw e; }
  if(st!=='free'){
    me={id:null, secret:null, name:'', acct:false}; auth=null; saveMe(); if(screen==='home') renderHome();
    const m= st==='account' ? txt`O ID ${n} tem agora uma password. Entre com ela ou escolha outro ID.` : txt`O ID ${n} deixou de estar ligado a este aparelho. Escreva-o outra vez ou escolha outro.`;
    toastHome(m,7000); const x=new Error('AZ: '+m); x.status=401; throw x;
  }
  me.id=null; me.secret=newSecret(); me.saved={pt:0,br:0}; saveMe(); await ensurePlayer(); moveStats(velho, me.id); if(screen==='home' && view==='menu') renderMenu();
  toastHome(txt`O ID ${n} já não existia no servidor: sem password, é apagado após 90 dias sem uso. Foi criado de novo, sem pontos.`,7000);
}
const idStatus = n => rpc('id_status',{p_username:n});
/* Pontos da Palavra do dia guardados no ID sem password (fora do ranking até haver password). */
const saved = () => me.name && !me.acct ? int(isObj(me.saved) ? me.saved[prefs.v] : getDstats(prefs.v).pts) : 0;
/* ID sem password: avisa o servidor de que continua a ser usado e lê os pontos guardados. */
let touchAt=0;
async function touchId(force){
  if(!me.name || me.acct || !me.id || !onlineOn() || (!force && Date.now()-touchAt<6*36e5)) return;
  touchAt=Date.now();
  try{ const r=await rpcMe('id_touch',{}); if(!me.acct && me.name && r && isObj(r.points)){ me.saved=r.points; saveMe(); if(screen==='home' && view==='menu') renderMenu(); } }
  catch(e){ touchAt=0; }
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
/* ---------------- Contas: ID + password (código de recuperação) ---------------- */
let auth=null;   // {step:'id'|'pick'|'open'|'new'|'login'|'reset'|'code', name, code, open, own}
function applyLogin(res){
  onInfoKey=''; onInfo=null;
  // quem cria a password depois de já ter escolhido a cor ou o desenho fica com eles na conta
  const own = res.recovery_code && me.id===res.player_id ? {color:corOk(me.color)?me.color:CORES[0][0], img:minhaImg()} : null;
  colorSeq++; me={id:res.player_id, secret:res.token, name:res.name, acct:true, color: corOk(res.color)?res.color:CORES[0][0], img: imgOk(res.image)?res.image:'letra'};
  fotoDono(me.id); saveMe(); if(own) setTile(own);
  cqSync();   // 0.300: junta as conquistas deste aparelho às da conta
}
function authErr(e){ return e && e.status ? (azMsg(e)||'O servidor recusou o pedido. Tente de novo.') : txt('Sem ligação à internet. Tente quando voltar a ligar.'); }
const contaFeita = e => !!(e && e.status && /já tem conta/.test(e.message||''));
function pedeLogin(n){ if(me.name && !me.acct){ me={id:null, secret:null, name:'', acct:false}; saveMe(); } auth={step:'login', name:n, lost:true}; }
function verPw(f, ver){
  f.querySelectorAll('input[data-pw],input[type=password]').forEach(i=>{ i.dataset.pw='1'; i.type=ver?'text':'password'; i.autocapitalize='none'; i.spellcheck=false; i.setAttribute('autocorrect','off'); });
  f.querySelectorAll('.pwver').forEach(b=>{ b.setAttribute('aria-pressed',ver); b.textContent=ver?txt('Esconder password'):txt('Mostrar password'); });
}
document.addEventListener('mousedown',e=>{ if(e.target.closest && e.target.closest('.pwver')) e.preventDefault(); });   // o campo não perde o foco nem o teclado
document.addEventListener('click',e=>{ const b=e.target.closest && e.target.closest('.pwver'); if(b) verPw(b.closest('form'), b.getAttribute('aria-pressed')!=='true'); });
function showCode(){ setTimeout(()=>{ const b=$('authDone'); if(b){ b.scrollIntoView({block:'center',behavior:'smooth'}); try{ b.focus({preventScroll:true}); }catch(e){} } },60); }
const NOPASS='Sem password, qualquer pessoa que escreva este ID pode entrar nele ou ficar com ele. Após 90 dias sem se ligar, o ID e os pontos são apagados.';
const pwVer = () => '<button type="button" class="linkbtn pwver" aria-pressed="false">'+txt('Mostrar password')+'</button>';
const pwRegra = () => '<p class="muted">'+txt('Pelo menos 8 caracteres. Não use só números, o seu ID nem uma password comum. Três palavras juntas funcionam bem.')+'</p>';
const authDraw = () => gate ? drawGate() : renderRank();
function authTitle(a){
  const M=gate && GATE[gate.m], N=a.name||'';
  if(a.step==='id') return `Crie um ID para ${txt(M.v)}`;
  if(a.step==='pick') return `O ID ${N} está livre`;
  if(a.step==='open') return `O ID ${N} já existe`;
  if(a.step==='new') return gate.pts ? txt('Crie uma password para aparecer no ranking') : `${txt`Crie uma password para`} ${N}`;
  if(a.step==='login') return `Entrar como ${N}`;
  return a.step==='reset' ? 'Recuperar a conta' : 'Conta criada';
}
function renderAuth(c){
  const a=auth||{step:'id', name:''};
  const N=esc(a.name||''), M=gate && GATE[gate.m], own=me.name && !me.acct && a.step==='new';
  const userField=`<input type="text" name="username" autocomplete="username" value="${N}" hidden>`;
  const no=gate?'<button class="btn ghost" type="button" id="authNo">Agora não</button>':'';
  const other=own?'':'<button class="linkbtn" type="button" id="authBack">Escolher outro ID</button>';
  let h='';
  if(a.step==='id') h=`<form id="authForm" novalidate><p class="muted">${gate?`O ID é o seu nome de jogador. ${M.pass?txt('Aqui precisa também de uma password.'):txt('A password é opcional.')} ${txt`Se já tem um, escreva-o para entrar.`}`:txt('Escreva o seu ID. É o nome que os outros jogadores vão ver no ranking.')}</p>
      <div class="field"><input id="authId" name="username" maxlength="20" placeholder="O seu ID" autocomplete="username" enterkeyhint="next" value="${N}" aria-label="O seu ID"><button class="btn" type="submit">Continuar</button></div>
      ${gate?`<p class="muted">Sem ID, pode jogar Sozinho no aparelho e Duelo.</p><div class="btns">${no}</div>`:''}</form>`;
  if(a.step==='pick') h=`<p class="muted">${gate?'':`O ID <b>${N}</b> está livre. `}${txt`Quer protegê-lo com uma password?`}</p>
      <div class="esc"><button class="p" type="button" id="authPick"><b>${txt`Criar password`}</b><span>Aparece no ranking e o ID fica só seu.</span></button>
      <button type="button" id="authSkip"><b>${txt`Continuar sem password`}</b><span>${txt`Joga na mesma, mas os pontos ficam fora do ranking até criar uma.`}</span></button></div>
      <p class="muted">${txt(NOPASS)}</p>${other}`;
  if(a.step==='open') h=`<p>${gate?'':`O ID <b>${N}</b> ${txt`já existe, sem password.`} `}${txt`Se é você, recomendamos criar uma password.`}</p>
      <div class="esc"><button class="p" type="button" id="authPick"><b>${txt`Sou eu, criar password`}</b><span>Recupera os pontos e o ID fica só seu.</span></button>
      ${M && M.pass?'':'<button type="button" id="authOpen"><b>'+txt('Sou eu, continuar sem password')+'</b><span>Recupera os pontos, mas ficam fora do ranking.</span></button>'}</div>
      <p class="muted">${txt(NOPASS)}</p><button class="linkbtn" type="button" id="authBack">Não sou eu, escolher outro ID</button>`;
  if(a.step==='new') h=`<form id="authForm" novalidate><p class="muted">${gate && gate.pts?`Tem <b>${fmt(gate.pts)} ${txt`pts guardados`}</b> como ${N}. Entram no ranking assim que a criar.`:M && M.pass?`${txt(M.t)} ${txt`só para IDs com password.`}`:`Assim <b>${N}</b> aparece no ranking e o ID fica só seu.`}</p>${userField}
      <div class="field"><input id="authPw" type="password" autocomplete="new-password" placeholder="${txt`Password (mín. 8 caracteres)`}" aria-label="${txt`Password`}"></div>
      <div class="field"><input id="authPw2" type="password" autocomplete="new-password" placeholder="${txt`Repetir a password`}" aria-label="${txt`Repetir a password`}"></div>
      ${pwVer()}${pwRegra()}
      <div class="btns">${no}<button class="btn" type="submit">${txt`Criar password`}</button></div>${other}</form>`;
  if(a.step==='login') h=`<form id="authForm" novalidate><p class="muted">O ID <b>${N}</b> já tem conta. ${a.lost?txt('Se foi agora que criou a password, ela ficou guardada: entre com ela.'):txt('Introduza a password para entrar neste aparelho.')}</p>${userField}
      <div class="field"><input id="authPw" type="password" autocomplete="current-password" placeholder="${txt`Password`}" aria-label="${txt`Password`}"><button class="btn" type="submit">Entrar</button></div>
      <div class="gactions">${pwVer()}<button class="linkbtn" type="button" id="authForgot">${txt`Esqueci-me da password`}</button><button class="linkbtn" type="button" id="authBack">Escolher outro ID</button></div></form>`;
  if(a.step==='reset') h=`<form id="authForm" novalidate><p class="muted">Para recuperar a conta <b>${N}</b>${txt`, introduza o código de recuperação que guardou quando criou a conta e escolha uma password nova.`}</p>${userField}
      <div class="field"><input id="authCode" maxlength="20" placeholder="Código de recuperação (ex.: K7QM-2XPA-9RTD)" autocapitalize="characters" autocomplete="one-time-code" spellcheck="false" aria-label="Código de recuperação" style="text-transform:uppercase;letter-spacing:.08em"></div>
      <div class="field"><input id="authPw" type="password" autocomplete="new-password" placeholder="${txt`Password nova (mín. 8 caracteres)`}" aria-label="${txt`Password nova`}"></div>
      <div class="field"><input id="authPw2" type="password" autocomplete="new-password" placeholder="${txt`Repetir a password nova`}" aria-label="${txt`Repetir a password nova`}"></div>
      ${pwVer()}${pwRegra()}
      <div class="btns"><button class="btn" type="submit">${txt`Mudar password e entrar`}</button><button class="btn ghost" type="button" id="authBack">Voltar</button></div>
      <p class="muted">Sem o código de recuperação não é possível recuperar a conta. Pode sempre criar um ID novo.</p></form>`;
  if(a.step==='code') h=`<div class="invite"><b>Guarde o seu código de recuperação</b>
      <p class="muted">${txt`É a única forma de recuperar a password se a esquecer. Guarde-o num sítio seguro (por exemplo, no gestor de passwords). Não o voltamos a mostrar.`}</p>
      <div class="code" style="letter-spacing:.12em">${esc(a.code||'')}</div>
      <div class="btns"><button class="btn sm ghost" type="button" id="authCopy">Copiar código</button><button class="btn sm" type="button" id="authDone">Já guardei o código</button></div></div>`;
  c.innerHTML=h+'<p class="muted" id="authErr" role="alert" hidden></p>';
  const err=m=>{ const e=$('authErr'); if(e){ e.textContent=m; e.hidden=false; } };
  const busy=on=>c.querySelectorAll('button').forEach(b=>b.disabled=on);
  const back=()=>{ auth={step:'id', name:a.name}; authDraw(); setTimeout(()=>$('authId')&&$('authId').focus(),20); };
  const enter_=()=>{ auth=null; if(gate) gateDone(); else renderRank(); };   // entrou: segue para o modo escolhido
  if($('authNo')) $('authNo').onclick=()=>closeModal('fm');
  if($('authBack')) $('authBack').onclick=back;
  if($('authForgot')) $('authForgot').onclick=()=>{ auth={step:'reset', name:a.name}; authDraw(); };
  if($('authCopy')) $('authCopy').onclick=()=>copyText(a.code,'Código copiado');
  if($('authDone')) $('authDone').onclick=()=>{ if(gate) return enter_(); auth=null; renderRank(); if(a.pts>0){ lbNew=a.pts; openLb('rank','day'); } };
  if($('authPick')) $('authPick').onclick=()=>{ auth={step:'new', name:a.name, open:a.step==='open'}; authDraw(); };
  if($('authSkip')) $('authSkip').onclick=async()=>{ busy(true);
    try{ me={id:null, secret:null, name:a.name, acct:false}; await ensurePlayer(); await flushPending(); touchId(true); enter_(); }
    catch(e){ me.name=''; me.id=null; saveMe(); busy(false); err(authErr(e));
      // o pedido anterior pode ter criado o ID sem a resposta chegar: volta a perguntar em que estado está
      if(e.status && /já está a ser usado/.test(e.message||'')){ try{ const st=await idStatus(a.name); if(st.status==='open'){ auth={step:'open', name:st.name||a.name}; authDraw(); } }catch(_){} } } };
  if($('authOpen')) $('authOpen').onclick=async()=>{ busy(true);
    try{ applyOpen(await rpc('id_open',{p_username:a.name})); flushPending(); await touchId(true); toastHome('Entrou como '+me.name); enter_(); }
    catch(e){ busy(false); err(authErr(e)); } };
  const f=$('authForm'); if(!f) return;
  const first=f.querySelector('input:not([hidden])'); if(first && a.step!=='id') setTimeout(()=>first.focus({preventScroll:true}),20);
  f.addEventListener('submit',async ev=>{ ev.preventDefault(); busy(true);
    try{
      if(a.step==='id'){
        const name=($('authId').value||'').trim().replace(/\s+/g,' ');
        if(name.length<2){ busy(false); return err('O ID precisa de pelo menos 2 letras.'); }
        const st=await idStatus(name);
        if(st.status==='taken'){ busy(false); return err(txt`O ID ${name} já está a ser usado. Escolha outro.`); }
        auth={step: st.status==='account'?'login' : st.status==='open'?'open' : M && M.pass?'new':'pick', name: st.name||name}; authDraw(); return;
      }
      const pw=$('authPw')?$('authPw').value:'', pw2=$('authPw2')?$('authPw2').value:null;
      if(pw2!==null && pw!==pw2){ busy(false); return err(txt('As passwords não são iguais.')); }
      if(a.step==='new'){
        if(pw.length<8){ busy(false); return err(txt('A password precisa de pelo menos 8 caracteres.')); }
        if(a.open && !a.own){ const o=await rpc('id_open',{p_username:a.name}); a.own={p_id:o.player_id, p_secret:o.token}; }
        const mine = a.own || (me.id && me.secret && !me.acct ? {p_id:me.id, p_secret:me.secret} : {});
        const res=await rpc('account_create',{p_username:a.name, p_password:pw, ...mine});
        applyLogin(res); auth={step:'code', name:res.name, code:res.recovery_code}; flushPending(); authDraw(); return;
      }
      if(a.step==='login'){
        const res=await rpc('account_login',{p_username:a.name, p_password:pw});
        if(res && res.error){ busy(false); return err(txt(res.error)); }
        applyLogin(res); flushPending(); enter_();
        toastHome(a.lost ? `Entrou como ${res.name}. Se ainda não viu o código de recuperação, gere um novo na sua conta.` : 'Entrou como '+res.name, a.lost?7000:0); return;
      }
      if(a.step==='reset'){
        if(pw.length<8){ busy(false); return err(txt('A password precisa de pelo menos 8 caracteres.')); }
        const res=await rpc('account_reset',{p_username:a.name, p_code:$('authCode').value, p_new_password:pw});
        if(res && res.error){ busy(false); return err(txt(res.error)); }
        applyLogin(res); auth={step:'code', name:res.name, code:res.recovery_code}; authDraw(); return;
      }
    }catch(e){ if(a.step==='new' && contaFeita(e)){ pedeLogin(a.name); authDraw(); return; }
      busy(false); err(authErr(e)); }
  });
}
function applyOpen(o){ onInfoKey=''; onInfo=null; me={id:o.player_id, secret:o.token, name:o.name, acct:false}; fotoDono(me.id); saveMe(); }
/* ---------------- Entrada nos modos online (0.200) ----------------
   Sem ID (ou sem password, onde é precisa) abre uma janela que pede só o que falta e,
   no fim, entra no modo que a pessoa tinha escolhido. */
let gate=null, lbNew=0;   // gate: {m, go, pts}; lbNew: pontos que acabaram de entrar no ranking
const GATE={daily:{v:'jogar a Palavra do dia'}, comp:{v:'jogar a Competição'}, on:{v:'jogar o Sozinho online', t:'O Sozinho online é', pass:true},
  rank:{v:'ver o ranking', t:'O ranking é', pass:true}, fr:{v:'ver os amigos', t:'A lista de amigos é', pass:true}, conq:{v:'guardar as conquistas', t:'Guardar as conquistas na conta é', pass:true}};
const LOCK='<svg class="lk" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Bloqueado"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.500a4 4 0 0 1 8 0V11"/></svg>';
const needs = m => onlineOn() && (!me.name || (!!GATE[m].pass && !me.acct));
function enterMode(m, go){ if(needs(m)) openGate(m, go); else go(); }
function openGate(m, go){
  gate={m, go, pts:saved()};
  if(me.name) auth={step:'new', name:me.name}; else if(!auth || auth.step!=='login') auth={step:'id', name:''};
  drawGate(); openModal('fm', auth.step==='id'?'authId':'authPw');
}
function drawGate(){ $('fmT').textContent=authTitle(auth); renderAuth($('gform')); $('fm').querySelector('.sheet').scrollTop=0; }
/* Fechada sem acabar. O código de recuperação só se mostra uma vez: passa para a página da conta. */
function gateClosed(){
  $('gform').innerHTML=''; if(!gate) return; gate=null;
  if(auth && auth.step==='code') setTimeout(()=>{ if(auth && auth.step==='code' && screen==='home') view==='menu' ? openAcct() : renderHome(); },80); else auth=null;
}
function gateDone(){
  const g=gate, novo=me.acct ? g.pts : 0;
  closeThen('fm',()=>{ if(screen==='home') renderHome(); else render();
    if(novo>0 && (g.m==='rank' || g.m==='daily')){ lbNew=novo; openLb('rank','day'); } else g.go(); });
}
function needId(c, m, head){
  c.innerHTML=`${head}<div class="btns"><button class="btn" id="gateBtn">Criar ou escolher ID</button></div>`;
  $('gateBtn').onclick=()=>openGate(m, renderHome);
}
/* Primeira vez que os pontos guardados aparecem no ranking. */
function lbHello(){
  if(!lbNew || lbBusy || lbTab!=='rank' || $('lbm').hidden || $('lbHi')) return;
  $('lbBody').insertAdjacentHTML('afterbegin',`<div class="invite" id="lbHi" role="status"><b>Já aparece no ranking</b><p class="muted">${txt`Os ${fmt(lbNew)} pts que tinha guardados já contam.`}</p></div>`);
}
function renderRank(){
  if(view==='acct') return renderAcct();   // v19: página da conta
  if(mode==='solo'){ if(isOnline()) renderOnline(); return; }   // v18: o login também é usado no Sozinho online
  if(mode==='comp'){ const rc=$('rankCard'); if(rc) rc.innerHTML=''; return renderComp(); }   // v17: o login também é usado na competição
  const c=$('rankCard'); if(!c) return;
  if(!onlineOn()){ c.innerHTML=`<p class="muted">${txt`O ranking online ainda não está ligado nesta versão do jogo. A palavra do dia funciona na mesma, e pode partilhar o resultado com os amigos.`}</p>`; return; }
  if(auth && auth.step==='code'){ renderAuth(c); return; }
  if(!me.name) return needId(c,'daily','<h3>Precisa de um ID</h3><p class="muted">É o nome que os outros jogadores vão ver no ranking.</p>');
  const pend=store.get('az-pending',[]).length;
  c.innerHTML=`<div class="rank-head"><span class="muted">${me.acct?txt('Ligado como'):txt('A jogar como')} <b>${esc(me.name)}</b>${me.acct?' · conta protegida':''}</span><button class="linkbtn" id="rename">Mudar nome</button></div>
    ${me.acct?`<p class="muted">${txt`Os pontos de cada dia somam-se sempre. Veja os melhores da semana, do mês, do ano e desde sempre.`}</p>
    <div class="btns"><button class="btn sm" id="dRank">Ver ranking</button><button class="btn sm ghost" id="dFriends">Amigos</button></div>`
    :`<div class="invite"><b>${txt`Crie uma password para entrar no ranking`}</b><p class="muted">${saved()?`Tem <b>${fmt(saved())} ${txt`pts guardados`}</b> ${txt`como ${esc(me.name)}, fora do ranking. Aparecem assim que criar a password.`}`:txt('Joga na mesma, mas os pontos ficam guardados fora do ranking até criar uma.')}</p><p class="muted">${txt(NOPASS)}</p><div class="btns"><button class="btn sm" id="aProtect">${txt`Criar password`}</button></div></div>`}
    ${pend?`<p class="muted">${pend} ${plural(pend,txt('resultado por enviar'),txt('resultados por enviar'))}. É enviado quando houver internet.</p>`:''}
    <div class="gactions" id="gactions">
      ${me.acct?'<button class="linkbtn" id="aPass">'+txt('Mudar password')+'</button><button class="linkbtn" id="aCode">Código de recuperação novo</button><button class="linkbtn" id="aOut">'+txt('Terminar sessão')+'</button>':''}
      <button class="linkbtn" id="gDel">Apagar a conta e os dados</button>
    </div>`;
  $('rename').onclick=()=>gForm('rename');
  $('gDel').onclick=()=>gForm('delete');
  if($('dRank')) $('dRank').onclick=()=>openLb('rank','day');
  if($('dFriends')) $('dFriends').onclick=()=>openLb('friends');
  if($('aProtect')) $('aProtect').onclick=()=>gForm('protect');
  if($('aPass')) $('aPass').onclick=()=>gForm('chpass');
  if($('aCode')) $('aCode').onclick=()=>gForm('newcode');
  if($('aOut')) $('aOut').onclick=()=>gForm('logout');
}
/* v18.1: os formulários abrem numa janela por cima do ecrã, com o cursor no 1.º campo.
   Antes apareciam no fim do cartão, fora do ecrã, e o botão parecia não fazer nada. */
const GF_T={rename:'Mudar o nome', protect:'Criar password',
  chpass:'Mudar password', newcode:'Código de recuperação novo', logout:'Terminar sessão', delete:'Apagar a conta e os dados'};
function gForm(kind){
  const f=$('gform'); let html='';
  if(kind==='rename') html=`<div class="field"><input id="gIn" maxlength="20" value="${esc(me.name)}"><button class="btn" id="gOk">${txt`Guardar nome`}</button></div>`;
  if(kind==='protect') html=`<form id="gPwForm" novalidate><input type="text" name="username" autocomplete="username" value="${esc(me.name)}" hidden><div class="field"><input id="gPw" type="password" autocomplete="new-password" placeholder="${txt`Password (mín. 8 caracteres)`}" aria-label="${txt`Password`}"></div><div class="field"><input id="gPw2" type="password" autocomplete="new-password" placeholder="${txt`Repetir a password`}" aria-label="${txt`Repetir a password`}"></div>${pwVer()}${pwRegra()}<div class="btns"><button class="btn" id="gOk" type="button">${txt`Criar password`}</button><button class="btn ghost" id="gNo" type="button">Cancelar</button></div></form>`;
  if(kind==='chpass') html=`<form id="gPwForm" novalidate><input type="text" name="username" autocomplete="username" value="${esc(me.name)}" hidden><div class="field"><input id="gOld" type="password" autocomplete="current-password" placeholder="${txt`Password atual`}" aria-label="${txt`Password atual`}"></div><div class="field"><input id="gPw" type="password" autocomplete="new-password" placeholder="${txt`Password nova (mín. 8 caracteres)`}" aria-label="${txt`Password nova`}"></div><div class="field"><input id="gPw2" type="password" autocomplete="new-password" placeholder="${txt`Repetir a password nova`}" aria-label="${txt`Repetir a password nova`}"></div>${pwVer()}${pwRegra()}<p class="muted">${txt`Os outros aparelhos ligados a esta conta terão de entrar outra vez.`}</p><div class="btns"><button class="btn" id="gOk" type="button">${txt`Mudar password`}</button><button class="btn ghost" id="gNo" type="button">Cancelar</button></div></form>`;
  if(kind==='newcode') html=`<form id="gPwForm" novalidate><input type="text" name="username" autocomplete="username" value="${esc(me.name)}" hidden><p class="muted">O código antigo deixa de funcionar.</p><div class="field"><input id="gOld" type="password" autocomplete="current-password" placeholder="${txt`Password`}" aria-label="${txt`Password`}"></div>${pwVer()}<div class="btns"><button class="btn" id="gOk" type="button">Gerar código novo</button><button class="btn ghost" id="gNo" type="button">Cancelar</button></div></form>`;
  if(kind==='logout') html=`<p class="muted">${me.acct?txt('Terminar a sessão neste aparelho? Os seus pontos ficam guardados na conta e voltam quando entrar outra vez.'):`${txt`Deixar de usar o ID ${esc(me.name)} neste aparelho? Para voltar, escreva-o outra vez.`} ${txt(NOPASS)}`}${lerFoto()?' A foto do azulejo é apagada deste aparelho.':''}</p><div class="btns"><button class="btn" id="gOk">${me.acct?txt('Terminar sessão'):'Usar outro ID'}</button><button class="btn ghost" id="gNo">Cancelar</button></div>`;
  if(kind==='delete') html=`<p class="muted">${txt`Apagar do servidor o seu ID, os amigos, as séries online, os grupos antigos e todos os seus resultados? Não pode ser desfeito. Os resultados guardados neste aparelho mantêm-se.`}${me.acct?' As conquistas da conta também são apagadas.':''}${lerFoto()?' A foto do azulejo é apagada deste aparelho.':''}</p><div class="btns"><button class="btn" id="gOk">Apagar tudo</button><button class="btn ghost" id="gNo">Cancelar</button></div>`;
  if(!/id="gNo"/.test(html)) html+='<div class="btns"><button class="btn ghost" id="gNo" type="button">Cancelar</button></div>';
  $('fmT').textContent=kind==='logout' && !me.acct ? 'Usar outro ID' : txt(GF_T[kind]||'');
  f.innerHTML=html+'<p class="muted" id="gErr" role="alert" hidden></p>';
  const done=()=>{ closeModal('fm'); f.innerHTML=''; };
  $('gNo').onclick=done;
  const first=f.querySelector('input:not([hidden])');
  if($('fm').hidden) openModal('fm', first?first.id:'gOk'); else setTimeout(()=>{ try{ (first||$('gOk')).focus({preventScroll:true}); }catch(e){} },30);
  f.querySelectorAll('input[type=password]').forEach(i=>i.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); $('gOk').click(); } }));
  const inp=$('gIn'); if(inp){ inp.setAttribute('enterkeyhint','done'); inp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); $('gOk').click(); } }); }
  const err=m=>{ const e=$('gErr'); if(e){ e.textContent=m; e.hidden=false; } else toastHome(m); };
  const ok=$('gOk');
  ok.onclick=async()=>{
    if(ok.disabled) return; ok.disabled=true;   // dois toques seguidos faziam dois pedidos
    const val=inp?inp.value.trim():'';
    try{
      if(kind==='protect'){ const pw=$('gPw').value; if(pw!==$('gPw2').value) return err(txt('As passwords não são iguais.')); if(pw.length<8) return err(txt('A password precisa de pelo menos 8 caracteres.'));
        if(!(await ensurePlayer())) return err('Escolha primeiro o seu nome.');
        const res=await rpc('account_create',{p_username:me.name, p_password:pw, p_id:me.id, p_secret:me.secret});
        const pts=saved(); applyLogin(res); auth={step:'code', name:res.name, code:res.recovery_code, pts}; done(); renderRank(); showCode(); return; }
      if(kind==='chpass'){ const pw=$('gPw').value; if(pw!==$('gPw2').value) return err(txt('As passwords não são iguais.')); if(pw.length<8) return err(txt('A password precisa de pelo menos 8 caracteres.'));
        const res=await rpc('account_change_password',{p_id:me.id, p_token:me.secret, p_old:$('gOld').value, p_new:pw}); if(res && res.error) return err(txt(res.error));
        done(); toastHome(txt('Password alterada')); return; }
      if(kind==='newcode'){ const res=await rpc('account_new_recovery',{p_id:me.id, p_token:me.secret, p_password:$('gOld').value}); if(res && res.error) return err(txt(res.error));
        auth={step:'code', name:me.name, code:res.recovery_code}; done(); renderRank(); showCode(); return; }
      if(kind==='logout'){ const era=me.acct; try{ await flushPending(); }catch(_){}
        if(era){ await cqSync(); const k=cqChave(), q=cqBruto(k); if(q && !q.sujo){ delete cqMem[k]; try{ localStorage.removeItem(k); }catch(_){} } }   // já estão no servidor
        try{ await rpc('account_logout',{p_id:me.id, p_token:me.secret}); }catch(_){}
        me={id:null, secret:null, name:'', acct:false}; store.set('az-pending',[]); auth=null;
        apagaFoto(); saveMe(); done(); renderRank(); toastHome(era?txt('Sessão terminada'):txt('Já não está a usar esse ID')); return; }
      if(kind==='delete'){
        if(me.id) await rpc('delete_player',{p_id:me.id,p_secret:me.secret});
        { const k=cqChave(); if(k!=='az-conq'){ delete cqMem[k]; try{ localStorage.removeItem(k); }catch(_){} } }   // as conquistas da conta saem com ela
        moveStats(me.id, null);   // as estatísticas do aparelho ficam
        me={id:null, secret:null, name:'', acct:false}; store.set('az-pending',[]); auth=null;
        apagaFoto(); saveMe(); done(); renderRank(); toastHome('Conta e dados apagados do servidor'); return;
      }
      if(kind==='rename'){ if(val.length<2) return err('O nome precisa de pelo menos 2 letras.'); if(me.id) await rpcMe('rename_player',{p_name:val}); me.name=val; saveMe(); if(!me.id) await ensurePlayer(); }
      saveMe(); done(); renderRank();
    }catch(e){
      if(kind==='protect' && contaFeita(e)){ const n=me.name; done(); pedeLogin(n); renderRank(); return; }
      err(e.status?(azMsg(e)||'O servidor recusou o pedido. Tente de novo.'):txt('Sem ligação à internet. Tente quando voltar a ligar.'));
    }
    finally{ ok.disabled=false; }
  };
}
function copyText(texto, okMsg){
  const done=()=>toastHome(okMsg);
  try{ navigator.clipboard.writeText(texto).then(done,()=>fallback()); }catch(e){ fallback(); }
  function fallback(){ const ta=document.createElement('textarea'); ta.value=texto; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy'); done(); }catch(e){} ta.remove(); }
}
let htT; function toastHome(m, ms){ if(screen==='game') return toast(m); const t=$('htoast'); t.textContent=m; t.hidden=false; clearTimeout(htT); htT=setTimeout(()=>t.hidden=true,ms||1800); }

/* ---------------- Ecrã inicial ---------------- */
function inProgress(){ const s=G.solo; return s && !s.done && s.guesses.length>0; }
function differs(){ const s=G.solo; return s && (s.v!==prefs.v || s.len!==prefs.len || s.tries!==prefs.tries); }
/* v19: o início tem três vistas: 'menu' (entrada), 'mode' (opções do modo escolhido) e 'acct' (conta).
   O jogo abre sempre por cima de 'mode'. Cada vista fora do menu cria uma entrada no histórico,
   para o botão voltar do Android e do browser regressar ao menu. */
let view='menu', acctNote='';
const inMode = m => screen==='home' && view==='mode' && mode===m;
const inSub = () => { try{ return !!(history.state && history.state.az==='sub'); }catch(e){ return false; } };
function enter(v){ view=v; try{ if(!inSub()) history.pushState({az:'sub'},''); }catch(e){} renderHome(); window.scrollTo(0,0); }
function openMode(m){
  mode=m; store.set('az-mode',mode); dMsg=''; onMsg='';
  if(m==='solo') onInfoKey=''; if(m==='comp'){ compList=null; compState=null; }
  enter('mode'); if(m==='comp' && compCur) loadComp();
}
function openAcct(note){ acctNote=note||''; acctTab=null; fotoEd=null; if(auth && auth.step!=='code') auth=null; enter('acct'); loadColor(); }
function goMenu(fromPop){ if(!fromPop && inSub()){ history.back(); return; } view='menu'; onInfoKey=''; renderHome(); window.scrollTo(0,0); }
const MODE_T={solo:'Sozinho', daily:'Palavra do dia', duel:'Duelo', comp:'Competição'};
const MES=['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'];
/* Há uma série por continuar com as opções atuais? */
function soloGoing(){
  if(prefs.on===true){ const c=onInfo && onInfoKey===onKey() && onInfo.cur; return !!(me.acct && c && (c.words||c.midword)); }
  if(inProgress()) return !differs();
  return RUN.words>0;
}
function renderMenu(){
  const v=prefs.v, k=todayKey(), r=dailyRes(v,k), g=dailyGame(v), today=g && g.day===k ? g : null;
  const tl=(w,c)=>w.split('').map(ch=>`<span class="tile ${c}">${esc(ch)}</span>`).join('');
  if(r && today && today.done && today.secret){ $('dayTiles').innerHTML=tl(today.secret, r.won?'ok':'fa'); $('dayTiles').setAttribute('aria-label','A palavra de hoje era '+today.secret); }
  else { $('dayTiles').innerHTML=tl(k.slice(8),'fa')+'<i class="gap"></i>'+tl(MES[+k.slice(5,7)-1],'fa'); $('dayTiles').setAttribute('aria-label',fmtDay(k)); }
  $('dayMsg').textContent = r ? (r.won ? r.secs ? `Acertou em ${int(r.tries)} de ${dailyMax(r)} · ${fmt(r.points)} pts · ${fmtT(r.secs)}` : `Acertou em ${int(r.tries)} de ${dailyMax(r)} tentativas: ${fmt(r.points)} pts` : txt('Hoje não acertou. Amanhã há outra.')) : 'Uma palavra por dia, igual para todos';
  const np=onlineOn() && me.name && !me.acct;
  if(onlineOn() && !me.name && !r) $('dayMsg').textContent='Precisa de um ID para jogar';
  if(np) $('dayMsg').textContent = saved() ? `${fmt(saved())} ${txt`pts guardados, fora do ranking`}` : txt('Sem password: joga fora do ranking');
  $('dayMsg').classList.toggle('avisa', !!np);
  $('dayGo').textContent = r ? txt('Partilhar resultado') : today && !today.done ? 'Continuar a palavra do dia' : 'Jogar a palavra do dia';
  $('dayNext').innerHTML = `${r?'Nova em':'Muda em'} <span class="cd">${countdown()}</span>`;
  const on=soloGoing(); $('mSolo').classList.toggle('on',on); $('mSoloSub').textContent = on ? 'continuar série' : 'séries';
  [['dayGo',!r && needs('daily')],['mComp',needs('comp')],['mRank',needs('rank')],['mFriends',needs('fr')]].forEach(([id,l])=>{ const k=$(id).querySelector('.lk'); if(k) k.remove(); if(l) $(id).insertAdjacentHTML(id==='dayGo'?'afterbegin':'beforeend',LOCK); });
  $('mCompSub').textContent = needs('comp') ? 'precisa de ID' : 'até 10 amigos';
  { const n=cqLer().novas.length; $('mConq').classList.toggle('nv',n>0); $('mConq').setAttribute('aria-label', n ? `Conquistas, ${n} ${plural(n,'nova','novas')}` : 'Conquistas'); }
  const du=!!(D && !D.finished); $('mDuel').classList.toggle('on',du); $('mDuelSub').textContent = du ? txt('a decorrer') : txt('2 a 4, à vez');
  if(prefs.on===true && me.acct && onlineOn() && onInfoKey!==onKey() && !onBusy) loadOnInfo();
}
/* Estado da sessão (v20): azulejo com a inicial do ID, no topo do menu e na conta. A cor fica na conta;
   sem password, fica só no aparelho. [código, nome, fundo, letra]
   0.310: em vez da inicial, um desenho nosso (guardado na conta, como a cor) ou uma foto (só neste aparelho). */
const corOk = c => CORES.some(x=>x[0]===c);
const DESENHOS=[
  ['caravela','Caravela',`<path d="M12 64h76q-6 20-20 20H32Q18 84 12 64Z" fill="#1F4E9C"/><path d="M48 12h5v52h-5z" fill="#1F4E9C"/><path d="M47 16v42H18Q42 42 47 16ZM55 18q30 10 28 40H55Z" fill="#8DBDF3"/><path d="M66 32v18M58 41h16" stroke="#D9625A" stroke-width="5"/><path d="M8 91q10-7 21 0t21 0 21 0 21 0" stroke="#1F4E9C" stroke-width="4" fill="none"/>`],
  ['andorinha','Andorinha',`<path d="M84 26C74 18 64 22 60 32 48 28 26 20 6 24 20 34 34 46 44 54 38 64 26 76 12 86L34 78 30 94C46 82 60 72 68 58 76 48 78 40 78 34Z" fill="#1F4E9C"/><path d="M74 36C74 50 64 60 52 66 54 54 60 42 66 36Z" fill="#fff"/><path d="M62 30Q70 24 76 32 72 40 64 38Z" fill="#D9625A"/><circle cx="73" cy="27" r="2.500" fill="#fff"/>`],
  ['sardinha','Sardinha',`<path d="M8 50Q34 22 70 46L92 30q-5 20 0 40L70 54Q34 78 8 50Z" fill="#1F4E9C"/><circle cx="23" cy="47" r="4.500" fill="#fff"/><path d="M34 36q7 14 0 28M45 38q6 12 0 24M56 41q5 9 0 18" stroke="#8DBDF3" stroke-width="4" fill="none"/>`],
  ['gato','Gato',`<path d="M22 20l18 14h20l18-14v36Q78 84 50 84T22 56Z" fill="#1F4E9C"/><ellipse cx="38" cy="52" rx="6" ry="7" fill="#E0A92E"/><ellipse cx="62" cy="52" rx="6" ry="7" fill="#E0A92E"/><path d="M45 62h10l-5 6Z" fill="#D9625A"/><path d="M8 58l20 4M8 70l20-2M92 58l-20 4M92 70l-20-2" stroke="#8DBDF3" stroke-width="3"/>`],
  ['farol','Farol',`<path d="M39 34h22l7 52H32Z" fill="#fff" stroke="#1F4E9C" stroke-width="4"/><path d="M37 48h26l2 13H35ZM34 73h32l2 13H32Z" fill="#1F4E9C"/><path d="M40 20h20v14H40z" fill="#E0A92E"/><path d="M36 20L50 9l14 11Z" fill="#1F4E9C"/><path d="M34 26L10 18v18ZM66 26l24-8v18Z" fill="#E0A92E" opacity=".55"/><path d="M14 88h72" stroke="#1F4E9C" stroke-width="5"/>`],
  ['flor','Flor',`<ellipse cx="50" cy="25" rx="10" ry="18" fill="#1F4E9C" transform="rotate(0 50 50)"/><ellipse cx="50" cy="25" rx="10" ry="18" fill="#8DBDF3" transform="rotate(45 50 50)"/><ellipse cx="50" cy="25" rx="10" ry="18" fill="#1F4E9C" transform="rotate(90 50 50)"/><ellipse cx="50" cy="25" rx="10" ry="18" fill="#8DBDF3" transform="rotate(135 50 50)"/><ellipse cx="50" cy="25" rx="10" ry="18" fill="#1F4E9C" transform="rotate(180 50 50)"/><ellipse cx="50" cy="25" rx="10" ry="18" fill="#8DBDF3" transform="rotate(225 50 50)"/><ellipse cx="50" cy="25" rx="10" ry="18" fill="#1F4E9C" transform="rotate(270 50 50)"/><ellipse cx="50" cy="25" rx="10" ry="18" fill="#8DBDF3" transform="rotate(315 50 50)"/><circle cx="50" cy="50" r="11" fill="#E0A92E"/>`],
  ['eletrico','Elétrico',`<path d="M50 8v12M34 8h32" stroke="#1F4E9C" stroke-width="4"/><rect x="18" y="20" width="64" height="60" rx="9" fill="#E0A92E"/><path d="M18 56h64v6H18z" fill="#fff"/><rect x="25" y="29" width="14" height="22" rx="2" fill="#1F4E9C"/><rect x="43" y="29" width="14" height="22" rx="2" fill="#1F4E9C"/><rect x="61" y="29" width="14" height="22" rx="2" fill="#1F4E9C"/><circle cx="50" cy="70" r="5" fill="#fff" stroke="#1F4E9C" stroke-width="3"/><path d="M26 80h48v8H26z" fill="#1F4E9C"/>`],
  // ganhos com conquistas: o 4.º valor é a conquista que dá o desenho
  ['peca','Peça de azulejo',`<rect x="13" y="13" width="74" height="74" rx="5" fill="#1F4E9C"/><path d="M50 50C34 40 34 24 50 17 66 24 66 40 50 50Z" fill="#fff" transform="rotate(0 50 50)"/><path d="M50 50C34 40 34 24 50 17 66 24 66 40 50 50Z" fill="#fff" transform="rotate(90 50 50)"/><path d="M50 50C34 40 34 24 50 17 66 24 66 40 50 50Z" fill="#fff" transform="rotate(180 50 50)"/><path d="M50 50C34 40 34 24 50 17 66 24 66 40 50 50Z" fill="#fff" transform="rotate(270 50 50)"/><path d="M50 46C44 40 44 31 50 27 56 31 56 40 50 46Z" fill="#8DBDF3" transform="rotate(0 50 50)"/><path d="M13 13h15A15 15 0 0 1 13 28Z" fill="#E0A92E" transform="rotate(0 50 50)"/><path d="M50 46C44 40 44 31 50 27 56 31 56 40 50 46Z" fill="#8DBDF3" transform="rotate(90 50 50)"/><path d="M13 13h15A15 15 0 0 1 13 28Z" fill="#E0A92E" transform="rotate(90 50 50)"/><path d="M50 46C44 40 44 31 50 27 56 31 56 40 50 46Z" fill="#8DBDF3" transform="rotate(180 50 50)"/><path d="M13 13h15A15 15 0 0 1 13 28Z" fill="#E0A92E" transform="rotate(180 50 50)"/><path d="M50 46C44 40 44 31 50 27 56 31 56 40 50 46Z" fill="#8DBDF3" transform="rotate(270 50 50)"/><path d="M13 13h15A15 15 0 0 1 13 28Z" fill="#E0A92E" transform="rotate(270 50 50)"/><circle cx="50" cy="50" r="5" fill="#E0A92E"/>`,'peca'],
  ['cafe','Café',`<path d="M38 10q-8 8 0 15t0 14M54 10q-8 8 0 15t0 14" stroke="#8DBDF3" stroke-width="5" fill="none"/><path d="M20 44h54v14q0 24-27 24T20 58Z" fill="#1F4E9C"/><path d="M74 49q17-2 15 11T70 70" stroke="#1F4E9C" stroke-width="6" fill="none"/><path d="M20 54h54v7H20z" fill="#fff"/><path d="M27 57.5h40" stroke="#E0A92E" stroke-width="4" stroke-dasharray="4 5"/><path d="M10 86h76q-6 8-16 8H26q-10 0-16-8Z" fill="#E0A92E"/>`,'dia'],
  ['sardinhas','Três sardinhas',`<g transform="translate(14 24) scale(1.25)"><path d="M0 0Q18-15 44-2L58-11q-4 11 0 22L44 2Q18 15 0 0Z" fill="#1F4E9C"/><circle cx="10" cy="-2" r="2.6" fill="#fff"/><path d="M19-8q4 8 0 16M27-8q4 8 0 16" stroke="#fff" stroke-width="2.2" fill="none"/></g><g transform="translate(14 50) scale(1.25)"><path d="M0 0Q18-15 44-2L58-11q-4 11 0 22L44 2Q18 15 0 0Z" fill="#8DBDF3"/><circle cx="10" cy="-2" r="2.6" fill="#fff"/><path d="M19-8q4 8 0 16M27-8q4 8 0 16" stroke="#fff" stroke-width="2.2" fill="none"/></g><g transform="translate(14 76) scale(1.25)"><path d="M0 0Q18-15 44-2L58-11q-4 11 0 22L44 2Q18 15 0 0Z" fill="#1F4E9C"/><circle cx="10" cy="-2" r="2.6" fill="#fff"/><path d="M19-8q4 8 0 16M27-8q4 8 0 16" stroke="#fff" stroke-width="2.2" fill="none"/></g>`,'linha'],
  ['guitarra','Guitarra portuguesa',`<g transform="rotate(38 50 50)"><path d="M46 8h8v42h-8z" fill="#1F4E9C"/><path d="M36 10Q50-8 64 10l-9 6H45Z" fill="#E0A92E"/><path d="M50 42C70 42 80 58 78 72 76 88 64 95 50 95S24 88 22 72C20 58 30 42 50 42Z" fill="#E0A92E"/><path d="M50 49c15 0 22 11 21 22-2 12-10 17-21 17s-19-5-21-17c-1-11 6-22 21-22Z" fill="none" stroke="#1F4E9C" stroke-width="2.5"/><circle cx="50" cy="66" r="9" fill="#1F4E9C"/><path d="M40 82h20" stroke="#1F4E9C" stroke-width="5"/><path d="M47 16V82M50 16V82M53 16V82" stroke="#fff" stroke-width="1.3"/></g>`,'passa'],
  ['moinho','Moinho',`<path d="M35 46h30l7 44H28Z" fill="#fff" stroke="#1F4E9C" stroke-width="4"/><path d="M32 46Q50 18 68 46Z" fill="#1F4E9C"/><path d="M44 90V74q6-8 12 0v16Z" fill="#1F4E9C"/><g transform="rotate(45 50 40)"><path d="M50 40V5" stroke="#1F4E9C" stroke-width="3.5"/><path d="M52 8l15 6-15 18Z" fill="#E0A92E"/></g><g transform="rotate(135 50 40)"><path d="M50 40V5" stroke="#1F4E9C" stroke-width="3.5"/><path d="M52 8l15 6-15 18Z" fill="#8DBDF3"/></g><g transform="rotate(225 50 40)"><path d="M50 40V5" stroke="#1F4E9C" stroke-width="3.5"/><path d="M52 8l15 6-15 18Z" fill="#E0A92E"/></g><g transform="rotate(315 50 40)"><path d="M50 40V5" stroke="#1F4E9C" stroke-width="3.5"/><path d="M52 8l15 6-15 18Z" fill="#8DBDF3"/></g><circle cx="50" cy="40" r="5" fill="#D9625A"/>`,'medidas'],
  ['coruja','Coruja',`<path d="M22 14q10 8 28 8t28-8q6 20 2 44-4 34-30 34T20 58q-4-24 2-44Z" fill="#1F4E9C"/><circle cx="36" cy="40" r="14" fill="#fff"/><circle cx="64" cy="40" r="14" fill="#fff"/><circle cx="36" cy="40" r="7" fill="#E0A92E"/><circle cx="64" cy="40" r="7" fill="#E0A92E"/><circle cx="36" cy="40" r="3" fill="#1F4E9C"/><circle cx="64" cy="40" r="3" fill="#1F4E9C"/><path d="M44 50h12l-6 10Z" fill="#D9625A"/><path d="M34 68q5 6 10 0 6 6 12 0 5 6 10 0M39 78q5 6 11 0 6 6 11 0" stroke="#8DBDF3" stroke-width="4" fill="none"/>`,'olho'],
  ['aranha','Aranha',`<path d="M50 4v32" stroke="#1F4E9C" stroke-width="3"/><path d="M36 54Q16 50 14 32M34 62Q12 62 6 52M36 70Q16 74 12 90M42 76Q30 84 30 96M64 54Q84 50 86 32M66 62Q88 62 94 52M64 70Q84 74 88 90M58 76Q70 84 70 96" stroke="#1F4E9C" stroke-width="4" fill="none"/><circle cx="50" cy="64" r="19" fill="#1F4E9C"/><circle cx="50" cy="42" r="10" fill="#1F4E9C"/><path d="M50 52l7 12-7 12-7-12Z" fill="#D9625A"/><circle cx="46" cy="42" r="2.6" fill="#fff"/><circle cx="54" cy="42" r="2.6" fill="#fff"/>`,'fio'],
  ['nata','Pastel de nata',`<path d="M12 42h76L76 82q-26 10-52 0Z" fill="#E0A92E"/><path d="M24 48l7 34M37 50l4 36M50 50v37M63 50l-4 36M76 48l-7 34" stroke="#B47A12" stroke-width="3"/><ellipse cx="50" cy="42" rx="40" ry="17" fill="#B47A12"/><ellipse cx="50" cy="41" rx="34" ry="13" fill="#F6DE93"/><path d="M32 38q8-5 14 0t10 1M54 46q8-4 14-2M36 47h8" stroke="#8A4B12" stroke-width="4.5" fill="none"/><path d="M38 18q-6-6 0-12M52 18q-6-6 0-12M66 18q-6-6 0-12" stroke="#8DBDF3" stroke-width="4" fill="none"/>`,'manhas'],
  ['uvas','Uvas',`<path d="M50 30Q48 14 58 6" stroke="#1F4E9C" stroke-width="5" fill="none"/><path d="M52 24Q60 6 90 14 88 34 66 34 56 34 52 24Z" fill="#8DBDF3"/><circle cx="26" cy="36" r="9.5" fill="#1F4E9C"/><circle cx="23" cy="33" r="2.2" fill="#fff"/><circle cx="42" cy="34" r="9.5" fill="#3E72C4"/><circle cx="39" cy="31" r="2.2" fill="#fff"/><circle cx="58" cy="36" r="9.5" fill="#1F4E9C"/><circle cx="55" cy="33" r="2.2" fill="#fff"/><circle cx="74" cy="40" r="9.5" fill="#1F4E9C"/><circle cx="71" cy="37" r="2.2" fill="#fff"/><circle cx="34" cy="50" r="9.5" fill="#3E72C4"/><circle cx="31" cy="47" r="2.2" fill="#fff"/><circle cx="50" cy="50" r="9.5" fill="#1F4E9C"/><circle cx="47" cy="47" r="2.2" fill="#fff"/><circle cx="66" cy="53" r="9.5" fill="#1F4E9C"/><circle cx="63" cy="50" r="2.2" fill="#fff"/><circle cx="42" cy="65" r="9.5" fill="#3E72C4"/><circle cx="39" cy="62" r="2.2" fill="#fff"/><circle cx="58" cy="66" r="9.5" fill="#1F4E9C"/><circle cx="55" cy="63" r="2.2" fill="#fff"/><circle cx="50" cy="80" r="9.5" fill="#1F4E9C"/><circle cx="47" cy="77" r="2.2" fill="#fff"/>`,'cem'],
  ['filigrana','Coração de filigrana',`<path d="M50 92C16 66 10 44 18 32 27 19 44 24 50 40 56 24 73 19 82 32 90 44 84 66 50 92Z" fill="#E0A92E"/><path d="M50 80C27 62 21 46 27 38 34 31 45 36 50 50 55 36 66 31 73 38 79 46 73 62 50 80Z" fill="#fff"/><path d="M50 74q-14-10-15-21 1-8 7-5 6 4 8 13 2-9 8-13 6-3 7 5-1 11-15 21Z" fill="none" stroke="#1F4E9C" stroke-width="3.5"/><circle cx="50" cy="62" r="4" fill="#D9625A"/><path d="M50 32Q36 24 38 10q8 2 12 8 4-6 12-8 2 14-12 22Z" fill="#1F4E9C"/><circle cx="50" cy="8" r="4" fill="#E0A92E"/>`,'fiada'],
  ['polvo','Polvo',`<path d="M26 58Q8 60 10 76q8 2 9-6M34 62Q22 74 24 90q9 0 8-9M46 64q-6 14 0 28 8-3 4-12M74 58q18 2 16 18-8 2-9-6M66 62q12 12 10 28-9 0-8-9M56 64q6 12 2 22" stroke="#1F4E9C" stroke-width="7" fill="none"/><path d="M50 8c22 0 32 16 30 32-1 12-6 16-6 24H26c0-8-5-12-6-24C18 24 28 8 50 8Z" fill="#1F4E9C"/><circle cx="39" cy="44" r="7" fill="#fff"/><circle cx="61" cy="44" r="7" fill="#fff"/><circle cx="40" cy="45" r="3" fill="#1F4E9C"/><circle cx="60" cy="45" r="3" fill="#1F4E9C"/><path d="M44 56q6 5 12 0" stroke="#D9625A" stroke-width="4" fill="none"/><circle cx="34" cy="24" r="4" fill="#8DBDF3"/><circle cx="48" cy="18" r="3" fill="#8DBDF3"/><circle cx="62" cy="25" r="4.5" fill="#8DBDF3"/>`,'rede'],
  ['torre','Torre de Belém',`<path d="M8 66h84v24H8z" fill="#1F4E9C"/><path d="M8 66v-8h8v8M24 66v-8h8v8M72 66v-8h8v8M84 66v-8h8v8" fill="#1F4E9C"/><path d="M36 24h32v44H36z" fill="#1F4E9C"/><path d="M32 24v-8h7v5h7v-5h12v5h7v-5h7v8ZM44 16V6h16v10Z" fill="#1F4E9C"/><path d="M46 60V48q6-9 12 0v12ZM43 32h6v8h-6zM55 32h6v8h-6z" fill="#fff"/><path d="M20 80q0-7 5-7t5 7ZM45 80q0-7 5-7t5 7ZM70 80q0-7 5-7t5 7Z" fill="#fff"/><path d="M36 44h32" stroke="#E0A92E" stroke-width="3"/><path d="M4 95q8-5 15 0t15 0 16 0 16 0 15 0 15 0" stroke="#8DBDF3" stroke-width="3" fill="none"/>`,'parede'],
  ['galo','Galo de Barcelos',`<path d="M30 78C16 60 20 40 36 42c10 2 12 10 22 8 8-2 8-14 8-22 14-4 20 8 16 22-4 22-14 32-28 34v6H44v-6q-9-1-14-6Z" fill="#8A5A0A"/><path d="M36 44C18 34 12 48 14 62 18 50 26 48 36 50Z" fill="#FFF1BF"/><path d="M62 28c-2-10 6-12 8-6 2-8 10-6 8 2 6-2 8 4 4 8Z" fill="#A8620C"/><path d="M82 34l11 4-11 5Z" fill="#FFF1BF"/><circle cx="74" cy="36" r="3" fill="#FFF1BF"/><path d="M36 60q12 14 26 0" stroke="#FFF1BF" stroke-width="5" fill="none"/>`,'tudo']
];
const imgOk = i => i==='letra' || DESENHOS.some(x=>x[0]===i);
const desCq = img => { const d=DESENHOS.find(x=>x[0]===img); return d && d[3] ? CQ.find(c=>c.id===d[3]) : undefined; };
const cqDes = id => DESENHOS.find(x=>x[3]===id);
const minhaImg = () => imgOk(me.img) ? me.img : 'letra';
const inicial = nome => (Array.from(String(nome||'').trim())[0]||'?').toLocaleUpperCase('pt');
function azLetra(cor, nome=me.name){
  const c=CORES.find(x=>x[0]===cor)||CORES[0];
  const q=[[5,5,1,1],[43,5,-1,1],[5,43,1,-1],[43,43,-1,-1]].map(([x,y,a,b])=>`<path d="M${x} ${y}h${a*11}A11 11 0 0 ${a*b>0?1:0} ${x} ${y+b*11}Z" fill="${c[3]}" opacity=".28"/>`).join('');
  return `<svg class="pz" viewBox="0 0 48 48" aria-hidden="true"><rect x="1" y="1" width="46" height="46" rx="8" fill="${c[2]}"${c[0]==='branco'?' stroke="#C9D1E0" stroke-width="1.5"':''}/>${q}<text x="24" y="33" font-size="25" fill="${c[3]}">${esc(inicial(nome))}</text></svg>`;
}
function azMoldura(cor, dentro){
  const c=CORES.find(x=>x[0]===cor)||CORES[0];
  const q=[[4,4,1,1],[44,4,-1,1],[4,44,1,-1],[44,44,-1,-1]].map(([x,y,a,b])=>`<path d="M${x} ${y}h${a*6}A6 6 0 0 ${a*b>0?1:0} ${x} ${y+b*6}Z" fill="${c[3]}" opacity=".45"/>`).join('');
  return `<svg class="pz" viewBox="0 0 48 48" aria-hidden="true"><rect x="1" y="1" width="46" height="46" rx="8" fill="${c[2]}"${c[0]==='branco'?' stroke="#C9D1E0" stroke-width="1.5"':''}/><svg x="4" y="4" width="40" height="40" viewBox="0 0 40 40"><rect width="40" height="40" fill="#fff"/>${dentro}</svg><path fill-rule="evenodd" d="M3.500 3.500h41v41h-41ZM12 4H36A8 8 0 0 0 44 12V36A8 8 0 0 0 36 44H12A8 8 0 0 0 4 36V12A8 8 0 0 0 12 4Z" fill="${c[2]}"/>${q}</svg>`;
}
const OURO='galo'; let ouroN=0;
function azOuro(dentro){
  const n=++ouroN, q=[[4,4,1,1],[44,4,-1,1],[4,44,1,-1],[44,44,-1,-1]].map(([x,y,a,b])=>`<path d="M${x} ${y}h${a*6}A6 6 0 0 ${a*b>0?1:0} ${x} ${y+b*6}Z" fill="#FFF1BF" opacity=".45"/>`).join('');
  return `<svg class="pz" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="ouA${n}" x2="1" y2="1"><stop stop-color="#F8DE8A"/><stop offset=".45" stop-color="#D79B22"/><stop offset=".6" stop-color="#F3CF68"/><stop offset="1" stop-color="#B47A12"/></linearGradient><linearGradient id="ouB${n}" x2="1" y2="1"><stop stop-color="#FFE9A6"/><stop offset="1" stop-color="#E9B843"/></linearGradient></defs><rect x="1" y="1" width="46" height="46" rx="8" fill="url(#ouA${n})"/><rect x="4" y="4" width="40" height="40" fill="url(#ouB${n})"/><g transform="translate(7 7) scale(.34)">${dentro}</g><path fill-rule="evenodd" d="M3.500 3.500h41v41h-41ZM12 4H36A8 8 0 0 0 44 12V36A8 8 0 0 0 36 44H12A8 8 0 0 0 4 36V12A8 8 0 0 0 12 4Z" fill="url(#ouA${n})"/>${q}</svg>`;
}
function azImagem(cor, img, nome){ const d=DESENHOS.find(x=>x[0]===img); if(d && img===OURO) return azOuro(d[2]); return d ? azMoldura(cor, `<g transform="translate(3 3) scale(.34)">${d[2]}</g>`) : azLetra(cor, nome); }
const azJogador = (t, nome, tag='span', extra='') => `<span class="jog">${t && t.me && lerFoto() && lerFoto().on ? azTile(me.color) : azImagem(t&&t.color, t&&t.image, nome)}<${tag}>${esc(nome)}${extra}</${tag}></span>`;
const azComp = (p, extra) => azJogador(p.me && !me.acct ? {...p, color:me.color, image:minhaImg()} : p, p.name, 'span', extra);
const azFoto = (cor, data) => azMoldura(cor, `<image href="${data}" width="40" height="40"/>`);
function azTile(cor){ const f=lerFoto(); return f && f.on ? azFoto(cor, f.data) : azImagem(cor, minhaImg()); }
/* A foto é só do próprio jogador. Fotos visíveis a todos ficam para uma versão mais adiante (decisão do autor, 24/12/2026).
   fotos:false em AZ_ONLINE (config.js) desliga a escolha de foto; nesse caso, tirar também o texto da política de
   privacidade e NSCameraUsageDescription no iOS. */
const FOTOS = ONLINE.fotos!==false;
/* Foto do azulejo (0.310): fica só neste aparelho, em az-foto = {id, on, data}. Nunca é enviada.
   Quem usa foto aparece aos outros com a letra do ID: ao usá-la, a imagem da conta passa a 'letra'.
   Se isso falhar por falta de rede, fica {falta:true} e loadColor tenta de novo.
   É recortada em 240x240 e gravada de novo como JPEG, por isso perde o local e a data que o original traz.
   Pertence a um ID: outro ID no mesmo aparelho não a vê, e terminar a sessão ou apagar a conta apaga-a. */
function lerFoto(){
  if(!FOTOS) return null;
  const f=store.get('az-foto',null);
  return isObj(f) && me.name && (!f.id || f.id===me.id) && typeof f.data==='string' && f.data.length<300000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(f.data) ? f : null;
}
function gravaFoto(f){ const v={id:me.id||null, on:!!f.on, data:f.data}; store.set('az-foto',v); const x=lerFoto(); return !!x && x.data===v.data && x.on===v.on; }
function apagaFoto(){ fotoEd=null; acctTab=null; try{ localStorage.removeItem('az-foto'); }catch(e){} }
function fotoDono(id){ fotoEd=null; acctTab=null; const f=store.get('az-foto',null); if(!isObj(f)) return; if(f.id && f.id!==id) apagaFoto(); else if(!f.id) store.set('az-foto',{...f, id}); }
let fotoEd=null, fotoN=0, acctTab=null;   // fotoEd = recorte a meio {cv, data, w, h, z, x, y}; acctTab = separador aberto (letra, desenho, foto)
async function abreFoto(file){
  if(!file) return; const n=++fotoN, dono=me.name;
  try{
    let im=null; if(window.createImageBitmap) try{ im=await createImageBitmap(file); }catch(e){}
    if(!im) im=await new Promise((ok,no)=>{ const r=new FileReader(); r.onerror=no; r.onload=()=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=no; i.src=r.result; }; r.readAsDataURL(file); });
    const w0=im.naturalWidth||im.width, h0=im.naturalHeight||im.height; if(!w0 || !h0) throw 0;
    const k=Math.min(1, 1200/Math.max(w0,h0)), cv=document.createElement('canvas'); cv.width=Math.max(1,Math.round(w0*k)); cv.height=Math.max(1,Math.round(h0*k));
    const g=cv.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,cv.width,cv.height); g.drawImage(im,0,0,cv.width,cv.height); if(im.close) im.close();
    if(n!==fotoN || me.name!==dono) return;
    fotoEd={cv, data:cv.toDataURL('image/jpeg',.88), w:cv.width, h:cv.height, z:1, x:cv.width/2, y:cv.height/2}; acctTab='foto';
    if(view==='acct' && !auth){ renderAcct(); const b=$('fotoArea'); if(b) b.focus({preventScroll:true}); }
  }catch(e){ if(n===fotoN) toastHome(txt('Não foi possível abrir esta imagem. Experimente outra.')); }
}
function fotoLado(){ const f=fotoEd, l=Math.min(f.w,f.h)/f.z; f.x=Math.min(f.w-l/2,Math.max(l/2,f.x)); f.y=Math.min(f.h-l/2,Math.max(l/2,f.y)); return l; }
function fotoPos(){ const f=fotoEd, l=fotoLado(), k=40/l; return {x:20-f.x*k, y:20-f.y*k, width:f.w*k, height:f.h*k}; }
function fotoMexe(){ const im=document.querySelector('#fotoArea image'), p=fotoPos(); if(im) for(const k in p) im.setAttribute(k,p[k].toFixed(2)); const z=$('fotoZoom'); if(z) z.value=fotoEd.z; }
function usaFoto(){
  const f=fotoEd; if(!f) return; const l=fotoLado(), cv=document.createElement('canvas'); cv.width=cv.height=240;
  cv.getContext('2d').drawImage(f.cv, f.x-l/2, f.y-l/2, l, l, 0, 0, 240, 240);
  const antes=store.get('az-foto',null);
  if(!gravaFoto({on:true, data:cv.toDataURL('image/jpeg',.85)})){ if(antes) store.set('az-foto',antes); toastHome(txt('Não há espaço neste aparelho para guardar a foto.')); return; }
  setTile({img:'letra'}); fotoEd=null; renderSess(); renderAcct(); const b=$('fotoOutra'); if(b) b.focus({preventScroll:true}); toastHome(txt('Foto guardada neste aparelho'));
}
function ligaRecorte(el){
  const ds=new Map(); let dist=0;
  const mv=(dx,dy)=>{ const k=fotoLado()/40*48/el.clientWidth; fotoEd.x-=dx*k; fotoEd.y-=dy*k; fotoMexe(); };
  const zo=z=>{ fotoEd.z=Math.min(5,Math.max(1,z)); fotoMexe(); };
  const longe=()=>{ const [a,b]=[...ds.values()]; return Math.hypot(a.x-b.x,a.y-b.y); };
  el.onpointerdown=e=>{ if(ds.size>1) return; ds.set(e.pointerId,{x:e.clientX,y:e.clientY}); try{ el.setPointerCapture(e.pointerId); }catch(_){} if(ds.size===2) dist=longe(); };
  el.onpointermove=e=>{ const p=ds.get(e.pointerId); if(!p || !fotoEd) return; const dx=e.clientX-p.x, dy=e.clientY-p.y; p.x=e.clientX; p.y=e.clientY;
    if(ds.size===2){ const d=longe(); if(dist>0) zo(fotoEd.z*d/dist); dist=d; mv(dx/2,dy/2); } else mv(dx,dy); };
  el.onpointerup=el.onpointercancel=e=>{ ds.delete(e.pointerId); };
  el.onkeydown=e=>{ const s={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]}[e.key]; if(s){ e.preventDefault(); mv(s[0],s[1]); } else if(e.key==='+'||e.key==='-'){ e.preventDefault(); zo(fotoEd.z+(e.key==='+'?.2:-.2)); } };
  $('fotoZoom').oninput=e=>zo(Number(e.target.value));
}
function imagemHTML(){
  const cor=me.color, f=lerFoto(), usa=f&&f.on ? 'foto' : minhaImg()==='letra' ? 'letra' : 'desenho', tab=acctTab||usa;
  const ic='<svg class="pz" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" aria-hidden="true"><path d="M8 16h8l3-5h10l3 5h8v21H8Z"/><circle cx="24" cy="26" r="6.500"/></svg>';
  const bt=(k,l,s)=>`<button type="button" data-tipo="${k}" aria-pressed="${tab===k}">${s}${l}</button>`;
  let h=`<h4 id="imgT">Imagem do azulejo</h4><div class="aztipo" role="group" aria-labelledby="imgT">${bt('letra','Letra',azLetra(cor))}${bt('desenho','Desenho',azImagem(cor,minhaImg()==='letra'?DESENHOS[0][0]:minhaImg()))}${FOTOS?bt('foto','Foto',f?azFoto(cor,f.data):ic):''}</div>`;
  if(tab==='desenho'){
    const got=cqLer().got, ds=DESENHOS.filter(d=>d[3]), n=ds.filter(d=>got[d[3]]).length;
    const um=d=>`<button type="button" data-img="${d[0]}" aria-pressed="${usa==='desenho' && d[0]===minhaImg()}">${azImagem(cor,d[0])}${txt(d[1])}</button>`;
    const fechado=d=>{ const c=CQ.find(x=>x.id===d[3]), e=c.id===CQ_ESC, nome=e?'Escondida':c.nome;
      return `<button type="button" class="fech" data-fech="${c.id}" aria-label="${nome}, desenho por ganhar"><span>${e?azMoldura('branco','<text x="20" y="30" font-size="27" fill="#55607A">?</text>'):azImagem(cor,d[0])}<svg class="cad" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#14203C"/><path d="M9 11V8.500a3 3 0 0 1 6 0V11" fill="none" stroke="#fff" stroke-width="1.800"/><rect x="7" y="11" width="10" height="7" rx="1.500" fill="#fff"/></svg></span>${nome}</button>`; };
    h+=`<div class="azgal" role="group" aria-label="Desenhos livres">${DESENHOS.filter(d=>!d[3]).map(um).join('')}</div>
      <h4 id="galT">Ganhos com conquistas <small>${n} de ${ds.length}</small></h4><div class="azgal" id="galCq" data-n="${n}" role="group" aria-labelledby="galT">${ds.map(d=>got[d[3]] || d[0]===minhaImg() ? um(d) : fechado(d)).join('')}</div>`;
  }
  if(tab==='foto'){
    if(fotoEd){ const p=fotoPos();
      h+=`<div id="fotoArea" class="fotoarea" tabindex="0" role="group" aria-label="Recorte da foto. Arraste, ou use as setas para mover e mais e menos para o zoom">${azMoldura(cor,`<image href="${fotoEd.data}" preserveAspectRatio="none" x="${p.x}" y="${p.y}" width="${p.width}" height="${p.height}"/>`)}</div>
        <label class="fotozoom">Zoom<input type="range" id="fotoZoom" min="1" max="5" step=".01" value="${fotoEd.z}"></label><p class="muted fotodica">${txt`Arraste a foto para a centrar. De perto vê-se melhor.`}</p>`; }
    h+=`<p class="fotoav"><b>A foto fica só neste aparelho.</b> Não a enviamos. Os outros jogadores veem a letra do seu ID.</p><div class="btns">${fotoEd
      ? '<button type="button" class="btn sm" id="fotoUsar">Usar esta foto</button><button type="button" class="btn sm ghost" id="fotoOutra">Escolher outra</button><button type="button" class="btn sm ghost" id="fotoNao">Cancelar</button>'
      : f ? '<button type="button" class="btn sm" id="fotoOutra">Trocar a foto</button><button type="button" class="btn sm ghost" id="fotoApaga">Apagar a foto</button>'
      : '<button type="button" class="btn sm" id="fotoOutra">Escolher uma foto</button>'}</div>`; }
  return h;
}
function ligaImagem(c){
  const foca=s=>{ const n=c.querySelector(s); if(n) n.focus({preventScroll:true}); };
  c.querySelectorAll('[data-tipo]').forEach(b=>b.onclick=()=>{ const t=b.dataset.tipo, f=lerFoto(); fotoEd=null; acctTab=t;
    if(t==='letra'){ if(f && f.on) gravaFoto({...f,on:false}); setTile({img:'letra'}); }
    if(t==='desenho' && f && f.on && minhaImg()!=='letra') gravaFoto({...f,on:false});
    if(t==='foto' && f && !f.on){ gravaFoto({...f,on:true}); setTile({img:'letra'}); }
    renderSess(); renderAcct(); foca(`[data-tipo="${t}"]`); });
  c.querySelectorAll('[data-img]').forEach(b=>b.onclick=()=>{ const f=lerFoto(); if(f && f.on) gravaFoto({...f,on:false}); setTile({img:b.dataset.img}); renderSess(); renderAcct(); foca(`[data-img="${b.dataset.img}"]`); });
  c.querySelectorAll('[data-fech]').forEach(b=>b.onclick=()=>cqDetalhe(CQ.find(x=>x.id===b.dataset.fech)));
  if($('fotoArea')) ligaRecorte($('fotoArea'));
  if($('fotoOutra')) $('fotoOutra').onclick=()=>{ $('fotoIn').value=''; $('fotoIn').click(); };
  if($('fotoUsar')) $('fotoUsar').onclick=usaFoto;
  if($('fotoNao')) $('fotoNao').onclick=()=>{ fotoEd=null; if(!lerFoto()) acctTab=null; renderAcct(); foca('[data-tipo="foto"]'); };
  if($('fotoApaga')) $('fotoApaga').onclick=()=>{ apagaFoto(); acctTab='foto'; renderSess(); renderAcct(); foca('[data-tipo="foto"]'); toastHome('Foto apagada deste aparelho'); };
}
function renderSess(){
  const b=$('acctBtn'), st = !me.name ? 'off' : me.acct ? 'on' : 'np'; b.className='sess '+st;
  b.innerHTML = st==='off'
    ? `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="24" cy="18" r="6.5"/><path d="M11.5 38c1.300-7 6-10 12.500-10s11.200 3 12.500 10"/></svg><span><b>${txt`Sem sessão`}</b><small>${onlineOn()?'Entrar':'Só no aparelho'}</small></span>`
    : `${azTile(me.color)}<span><b>${esc(me.name)}</b><small>${st==='on'?'<i></i>'+txt('Com sessão')+'':txt('Criar password')}</small></span>`;
  b.setAttribute('aria-label', st==='off' ? txt('Sem sessão iniciada. Entrar ou criar conta') : st==='on' ? txt`Sessão iniciada como ${me.name}. Abrir a conta` : txt`A jogar como ${me.name}, sem password. Abrir a conta`);
}
/* Guarda a cor e a imagem na conta. Vários toques seguidos: envia um de cada vez e acaba sempre na última escolha. */
let colorSeq=0, colorBusy=false;
const tileKey = () => (corOk(me.color)?me.color:CORES[0][0])+'|'+minhaImg();
async function setTile(o){
  if((o.color!==undefined && !corOk(o.color)) || (o.img!==undefined && !imgOk(o.img))) return;
  let antes=tileKey(); if(o.color) me.color=o.color; if(o.img) me.img=o.img;
  colorSeq++; saveMe();
  if(!me.acct || colorBusy || tileKey()===antes) return;
  colorBusy=true; const id=me.id;
  try{ let sent; do{ sent=tileKey(); const [c,i]=sent.split('|');
    if(desCq(i) && cqLer().sujo) await cqSync();   // o servidor só aceita o desenho depois de saber da conquista
    await rpcAcct('account_color',{p_color:c, p_image:i}); antes=sent; }while(me.id===id && tileKey()!==sent); }
  catch(e){ if(me.id===id && me.acct){ const [c,i]=antes.split('|'), q=me.img!==i?'imagem':'cor', f=lerFoto(), falta=f && f.on && me.img==='letra' && i!=='letra';
    me.color=c; me.img=i; saveMe(); if(falta) store.set('az-foto',{...f,falta:true}); if(view==='acct') renderAcct();
    toastHome(falta ? txt('Os outros jogadores ainda veem o desenho anterior. Muda para a letra quando houver ligação.') : e.status?txt`Não foi possível guardar a ${q}.`:txt`Sem ligação à internet. A ${q} não mudou.`); } }
  finally{ colorBusy=false; }
}
/* A cor e a imagem podem ter mudado noutro aparelho. */
async function loadColor(){
  if(!me.acct || !onlineOn() || colorBusy) return; const n=colorSeq, id=me.id, antes=tileKey();
  try{ const r=await rpcAcct('account_color',{p_color:null});
    if(n!==colorSeq || me.id!==id || !r) return;
    if(corOk(r.color)) me.color=r.color; if(imgOk(r.image)) me.img=r.image;
    if(tileKey()!==antes){ saveMe(); if(view==='acct' && !auth) renderAcct(); }
    const f=lerFoto(); if(f && f.falta){ gravaFoto(f); if(f.on) setTile({img:'letra'}); } }catch(e){}
}
/* Conta: entrar, criar e gerir. Os formulários são os mesmos do ranking (gForm). */
function renderAcct(){
  const c=$('accCard');
  if(!onlineOn()){ c.innerHTML='<h3>Conta</h3><p class="muted">'+txt('Esta versão do jogo não está ligada ao servidor, por isso não tem contas.')+'</p>'; return; }
  if(auth && auth.step==='code'){ renderAuth(c); return; }
  const note=acctNote?`<p class="muted">${esc(acctNote)}</p>`:'';
  if(!me.name){ c.innerHTML=`<h3>Entrar ou criar conta</h3>${note}<div id="accAuth"></div>`; renderAuth($('accAuth')); return; }
  const f=lerFoto(), ouro=minhaImg()===OURO && !(f && f.on);   // o azulejo dourado não muda com a cor: mostra as cores com a letra
  c.innerHTML=`<div class="who">${azTile(me.color)}<div><h3>${esc(me.name)}</h3><p>${me.acct?'<i></i>'+txt('Sessão iniciada')+'':txt('A jogar sem password')}</p></div></div>
    ${imagemHTML()}<h4 id="corT">Cor do azulejo</h4><div class="cores" role="group" aria-labelledby="corT">${CORES.map(x=>`<button type="button" data-cor="${x[0]}" aria-label="${x[1]}" aria-pressed="${x[0]===(corOk(me.color)?me.color:CORES[0][0])}">${ouro?azLetra(x[0]):azTile(x[0])}</button>`).join('')}</div>${ouro?'<p class="muted">O azulejo dourado não muda com a cor.</p>':''}${me.acct?'':`${note}<div class="invite"><b>${txt`Proteja o seu ID com uma password`}</b><p class="muted">Assim aparece no ranking${saved()?txt`, com os ${fmt(saved())} pts que já tem guardados`:''}, e pode ter amigos.</p><p class="muted">${txt(NOPASS)}</p><div class="btns"><button class="btn sm" id="aProtect">${txt`Criar password`}</button></div></div>`}
    <div class="gactions"><button class="linkbtn" id="rename">Mudar nome</button>${me.acct?'<button class="linkbtn" id="aPass">'+txt('Mudar password')+'</button><button class="linkbtn" id="aCode">Código de recuperação novo</button><button class="linkbtn" id="aOut">'+txt('Terminar sessão')+'</button>':'<button class="linkbtn" id="aOut">Usar outro ID</button>'}<button class="linkbtn" id="gDel">Apagar a conta e os dados</button></div>`;
  c.querySelectorAll('[data-cor]').forEach(b=>b.onclick=()=>{ setTile({color:b.dataset.cor}); renderAcct(); const n=c.querySelector(`[data-cor="${b.dataset.cor}"]`); if(n) n.focus({preventScroll:true}); });
  ligaImagem(c);
  [['rename','rename'],['aProtect','protect'],['aPass','chpass'],['aCode','newcode'],['aOut','logout'],['gDel','delete']].forEach(([id,f])=>{ if($(id)) $(id).onclick=()=>gForm(f); });
}
function renderHome(){
  aplicaIdioma();
  document.body.classList.toggle('menu', view==='menu');
  $('menu').hidden = view!=='menu'; $('modeView').hidden = view!=='mode'; $('acctView').hidden = view!=='acct';
  renderSess(); $('acctBtn').hidden = view!=='menu'; $('menuBack').hidden = view==='menu';
  $('homeTitle').hidden = view==='menu'; $('homeTitle').textContent = view==='acct' ? 'Conta' : MODE_T[mode];
  // os formulários de entrada usam os mesmos ids: só pode haver um de cada vez na página
  if(view!=='acct') $('accCard').innerHTML='';
  if(view!=='mode') ['rankCard','compCard','onlineCard'].forEach(id=>{ $(id).innerHTML=''; });
  { const on=isOnline();
    document.querySelectorAll('#optWhere .choice').forEach(b=>b.setAttribute('aria-pressed', (b.dataset.v==='on')===!!prefs.on));
    $('l7').hidden=false; $('optLen').className='choices c4';
    $('soloOff').hidden=on; $('soloOn').hidden=!on; $('play').hidden=false; $('optWhereBox').hidden = mode!=='solo'; }
  document.querySelectorAll('#optVar .choice').forEach(b=>b.setAttribute('aria-pressed', b.dataset.v===prefs.v));
  document.querySelectorAll('#optLen .choice').forEach(b=>b.setAttribute('aria-pressed', +b.dataset.v===prefs.len));
  document.querySelectorAll('#optDiff .choice').forEach(b=>b.setAttribute('aria-pressed', +b.dataset.v===prefs.tries));
  [4,5,6,7].forEach(n=>$('n'+n).textContent = fmt(SECRET[prefs.v][n].length)+' palavras');
  $('secSolo').hidden = mode!=='solo'; $('secDaily').hidden = mode!=='daily'; $('secDuel').hidden = mode!=='duel'; $('secComp').hidden = mode!=='comp';
  $('optsLenDiff').hidden = mode==='daily' || (mode==='duel' && D && !D.finished);
  const u = Math.max(1, Math.round(prefs.tries/3));
  $('example').innerHTML = u>1
    ? `${txt`Com as opções escolhidas, acertar à ${u}.ª tentativa vale`} <b>${fmt(points(prefs.len,prefs.tries,u))} pontos</b>${txt`; à 1.ª vale ${fmt(points(prefs.len,prefs.tries,1))}.`}`
    : `${txt`Com as opções escolhidas, acertar à 1.ª tentativa vale`} <b>${fmt(points(prefs.len,prefs.tries,1))} pontos</b>${txt`; à última (${prefs.tries}.ª) vale ${fmt(points(prefs.len,prefs.tries,prefs.tries))}.`}`;
  if(view==='menu') return renderMenu();
  if(view==='acct') return renderAcct();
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
function statKey(b,v,id=me.id){ return id ? `${b}-${v}-${id}` : `${b}-${v}`; }
function dstatsKey(v){ return statKey('az-dstats',v); }
function moveStats(de, para){
  for(const b of ['az-dstats','az-ddist']) for(const v of ['pt','br']){
    const x=store.get(statKey(b,v,de),null); if(!isObj(x) || de===para) continue;
    store.set(statKey(b,v,para),x); try{ localStorage.removeItem(statKey(b,v,de)); }catch(e){} }
}
function adoptStats(){
  const old=store.get('az-dstats',null);   // versões muito antigas: um só registo para os dois idiomas
  if(isObj(old)){ const k=statKey('az-dstats',store.get('az-dstats-owner','pt'),null); if(!store.get(k,null)) store.set(k,old); try{ localStorage.removeItem('az-dstats'); }catch(e){} }
  if(me.id && !['pt','br'].some(v=>store.get(statKey('az-dstats',v),null))) moveStats(null, me.id);
}
function getDstats(v){
  let ds=store.get(dstatsKey(v),null);
  if(!isObj(ds)) ds={played:0,won:0,streak:0,best:0,pts:0,last:null};
  ['played','won','streak','best','pts'].forEach(f=>ds[f]=+ds[f]||0);
  return ds;
}
function shownStreak(ds,k){ return (ds.last===k || ds.last===addDays(k,-1)) ? ds.streak : 0; }
let dLoading=false, dMsg='';
const dErr = e => e && e.status ? (azMsg(e)||'O servidor recusou o pedido. Tente de novo.') : txt('Sem ligação à internet. A palavra do dia precisa de internet.');
function renderDaily(){
  const k=todayKey(), v=prefs.v, r=dailyRes(v,k), g=dailyGame(v), dc=dailyInfo(v,k);
  const playing = g && !g.done && g.day===k && g.v===v;
  let action;
  if(r){
    action=`<p class="dres">${r.won?`Acertou em <b>${int(r.tries)}/${dailyMax(r)}</b>`:'Não acertou'} · <b>${fmt(r.points)} pts</b>${r.secs?` · <span class="dt">${fmtT(r.secs)}</span>`:''}</p>${miniGrid(r.grid)}
      <div class="btns"><button class="btn" id="dShare">${txt`Partilhar resultado`}</button><button class="btn ghost" id="dView">Ver tabuleiro</button></div>
      <p class="muted">Nova palavra daqui a <span class="cd">${countdown()}</span>.</p>`;
  } else if(!onlineOn()){
    action=`<p class="muted">${txt`Esta versão não está ligada ao servidor, por isso não tem palavra do dia.`}</p>`;
  } else {
    action=`<button class="play" id="dPlay"${dLoading?' disabled':''}>${dLoading?txt('A abrir…'):playing?'Continuar a palavra do dia':'Jogar a palavra do dia'}</button>
      ${dMsg?`<p class="muted" role="status">${esc(dMsg)}</p>`:''}
      <p class="muted">Precisa de internet. Só tem uma tentativa por dia. Nova palavra daqui a <span class="cd">${countdown()}</span>.</p>`;
  }
  const today = dc ? `Hoje: <b>${dc.len} letras · ${LBL[dc.tries]}</b> (${dc.tries} tentativas) · ${VLBL[v]} · até ${fmt(points(dc.len,dc.tries,1))} pontos.`
                   : `${VLBL[v]} · de 4 a 7 letras.`;
  $('dailyCard').innerHTML=`<div class="dhead"><h3>Palavra do dia #${dayNum(k)}</h3><span class="muted">${fmtDay(k)}</span></div>
    <p class="muted">${today} O tamanho e a dificuldade mudam todos os dias.</p>${action}`;
  if($('dPlay')) $('dPlay').onclick=startDaily;
  if($('dShare')) $('dShare').onclick=()=>shareOrCopy(shareText(r,v,k), siteUrl(), txt('Resultado copiado. Cole-o no WhatsApp.'));
  if($('dView')) $('dView').onclick=()=>{ const dg=dailyGame(v); if(dg && dg.day===k){ S=dg; show('game'); } else toastHome(txt('O tabuleiro deste dia já não está guardado neste aparelho.')); };
  const ds=getDstats(v);
  $('dailyStats').innerHTML=`<div><b>${int(ds.played)}</b><span>Dias</span></div><div><b>${ds.played?int(Math.round(ds.won*100/ds.played)):0}%</b><span>Vitórias</span></div><div><b>${shownStreak(ds,k)}</b><span>Sequência</span></div><div><b>${fmt(ds.pts)}</b><span>Pontos</span></div>`;
  $('dailyDist').innerHTML=distHTML(statKey('az-ddist',v), 10, r ? (r.won?r.tries:'X') : null, 6);
  renderRank();
  if(!dc && !r && onlineOn() && me.name && !dLoading && !dMsg) dailyPeek();
}
/* Lê o tamanho e a dificuldade de hoje (não conta como jogar). */
async function dailyPeek(){
  const v=prefs.v, k=todayKey();
  try{ const st=await rpcMe('daily_play',{p_variant:v}); dailyStore(st); }catch(_){ return; }
  if(inMode('daily') && prefs.v===v && todayKey()===k) renderDaily();
}
function dailyStore(st){
  if(!isObj(st) || !/^\d{4}-\d{2}-\d{2}$/.test(st.day||'')) return;
  if([4,5,6,7].includes(st.len) && [4,6,10].includes(st.tries)) store.set(dInfoKey(st.variant,st.day), {len:st.len, tries:st.tries});
}
/* Estado do servidor -> jogo no aparelho */
function dailyState(st){
  const res=x=>String(x||'').split('').map(c=>({g:'ok',y:'near',r:'off'}[c]||'off'));
  const guesses=(st.guesses||[]).map((k,i)=>({key:k, word:(st.shown&&st.shown[i])||disp2(st.variant,k), res:res(st.results[i])}));
  return {mode:'daily', srv:true, owner:me.id, day:st.day, v:st.variant, len:st.len, tries:st.tries, secret:'', key:'',
          guesses, cur:Array(st.len).fill(''), pos:0, done:false, won:false};
}
function dailyCount(v, day, r){
  incDist(statKey('az-ddist',v), r.won?r.tries:'X');
  const ds=getDstats(v); ds.played++; ds.pts+=int(r.points);
  if(r.won){ ds.won++; ds.streak = (ds.last===addDays(day,-1)) ? ds.streak+1 : 1; ds.best=Math.max(ds.best,ds.streak); ds.last=day; } else { ds.streak=0; ds.last=null; }
  store.set(dstatsKey(v),ds);
}
async function startDaily(){
  const k=todayKey(), v=prefs.v;
  if(!onlineOn()) return;
  if(!me.name) return openGate('daily', startDaily);
  if(dLoading) return;
  const dg=dailyGame(v);
  dLoading=true; dMsg=''; renderDaily();
  try{
    const st=await rpcMe('daily_start',{p_variant:v, p_day:(dg && !dg.done) ? dg.day : null});
    dailyStore(st);
    if(st.done){   // já jogado (noutro aparelho ou numa versão antiga)
      const grid=(st.results||[]).join('|'), used=(st.results||[]).length;
      if(!dailyRes(v,st.day) && grid){
        const r={points:int(st.points), tries:used, won:!!st.won, grid, len:st.len, max:st.tries, owner:me.id, secs:int(st.secs)};
        store.set(`az-dres-${v}-${st.day}`, r);
        // o jogo estava a meio aqui: a resposta à última tentativa perdeu-se e ainda não tinha sido contado
        if(dg && !dg.done && dg.day===st.day){ dailyCount(v, st.day, r); touchId(true);
          const nv=cqFim(r.won, r.len, r.max, used, 0, true); if(nv.length) toastHome('Conquista nova: '+CQ.filter(c=>nv.includes(c.id)).map(c=>c.nome).join(', '), 4000); }
      }
      if(st.guesses && st.guesses.length){ const g=dailyState(st); g.done=true; g.won=!!st.won; g.secret=st.word||''; g.key=norm(g.secret); G.daily=g; store.set('az-dcur-'+v, g); }
      dLoading=false; renderDaily(); return;
    }
    S=dailyState(st); lastEnd=null; dLoading=false; save(); show('game');
  }catch(e){ dLoading=false; dMsg=dErr(e); if(inMode('daily')) renderDaily(); }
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
    if(r.done){ S.secret=r.word||''; S.key=norm(S.secret); if(!me.acct && isObj(me.saved)){ me.saved[S.v]=int(me.saved[S.v])+int(r.points); saveMe(); } }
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
    c.innerHTML=`<div class="dhead"><h3>${txt`Duelo a decorrer`}</h3><span class="muted">${txt`Ronda ${int(D.round)} de`} ${int(D.rounds)}</span></div>
      <p class="muted">${int(D.len)} letras · ${esc(LBL[D.tries])} · ${esc(VLBL[D.v])}</p>${scoreboard(false)}
      <button class="play" id="duelGo">Continuar (vez de ${esc(p.name)})</button>
      <button class="linkbtn" id="duelStop">${txt`Terminar duelo`}</button><div id="duelConfirm"></div>`;
    $('duelGo').onclick=()=>{ S = (G.duel && D.phase!=='handoff') ? G.duel : null; show('game'); };
    $('duelStop').onclick=()=>{ $('duelConfirm').innerHTML=`<p class="muted">${txt`Terminar o duelo agora? O placar atual fica como resultado final.`}</p><div class="btns"><button class="btn" id="dsYes">${txt`Terminar`}</button><button class="btn ghost" id="dsNo">Continuar a jogar</button></div>`;
      $('dsYes').onclick=()=>{ D.finished=true; D.stopped={round:D.round, turn:D.turn}; D.phase='final'; save(); S=null; show('game'); }; $('dsNo').onclick=()=>{ $('duelConfirm').innerHTML=''; }; };
    return;
  }
  const n=duelSetup.n;
  c.innerHTML=`<h3>Novo duelo</h3>
    <p class="muted">${txt`Joguem à vez no mesmo telemóvel. Cada jogador tem a sua palavra em cada ronda, com as opções escolhidas acima. Ganha quem somar mais pontos.`}</p>
    <div class="opt"><h2>Jogadores</h2><div class="choices c3" id="duelN">${[2,3,4].map(x=>`<button class="choice" data-v="${x}" aria-pressed="${x===n}"><b>${x}</b><span>jogadores</span></button>`).join('')}</div></div>
    <div class="names">${Array.from({length:n},(_,i)=>`<input id="pname${i}" maxlength="16" placeholder="Jogador ${i+1}" value="${esc(duelSetup.names[i]||'')}">`).join('')}</div>
    <div class="opt"><h2>${txt`Rondas`}</h2><div class="choices c3" id="duelR">${[3,5,10].map(x=>`<button class="choice" data-v="${x}" aria-pressed="${x===duelSetup.rounds}"><b>${x}</b><span>${x*n} palavras no total</span></button>`).join('')}</div></div>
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
  if(D.round>D.rounds){ D.finished=true; D.phase='final'; D.conq=cqDuelo(); }
  else D.phase='handoff';
  S=null; G.duel=null; store.set(GKEY.duel,null); save(); render();
}
function renderHandoff(){
  const h=$('handoff');
  if(D.phase==='final'){
    const order=D.players.slice().sort((a,b)=>b.pts-a.pts); const tie=order.length>1&&order[0].pts===order[1].pts;
    const none=D.players.every(p=>!p.log || !p.log.length);
    const title = none ? 'Duelo cancelado' : tie ? 'Empate!' : `${esc(order[0].name)} ganhou!`;
    const sub = D.stopped ? `${txt`Terminado na ronda ${int(D.stopped.round)} de`} ${int(D.rounds)}` : `${int(D.rounds)} ${plural(int(D.rounds),txt('ronda'),txt('rondas'))}`;
    h.innerHTML=`<h2>${title}</h2>
      <p class="muted">${sub} · ${int(D.len)} letras · ${esc(LBL[D.tries])}</p>${scoreboard(true)}${cqAviso(D.conq)}
      <div class="btns"><button class="btn" id="rematch">Revanche</button><button class="btn ghost" id="duelHome">Voltar ao duelo</button></div>`;
    $('rematch').onclick=()=>{ duelSetup.n=D.players.length; duelSetup.names=D.players.map(p=>p.name).concat(['','','','']).slice(0,4); duelSetup.rounds=D.rounds; store.set('az-duelsetup',duelSetup); prefs.v=D.v; prefs.len=D.len; prefs.tries=D.tries; store.set('az-prefs2',prefs); startDuel(); };
    $('duelHome').onclick=()=>show('home'); cqLiga(h);
    return;
  }
  const p=D.players[D.turn];
  h.innerHTML=`<span class="lbl">${txt`Ronda ${int(D.round)} de`} ${int(D.rounds)}</span>
    <h2>Vez de ${esc(p.name)}</h2>
    <p class="muted">${txt`Passe o telemóvel a ${esc(p.name)}. A palavra só aparece depois de carregar em Começar.`}</p>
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
const compErr = e => e && e.status ? (azMsg(e)||'O servidor recusou o pedido. Tente de novo.') : txt('Sem ligação à internet. A competição precisa de internet.');
function setCompCur(c){ compCur=c; compState=null; compMsg=''; compForm=''; store.set('az-ccur',c); }
function compCfg(c){ return `${int(c.nwords)} palavras · ${esc(C_DAYS[c.days]||'')} · ${esc(VLBL[c.variant]||'')}`; }
function compLeft(iso){
  const ms=Date.parse(iso)-(Date.now()+compSkew); if(!(ms>0)) return 'a terminar';
  const m=Math.floor(ms/60000), d=Math.floor(m/1440), h=Math.floor(m%1440/60), mi=m%60;
  return d ? `${d} ${plural(d,'dia','dias')} e ${h} h` : h ? `${h} h ${String(mi).padStart(2,'0')} min` : `${Math.max(1,mi)} min`;
}
function compWhen(iso){ try{ return new Date(iso).toLocaleString(LINGUA[prefs.v],{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}); }catch(e){ return ''; } }
async function loadCompList(){
  if(!onlineOn() || !me.name) return;
  compBusy=true; compMsg='';
  try{ const r=await rpcMe('comp_list',{}); compList=Array.isArray(r)?r:[]; }
  catch(e){ compList=compList||[]; compMsg=compErr(e); }
  compBusy=false; if(inMode('comp')) renderComp();
}
async function loadComp(quiet){
  if(!compCur) return;
  if(!quiet){ compBusy=true; renderComp(); }
  try{
    const r=await rpcMe('comp_state',{p_code:compCur});
    if(!r){ setCompCur(null); compList=null; toastHome('Já não está nessa competição.'); }
    else { compState=r; compMsg=''; if(r.now) compSkew=Date.parse(r.now)-Date.now(); }
  }catch(e){ if(!quiet) compMsg=compErr(e); }
  compBusy=false; if(inMode('comp')) renderComp();
}
function renderComp(){
  const c=$('compCard'); if(!c) return;
  $('optsLenDiff').hidden = true;   // tamanho e dificuldade são sorteados por palavra
  if(!onlineOn()){ c.innerHTML='<p class="muted">'+txt('A competição precisa do ranking online, que não está ligado nesta versão do jogo.')+'</p>'; return; }
  if(!me.name || (auth && auth.step==='code')){
    const rc=$('rankCard'); if(rc) rc.innerHTML='';   // evita formulários com o mesmo id noutro separador
    c.innerHTML=`<h3>Competição</h3><p class="muted">${txt`Para criar ou entrar numa competição precisa de um ID. É o nome que os outros jogadores vão ver.`}</p>${compInvite?`<div class="invite"><b>Convite para uma competição</b><p class="muted">Escolha primeiro o seu ID. Depois entra na competição ${esc(compInvite)}.</p></div>`:''}<div id="compAuth"></div>`;
    if(me.name) renderAuth($('compAuth')); else needId($('compAuth'),'comp',''); return;
  }
  if(compCur) return renderCompDetail(c);
  if(compList===null && !compBusy){ loadCompList(); }
  const items=(compList||[]).map(x=>{
    let sub='';
    if(x.status==='lobby') sub=`${int(x.players)}/10 jogadores · ${x.is_owner?'inicie quando todos entrarem':'à espera de '+esc(x.owner||'quem criou')}`;
    else if(x.status==='live') sub=x.left?'Desistiu':`${int(x.done)}/${int(x.nwords)} palavras · ${fmt(x.points)} pts · termina em ${compLeft(x.ends_at)}`;
    else if(x.status==='done') sub=`${fmt(x.points)} pts · ${int(x.players)} jogadores`;
    else sub='Não chegou a começar';
    return `<li><button data-comp="${esc(x.code)}"><span class="crow"><b>${esc(x.code)}</b><span class="ctag ${esc(x.status)}">${esc(txt(C_STATUS[x.status]||''))}</span></span><span class="muted">${compCfg(x)}</span><span>${sub}</span></button></li>`;
  }).join('');
  const form = compForm==='new' ? `<div class="invite"><b>Nova competição</b>
      <div class="opt"><h2>Palavras</h2><div class="choices c3" id="cWords">${C_WORDS.map(n=>`<button class="choice" data-v="${n}" aria-pressed="${n===compSetup.words}"><b>${n}</b><span>palavras</span></button>`).join('')}</div></div>
      <div class="opt"><h2>Prazo</h2><div class="choices c3" id="cDays">${[1,7,30].map(n=>`<button class="choice" data-v="${n}" aria-pressed="${n===compSetup.days}"><b>${C_DAYS[n]}</b><span>a partir do início</span></button>`).join('')}</div></div>
      <p class="muted">Português de ${esc(VLBL[prefs.v])} (escolhido nas Configurações). Todos jogam as mesmas palavras pela mesma ordem; cada palavra tem o seu tamanho (4 a 6 letras) e a sua dificuldade, sorteados ao iniciar.</p>
      <div class="btns"><button class="btn" id="cCreate">Criar competição</button><button class="btn ghost" id="cNo">Cancelar</button></div></div>`
    : compForm==='join' ? `<div class="field"><input id="cCode" maxlength="12" placeholder="Código de 6 letras" autocapitalize="characters" style="text-transform:uppercase;letter-spacing:.15em" aria-label="Código da competição"><button class="btn" id="cJoin">Entrar</button></div>` : '';
  c.innerHTML=`<div class="dhead"><h3>Competição</h3><span class="muted">${me.acct?txt('Ligado'):txt('A jogar')} como <b>${esc(me.name)}</b></span></div>
    ${compInvite?`<div class="invite"><b>Convite para uma competição</b><p class="muted">Recebeu um convite para a competição <b>${esc(compInvite)}</b>.</p><div class="btns"><button class="btn" id="cInvJoin">Entrar na competição</button><button class="btn ghost" id="cInvNo">Ignorar</button></div></div>`:''}
    <p class="muted">${txt`Até 10 amigos, cada um no seu telemóvel, jogam as mesmas palavras dentro de um prazo. Quem cria inicia a competição; depois disso ninguém mais entra.`}</p>
    ${compBusy && compList===null?'<p class="muted">'+txt('A carregar…')+'</p>':''}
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
    catch(e){ busy(false); if(e.status>=400 && e.status<500 && !/Demasiados/.test(e.message||'')) compInvite=null; err(compErr(e)); } };
  if($('cJoin')){ $('cJoin').onclick=()=>join($('cCode').value); $('cCode').setAttribute('enterkeyhint','go'); $('cCode').addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); join($('cCode').value); } }); }
  const inv=compInvite; if($('cInvJoin')) $('cInvJoin').onclick=()=>join(inv);
  if($('cInvNo')) $('cInvNo').onclick=()=>{ compInvite=null; renderComp(); };
}
function compTable(st){
  const done=st.status==='done';
  const rows=st.players.map((p,i)=>`<tr class="${p.me?'me':''}"><td>${st.status==='lobby'?'':i+1}</td><td>${azComp(p, (p.owner?'<span class="tag">criou</span>':'')+(p.left?'<span class="tag">desistiu</span>':''))}</td><td>${int(p.done)}/${int(st.nwords)}${done?` · ${int(p.wins)} ${plural(int(p.wins),'certa','certas')}`:''}</td><td class="n">${fmt(p.points)}</td></tr>`).join('');
  return `<div class="tablewrap"><table class="rank"><thead><tr><th>#</th><th>Jogador</th><th>Palavras</th><th class="n">Pontos</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function renderCompDetail(c){
  const st=compState && compState.code===compCur ? compState : null;
  const head=`<button class="linkbtn" id="cBack">← As minhas competições</button>`;
  if(!st && !compBusy && !compMsg){ compBusy=true; setTimeout(()=>loadComp(),0); }
  if(!st){ c.innerHTML=head+`<h3>Competição ${esc(compCur)}</h3><p class="muted">${compBusy?txt('A carregar…'):esc(compMsg||'')}</p>${compMsg?'<button class="btn sm" id="cRetry">Tentar de novo</button>':''}`;
    $('cBack').onclick=()=>{ setCompCur(null); compList=null; renderComp(); }; if($('cRetry')) $('cRetry').onclick=()=>loadComp(); return; }
  const mine=st.mine||{log:[]}; const myDone=(mine.log||[]).length; const n=st.players.length;
  let body='';
  if(st.status==='lobby'){
    body=`<p class="muted">Sala de espera · <b>${n}/10</b> ${plural(n,'jogador','jogadores')}</p>
      <ul class="cplayers">${st.players.map(p=>`<li class="${p.me?'me':''}">${azComp(p, p.owner?' · criou':'')}</li>`).join('')}</ul>
      <div class="codebox"><div><span class="lbl">Código da competição</span><div class="code">${esc(st.code)}</div></div><div class="btns"><button class="btn sm" id="cInvite">Convidar amigos</button><button class="btn sm ghost" id="cCopy">Copiar código</button></div></div>
      ${st.is_owner?`<button class="play" id="cStart"${n<2?' disabled':''}>Iniciar competição</button><p class="muted">${n<2?'Precisa de pelo menos mais um jogador para começar. ':''}Quando iniciar, a entrada fecha e o prazo de ${esc(C_DAYS[st.days])} começa a contar.</p>`
        :`<p class="muted">À espera de que ${esc(st.owner||'quem criou')} inicie a competição. Quando começar, ninguém mais pode entrar.</p>`}
      <p class="muted">Se não for iniciada até ${esc(compWhen(st.expires_at))}, a competição é cancelada.</p>
      <div class="gactions"><button class="linkbtn" id="cReload">Atualizar</button><button class="linkbtn" id="cLeave">${st.is_owner?'Cancelar competição':'Sair da competição'}</button></div>`;
  } else if(st.status==='live'){
    const left=mine.left;
    const play = left ? '<p class="muted">Desistiu desta competição. Os pontos que fez continuam na classificação.</p>'
      : myDone>=st.nwords ? `<p class="dres">Jogou as ${int(st.nwords)} palavras · <b>${fmt(st.players.find(p=>p.me)?.points)} pts</b></p><p class="muted">A classificação final aparece quando todos acabarem ou o prazo terminar.</p>`
      : `<button class="play" id="cPlay">${myDone?`Jogar a palavra ${myDone+1} de ${int(st.nwords)}`:'Começar a jogar'}</button><p class="muted">${txt`Cada palavra conta a partir do momento em que a abre. Uma palavra a meio quando o prazo acabar vale 0.`}</p>`;
    body=`<p class="muted">Termina em <b>${compLeft(st.ends_at)}</b> (${esc(compWhen(st.ends_at))})</p>${play}${compTable(st)}
      <div class="gactions"><button class="linkbtn" id="cReload">Atualizar</button>${left?'':'<button class="linkbtn" id="cLeave">Desistir</button>'}</div>`;
  } else if(st.status==='done'){
    const top=st.players[0]; const tie=st.players[1] && st.players[1].points===top.points && st.players[1].wins===top.wins && st.players[1].tries===top.tries && st.players[1].secs===top.secs;
    const log=mine.log||[]; const byIdx={}; log.forEach(x=>byIdx[x.idx]=x);
    body=`<h2>${top?(tie?'Empate!':`${esc(top.name)} ganhou!`):'Terminada'}</h2>
      <p class="muted">Terminou a ${esc(compWhen(st.closed_at||st.ends_at))}.</p>${compTable(st)}
      ${Array.isArray(st.words)?`<div class="opt"><h2>As palavras</h2><div class="cwords">${st.words.map((w,i)=>`<span class="${byIdx[i]?(byIdx[i].won?'ok':'off'):''}" title="${int(w&&w.len)} letras · ${esc(LBL[w&&w.tries]||'')} · ${byIdx[i]?(byIdx[i].won?'acertou':'falhou'):'não jogou'}">${esc(w&&w.word)}</span>`).join('')}</div></div>`:''}
      <p class="muted">Desempate: palavras certas, depois menos tentativas e depois menos tempo de jogo.</p>
      <div class="btns"><button class="btn" id="cShare">${txt`Partilhar resultado`}</button><button class="btn ghost" id="cLeave">${txt`Tirar da lista`}</button></div>`;
  } else {
    body=`<p class="muted">Esta competição foi cancelada antes de começar.</p><div class="btns"><button class="btn ghost" id="cLeave">${txt`Tirar da lista`}</button></div>`;
  }
  c.innerHTML=`${head}<div class="dhead"><h3>Competição ${esc(st.code)}</h3><span class="ctag ${esc(st.status)}">${esc(txt(C_STATUS[st.status]||''))}</span></div>
    <p class="muted">${compCfg(st)}</p>${body}<div id="cConfirm"></div>${compMsg?`<p class="muted" role="alert">${esc(compMsg)}</p>`:''}`;
  $('cBack').onclick=()=>{ setCompCur(null); compList=null; renderComp(); };
  if($('cReload')) $('cReload').onclick=()=>loadComp();
  if($('cCopy')) $('cCopy').onclick=()=>copyText(st.code,'Código copiado');
  if($('cInvite')) $('cInvite').onclick=()=>{ const u=siteUrl(); shareOrCopy(`${txt`Entra na minha competição no Azulejo das Palavras: ${st.nwords} palavras em ${C_DAYS[st.days]}.`} ${u?'Código: ':'Na app: Competição, Entrar com código, '}${st.code}`, u?u+'?c='+encodeURIComponent(st.code):'', txt('Convite copiado. Cole-o no WhatsApp.')); };
  if($('cStart')) $('cStart').onclick=async()=>{ $('cStart').disabled=true;
    try{ compState=await rpcMe('comp_start',{p_code:st.code}); compList=null; renderComp(); toastHome('A competição começou!'); }
    catch(e){ compMsg=compErr(e); loadComp(true); } };
  if($('cPlay')) $('cPlay').onclick=()=>compPlayNext();
  if($('cShare')) $('cShare').onclick=()=>{ const me_=st.players.findIndex(p=>p.me); const p=st.players[me_];
    shareOrCopy(`Azulejo das Palavras · Competição ${st.code} (${st.nwords} palavras, ${C_DAYS[st.days]})\n`+st.players.slice(0,3).map((x,i)=>`${['🥇','🥈','🥉'][i]} ${x.name} ${x.points} pts`).join('\n')+(me_>2&&p?`\n${me_+1}.º ${p.name} ${p.points} pts`:''), siteUrl(), txt('Resultado copiado. Cole-o no WhatsApp.')); };
  if($('cLeave')) $('cLeave').onclick=()=>{
    const aviso = st.status==='lobby' ? (st.is_owner?txt('Cancelar a competição? Os outros jogadores deixam de poder jogar.'):'Sair da sala de espera? Pode voltar a entrar com o código enquanto não começar.')
      : st.status==='live' ? 'Desistir? Fica na classificação com os pontos que já fez, mas não pode jogar mais palavras.' : txt('Tirar esta competição da sua lista?');
    const okL = st.status==='lobby' ? (st.is_owner?'Cancelar competição':'Sair') : st.status==='live' ? 'Desistir' : txt('Tirar da lista');
    $('cConfirm').innerHTML=`<p class="muted">${aviso}</p><div class="btns"><button class="btn" id="cLYes">${okL}</button><button class="btn ghost" id="cLNo">Voltar</button></div>`;
    $('cLNo').onclick=()=>{ $('cConfirm').innerHTML=''; };
    $('cLYes').onclick=async()=>{ try{ await rpcMe('comp_leave',{p_code:st.code}); compList=null;
        if(st.status==='live'){ loadComp(); } else { setCompCur(null); renderComp(); } }
      catch(e){ compMsg=compErr(e); renderComp(); } };
  };
}
async function compPlayNext(){
  try{
    const r=await rpcMe('comp_play',{p_code:compCur});
    if(!r || r.finished){ if(screen==='game') show('home'); loadComp(); return; }
    const guesses=(r.guesses||[]).map((k,i)=>({key:k, word:disp2(r.variant,k), res:String(r.results[i]||'').split('').map(c=>({g:'ok',y:'near',r:'off'}[c]||'off'))}));
    const pts=int(r.points);
    S={mode:'comp', code:compCur, v:r.variant, len:r.len, tries:r.tries, idx:r.idx, nwords:r.nwords, ends_at:r.ends_at, pts, secret:'', key:'', guesses, cur:Array(r.len).fill(''), pos:0, done:false, won:false};
    if(r.now) compSkew=Date.parse(r.now)-Date.now();
    lastEnd=null; show('game');
  }catch(e){ compMsg=compErr(e); if(screen==='game'){ toast(compMsg,2600); } else { loadComp(true); } }
}
const disp2 = (v,k) => W.disp[v][k] || W.disp.common[k] || k;
let compSending=false;
/* 0.200: se a rede falhar depois de o servidor receber a tentativa, o aparelho fica atrasado. Reenviar podia gastar
   uma tentativa na palavra seguinte, por isso, depois de uma falha (S.dirty), pergunta-se primeiro onde o jogo ficou. */
async function compResync(g){
  const a=S; await compPlayNext();
  if(S===a || screen!=='game') return false;     // ainda sem rede, ou já não há palavras
  if(S.idx===a.idx && S.guesses.length===a.guesses.length){ S.cur=g.split(''); render(); return true; }
  toast(S.idx===a.idx ? txt('A tentativa anterior já tinha ficado registada.') : txt('A palavra anterior já ficou registada. Esta é a seguinte.'), 3500);
  return false;
}
async function compSubmit(g){
  if(compSending) return; compSending=true;
  if(S.dirty){ let segue=false; try{ segue=await compResync(g); }catch(e){} if(!segue){ compSending=false; return; } }
  const me_=S;
  try{
    const r=await rpcMe('comp_guess',{p_code:S.code, p_guess:g, p_n:S.guesses.length});
    if(S!==me_) return;
    const res=String(r.res||'').split('').map(c=>({g:'ok',y:'near',r:'off'}[c]||'off'));
    const word = r.done && r.won ? r.word : disp(g);
    if(r.done){ S.secret=r.word||''; S.key=norm(S.secret); S.last=!!r.last; S.compStatus=r.status; }
    applyGuess(g, res, word, r);
  }catch(e){ if(e && !e.status) me_.dirty=true; toast(compErr(e), 2800); buzz('bad'); if(e && e.status && /mudou/.test(e.message||'')){ compSending=false; return compPlayNext(); } }
  finally{ compSending=false; }
}

/* ---------------- v18: Sozinho online (conta para o ranking global), ranking e amigos ----------------
   A palavra é sorteada e avaliada no servidor, como na Competição. Cada combinação de língua,
   letras e dificuldade tem a sua série. Só contas com password e sessão iniciada. */
/* v20: dois rankings no mesmo ecrã. 'day' = Palavra do dia (soma dos pontos de cada dia);
   'solo' = Sozinho online (melhor série por letras e dificuldade). O idioma das Configurações
   define o ranking: não há ranking mundial. Abre sempre em "Este mês". */
const PER={week:['Semana','Esta semana','Melhor da semana'],month:['Mês','Este mês','Melhor do mês'],year:['Ano','Este ano','Melhor do ano'],all:['Sempre','Desde sempre','Melhor desde sempre']};
let onInfo=null, onInfoKey='', onBusy=false, onMsg='';
let lbOpt=store.get('az-lbopt',null); if(!isObj(lbOpt)) lbOpt={};
if(!['points','words'].includes(lbOpt.metric)) lbOpt.metric='points';
if(!['day','solo'].includes(lbOpt.what)) lbOpt.what='day';
lbOpt.period='month';
if(!['all','friends'].includes(lbOpt.scope)) lbOpt.scope='all';
delete lbOpt.world;
if(![4,5,6,7].includes(lbOpt.len)) lbOpt.len=5;
if(![4,6,10].includes(lbOpt.tries)) lbOpt.tries=6;
let lbPick=null, lbSeq=0;   // escolha por confirmar na janela; número do último pedido
let lbTab='rank', lbData=null, lbMsg='', lbBusy=false, frData=null, frMsg='', frBusy=false, frForm=false;
const isOnline = () => mode==='solo' && prefs.on===true;
const onKey = () => `${prefs.v}-${prefs.len}-${prefs.tries}`;
const onErr = e => e && e.status ? (azMsg(e)||'O servidor recusou o pedido. Tente de novo.') : txt('Sem ligação à internet. O Sozinho online precisa de internet.');
const rpcAcct = (fn, body) => rpcMe(fn, body);   // só é chamado com me.acct (token da sessão)
async function loadOnInfo(){
  if(!onlineOn() || !me.acct) return;
  const k=onKey(); onBusy=true; onMsg='';
  try{ onInfo=await rpcAcct('run_info',{p_variant:prefs.v,p_len:prefs.len,p_tries:prefs.tries}); onInfoKey=k; }
  catch(e){ onInfo=null; onMsg=onErr(e); onInfoKey=k; }   // v19: sem isto, uma falha repetia o pedido sem parar
  onBusy=false; if(screen==='home' && view==='menu') renderMenu(); else if(isOnline() && inMode('solo')) renderOnline();
}
function renderOnline(){
  const c=$('onlineCard'); if(!c) return;
  ['rankCard','compCard'].forEach(id=>{ const x=$(id); if(x) x.innerHTML=''; });   // evita formulários com o mesmo id
  const cfg=`${prefs.len} letras · ${LBL[prefs.tries]} · ${VLBL[prefs.v]}`;
  $('play').hidden = !(onlineOn() && me.acct && !(auth && auth.step==='code'));
  if(!onlineOn()){ c.innerHTML='<p class="muted">'+txt('O Sozinho online precisa do ranking online, que não está ligado nesta versão do jogo. Pode jogar no aparelho.')+'</p>'; return; }
  if(auth && auth.step==='code'){ renderAuth(c); return; }
  if(!me.acct){
    if(me.name){   // tem ID sem password: proteger
      c.innerHTML=`<h3>Sozinho online</h3><p class="muted">${txt`Conta para o ranking global, com amigos. Só entram IDs com password. O seu ID`} <b>${esc(me.name)}</b> ${txt`ainda não tem password.`}</p>
        <div class="btns"><button class="btn sm" id="aProtect">${txt`Criar password`}</button></div>`;
      $('aProtect').onclick=()=>gForm('protect'); return;
    }
    c.innerHTML=`<h3>Sozinho online</h3><p class="muted">${txt`Conta para o ranking global, com amigos. Só entram IDs com password: entre na sua conta ou crie uma.`}</p><div id="onAuth"></div>`;
    needId($('onAuth'),'on',''); return;
  }
  if(onInfoKey!==onKey() && !onBusy){ onInfo=null; loadOnInfo(); }
  const b=onInfo&&onInfo.best||{points:0,words:0}, cur=onInfo&&onInfo.cur;
  $('play').textContent = cur && (cur.words||cur.midword) ? 'Continuar série online' : 'Jogar online';
  c.innerHTML=`<div class="rank-head"><span class="muted">${txt`Ligado como`} <b>${esc(me.name)}</b> · ${esc(cfg)}</span></div>
    ${onBusy && !onInfo ? '<p class="muted">'+txt('A carregar…')+'</p>' : onMsg ? `<p class="muted">${esc(onMsg)}</p>` : `
    <div class="onrec"><div><span>Melhor série</span><b>${fmt(b.points)}</b><small class="muted">pontos</small></div><div><span>Mais palavras seguidas</span><b>${fmt(b.words)}</b><small class="muted">sem errar</small></div></div>
    <p class="muted">${cur ? `Série atual: <b>${fmt(cur.points)} pts</b> · ${int(cur.words)} ${plural(int(cur.words),'palavra','palavras')}.` : txt('Ainda não há série a decorrer nesta combinação.')} Cada combinação de letras e dificuldade tem a sua série e o seu ranking.</p>`}
    <div class="btns"><button class="btn sm" id="onRank">Ver ranking</button><button class="btn sm ghost" id="onFriends">Amigos</button></div>
    <div class="gactions"><button class="linkbtn" id="aOut">${txt`Terminar sessão`}</button><button class="linkbtn" id="gDel">Apagar a conta e os dados</button></div>`;
  $('onRank').onclick=()=>openLb('rank','solo');
  $('onFriends').onclick=()=>openLb('friends');
  $('aOut').onclick=()=>gForm('logout'); $('gDel').onclick=()=>gForm('delete');
}
async function onlinePlay(antes=null){
  try{
    const r=await rpcAcct('run_play',{p_variant:prefs.v,p_len:prefs.len,p_tries:prefs.tries});
    // antes!=null: a resposta à última tentativa perdeu-se. Se a série já é outra, a anterior acabou nessa palavra.
    const fim = antes && antes.run!==r.run ? antes : null;
    S=onlineState(r); lastEnd=null; show('game');
    if(fim) toast(`Série anterior: ${fmt(fim.runPts)} pts. Começa outra.`, 5000);
  }catch(e){ const m=onErr(e); if(screen==='game') toast(m,2800); else { onMsg=m; if(inMode('solo')) renderOnline(); toastHome(m); } }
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
    if(e && e.status && /mudou/.test(e.message||'')){ onSending=false; return onlinePlay(me_); }
  }
  finally{ onSending=false; }
}
/* Ranking e amigos (ecrã inteiro, por cima do início ou do jogo) */
function openLb(tab, what){
  lbTab=tab||'rank';
  if(lbTab==='rank'){
    if(what) lbOpt.what=what;
    const g = S && S.mode==='online' ? S : prefs; lbOpt.len=g.len; lbOpt.tries=g.tries;
    lbOpt.period='month'; store.set('az-lbopt',lbOpt);
  }
  lbData=null; frData=null; frForm=false; renderLb(); openModal('lbm','lbClose'); $('lbm').scrollTop=0;
  if(lbTab==='rank') loadLb(); else loadFriends();
}
const lbErr = e => e && e.status ? (azMsg(e)||'O servidor recusou o pedido. Tente de novo.') : txt('Sem ligação à internet. O ranking aparece quando voltar a ligar.');
async function loadLb(){
  if(!me.acct) return renderLb();
  const n=++lbSeq, o={...lbOpt}; lbBusy=true; lbMsg=''; lbData=null; renderLb();
  let d=null, m='';
  try{ d = o.what==='day' ? await rpcAcct('daily_leaderboard',{p_period:o.period,p_scope:o.scope,p_variant:prefs.v})
                          : await rpcAcct('leaderboard',{p_metric:o.metric,p_period:o.period,p_scope:o.scope,p_variant:prefs.v,p_len:o.len,p_tries:o.tries}); }
  catch(e){ m=lbErr(e); }
  if(n!==lbSeq) return;   // entretanto escolheu outra coisa: esta resposta já não interessa
  lbData=d; lbMsg=m; lbBusy=false; renderLb();
}
async function loadFriends(){
  if(!me.acct) return renderLb();
  frBusy=true; frMsg=''; renderLb();
  try{ frData=await rpcAcct('friend_list',{}); }catch(e){ frData=null; frMsg=lbErr(e); }
  frBusy=false; renderLb();
}
function lbTab_(t){ lbTab=t; $('lbm').scrollTop=0; renderLb(); if(t==='rank') loadLb(); else loadFriends(); }
function lbRange(p){   // datas do período, em hora de Lisboa
  const k=todayKey();
  if(p==='week'){ const a=weekStart(k); return `${fmtDay(a).slice(0,5)} a ${fmtDay(addDays(a,6)).slice(0,5)}`; }
  if(p==='month') return ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'][+k.slice(5,7)-1]+' de '+k.slice(0,4);
  return p==='year' ? k.slice(0,4) : 'todos os pontos somados';
}
function renderLb(){
  const body=$('lbBody'); if(!body) return;
  $('lbTabs').querySelectorAll('.chip').forEach(b=>b.hidden = b.dataset.t===lbTab);
  $('lbT').textContent = lbTab==='rank' ? 'Ranking' : 'Amigos';
  if(!me.acct){ body.innerHTML='<p class="muted">'+txt('O ranking e os amigos são só para IDs com password. Entre na sua conta no menu.')+'</p>'; return; }
  if(lbTab==='friends') return renderFriends(body);
  setTimeout(lbHello);
  const solo=lbOpt.what==='solo', words=solo && lbOpt.metric==='words', rows=lbData && Array.isArray(lbData.rows) ? lbData.rows : [];
  const main=r=>int(words?r.words:r.points), side=r=>int(solo?(words?r.points:r.words):r.days);   // coluna que ordena e a outra
  const row=r=>`<tr class="${r.me?'me':''}"><td>${int(r.pos)}</td><td>${azJogador(r, r.name)}</td><td class="n" style="font-weight:500">${fmt(side(r))}</td><td class="n">${fmt(main(r))}</td></tr>`;
  const mine=lbData && lbData.me, out=mine && !rows.some(r=>r.me);   // fora dos 100 primeiros
  let table;
  if(lbBusy) table='<p class="muted" role="status">'+txt('A carregar…')+'</p>';
  else if(lbMsg) table=`<p class="muted" role="status">${esc(lbMsg)}</p><div class="btns"><button class="btn sm ghost" id="lbRetry">Tentar de novo</button></div>`;
  else if(!rows.length) table=`<p class="muted">${lbOpt.scope==='friends'?'Nem você nem os seus amigos têm pontos aqui.':'Ainda ninguém tem pontos aqui.'} ${txt`Experimente outra escolha em «Mudar».`}</p>`;
  else table=`${mine?`<div class="lbme"><span>A sua posição: ${int(mine.pos)}.º de ${int(lbData.total)}</span><span>${fmt(main(mine))} ${words?plural(main(mine),'palavra','palavras'):'pts'}</span></div>`:'<p class="muted">Ainda não tem pontos aqui.</p>'}
    <div class="tablewrap"><table class="rank"><thead><tr><th>#</th><th>Jogador</th><th class="n">${solo?(words?'Pontos':'Palavras'):'Dias'}</th><th class="n">${words?'Palavras':'Pontos'}</th></tr></thead><tbody>${rows.map(row).join('')}${out?'<tr class="gap"><td colspan="4">…</td></tr>'+row({...mine, me:true, name:me.name, color:me.color, image:minhaImg()}):''}</tbody></table></div>`;
  body.innerHTML=`<div class="seg" role="group" aria-label="Que ranking"><button data-w="day" aria-pressed="${!solo}">Palavra do dia</button><button data-w="solo" aria-pressed="${solo}">Sozinho online</button></div>
    <button class="pick" id="lbPickBtn"><span><b>${PER[lbOpt.period][1]}</b><small>${solo?`${lbOpt.len} letras, ${LBL[lbOpt.tries]}${words?', palavras seguidas':''}`:lbRange(lbOpt.period)}, ${VLBL[prefs.v]}</small></span><i>Mudar</i></button>
    ${rows.length?`<div class="daypanel best"><p>${PER[lbOpt.period][2]}${lbOpt.scope==='friends'?', entre amigos':''}</p><h2>${esc(rows[0].name)}</h2><span class="pt">${fmt(main(rows[0]))} ${words?plural(main(rows[0]),'palavra seguida','palavras seguidas'):'pontos'}</span></div>`:''}
    <div class="chips" role="group" aria-label="Quem">${[['all','Todos'],['friends','Amigos']].map(([v,l])=>`<button class="chip" data-s="${v}" aria-pressed="${lbOpt.scope===v}">${l}</button>`).join('')}</div>
    ${table}
    <p class="muted">${solo?'Conta a melhor série de cada jogador, com todas as palavras certas seguidas.':txt('Os pontos de cada dia somam-se sempre.')} Semana de segunda a domingo, hora de Lisboa. O idioma das Configurações define o ranking.${rows.length && mine && lerFoto() && lerFoto().on?' <b>'+txt('A sua foto só aparece a si:')+'</b> os outros jogadores veem a letra do seu ID.':''}</p>`;
  body.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{ if(lbOpt.what!==b.dataset.w) lbSet({what:b.dataset.w}, `[data-w="${b.dataset.w}"]`); });
  body.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{ if(lbOpt.scope!==b.dataset.s) lbSet({scope:b.dataset.s}, `[data-s="${b.dataset.s}"]`); });
  $('lbPickBtn').onclick=()=>{ lbPick={...lbOpt}; renderPick(); openModal('lbp','lbpOk'); };
  if($('lbRetry')) $('lbRetry').onclick=loadLb;
}
/* Aplica a escolha e devolve o foco ao botão, que o redesenho substituiu */
function lbSet(o, sel){ Object.assign(lbOpt,o); store.set('az-lbopt',lbOpt); loadLb(); const b=$('lbBody').querySelector(sel); if(b) b.focus({preventScroll:true}); }
/* Janela de escolha: nada muda até tocar em "Ver ranking" */
function renderPick(){
  const solo=lbPick.what==='solo';
  const grp=(k,t,o)=>`<div role="group" aria-label="${t}"><h3>${t}</h3><div class="ops">${o.map(([v,l])=>`<button data-k="${k}" data-v="${v}" aria-pressed="${String(lbPick[k])===String(v)}">${l}</button>`).join('')}</div></div>`;
  $('lbpT').textContent = solo ? 'Ranking do Sozinho online' : 'Ranking da Palavra do dia';
  $('lbpBody').innerHTML = grp('period','Tempo',Object.keys(PER).map(k=>[k,PER[k][0]]))
    + (solo ? grp('len','Número de letras',[[4,'4'],[5,'5'],[6,'6'],[7,'7']]) + grp('tries','Dificuldade',[[10,'Fácil'],[6,'Normal'],[4,'Difícil']]) + grp('metric','Ordenar por',[['points','Pontos'],['words','Palavras seguidas']]) : '');
  $('lbpBody').querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{ const {k,v}=b.dataset; lbPick[k]= k==='len'||k==='tries' ? Number(v) : v; renderPick(); $('lbpBody').querySelector(`[data-k="${k}"][data-v="${v}"]`).focus({preventScroll:true}); });
}
function renderFriends(body){
  if(frBusy && !frData){ body.innerHTML='<p class="muted">'+txt('A carregar…')+'</p>'; return; }
  const f=frData||{friends:[],incoming:[],outgoing:[]};
  const tiles=isObj(f.tiles)?f.tiles:{}, tile=n=>Object.prototype.hasOwnProperty.call(tiles,n)?tiles[n]:null;   // cor e imagem de cada ID
  const row=(n,btns)=>`<div class="frow">${azJogador(tile(n), n, 'b')}<div class="btns">${btns}</div></div>`;
  const inc=(f.incoming||[]).map(n=>row(n,`<button class="btn sm" data-a="accept" data-n="${esc(n)}">Aceitar</button><button class="btn sm ghost" data-a="decline" data-n="${esc(n)}">Recusar</button>`)).join('');
  const out=(f.outgoing||[]).map(n=>row(n,`<button class="linkbtn" data-a="cancel" data-n="${esc(n)}">Cancelar pedido</button>`)).join('');
  const fr=(f.friends||[]).map(n=>row(n,`<button class="linkbtn" data-a="remove" data-n="${esc(n)}">Remover</button>`)).join('');
  body.innerHTML=`<form id="frAdd" novalidate class="stack"><p class="muted">${txt`Adicione um amigo pelo ID. A pessoa tem de aceitar. Só IDs com password.`}</p>
      <div class="field"><input id="frIn" maxlength="20" placeholder="ID do amigo" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="ID do amigo" enterkeyhint="send"><button class="btn" type="submit">Pedir</button></div>
      <p class="muted" id="frErr" role="alert" hidden></p></form>
    ${frMsg?`<p class="muted">${esc(frMsg)}</p>`:''}
    ${inc?`<div class="opt"><h2>Pedidos recebidos</h2>${inc}</div>`:''}
    <div class="opt"><h2>Amigos (${(f.friends||[]).length})</h2>${fr||'<p class="muted">Ainda não tem amigos. Peça a um amigo o ID dele.</p>'}</div>
    ${out?`<div class="opt"><h2>Pedidos enviados</h2>${out}</div>`:''}
    <p class="muted">O seu ID: <b>${esc(me.name)}</b></p>`;
  const err=m=>{ const e=$('frErr'); if(e){ e.textContent=m; e.hidden=false; } };
  $('frAdd').addEventListener('submit',async ev=>{ ev.preventDefault();
    const n=($('frIn').value||'').trim(); if(n.length<2) return err(txt('Escreva o ID do amigo.'));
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
$('lbTabs').addEventListener('click',e=>{ const b=e.target.closest('.chip'); if(!b) return; lbTab_(b.dataset.t); });
$('lbClose').onclick=()=>closeModal('lbm');
$('fm').addEventListener('click',e=>{ if(e.target===$('fm')){ closeModal('fm'); $('gform').innerHTML=''; } });
$('lbpNo').onclick=()=>closeModal('lbp');
$('lbpOk').onclick=()=>{ const o=lbPick; closeModal('lbp'); lbSet(o,'#lbPickBtn'); };
$('lbp').addEventListener('click',e=>{ if(e.target===$('lbp')) closeModal('lbp'); });
$('optWhere').addEventListener('click',e=>{ const b=e.target.closest('.choice'); if(!b) return; if(b.dataset.v==='on' && needs('on')) return openGate('on',()=>{ prefs.on=true; store.set('az-prefs2',prefs); renderHome(); }); prefs.on = b.dataset.v==='on'; store.set('az-prefs2',prefs); renderHome(); });

/* ---------------- Escolhas ---------------- */
function choose(id, field, parse){ $(id).addEventListener('click',e=>{ const b=e.target.closest('.choice'); if(!b) return; prefs[field]=parse(b.dataset.v); store.set('az-prefs2',prefs); renderHome(); }); }
choose('optVar','v',x=>x); choose('optLen','len',Number); choose('optDiff','tries',Number);
$('mSolo').onclick=()=>{ const go=soloGoing(); openMode('solo'); if(go) $('play').click(); };
$('mDuel').onclick=()=>openMode('duel');
$('mComp').onclick=()=>enterMode('comp',()=>openMode('comp'));
$('mDaily').onclick=()=>enterMode('daily',()=>openMode('daily'));
$('dayGo').onclick=()=>{ const v=prefs.v, k=todayKey(), r=dailyRes(v,k);
  if(r) return shareOrCopy(shareText(r,v,k), siteUrl(), txt('Resultado copiado. Cole-o no WhatsApp.'));
  enterMode('daily',()=>{ openMode('daily'); startDaily(); }); };
$('mRank').onclick=()=>enterMode('rank',()=>openLb('rank'));
$('mConq').onclick=openCq;
$('cqClose').onclick=()=>closeModal('cqm'); $('cqdOk').onclick=()=>closeModal('cqd');
$('cqd').addEventListener('click',e=>{ if(e.target===$('cqd')) closeModal('cqd'); });
$('mFriends').onclick=()=>enterMode('fr',()=>openLb('friends'));
$('acctBtn').onclick=()=>openAcct();
$('menuBack').onclick=()=>goMenu();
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
window.addEventListener('popstate',()=>{ if(skipPop){ skipPop=false; return; } const m=anyModal(); if(m){ closeModal(m,true); return; } if(screen==='game') show('home',true); else if(view!=='menu') goMenu(true); });
function show(s, fromPop){
  try{
    if(!fromPop && s==='game' && !inGameState()) history.pushState({az:'game'},'');
    if(!fromPop && s==='home' && inGameState()){ history.back(); return; }   // o popstate trata do resto
  }catch(e){}
  if(s==='game') view='mode';
  screen=s; if(s==='game') document.body.classList.remove('menu'); $('home').hidden = s!=='home'; $('game').hidden = s!=='game'; document.body.classList.toggle('ingame', s==='game'); if(s==='game'){ try{ document.activeElement && document.activeElement.blur(); }catch(e){} }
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
function forfeit(){ recordStats(false); const r=endRun(); G.solo.done=true; store.set(GKEY.solo,G.solo); guardaPart('az-run',RUN); return r; }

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
  if(handoff){ $('end').hidden=true; $('back').textContent='← Duelo'; renderHandoff(); return; }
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
      if(g){ t.textContent=g.word[c]; t.classList.add(g.res[c]); t.setAttribute('aria-label', `${g.word[c].toUpperCase()}: ${txt(RES_LBL[g.res[c]])}`); if(r===flipRow){ t.classList.add('flip'); t.style.animationDelay=(c*110)+'ms'; } }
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
    $('info').innerHTML = `<b>${esc(p.name)}</b> ${txt`· Ronda ${int(D.round)}/`}${int(D.rounds)}`;
    $('runPts').textContent = fmt(p.pts)+' pts';
    $('runWords').textContent = `${S.len} letras · ${LBL[S.tries]}`;
    $('recLine').innerHTML = D.players.filter((_,i)=>i!==D.turn).map(x=>`${esc(x.name)} <b>${fmt(x.pts)}</b>`).join(' · ');
  } else {
    $('info').innerHTML = `<b>${S.len} letras</b> · ${LBL[S.tries]} · ${VLBL[S.v]}`;
    $('runPts').textContent = fmt(RUN.pts)+' pts';
    $('runWords').textContent = RUN.words ? `série de ${RUN.words} ${plural(RUN.words,'palavra','palavras')}` : 'nova série';
    $('recLine').innerHTML = `Recorde <b>${fmt(getRec().best)}</b>`;
  }
  $('back').textContent = (S.mode==='solo'||S.mode==='online') ? '← Opções' : S.mode==='comp' ? '← Competição' : S.mode==='duel' ? '← Duelo' : '← Palavra do dia';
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
  const L=S.lastEnd||lastEnd||null; let body;   // o do próprio jogo primeiro: lastEnd pode ser de outro modo
  if(S.mode==='daily'){
    const r=dailyRes(S.v,S.day);
    body = `<h2>${S.won?'Acertou!':txt('Não foi desta.')}</h2>
      <p>A palavra do dia era <span class="word">${esc(S.secret)}</span>.</p>
      ${r?`<div><span class="gain">${r.points?'+'+fmt(r.points):'0'} pts</span>${r.won?`<div class="calc">${BASE[S.len]} (${S.len} letras) × ${MULT[S.tries]} (${LBL[S.tries]}) × ${S.tries-r.tries+1}/${S.tries} (tentativas)</div>`:''}</div>`:''}
      ${r&&r.secs?`<p>Tempo: <b class="dt">${fmtT(r.secs)}</b></p>`:''}
      ${me.acct?'':`<p><b>${txt`Pontos guardados, fora do ranking.`}</b> ${saved()?txt`Crie uma password e os ${fmt(saved())} pts de ${esc(me.name)} passam a aparecer.`:txt('Crie uma password para aparecer.')}</p>`}
      <div class="btns"><button class="btn" id="dShare2">${txt`Partilhar resultado`}</button><button class="btn ghost" id="lbBtn">${me.acct?'Ver ranking':txt('Criar password')}</button></div>
      <p class="muted">Nova palavra daqui a <span class="cd">${countdown()}</span>.</p>`;
  } else if(S.mode==='comp'){
    const more = !S.last && S.idx+1 < S.nwords && S.compStatus==='live';
    body = `<h2>${S.won?'Acertou!':txt('Não foi desta.')}</h2>
      ${S.secret?`<p>A palavra ${int(S.idx)+1} era <span class="word">${esc(S.secret)}</span>.</p>`:'<p>'+txt('A palavra fica secreta até ao fim da competição, para não ajudar ninguém.')+'</p>'}
      ${L?`<div><span class="gain">${L.gain?'+'+fmt(L.gain):'0'} pts</span>${L.calc?`<div class="calc">${esc(L.calc)}</div>`:''}</div>`:''}
      ${more?'':`<p>${S.compStatus==='done'?'A competição terminou. Veja a classificação final.':`Jogou as ${int(S.nwords)} palavras. A classificação final aparece quando todos acabarem ou o prazo terminar.`}</p>`}
      <div class="btns">${more?`<button class="btn" id="again">Palavra ${int(S.idx)+2} de ${int(S.nwords)}</button>`:''}<button class="btn${more?' ghost':''}" id="opts">Ver classificação</button></div>`;
  } else if(S.mode==='online'){
    body = S.won ? `<h2>Acertou!</h2>
      <p>A palavra era <span class="word">${esc(S.secret)}</span>, descoberta em ${int(S.guesses.length)} de ${int(S.tries)} tentativas.</p>
      ${L?`<div><span class="gain">+${fmt(L.gain)} pts</span><div class="calc">${esc(L.calc)}</div></div>`:''}
      <p>Série online: <b>${fmt(S.runPts)} pts</b> em ${int(S.runWords)} ${plural(int(S.runWords),'palavra','palavras')}. Continue para somar mais.</p>
      <div class="btns"><button class="btn" id="again">Próxima palavra</button><button class="btn ghost" id="lbBtn">Ver ranking</button></div>`
    : `<h2>${txt`Não foi desta.`}</h2>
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
    body = `<h2>${txt`Não foi desta.`}</h2>
      <p>A palavra era <span class="word">${esc(S.secret)}</span>.</p>
      ${L && L.finalPts>0 ? `<p>Fim da série: <b>${fmt(L.finalPts)} pts</b> em ${int(L.finalWords)} ${plural(int(L.finalWords),'palavra','palavras')}. ${L.newRecord?'<span class="newrec">Novo recorde</span>':`Recorde: ${fmt(getRec().best)} pts.`}</p>` : '<p>A série volta a começar do zero.</p>'}
      <div class="btns"><button class="btn" id="again">Nova série</button><button class="btn ghost" id="opts">Mudar opções</button></div>`;
  }
  e.innerHTML = body.replace('</h2>','</h2>'+cqAviso(S.conq)); e.hidden=false; $('kb').hidden=true; cqLiga(e);
  if($('again')) $('again').onclick=()=>{ if(S.mode==='duel') duelNext(); else if(S.mode==='comp') compPlayNext(); else if(S.mode==='online') onlinePlay(); else newGame(); };
  if($('lbBtn')) $('lbBtn').onclick=()=>{ if(S.mode!=='daily') openLb('rank','solo'); else enterMode('rank',()=>openLb('rank','day')); };
  if($('opts')) $('opts').onclick = S.mode==='comp' ? ()=>{ compState=null; show('home'); loadComp(); } : ()=>show('home');
  if($('dShare2')) $('dShare2').onclick=()=>{ const r=dailyRes(S.v,S.day); if(r) shareOrCopy(shareText(r,S.v,S.day), siteUrl(), txt('Resultado copiado. Cole-o no WhatsApp.')); };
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
      const r={points:dg, tries:used, won:S.won, grid, len:S.len, max:S.tries, owner:S.owner||me.id, secs:srv?int(srv.secs):0};
      store.set(`az-dres-${S.v}-${S.day}`, r); dailyCount(S.v, S.day, r);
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
    S.conq=cqFim(S.won, S.len, S.tries, used, !S.won ? 0 : S.mode==='solo' ? int(store.get('az-stats',{}).streak) : S.mode==='online' ? int(S.runWords) : 0, S.mode==='daily');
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
function dayTick(){ const k=todayKey(); if(k!==lastDay){ lastDay=k; dayDirty=true; } if(dayDirty && screen==='home' && !document.hidden){ dayDirty=false; renderHome(); } }
document.addEventListener('visibilitychange',()=>{ if(!document.hidden){ syncTabs(); dayTick(); touchId(); if(cqLer().sujo) cqSync(); } });
window.addEventListener('storage',()=>syncTabs());
setInterval(()=>{ if(screen==='home') dayTick(); }, 60000);
/* v17: a sala de espera e a classificação atualizam-se sozinhas enquanto estão abertas */
setInterval(()=>{ if(inMode('comp') && compCur && !document.hidden && compState && ['lobby','live'].includes(compState.status) && !document.querySelector('#compCard #cConfirm button')) loadComp(true); }, 15000);
window.addEventListener('online',()=>{ flushPending(); cqSync(); });

window.claude?.hot?.snapshot?.(()=>({S,screen,RUN,lastEnd,D,mode}));
function pedeIdioma(){
  const j=$('lang'), bt=$('helpClose'), rot=bt.textContent; j.hidden=false; setTimeout(()=>$('langT').focus({preventScroll:true}),30);
  $('langHelp').onclick=()=>{ bt.firstChild.nodeValue='Voltar'; openHelp(); };
  j.onclick=e=>{ const b=e.target.closest('.choice'); if(!b || j.hidden) return;
    bt.firstChild.nodeValue=rot; prefs.v=b.dataset.v; store.set('az-prefs2',prefs); store.set('az-onboard',1); j.hidden=true; renderHome();
    if(compInvite && needs('comp')) openGate('comp',renderHome); };
}
function start(data){
  if(data && data.S && data.S.secret){ S=data.S; if(data.RUN) RUN=data.RUN; if(data.D) D=data.D; lastEnd=data.lastEnd||null; show(data.screen||'game'); return; }
  if(data && data.D){ D=data.D; }
  if(data && data.screen==='game' && D && !data.S && (D.phase==='handoff'||D.phase==='final')){ show('game'); return; }
  if(G.solo && !G.solo.secret) G.solo=null;
  try{ if(inGameState() || inSub() || (history.state && MODALS.includes(history.state.az))) history.replaceState(null,''); }catch(e){}
  try{ const m=/[?&]c=([A-Za-z0-9]{6})(?:&|$)/.exec(location.search); if(m){ compInvite=m[1].toUpperCase(); mode='comp'; view='mode'; store.set('az-mode',mode); setCompCur(null); history.replaceState(null,'',location.pathname); } }catch(e){}
  let oldGroup=false; try{ if(/[?&]g=[A-Za-z0-9]{6}(?:&|$)/.test(location.search)){ oldGroup=true; history.replaceState(null,'',location.pathname); } }catch(e){}   // v20: convites para grupos, que já não existem
  if(view==='mode'){ try{ history.pushState({az:'sub'},''); }catch(e){} }
  cqLer();   // 0.300: a primeira leitura aproveita os dados antigos; tem de ser antes de contar a primeira palavra
  flushPending();
  show('home');
  if(oldGroup) toastHome('Os grupos acabaram. Adicione a pessoa em Amigos, pelo ID, e compare os pontos no ranking.', 7000);
  loadColor(); touchId(); cqSync();
  if(!store.get('az-onboard',0)){ if(semIdioma) pedeIdioma(); else openHelp(); } else if(compInvite && needs('comp')) openGate('comp',renderHome);
}
['helpHome','helpHome2','helpGame'].forEach(id=>{ const b=$(id); if(b) b.onclick=openHelp; });
['setHome','setHome2','setGame'].forEach(id=>{ const b=$(id); if(b) b.onclick=openSettings; });
$('fotoIn').onchange=e=>abreFoto(e.target.files && e.target.files[0]);
$('setClose').onclick=()=>closeModal('settings');
if($('priv')){ $('privLink').onclick=()=>{ openModal('priv','privT'); $('priv').querySelector('.sheet').scrollTop=0; };
  $('privClose').onclick=()=>closeModal('priv'); $('priv').addEventListener('click',e=>{ if(e.target===$('priv')) closeModal('priv'); }); }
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
/* v19.1: só na app (Capacitor + plugin App).
   Convites: um link https://…/Azulejo/?c=CÓDIGO (ou ?g=, dos grupos antigos: mostra só um aviso) aberto na app recarrega o jogo com esse código e o start() trata do resto,
   como no site. As partidas a meio estão guardadas no aparelho. Só se aproveita o código, com o formato certo; nunca se abre o link recebido.
   Botão voltar do Android: fecha a janela, volta ao ecrã anterior e, no menu, põe a app em segundo plano (sem isto fechava a app a meio do jogo). */
{ const A=window.Capacitor?.Plugins?.App;
  if(A){
    A.addListener('appUrlOpen', e=>{ try{ const u=new URL(e.url), base=new URL(siteUrl()); if(u.origin!==base.origin || u.pathname!==base.pathname) return;
      const m=/[?&]([cg])=([A-Za-z0-9]{6})(?:&|$)/.exec(u.search); if(m) location.replace(location.pathname+'?'+m[1]+'='+m[2]); }catch(x){} });
    A.addListener('backButton', ()=>{ if(!anyModal() && screen==='home' && view==='menu'){ A.minimizeApp(); return; }
      if(history.state && history.state.az){ history.back(); return; }
      const m=anyModal(); if(m) closeModal(m,true); else if(screen==='game') show('home',true); else goMenu(true); });
  } }
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
})();
