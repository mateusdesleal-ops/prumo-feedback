/* ================= Equipes no Prumo Feedback (só no site) =================
   - Líderes: o gestor acima na cadeia vê, comenta e edita os registros de quem está abaixo dele.
   - RH: as devolutivas de todos ficam visíveis para a equipe, com comentários (casos da equipe).
   - Entrada por link de convite. As regras de acesso estão no banco (RLS). */
const EQ={ok:false,carregando:null,orgs:[],membros:[]};let ALVO=null,MEU=null,BASE_TS=0,PEND_CODE=null,CASOS=[],CASOS_OK=false;
const meuNome=()=>(MEU||S||{}).perfil?.nome||(USER&&USER.email?USER.email.split('@')[0]:'Eu');
const TIPO_ORG={lider:'Liderança',rh:'RH',misto:'Liderança e RH'};
async function eqCarregar(forcar){if(EQ.carregando&&!forcar)return EQ.carregando;
 EQ.carregando=(async()=>{try{const {data:me}=await SB.from('org_members').select('org_id').eq('user_id',USER.id);const ids=(me||[]).map(x=>x.org_id);
  if(!ids.length){EQ.orgs=[];EQ.membros=[];EQ.ok=true;return}
  const [{data:os},{data:ms}]=await Promise.all([SB.from('orgs').select('*').in('id',ids),SB.from('org_members').select('*').in('org_id',ids)]);
  EQ.orgs=os||[];EQ.membros=ms||[];EQ.ok=true;
  const nm=meuNome();for(const m of EQ.membros.filter(x=>x.user_id===USER.id&&x.nome!==nm&&nm))SB.rpc('definir_membro',{p_org:m.org_id,p_user:USER.id,p_papel:m.papel,p_gestor:m.gestor_id,p_nome:nm,p_cargo:(MEU||S).perfil.cargo||''}).then(()=>{m.nome=nm})}
 catch(e){EQ.ok=true}})();return EQ.carregando}
const membrosDe=o=>EQ.membros.filter(m=>m.org_id===o);
const euEm=o=>EQ.membros.find(m=>m.org_id===o&&m.user_id===USER.id);
const nomeMembro=(uid)=>{const m=EQ.membros.find(x=>x.user_id===uid);return m?(m.nome||m.email||'Colega'):'Colega'};
function abaixoDeMim(){const out=[],vis=new Set([USER.id]);let fila=[USER.id],nivel=0;
 while(fila.length&&nivel<8){const prox=[];for(const g of fila)for(const m of EQ.membros.filter(x=>x.gestor_id===g&&!vis.has(x.user_id))){vis.add(m.user_id);out.push({...m,direto:nivel===0,via:g});prox.push(m.user_id)}fila=prox;nivel++}return out}
const orgsRH=()=>EQ.orgs.filter(o=>o.tipo!=='lider'||membrosDe(o.id).some(m=>m.papel==='rh'&&m.user_id===USER.id));
const orgEmComum=uid=>{const mine=new Set(EQ.membros.filter(m=>m.user_id===USER.id).map(m=>m.org_id));const m=EQ.membros.find(x=>x.user_id===uid&&mine.has(x.org_id));return m?m.org_id:(EQ.orgs[0]||{}).id};
const carregando=t=>`<div class="card" style="text-align:center;margin-top:12px"><span class="spin"></span><p class="mut sm" style="margin-top:8px">${esc(t||'Carregando…')}</p></div>`;
const precisa=f=>{if(!EQ.ok){eqCarregar().then(()=>render());return true}return false};

/* ---------- tela: equipes e convites ---------- */
function arvore(o){const ms=membrosDe(o),ids=new Set(ms.map(m=>m.user_id)),out=[],vis=new Set(),cmp=(a,b)=>(a.nome||'').localeCompare(b.nome||'');
 const add=(m,n)=>{if(vis.has(m.user_id))return;vis.add(m.user_id);out.push({...m,niv:n});ms.filter(x=>x.gestor_id===m.user_id).sort(cmp).forEach(x=>add(x,n+1))};
 ms.filter(m=>!m.gestor_id||!ids.has(m.gestor_id)).sort((a,b)=>(a.role==='dono'?-1:0)-(b.role==='dono'?-1:0)||cmp(a,b)).forEach(m=>add(m,0));ms.forEach(m=>add(m,0));return out}
V.equipes=p=>{if(precisa())return {t:'Equipes no Prumo Feedback',h:carregando()};
 const criar=`<div class="card" style="margin-top:12px"><h3>Criar uma equipe</h3><p class="sm mut" style="margin-top:4px">Você vira o dono e convida as pessoas por link.</p><label class="f" style="margin-top:10px">Nome da equipe<input id="eq_nome" placeholder="Ex.: Operações Sul, Time de R&S"></label><p class="sm" style="font-weight:500;margin-bottom:6px">Tipo</p>${chips('eq_tipo',['Liderança','RH','Liderança e RH'],[soRH()?'RH':temRH()?'Liderança e RH':'Liderança'],1)}<button class="btn full" style="margin-top:12px" data-a="eqCriar">Criar equipe</button></div>`;
 const entrar=`<div class="card" style="margin-top:12px"><h3>Entrar com um código</h3><p class="sm mut" style="margin-top:4px">Recebeu um link ou código de convite? Cole aqui.</p><div style="display:flex;gap:8px;margin-top:10px"><input id="eq_code" placeholder="Código do convite" value="${esc(PEND_CODE||'')}" style="flex:1"><button class="btn" data-a="eqEntrarCode">Entrar</button></div></div>`;
 const cards=EQ.orgs.map(o=>{const eu=euEm(o.id),dono=eu&&eu.role==='dono',ms=arvore(o.id);
  return `<div class="card" style="margin-top:12px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><div><h3>${esc(o.nome)}</h3><p class="sm mut">${TIPO_ORG[o.tipo]} · ${ms.length} ${ms.length===1?'pessoa':'pessoas'}${dono?' · você é o dono':''}</p></div>${dono||(eu&&o.tipo!=='rh')?`<button class="btn sm" data-a="eqConvite" data-o="${o.id}">${ic('plus')} Convidar</button>`:''}</div>
  <div class="list" style="margin-top:10px;display:flex;flex-direction:column;max-width:640px">${ms.map(m=>{const g=m.gestor_id?nomeMembro(m.gestor_id):'';return `<div class="row" style="cursor:default;width:auto;${m.niv?`margin-left:${Math.min(m.niv,4)*22}px;border-left:3px solid var(--chip)`:''}">${avatar(m.nome||m.email||'?',36)}<span class="grow"><b style="font-weight:600">${esc(m.nome||m.email||'Sem nome')}${m.user_id===USER.id?' (você)':''}</b><br><span class="xs mut">${m.papel==='rh'?'RH':'Líder'}${g?' · gestor(a): '+esc(g):''}${m.role==='dono'?' · dono':''}</span></span>${dono||m.user_id===USER.id?`<button class="ib" data-a="eqMembro" data-o="${o.id}" data-u="${m.user_id}" aria-label="Ajustar">${ic('edit')}</button>`:''}</div>`}).join('')}</div>
  <p class="xs mut" style="margin-top:8px">${o.tipo==='rh'?'Todas as devolutivas da equipe ficam visíveis para todos, com comentários.':'Quem está acima na cadeia de gestores pode ver, comentar e editar os registros de quem está abaixo.'}</p>
  <div class="btns">${dono?'':`<button class="btn sm line" data-a="eqSair" data-o="${o.id}">Sair da equipe</button>`}</div></div>`}).join('');
 return {t:'Equipes no Prumo Feedback',h:`${EQ.orgs.length?'':`<div class="card mp"><b>Trabalhe junto com a sua equipe</b><p class="sm mut" style="margin-top:4px">Líderes: o seu gestor acompanha, comenta e ajusta o que você faz com a equipe. RH: todos veem as devolutivas e aprendem com os casos dos colegas.</p></div>`}${cards}${entrar}${criar}`}};
A.eqCriar=async()=>{const nome=val('eq_nome'),t=chipsVal('eq_tipo')[0]||'Liderança',tipo=t==='RH'?'rh':t==='Liderança'?'lider':'misto';if(nome.length<2)return toast('Dê um nome para a equipe.');
 const {data:o,error}=await SB.from('orgs').insert({nome,tipo,created_by:USER.id}).select().single();if(error)return toast('Não consegui criar a equipe.');
 const {error:e2}=await SB.from('org_members').insert({org_id:o.id,user_id:USER.id,nome:meuNome(),email:USER.email,cargo:(MEU||S).perfil.cargo||'',papel:tipo==='rh'||soRH()?'rh':'lider',role:'dono'});if(e2)return toast('Equipe criada, mas não consegui incluir você. Tente de novo.');
 await eqCarregar(true);casosSync();toast('Equipe criada. Agora convide as pessoas.');render();A.eqConvite({o:o.id})};
A.eqConvite=d=>{const o=EQ.orgs.find(x=>x.id===d.o)||{},eu=euEm(d.o),dono=eu&&eu.role==='dono',op=(r,t,x)=>`<button class="row" data-a="eqConviteGerar" data-o="${d.o}" data-r="${r}" style="width:100%;text-align:left"><span class="grow"><b style="font-weight:600">${t}</b><br><span class="sm mut">${x}</span></span>${ic('chev')}</button>`;
 sheet(`<h3>Convidar para ${esc(o.nome||'a equipe')}</h3><p class="sm mut" style="margin:6px 0 10px">Quem você vai convidar?</p><div class="list">
 ${o.tipo!=='rh'?op('abaixo','Alguém abaixo de mim','Você será o gestor dessa pessoa e poderá ver, comentar e editar os registros dela. Ex.: um supervisor da sua área.')+op('acima','Meu gestor (acima de mim)','Essa pessoa poderá ver, comentar e editar todos os seus registros, inclusive seus liderados.'):''}
 ${dono?op('','Colega, sem vínculo',o.tipo==='rh'?'Entra na equipe e vê os casos compartilhados.':'Entra sem gestor definido. Você ajusta depois no lápis.'):''}</div>
 ${o.tipo!=='rh'?'<p class="xs mut" style="margin-top:8px">Os convites "abaixo" e "acima" valem para uma pessoa só, por 7 dias.</p>':''}`)};
A.eqConviteGerar=async d=>{const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b%32]).join(''),rel=d.r||null;
 const {error}=await SB.from('org_invites').insert({code,org_id:d.o,created_by:USER.id,relacao:rel});if(error)return toast('Não consegui gerar o convite.');
 const link=location.origin+location.pathname+'#entrar='+code,o=EQ.orgs.find(x=>x.id===d.o)||{};
 const txt=rel==='abaixo'?'Quem entrar por este link fica abaixo de você: você será o gestor dessa pessoa.':rel==='acima'?'Quem entrar por este link vira o seu gestor e passa a ver, comentar e editar os seus registros. Envie só para essa pessoa.':'Cada pessoa cria a própria conta e entra na equipe. Vale por 30 dias.';
 sheet(`<h3>Convite para ${esc(o.nome||'a equipe')}</h3><p class="sm mut" style="margin:6px 0 10px">${txt}</p><div class="card" style="word-break:break-all"><b>${esc(code)}</b><p class="xs mut" style="margin-top:4px">${esc(link)}</p></div><div class="btns"><button class="btn line" data-a="eqCopiar" data-t="${esc(link)}">${ic('copy')} Copiar link</button><button class="btn" style="flex:1" data-a="eqCompartilhar" data-t="${esc(link)}" data-n="${esc(o.nome||'')}">Enviar convite</button></div>${rel?'':'<p class="xs mut" style="margin-top:8px">Depois que a pessoa entrar, ajuste quem é o gestor dela tocando no lápis ao lado do nome.</p>'}`)};
A.eqCopiar=d=>copy(d.t);
A.eqCompartilhar=async d=>{const txt=`Entre na equipe ${d.n} no Prumo Feedback: ${d.t}`;if(navigator.share){try{await navigator.share({title:'Convite Prumo Feedback',text:txt});return}catch(e){if(e&&e.name==='AbortError')return}}copy(txt)};
A.eqMembro=d=>{const m=EQ.membros.find(x=>x.org_id===d.o&&x.user_id===d.u);if(!m)return;const outros=membrosDe(d.o).filter(x=>x.user_id!==d.u);
 sheet(`<h3>${esc(m.nome||m.email)}</h3><label class="f" style="margin-top:10px">Papel<select id="em_papel"><option value="lider" ${m.papel==='lider'?'selected':''}>Líder</option><option value="rh" ${m.papel==='rh'?'selected':''}>RH</option></select></label>
 <label class="f">Gestor(a) direto(a) no Prumo Feedback<select id="em_gest"><option value="">Ninguém (topo da equipe)</option>${outros.map(x=>`<option value="${x.user_id}" ${m.gestor_id===x.user_id?'selected':''}>${esc(x.nome||x.email)}</option>`).join('')}</select></label>
 <p class="xs mut">O gestor e quem estiver acima dele podem ver, comentar e editar os registros desta pessoa.</p>
 <div class="btns"><button class="btn" style="flex:1" data-a="eqMembroOk" data-o="${d.o}" data-u="${d.u}">Salvar</button>${euEm(d.o)?.role==='dono'&&d.u!==USER.id?`<button class="btn danger" data-a="eqRemover" data-o="${d.o}" data-u="${d.u}">Remover</button>`:''}</div>`)};
A.eqMembroOk=async d=>{const g=val('em_gest')||null;if(g){/* evita ciclo: o novo gestor não pode estar abaixo da pessoa */let x=g,n=0;while(x&&n<10){if(x===d.u)return toast('Isso criaria um ciclo na hierarquia.');x=(EQ.membros.find(m=>m.org_id===d.o&&m.user_id===x)||{}).gestor_id;n++}}
 const m=EQ.membros.find(x=>x.org_id===d.o&&x.user_id===d.u);const {error}=await SB.rpc('definir_membro',{p_org:d.o,p_user:d.u,p_papel:val('em_papel'),p_gestor:g,p_nome:m.nome,p_cargo:m.cargo});
 if(error)return toast('Não consegui salvar.');closeSheet();await eqCarregar(true);render();toast('Atualizado')};
A.eqRemover=d=>confirmBox('Remover esta pessoa da equipe?','Remover',async()=>{await SB.from('org_members').delete().eq('org_id',d.o).eq('user_id',d.u);closeSheet();await eqCarregar(true);render()});
A.eqSair=d=>confirmBox('Sair desta equipe? Seu gestor deixa de acompanhar os seus registros por ela.','Sair',async()=>{await SB.from('org_members').delete().eq('org_id',d.o).eq('user_id',USER.id);await eqCarregar(true);render()});
async function eqEntrar(code){code=String(code||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'');if(!code)return toast('Digite o código.');
 const {data:info}=await SB.rpc('info_convite',{p_code:code});const o=info&&info[0];if(!o){PEND_CODE=null;return toast('Convite inválido ou vencido.')}
 sheet(`<h3>Entrar em ${esc(o.nome)}</h3><p class="sm mut" style="margin:6px 0 10px">${TIPO_ORG[o.tipo]}. ${o.relacao==='abaixo'?`<b>${esc(o.convidante||'Quem convidou')}</b> será o seu gestor e poderá ver, comentar e editar os seus registros (e quem estiver acima dele também).`:o.relacao==='acima'?`Você será o gestor de <b>${esc(o.convidante||'quem convidou')}</b> e poderá ver, comentar e editar os registros dessa pessoa, inclusive os liderados dela.`:o.tipo==='rh'?'Você verá as devolutivas da equipe e a equipe verá as suas.':'Quem estiver acima de você na equipe poderá ver, comentar e editar os seus registros.'}</p><label class="f">Seu papel nesta equipe<select id="ej_papel"><option value="lider" ${o.tipo!=='rh'&&!soRH()?'selected':''}>Líder</option><option value="rh" ${o.tipo==='rh'||soRH()?'selected':''}>RH</option></select></label><div class="btns"><button class="btn line" data-a="closeSheet">Agora não</button><button class="btn" style="flex:1" data-a="eqEntrarOk" data-c="${code}" data-r="${o.relacao||''}">Entrar na equipe</button></div>`)}
A.eqEntrarCode=()=>eqEntrar(val('eq_code'));
A.eqEntrarOk=async d=>{const {error}=await SB.rpc('entrar_equipe',{p_code:d.c,p_nome:meuNome(),p_email:USER.email,p_papel:val('ej_papel')});if(error)return toast(/ciclo/.test(error.message||'')?'Esse convite criaria um ciclo na hierarquia.':/proprio/.test(error.message||'')?'Esse convite foi criado por você: envie para a outra pessoa.':'Não consegui entrar: convite inválido, vencido ou já usado.');
 PEND_CODE=null;closeSheet();await eqCarregar(true);if(location.hash.startsWith('#entrar='))history.replaceState(null,'',location.pathname);toast(d.r?'Você entrou na equipe e a hierarquia já foi ajustada.':'Você entrou na equipe. O dono vai indicar quem é o seu gestor.');casosSync();go('equipes')};

/* ---------- tela: acompanhar quem está abaixo de mim ---------- */
V.acompanhar=()=>{if(precisa())return {t:'Líderes abaixo de mim',h:carregando()};const L=abaixoDeMim();
 return {t:'Líderes abaixo de mim',h:L.length?`<p class="sm mut" style="margin-bottom:10px">Você pode ver, comentar e editar os registros de quem está abaixo de você.</p><div class="list">${L.map(m=>`<button class="row" data-a="abrirAlvo" data-u="${m.user_id}">${avatar(m.nome||'?',40)}<span class="grow"><b style="font-weight:600">${esc(m.nome||m.email)}</b><br><span class="xs mut">${m.papel==='rh'?'RH':'Líder'} · ${m.direto?'responde a você':'via '+esc(nomeMembro(m.via))}</span></span>${ic('chev')}</button>`).join('')}</div>`
  :empty('team','Ninguém está abaixo de você ainda.',`<button class="btn" style="margin-top:12px" data-a="go" data-v="equipes">Ver equipes</button>`)}};
A.abrirAlvo=async d=>{const {data,error}=await SB.from('app_state').select('data').eq('user_id',d.u).maybeSingle();
 if(error||!data||!data.data||!Object.keys(data.data).length)return toast(`${nomeMembro(d.u)} ainda não começou a usar o Prumo Feedback.`);
 if(!ALVO)MEU=S;ALVO={uid:d.u,nome:nomeMembro(d.u),base:data.data.ts||0};S=migrate(data.data);document.body.classList.add('modo-alvo');barraAlvo();stack.length=0;tab('home')};
function barraAlvo(){document.getElementById('alvoBar')?.remove();if(!ALVO)return;const b=document.createElement('div');b.id='alvoBar';b.innerHTML=`<span>${ic('team')} Você está vendo os registros de <b>${esc(ALVO.nome)}</b><small> · não é o seu</small></span><button data-a="sairAlvo">Voltar aos meus registros</button>`;document.body.appendChild(b);document.body.style.setProperty('--ab',b.offsetHeight+'px')}
A.sairAlvo=()=>{if(!ALVO)return;clearTimeout(saveT);S=MEU;MEU=null;ALVO=null;document.body.classList.remove('modo-alvo');barraAlvo();stack.length=0;tab('home')};

/* salvar: no modo acompanhamento grava nos registros da outra pessoa, sem sobrescrever o que ela acabou de mudar */
{const _save=save;save=function(){if(!ALVO)return _save();clearTimeout(saveT);const alvo=ALVO;saveT=setTimeout(async()=>{
 const {data:r}=await SB.from('app_state').select('ts:data->ts').eq('user_id',alvo.uid).maybeSingle();
 if(r&&+r.ts>alvo.base){const {data:full}=await SB.from('app_state').select('data').eq('user_id',alvo.uid).maybeSingle();if(full&&ALVO===alvo){S=migrate(full.data);alvo.base=full.data.ts||0;render()}return toast(`${alvo.nome} alterou os registros agora há pouco. Recarreguei para não apagar nada: refaça a sua última alteração.`)}
 S.ts=Date.now();S.editadoPor={uid:USER.id,nome:meuNome(),ts:S.ts};const {error}=await SB.from('app_state').update({data:S,updated_at:new Date().toISOString()}).eq('user_id',alvo.uid);
 if(error)toast('Não consegui salvar nos registros de '+alvo.nome);else alvo.base=S.ts},600)}}
/* salvar o meu: se o gestor editou enquanto isso, recarrega antes de gravar */
{const _set=dbShim.collection().doc().set;const doc=dbShim.collection().doc();
 dbShim.collection=()=>({doc:()=>({get:doc.get,async set(o){const uid0=USER&&USER.id;if(!uid0)return;const {data:r}=await SB.from('app_state').select('ts:data->ts,ed:data->editadoPor').eq('user_id',uid0).maybeSingle();if(!USER||USER.id!==uid0)return;
  if(r&&+r.ts>BASE_TS&&r.ed&&r.ed.uid!==USER.id&&BASE_TS){await recarregarMeu(true);return}
  await _set(o);try{BASE_TS=JSON.parse(o.j).ts||Date.now()}catch(e){}casosSync()}})})}
async function recarregarMeu(conflito){if(ALVO)return;const {data}=await SB.from('app_state').select('data').eq('user_id',USER.id).maybeSingle();if(!data||!data.data)return;
 S=migrate(data.data);S.owner=USER.id;BASE_TS=S.ts||0;try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}
 const ed=S.editadoPor;if(ed&&ed.uid!==USER.id&&ed.ts>(S.vistoEdicao||0)){S.vistoEdicao=ed.ts;toast(`${ed.nome} fez ajustes nos seus registros.${conflito?' Sua última alteração não foi salva: refaça, por favor.':''}`)}render()}
/* atualiza o meus registros quando o gestor muda algo (aba visível, sem campo em edição) */
setInterval(async()=>{if(!USER||ALVO||document.hidden||!S)return;const a=document.activeElement;if(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))return;
 const {data:r}=await SB.from('app_state').select('ts:data->ts,ed:data->editadoPor').eq('user_id',USER.id).maybeSingle();if(r&&+r.ts>(S.ts||0)&&r.ed&&r.ed.uid!==USER.id)recarregarMeu()},40000);

/* ---------- comentários ---------- */
const cmBox=(tipo,id)=>EQ.orgs.length?`<div class="sec"><h3>Comentários da equipe</h3></div><div class="cmbox card" data-t="${tipo}" data-i="${esc(id)}" data-o="${ALVO?ALVO.uid:USER.id}"><p class="sm mut">Carregando…</p></div>`:'';
async function cmCarregar(){for(const el of document.querySelectorAll('.cmbox:not([data-ok])')){el.dataset.ok='1';const {t,i,o}=el.dataset;
 const {data}=await SB.from('comments').select('*').eq('owner_id',o).eq('item_tipo',t).eq('item_id',i).order('created_at');
 el.innerHTML=`${(data||[]).map(c=>`<div style="display:flex;gap:10px;margin-bottom:10px">${avatar(c.autor_nome||'?',30)}<div class="grow"><p class="sm"><b>${esc(c.autor_nome||'Colega')}</b> <span class="xs mut">${esc(new Date(c.created_at).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}))}</span>${c.autor_id===USER.id?` <button class="btn sm ghost" style="padding:0 6px;min-height:0" data-a="cmDel" data-id="${c.id}">excluir</button>`:''}</p><p class="sm" style="margin-top:2px;white-space:pre-wrap">${esc(c.texto)}</p></div></div>`).join('')||'<p class="sm mut" style="margin-bottom:10px">Nenhum comentário ainda.</p>'}
 <textarea id="cm_${t}_${i}" placeholder="Escreva uma orientação ou pergunta para a equipe" style="min-height:70px"></textarea><button class="btn sm" style="margin-top:8px" data-a="cmEnviar" data-t="${t}" data-i="${esc(i)}" data-o="${o}">Comentar</button>`}}
A.cmEnviar=async d=>{const ta=document.getElementById(`cm_${d.t}_${d.i}`),txt=ta?ta.value.trim():'';if(!txt)return;const org=orgEmComum(d.o);if(!org)return toast('Entre em uma equipe para comentar.');
 const {error}=await SB.from('comments').insert({org_id:org,owner_id:d.o,item_tipo:d.t,item_id:d.i,autor_id:USER.id,autor_nome:meuNome(),texto:txt.slice(0,2000)});if(error)return toast('Não consegui publicar o comentário.');
 document.querySelectorAll(`.cmbox[data-t="${d.t}"][data-i="${d.i}"]`).forEach(e=>e.removeAttribute('data-ok'));cmCarregar()};
A.cmDel=async d=>{await SB.from('comments').delete().eq('id',d.id);document.querySelectorAll('.cmbox').forEach(e=>e.removeAttribute('data-ok'));cmCarregar()};
[['fbVer','fb'],['reunVer','reun'],['pdiVer','pdi'],['lid','lid'],['devVer','dev']].forEach(([v,t])=>{const o=V[v];if(!o)return;V[v]=p=>{const r=o(p);if(p&&p.id)r.h+=cmBox(t,p.id);return r}});
{const _r=render;render=function(){_r();if(USER&&EQ.orgs.length)setTimeout(cmCarregar,0);if(ALVO&&!document.getElementById('alvoBar'))barraAlvo()}}
/* novos comentários no meus registros */
let CM_NOVOS=[];async function cmNovos(){if(!USER||ALVO||!EQ.orgs.length)return;const desde=new Date((MEU||S).cmVisto||0).toISOString();
 const {data}=await SB.from('comments').select('*').eq('owner_id',USER.id).neq('autor_id',USER.id).gt('created_at',desde).order('created_at',{ascending:false}).limit(30);CM_NOVOS=data||[];if(stack.length===1&&curTab==='home')render()}
const ITEM_V={fb:'fbVer',reun:'reunVer',pdi:'pdiVer',lid:'lid',dev:'devVer'},ITEM_N={fb:'Feedback',reun:'Reunião 1:1',pdi:'PDI',lid:'Liderado',dev:'Devolutiva'};
V.comentarios=()=>{const L=CM_NOVOS;setTimeout(()=>{if(S&&!ALVO){S.cmVisto=Date.now();save();CM_NOVOS=[]}},300);
 return {t:'Comentários',h:L.length?`<div class="list">${L.map(c=>`<button class="row" data-a="go" data-v="${ITEM_V[c.item_tipo]||'home'}" data-id="${esc(c.item_id)}">${avatar(c.autor_nome||'?',36)}<span class="grow"><b style="font-weight:600">${esc(c.autor_nome||'Colega')}</b> <span class="xs mut">em ${ITEM_N[c.item_tipo]||'item'}</span><br><span class="sm">${esc(c.texto.slice(0,140))}</span></span>${ic('chev')}</button>`).join('')}</div>`:empty('fb','Nenhum comentário novo.','')}};
{const _h=V.home;V.home=p=>{const r=_h(p);if(!ALVO&&CM_NOVOS.length)r.h=`<button class="row" style="margin-bottom:12px;border-color:color-mix(in srgb,var(--coral) 45%,var(--line))" data-a="go" data-v="comentarios"><span class="mpl" style="width:36px;height:36px;font-size:15px;background:var(--coral)">${CM_NOVOS.length}</span><span class="grow"><b style="font-weight:600">${CM_NOVOS.length===1?'Novo comentário':'Novos comentários'} da equipe</b><br><span class="sm mut">${esc(CM_NOVOS[0].autor_nome||'Colega')}: ${esc(CM_NOVOS[0].texto.slice(0,60))}</span></span>${ic('chev')}</button>`+r.h;return r}}

/* ---------- RH: casos da equipe ---------- */
let CASOS_HASH={};let casosT=null;
function casosSync(){clearTimeout(casosT);casosT=setTimeout(async()=>{if(ALVO||!USER)return;await eqCarregar();const orgs=orgsRH();if(!orgs.length)return;const devs=(S.dev||[]).filter(d=>d&&d.id);
 for(const o of orgs){const rows=[];for(const d of devs){const h=JSON.stringify(d).length+':'+(d.texto||'').length+':'+(d.status||'');const k=o.id+'|'+d.id;if(CASOS_HASH[k]!==h){CASOS_HASH[k]=h;rows.push({org_id:o.id,id:d.id,owner_id:USER.id,owner_nome:meuNome(),data:d,updated_at:new Date().toISOString()})}}
  if(rows.length)await SB.from('team_cases').upsert(rows);
  const {data:ex}=await SB.from('team_cases').select('id').eq('org_id',o.id).eq('owner_id',USER.id);const vivos=new Set(devs.map(d=>d.id));const fora=(ex||[]).map(x=>x.id).filter(id=>!vivos.has(id));if(fora.length)await SB.from('team_cases').delete().eq('org_id',o.id).eq('owner_id',USER.id).in('id',fora)}},1500)}
async function casosCarregar(){await eqCarregar();const ids=orgsRH().map(o=>o.id);if(!ids.length){CASOS=[];CASOS_OK=true;return}const {data}=await SB.from('team_cases').select('*').in('org_id',ids).order('updated_at',{ascending:false});
 const vis=new Set();CASOS=(data||[]).filter(c=>{const k=c.owner_id+'|'+c.id;if(vis.has(k))return false;vis.add(k);return true});CASOS_OK=true}
let casosF='todos',casosQ='';
V.casosEquipe=()=>{if(precisa())return {t:'Casos da equipe',h:carregando()};if(!orgsRH().length)return {t:'Casos da equipe',h:empty('lib','Você ainda não está em uma equipe de RH.',`<button class="btn" style="margin-top:12px" data-a="go" data-v="equipes">Criar ou entrar em uma equipe</button>`)};
 if(!CASOS_OK){casosCarregar().then(()=>render());return {t:'Casos da equipe',h:carregando('Buscando os casos da equipe…')}}
 const donos=[...new Set(CASOS.map(c=>c.owner_id))],L=CASOS.filter(c=>(casosF==='todos'||(casosF==='meus'?c.owner_id===USER.id:c.owner_id===casosF))&&(!casosQ||JSON.stringify([c.data.vaga,c.data.etapa,c.data.cand,c.owner_nome]).toLowerCase().includes(casosQ.toLowerCase())));
 return {t:'Casos da equipe',act:`<button class="ib" data-a="casosRecarregar" aria-label="Atualizar">${ic('refresh')}</button>`,h:`<p class="sm mut" style="margin-bottom:10px">As devolutivas de toda a equipe, para aprender com os casos de cada um. Abra, comente e treine com eles.</p>
 <input id="cs_q" placeholder="Buscar por vaga, etapa ou colega" value="${esc(casosQ)}" style="margin-bottom:8px">
 <div class="chips" style="margin-bottom:10px"><button class="chip ${casosF==='todos'?'on':''}" data-a="casosFiltro" data-f="todos">Todos</button><button class="chip ${casosF==='meus'?'on':''}" data-a="casosFiltro" data-f="meus">Meus</button>${donos.filter(u=>u!==USER.id).map(u=>`<button class="chip ${casosF===u?'on':''}" data-a="casosFiltro" data-f="${u}">${esc((CASOS.find(c=>c.owner_id===u).owner_nome||'Colega').split(' ')[0])}</button>`).join('')}</div>
 ${L.length?`<div class="list">${L.map(c=>{const d=c.data,lac=(d.crit||[]).filter(x=>x.n&&x.res!=='Atendeu').length;return `<button class="row" data-a="go" data-v="casoVer" data-o="${c.org_id}" data-u="${c.owner_id}" data-id="${esc(c.id)}">${avatar(c.owner_nome||'?',36)}<span class="grow"><b style="font-weight:600">${esc(d.vaga||'Vaga')}</b> <span class="tag">${d.tipo==='interno'?'Interno':'Externo'}</span><br><span class="xs mut">${esc(c.owner_id===USER.id?'Você':c.owner_nome||'Colega')} · ${esc(d.decisao==='integrada'?'Decisão integrada':d.etapa||'')} · ${lac} critério${lac===1?'':'s'} não atendido${lac===1?'':'s'} · ${esc(d.status||'em preparo')}</span></span>${ic('chev')}</button>`}).join('')}</div>`:empty('lib','Nenhum caso encontrado.','')}`}};
A.casosFiltro=d=>{casosF=d.f;render()};A.casosRecarregar=async()=>{CASOS_OK=false;render()};
document.addEventListener('input',e=>{if(e.target&&e.target.id==='cs_q'){casosQ=e.target.value;clearTimeout(window._csT);window._csT=setTimeout(()=>{const pos=e.target.selectionStart;render();const n=document.getElementById('cs_q');if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(x){}}},350)}});
const casoBy=p=>CASOS.find(c=>c.org_id===p.o&&c.owner_id===p.u&&c.id===p.id);
V.casoVer=p=>{const c=casoBy(p);if(!c){if(!CASOS_OK){casosCarregar().then(()=>render());return {t:'Caso',h:carregando()}}return {t:'Caso',h:empty('lib','Caso não encontrado.','')}}
 const d=c.data;return {t:'Caso da equipe',h:`<span class="tag">${d.tipo==='interno'?'Interno':'Externo'}</span> <span class="xs mut">por ${esc(c.owner_id===USER.id?'você':c.owner_nome||'colega')}</span>
 <h2 style="margin-top:8px">${esc(d.vaga||'Vaga')}</h2><p class="mut sm">${esc(String(d.cand||'').split(' ')[0])} · ${esc(d.decisao==='integrada'?'Decisão integrada: '+(d.etapas||[]).join(', '):d.etapa||'')} · ${esc(d.canal||'')}</p>
 ${d.sint?`<div class="sec"><h3>Síntese integrada</h3></div><div class="card out">${esc(d.sint)}</div>`:''}
 <div class="sec"><h3>Critérios</h3></div><div class="list">${(d.crit||[]).filter(x=>x.n).map(x=>`<div class="card"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(x.n)}</b><span class="tag ${x.res==='Atendeu'?'o':x.res==='Não atendeu'?'b':'w'}">${esc(x.res||'')}</span></div><p class="xs mut" style="margin-top:4px">Exigido ${esc(x.req||'')} · Observado ${esc(x.obs||'')} · ${esc(x.inst||'')}</p><p class="sm" style="margin-top:6px">${esc(x.ev||'')}</p></div>`).join('')}</div>
 ${d.texto?`<div class="sec"><h3>Texto da devolutiva</h3></div><div class="card out ai">${esc(d.texto)}</div>`:''}
 ${treinoCard('treinoDev',`data-caso="${esc(c.org_id+'|'+c.owner_id+'|'+c.id)}"`,true)}
 <div class="btns" style="margin-top:12px"><button class="btn line" style="flex:1" data-a="casoBase" data-o="${c.org_id}" data-u="${c.owner_id}" data-id="${esc(c.id)}">Usar como base para uma nova devolutiva</button></div>
 <div class="sec"><h3>Comentários da equipe</h3></div><div class="cmbox card" data-t="dev" data-i="${esc(c.id)}" data-o="${c.owner_id}"><p class="sm mut">Carregando…</p></div>`}};
{const _t=A.treinoDev;A.treinoDev=d=>{if(!d.caso)return _t(d);const [o,u,id]=d.caso.split('|'),c=casoBy({o,u,id});if(!c)return;
 const f=JSON.parse(JSON.stringify(c.data));f.id=null;if(d.papel==='receber'&&!(f.crit||[]).some(x=>x.n))return toast('Este caso não tem critérios preenchidos.');const pc=devPraticaCen(f);pc.origem=null;save();go('simConfig',{cen:pc.id});if(d.papel==='receber')trocarPapel('receber')}}
A.casoBase=d=>{const c=casoBy({o:d.o,u:d.u,id:d.id});if(!c)return;const x=c.data;DV=devNew();Object.assign(DV,{vaga:x.vaga||'',etapa:x.etapa||DV.etapa,decisao:x.decisao||'etapa',etapas:[...(x.etapas||[])],tipo:x.tipo||DV.tipo,crit:(x.crit||[]).filter(k=>k.n).map(k=>({...k,obs:'',res:'',ev:''}))});if(!DV.crit.length)DV.crit=devNew().crit;go('devNovo');toast('Critérios copiados. Preencha o que foi observado neste candidato.')};

/* ---------- menu e entrada por link ---------- */
{const _mg=menuGroups;menuGroups=()=>{const G=_mg(),it=[['team','Equipes no Prumo Feedback','equipes']];if(EQ.ok&&abaixoDeMim().length)it.push(['team','Líderes abaixo de mim','acompanhar']);if(EQ.ok&&orgsRH().length)it.push(['lib','Casos da equipe','casosEquipe']);if(EQ.ok&&EQ.orgs.length)it.push(['bell','Comentários','comentarios']);
 const i=G.findIndex(g=>g[0]==='Conta');G.splice(i<0?G.length:i,0,['Equipe',it]);return G}}
async function eqAoEntrar(){BASE_TS=(S&&S.ts)||0;await eqCarregar(true);render();cmNovos();casosSync();
 const m=/^#entrar=([A-Za-z0-9]+)/.exec(location.hash||'');let cv=m?m[1]:null;try{if(!cv)cv=localStorage.getItem('prumo-convite');localStorage.removeItem('prumo-convite')}catch(e){}if(cv){PEND_CODE=cv.toUpperCase();go('equipes');eqEntrar(PEND_CODE)}}
setInterval(()=>{if(USER&&!document.hidden)cmNovos()},120000);

/* ================= Navegação =================
   Recarregar a página mantém a tela atual (e o rascunho em andamento);
   os botões voltar e avançar do navegador percorrem as telas visitadas. */
const NAV_KEY='prumo-nav';let NAV_IDX=0,NAV_REST=false,NAV_INI=null;try{NAV_INI=sessionStorage.getItem(NAV_KEY)}catch(e){}
const navSnap=()=>({tab:curTab,stack:JSON.parse(JSON.stringify(stack)),idx:NAV_IDX,y:Math.round(scrollY),uid:USER?USER.id:null,alvo:ALVO?ALVO.uid:null});
function navSalvar(){if(!USER||ALVO||!S)return;try{sessionStorage.setItem(NAV_KEY,JSON.stringify({...navSnap(),fb:typeof FB!=='undefined'?FB:null,dv:typeof DV!=='undefined'?DV:null}))}catch(e){}}
const navMarcar=()=>{try{history.replaceState({prumo:navSnap()},'')}catch(e){}};
function navPush(){if(NAV_REST)return;NAV_IDX++;try{history.pushState({prumo:navSnap()},'')}catch(e){}}
{const _go=go;go=function(v,p={}){if(!NAV_REST)navMarcar();_go(v,p);navPush()}}
{const _tab=tab;tab=function(v){if(!NAV_REST)navMarcar();const mesma=stack.length===1&&curTab===v;_tab(v);if(!mesma)navPush()}}
{const _back=back;back=function(){const st=history.state&&history.state.prumo;if(st&&st.idx>0&&stack.length>1){history.back();return}_back();navMarcar()}}
window.addEventListener('popstate',e=>{const st=e.state&&e.state.prumo;if(!st||!S||!USER||(st.uid&&st.uid!==USER.id))return;
 NAV_REST=true;try{closeSheet()}catch(x){}stack=st.stack;curTab=st.tab;NAV_IDX=st.idx||0;render();NAV_REST=false;requestAnimationFrame(()=>scrollTo(0,st.y||0))});
{const _r=render;render=function(){_r();navSalvar()}}
let navT=null;window.addEventListener('scroll',()=>{clearTimeout(navT);navT=setTimeout(()=>{navSalvar();if(history.state&&history.state.prumo)navMarcar()},250)},{passive:true});
function navRestaurar(){if(/^#(lider|rh|ambos|entrar=)/.test(location.hash||''))return navMarcar();
 try{const n=JSON.parse(NAV_INI||'null');NAV_INI=null;if(!n||!USER||n.uid!==USER.id||!Array.isArray(n.stack)||!n.stack.length||!n.stack.every(x=>x&&V[x.v]))return navMarcar();
  if(n.fb&&typeof FB!=='undefined')FB=n.fb;if(n.dv&&typeof DV!=='undefined')DV=n.dv;
  NAV_REST=true;stack=n.stack;curTab=n.tab||'home';NAV_IDX=n.idx||0;render();NAV_REST=false;navMarcar();requestAnimationFrame(()=>setTimeout(()=>scrollTo(0,n.y||0),60))}catch(e){navMarcar()}}

/* ---------- menu enxuto: Aprender reúne o conteúdo; RH sem rotina de líder ---------- */
{const _mg=menuGroups;menuGroups=()=>{const G=_mg(),rh=soRH();const fora=new Set(['metodo','glossario','academy','biblioteca','situacoes','voz',...(rh?['simula','agenda','diario']:[])]);
 const R=G.map(([n,it])=>[n,it.filter(i=>!fora.has(i[2]))]);const d=R.find(g=>g[0]==='Desenvolvimento');if(d)d[1].unshift(['acad','Aprender','aprender']);return R.filter(g=>g[1].length)}}
let aprAba='metodo';
V.aprender=()=>{const ABAS=[['metodo','Método Prumo'],['academy','Academy'],['glossario','Guia e glossário'],['biblioteca','Ferramentas'],...(soRH()?[]:[['situacoes','Situações']])];if(!ABAS.some(a=>a[0]===aprAba))aprAba='metodo';
 let inner={h:''};try{inner=V[aprAba]({})||{h:''}}catch(e){}
 return {t:'Aprender',h:`<div class="seg" style="margin-bottom:14px">${ABAS.map(a=>`<button class="${aprAba===a[0]?'on':''}" data-a="aprAba" data-x="${a[0]}">${a[1]}</button>`).join('')}</div>${inner.h}`}};
A.aprAba=d=>{aprAba=d.x;render();scrollTo(0,0)};
if(typeof AJUDA==='object'&&!AJUDA.aprender)AJUDA.aprender=['Aprender','Tudo para estudar num só lugar: o Método Prumo, as trilhas da Academy, o glossário, as ferramentas e os guias de situações.',['Troque de assunto pelas abas no topo.','O conteúdo é o mesmo de antes, só reunido.'],'Comece pela trilha do Método Prumo para devolutivas.'];

/* ---------- modo acompanhamento: deixa claro de quem são os registros abertos ---------- */
function alvoMarcar(){if(!ALVO||!MEU)return;const pn=(MEU.perfil&&MEU.perfil.nome)||'Você',an=ALVO.nome||'esta pessoa';
 document.querySelectorAll('main h1,main h2,main .hello h2,main .hero h2').forEach(h=>{if(/^(Bom dia|Boa tarde|Boa noite)/.test(h.textContent.trim())&&!h.dataset.alvo){h.dataset.alvo=1;h.innerHTML=`Registros de ${esc(an)}`}});
 document.querySelectorAll('[data-v="perfil"]').forEach(b=>{if(b.dataset.alvo)return;b.dataset.alvo=1;b.removeAttribute('data-a');b.innerHTML=`${avatar(pn,28)}<span>${esc(pn)}<br><small>Acompanhando ${esc(an.split(' ')[0])}</small></span>`;b.title='Você está vendo os registros de '+an});
 const ap=an.split(' ')[0];document.querySelectorAll('main *').forEach(el=>{if(el.children.length)return;const t=el.textContent.trim();if(/^você$/i.test(t))el.textContent=ap;else if(t==='Seus indicadores')el.textContent='Indicadores de '+ap;else if(/^Seus? /.test(t)&&el.closest('.sec,h3'))el.textContent=t.replace(/^Seus? /,'').replace(/^./,c=>c.toUpperCase())+' de '+ap});
 const m=$('main');if(m&&!m.querySelector('.alvoaviso')&&(stack.length<=1)&&!ALVO.escopo){m.insertAdjacentHTML('afterbegin',`<div class="note alvoaviso" style="margin:0 0 12px;border-left:4px solid #E8604C"><b>Você está vendo os registros de ${esc(an)}</b>, não o seu. Os liderados, feedbacks e registros desta tela são de ${esc(an.split(' ')[0])}. O que você editar fica marcado como editado por ${esc(pn.split(' ')[0])}. <button class="btn sm line" style="margin-left:6px" data-a="sairAlvo">Voltar aos meus registros</button></div>`)}}
{const _r=render;render=function(...a){const r=_r.apply(this,a);if(ALVO)alvoMarcar();return r}}
{const _a=A.abrirAlvo;A.abrirAlvo=async d=>{await _a(d);if(ALVO)toast('Você entrou nos registros de '+(ALVO.nome||'outra pessoa'))}}


/* ================= Visão unificada para quem está acima =================
   O gestor vê, no próprio Prumo Feedback, os liderados de quem está abaixo dele e um painel da área.
   Abrir um desses liderados mostra os registros feitos pelo supervisor, sem "virar" o supervisor. */
let SUBS={},SUBS_T=0,SUBS_SIG='';
async function subsCarregar(force){if(!USER||ALVO||!EQ.ok||!SB)return;const ab=abaixoDeMim();if(!ab.length){if(SUBS_SIG){SUBS={};SUBS_SIG='';render()}return}
 if(!force&&Date.now()-SUBS_T<30000)return;SUBS_T=Date.now();
 const {data,error}=await SB.from('app_state').select('user_id,data').in('user_id',ab.map(m=>m.user_id));if(error)return;
 const n={};(data||[]).forEach(r=>{if(r.data&&Object.keys(r.data).length){try{n[r.user_id]={S:migrate(JSON.parse(JSON.stringify(r.data))),m:ab.find(x=>x.user_id===r.user_id),ts:r.data.ts||0}}catch(e){}}});
 const sig=ab.map(m=>m.user_id+':'+((n[m.user_id]||{}).ts||0)).join('|');SUBS=n;if(sig!==SUBS_SIG){SUBS_SIG=sig;if(!ALVO&&['home','team'].includes((stack[stack.length-1]||{}).v))render()}}
const subLista=()=>abaixoDeMim().map(m=>({m,d:SUBS[m.user_id]})).filter(x=>x.d);
const pNome=n=>String(n||'').split(' ')[0];
function subNums(T){const t=hoje(),d30=new Date(Date.now()-30*864e5).toISOString().slice(0,10);
 return {lid:T.lid.filter(l=>l.status!=='inativo').length,fb:T.ev.filter(e=>e.tipo==='feedback'&&e.status==='realizado'&&e.data>=d30).length,
  atr:T.reun.filter(r=>r.status==='agendada'&&r.data<t).length,pdi:T.pdi.filter(p=>!['concluído','cancelado'].includes(p.status)).length,
  ult:[...T.ev.map(e=>e.data),...T.reun.filter(r=>r.status==='realizada').map(r=>r.data)].filter(Boolean).sort().pop()||''}}
function areaCard(){const L=subLista();if(!L.length)return '';const tot={lid:0,fb:0,atr:0,pdi:0};
 const rows=L.map(({m,d})=>{const n=subNums(d.S);for(const k in tot)tot[k]+=n[k];const via=!m.direto?nomeMembro(m.via):'';
  return `<button class="row" data-a="abrirAlvo" data-u="${m.user_id}" style="text-align:left">${avatar(m.nome||'?',38)}<span class="grow"><b style="font-weight:600">${esc(m.nome||'Supervisor')}</b><br><span class="xs mut">${esc(m.cargo||'Líder')}${via?' · abaixo de '+esc(pNome(via)):''} · último registro ${n.ult?esc(fd(n.ult)):'—'}</span></span><span class="areanums"><span><b>${n.lid}</b>liderados</span><span><b>${n.fb}</b>feedbacks 30d</span><span class="${n.atr?'bad':''}"><b>${n.atr}</b>1:1 atrasadas</span><span><b>${n.pdi}</b>PDIs</span></span>${ic('chev')}</button>`}).join('');
 return `<div class="sec"><h3>Minha área</h3></div><div class="card areacard"><p class="sm mut" style="margin-bottom:10px">Líderes abaixo de você: <b>${tot.lid}</b> liderados · <b>${tot.fb}</b> feedbacks nos últimos 30 dias · <b class="${tot.atr?'bad':''}">${tot.atr}</b> 1:1 atrasadas · <b>${tot.pdi}</b> PDIs ativos</p><div class="list" style="display:flex;flex-direction:column">${rows}</div><p class="xs mut" style="margin-top:8px">Toque num líder para abrir os registros dele.</p></div>`}
{const _h=V.home;V.home=p=>{const r=_h(p);if(ALVO||soRH())return r;subsCarregar();const c=areaCard();if(c){const i=r.h.indexOf('</section>');r.h=i>=0?r.h.slice(0,i+10)+c+r.h.slice(i+10):c+r.h}return r}}
function regsDe(T,id){return T.ev.filter(e=>e.lid===id).length+T.reun.filter(x=>x.lid===id).length+T.pdi.filter(x=>x.lid===id).length+((T.recs||[]).filter(x=>x.lid===id).length)}
{const _t=V.team;V.team=p=>{const r=_t(p);if(ALVO)return r;if(!soRH())r.t='Liderados';subsCarregar();const L=subLista();if(!L.length)return r;
 const q=(typeof teamQ!=='undefined'?teamQ:'').toLowerCase(),f=typeof teamF!=='undefined'?teamF:'ativo';
 const sec=L.map(({m,d})=>{const ls=d.S.lid.filter(l=>(f==='todos'||l.status===f)&&(!q||(l.nome+' '+(l.cargo||'')+' '+(l.depto||'')).toLowerCase().includes(q)));if(!ls.length)return '';
  return `<div class="sec"><h3>Equipe de ${esc(m.nome||'supervisor')}</h3></div><div class="list">${ls.map(l=>`<button class="row" data-a="abrirLidSub" data-u="${m.user_id}" data-id="${l.id}">${avatar(l.nome,44)}<span class="grow"><b style="font-weight:600">${esc(l.nome)}</b><br><span class="sm mut">${esc([l.cargo,l.depto].filter(Boolean).join(' · '))}</span><br><span class="tag" style="margin-top:4px">via ${esc(pNome(m.nome))}</span>${pendPills(lidPend(l,d.S))}</span><span class="xs mut">${regsDe(d.S,l.id)} registros</span>${ic('chev')}</button>`).join('')}</div>`}).join('');
 r.h+=sec?`<p class="xs mut" style="margin-top:14px">Abaixo, as pessoas lideradas por quem está abaixo de você. Os registros são feitos pelo supervisor de cada uma; você pode ver, comentar e editar.</p>${sec}`:'';return r}}
A.abrirLidSub=async d=>{const {data,error}=await SB.from('app_state').select('data').eq('user_id',d.u).maybeSingle();if(error||!data||!data.data)return toast('Não consegui abrir agora.');
 const volta=curTab||'team';if(!ALVO)MEU=S;ALVO={uid:d.u,nome:nomeMembro(d.u),base:data.data.ts||0,escopo:{volta}};S=migrate(data.data);document.body.classList.add('modo-alvo');barraAlvo();
 stack.length=0;stack.push({v:'lid',p:{id:d.id}});curTab=volta;render();scrollTo(0,0);try{history.pushState({prumo:navSnap()},'')}catch(e){}};
{const _b=barraAlvo;barraAlvo=function(){_b();const b=document.getElementById('alvoBar');if(b&&ALVO&&ALVO.escopo){b.innerHTML=`<span>${ic('team')} Equipe de <b>${esc(ALVO.nome)}</b><small> · registros feitos por ${esc(pNome(ALVO.nome))}</small></span><button data-a="sairAlvo">Voltar aos meus liderados</button>`;document.body.style.setProperty('--ab',b.offsetHeight+'px')}}}
{const _s=A.sairAlvo;A.sairAlvo=d=>{const e=ALVO&&ALVO.escopo;_s(d);if(e){tab(e.volta||'team')}SUBS_T=0;subsCarregar(true)}}
{const _bk=back;back=function(){if(ALVO&&ALVO.escopo&&stack.length<=1)return A.sairAlvo();return _bk()}}
window.addEventListener('popstate',e=>{const st=e.state&&e.state.prumo;if(!st)return;const cur=ALVO?ALVO.uid:null,alvo=st.alvo||null;if(alvo===cur)return;
 if(ALVO&&!alvo){clearTimeout(saveT);S=MEU;MEU=null;ALVO=null;document.body.classList.remove('modo-alvo');barraAlvo();return}
 e.stopImmediatePropagation();tab('team')},true);
function sairEscopo(){if(ALVO&&ALVO.escopo){clearTimeout(saveT);S=MEU;MEU=null;ALVO=null;document.body.classList.remove('modo-alvo');barraAlvo();SUBS_T=0}}
{const _tb=tab;tab=function(v){sairEscopo();return _tb(v)}}
{const _sd=A.side;if(_sd)A.side=(d,b)=>{sairEscopo();return _sd(d,b)}}

/* ---------- rascunho automático dos formulários ---------- */
const RASC_V=['fbNovo','reunEdit','pdiEdit','lidEdit','recEdit','metaEdit','devNovo'];
function rascChave(){const t=stack[stack.length-1];if(!t||!USER||ALVO||!RASC_V.includes(t.v))return null;const p=t.p||{};
 const st=t.v==='fbNovo'&&typeof FB!=='undefined'&&FB?':'+FB.step:t.v==='devNovo'&&typeof DV!=='undefined'&&DV?':'+(DV.step||0):'';return 'prumo-rasc:'+USER.id+':'+t.v+':'+(p.id||'novo')+st}
function rascCampos(){return [...document.querySelectorAll('main input[id],main textarea[id],main select[id]')].filter(e=>!['tq','file','checkbox','radio','hidden'].includes(e.id==='tq'?'tq':e.type)&&!/^(mh_|mtt)/.test(e.id))}
let rascT=null;
document.addEventListener('input',e=>{if(!e.target.closest||!e.target.closest('main'))return;const k=rascChave();if(!k)return;clearTimeout(rascT);rascT=setTimeout(()=>{if(rascChave()!==k)return;const v={};let tem=0;rascCampos().forEach(el=>{v[el.id]=el.value;if(el.tagName!=='SELECT'&&el.value.trim())tem=1});
 try{if(tem)localStorage.setItem(k,JSON.stringify({t:Date.now(),v}));else localStorage.removeItem(k)}catch(e){}
 let ind=$('#rascInd');if(!ind){const m=$('main');if(!m)return;m.insertAdjacentHTML('beforeend','<p id="rascInd" class="xs mut" style="text-align:center;margin-top:12px"></p>');ind=$('#rascInd')}
 const h=new Date();ind.textContent=tem?'✓ Rascunho salvo neste aparelho às '+String(h.getHours()).padStart(2,'0')+':'+String(h.getMinutes()).padStart(2,'0'):''},700)},true);
function rascRestaurar(){const k=rascChave();if(!k)return;let r=null;try{r=JSON.parse(localStorage.getItem(k)||'null')}catch(e){}if(!r||!r.v)return;
 const els=rascCampos();if(els.some(el=>el.tagName!=='SELECT'&&el.value.trim()&&r.v[el.id]!==undefined&&r.v[el.id]!==el.value&&el.value.trim()!==String(r.v[el.id]).trim()&&false))return;
 let n=0;els.forEach(el=>{const v=r.v[el.id];if(v===undefined||v==='')return;if(el.tagName==='SELECT'){if(!el.value&&v){el.value=v;n++}}else if(!el.value.trim()){el.value=v;n++}});
 if(!n)return;const d=new Date(r.t),m=$('main');if(m&&!m.querySelector('.rascaviso'))m.insertAdjacentHTML('afterbegin',`<div class="note rascaviso" style="margin:0 0 12px">Recuperamos o que você estava escrevendo (${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')} às ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}). <button class="btn sm ghost" data-a="rascDescartar">Descartar</button></div>`)}
A.rascDescartar=()=>{const k=rascChave();try{if(k)localStorage.removeItem(k)}catch(e){}const t=stack[stack.length-1];if(t&&t.v==='fbNovo'&&typeof fbNew==='function'){FB=fbNew();FB.lid=(t.p||{}).lid||''}render()};
function rascLimpar(v){if(!USER)return;try{Object.keys(localStorage).filter(x=>x.startsWith('prumo-rasc:'+USER.id+':'+v+':')).forEach(x=>localStorage.removeItem(x))}catch(e){}}
{const _r=render;render=function(...a){const r=_r.apply(this,a);setTimeout(rascRestaurar,0);return r}}
[['fbSalvar','fbNovo'],['reunSalvar','reunEdit'],['pdiSalvar','pdiEdit'],['lidSave','lidEdit'],['recSalvar','recEdit'],['metaSalvar','metaEdit'],['devSalvar','devNovo']].forEach(([a,v])=>{const o=A[a];if(!o)return;A[a]=async(d,b)=>{const r=await o(d,b);const t=stack[stack.length-1];if(!t||t.v!==v)rascLimpar(v);return r}});

/* ================= Espaço do liderado =================
   O líder cadastra o e-mail do liderado; PDI, próximas 1:1 e reconhecimentos são compartilhados
   automaticamente, e o resumo de feedback só quando o líder envia. O liderado vê apenas esses itens
   (tabela lid_share, com RLS por e-mail confirmado) e responde por responder_share. */
let SH={meus:[],minhas:[],ok:false},LIDMODO=false;
const fdh=t=>{const m=/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2})/.exec(String(t||''));return m?`${m[3]}/${m[2]} às ${m[4]}`:String(t||'')};
const emailOk=e=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e||'');
async function shCarregar(){if(!USER||!SB)return false;const {data,error}=await SB.from('lid_share').select('*');if(error)return false;const r=data||[],antes=JSON.stringify([SH.meus,SH.minhas]);
 SH.meus=r.filter(x=>x.lider_id===USER.id);SH.minhas=r.filter(x=>x.lider_id!==USER.id);SH.ok=true;return antes!==JSON.stringify([SH.meus,SH.minhas])}
function shItens(){const t=hoje(),out=[],base=l=>({lider_id:USER.id,lid_ref:l.id,lid_nome:(l.nome||'').slice(0,80),email:l.email,lider_nome:(S.perfil.nome||'').slice(0,80)});
 S.lid.filter(l=>l.email&&emailOk(l.email)&&l.status!=='inativo').forEach(l=>{
  S.pdi.filter(p=>p.lid===l.id&&p.status!=='cancelado').forEach(p=>out.push({...base(l),tipo:'pdi',item_id:p.id,dados:{comp:p.comp||'',obj:p.obj||'',result:p.result||'',prazo:p.prazo||'',status:p.status||'',acoes:(p.acoes||[]).map(a=>({t:a.t,prazo:a.prazo||'',ok:!!a.ok}))}}));
  S.reun.filter(r=>r.lid===l.id&&r.status==='agendada'&&r.data>=t).forEach(r=>out.push({...base(l),tipo:'reun',item_id:r.id,dados:{data:r.data,hora:r.hora||'',modelo:r.modelo||''}}));
  (S.rec||[]).filter(r=>r.lid===l.id).forEach(r=>out.push({...base(l),tipo:'rec',item_id:r.id,dados:{data:r.data,cat:r.cat||'',msg:r.msg||r.texto||''}}))});return out}
let shT=null;function shAgendar(){clearTimeout(shT);shT=setTimeout(shSync,2500)}
async function shSync(){if(!USER||ALVO||!SB||LIDMODO)return;if(!S.lid.some(l=>l.email)&&!SH.meus.length)return;if(!SH.ok)await shCarregar();
 const k=x=>x.tipo+':'+x.item_id,novos=shItens(),atual=new Map(SH.meus.filter(x=>x.tipo!=='resumo').map(x=>[k(x),x]));
 const up=novos.filter(n=>{const a=atual.get(k(n));return !a||a.email!==n.email||a.lid_nome!==n.lid_nome||a.lider_nome!==n.lider_nome||JSON.stringify(a.dados)!==JSON.stringify(n.dados)});
 const del=[...atual.values()].filter(a=>!novos.some(n=>k(n)===k(a))).map(a=>a.id).concat(SH.meus.filter(x=>x.tipo==='resumo'&&(()=>{const e=S.ev.find(v=>v.id===x.item_id),l=e&&S.lid.find(y=>y.id===e.lid);return !e||!l||l.email!==x.email})()).map(x=>x.id));
 if(up.length)await SB.from('lid_share').upsert(up,{onConflict:'lider_id,tipo,item_id'});if(del.length)await SB.from('lid_share').delete().in('id',del);if(up.length||del.length)await shCarregar()}
{const _sv=save;save=function(...a){const r=_sv.apply(this,a);if(!ALVO&&!LIDMODO)shAgendar();return r}}
{const _e=eqAoEntrar;eqAoEntrar=async function(...a){const u0=USER&&USER.id;const r=await _e.apply(this,a);if(!USER||USER.id!==u0)return r;await shCarregar();if(!USER||USER.id!==u0)return r;if(SH.minhas.length&&S.perfil&&(!S.perfil.onb||S.demoHash)){LIDMODO=true}render();shSync();return r}}
setInterval(async()=>{if(!USER||document.hidden)return;const ae=document.activeElement;if(ae&&/TEXTAREA|INPUT/.test(ae.tagName))return;if((LIDMODO||SH.minhas.length||SH.meus.length)&&await shCarregar())render()},60000);

/* --- líder: enviar o resumo ao liderado --- */
{const _r=A.pdfFbResumo;A.pdfFbResumo=d=>{_r(d);const e=S.ev.find(x=>x.id===d.id),l=e&&S.lid.find(x=>x.id===e.lid),b=document.querySelector('#sheet .btns');if(!b||!e)return;
 const ja=SH.meus.find(x=>x.tipo==='resumo'&&x.item_id===e.id),pn=l?(l.nome||'').split(' ')[0]:'';
 b.insertAdjacentHTML('afterend',l&&l.email?`<button class="btn line full" style="margin-top:8px" data-a="shEnviarResumo" data-id="${e.id}">${ic('send')} ${ja?'Atualizar no espaço de '+esc(pn):'Enviar ao espaço de '+esc(pn)+' no Prumo Feedback'}</button>${ja?`<p class="xs mut" style="margin-top:4px">Enviado em ${esc(fd(String(ja.updated_at).slice(0,10)))}${ja.resposta&&ja.resposta.ciencia?' · ciência em '+esc(fdh(ja.resposta.ciencia)):''}</p>`:''}`:`<p class="xs mut" style="margin-top:8px">${l?'Cadastre o e-mail de '+esc(pn)+' para enviar o resumo pelo app.':''}</p>`)}}
A.shEnviarResumo=async d=>{const e=S.ev.find(x=>x.id===d.id),l=e&&S.lid.find(x=>x.id===e.lid);if(!e||!l||!l.email)return;const ta=$('#rs_txt');if(ta)e.resumoLid=ta.value;
 const row={lider_id:USER.id,lider_nome:(S.perfil.nome||'').slice(0,80),lid_ref:l.id,lid_nome:(l.nome||'').slice(0,80),email:l.email,tipo:'resumo',item_id:e.id,dados:{titulo:(e.fb&&e.fb.titulo)||'Conversa de feedback',data:e.data,texto:e.resumoLid||'',cie:!!($('#rs_cie')&&$('#rs_cie').checked),com:$('#rs_com')?$('#rs_com').checked:true}};
 const {error}=await SB.from('lid_share').upsert([row],{onConflict:'lider_id,tipo,item_id'});if(error)return toast('Não consegui enviar agora.');e.enviadoLid=hoje();save();await shCarregar();closeSheet();render();toast('Resumo enviado ao espaço de '+(l.nome||'').split(' ')[0])};

/* --- líder: respostas do liderado --- */
const shRow=(tipo,id)=>SH.meus.find(x=>x.tipo===tipo&&x.item_id===id);
function shVisto(row){if(!row||!row.resposta||!row.resposta.visto)return;S.shVisto=S.shVisto||{};if(S.shVisto[row.id]!==row.resposta.visto){S.shVisto[row.id]=row.resposta.visto;setTimeout(save,0)}}
{const _v=V.fbVer;V.fbVer=p=>{const r=_v(p),row=!ALVO&&shRow('resumo',p.id);if(!row)return r;const rp=row.resposta||{},pn=(row.lid_nome||'').split(' ')[0];shVisto(row);
 r.h+=`<div class="card" style="margin-top:14px;border-left:4px solid var(--plum)"><p style="font-weight:600">No espaço de ${esc(pn)}</p><p class="sm mut" style="margin-top:4px">Resumo enviado em ${esc(fd(String(row.updated_at).slice(0,10)))}${row.dados.cie?' · ciência pedida':''}</p>
 ${rp.ciencia?`<p class="sm" style="margin-top:8px">${ic('check')} <b>${esc(pn)} deu ciência</b> em ${esc(fdh(rp.ciencia))}</p>`:`<p class="sm mut" style="margin-top:8px">${row.dados.cie?'Ainda sem ciência.':'Ainda não respondeu.'}</p>`}
 ${rp.comentario?`<p class="sm" style="margin-top:8px"><b>Comentário de ${esc(pn)}:</b></p><p class="sm" style="white-space:pre-line;margin-top:2px">${esc(rp.comentario)}</p>`:''}</div>`;return r}}
{const _v=V.pdiVer;V.pdiVer=p=>{const r=_v(p),row=!ALVO&&shRow('pdi',p.id),x=S.pdi.find(y=>y.id===p.id);if(!row||!x)return r;shVisto(row);const pn=(row.lid_nome||'').split(' ')[0],fe=(row.resposta&&row.resposta.feitas)||[],pend=(x.acoes||[]).filter(a=>!a.ok&&fe.includes(a.t));
 r.h+=`<div class="card" style="margin-top:14px;border-left:4px solid var(--plum)"><p style="font-weight:600">No espaço de ${esc(pn)}</p>${pend.length?`<p class="sm" style="margin-top:6px">${esc(pn)} marcou como feitas:</p>${pend.map(a=>`<div class="row" style="min-height:0;padding:8px 10px;margin-top:6px;cursor:default"><span class="grow sm">${esc(a.t)}</span><button class="btn sm" data-a="shConfAcao" data-id="${x.id}" data-t="${esc(a.t)}">Confirmar</button></div>`).join('')}`:`<p class="sm mut" style="margin-top:4px">${esc(pn)} acompanha este PDI pelo app. Nenhuma ação nova marcada.</p>`}</div>`;return r}}
A.shConfAcao=d=>{const x=S.pdi.find(y=>y.id===d.id);if(!x)return;const a=(x.acoes||[]).find(y=>y.t===d.t);if(a){a.ok=true;save();render();toast('Ação confirmada')}};
{const _v=V.reunVer;V.reunVer=p=>{const r=_v(p),row=!ALVO&&shRow('reun',p.id),x=S.reun.find(y=>y.id===p.id);if(!row||!x)return r;shVisto(row);const pn=(row.lid_nome||'').split(' ')[0],pa=(row.resposta&&row.resposta.pauta)||[];if(!pa.length)return r;
 r.h=`<div class="card" style="margin-bottom:14px;border-left:4px solid var(--plum)"><p style="font-weight:600">Assuntos sugeridos por ${esc(pn)}</p><ul class="sm" style="margin:6px 0 0;padding-left:18px;line-height:1.6">${pa.map(t=>`<li>${esc(t)}</li>`).join('')}</ul><button class="btn sm line" style="margin-top:8px" data-a="shPautaAdd" data-id="${x.id}">Adicionar à pauta</button></div>`+r.h;return r}}
A.shPautaAdd=d=>{const x=S.reun.find(y=>y.id===d.id),row=shRow('reun',d.id);if(!x||!row)return;const pa=(row.resposta&&row.resposta.pauta)||[],cur=String(x.pauta||'');const novos=pa.filter(t=>!cur.includes(t));if(!novos.length)return toast('Já estão na pauta.');x.pauta=(cur.trim()?cur.trim()+'\n':'')+novos.map(t=>'- '+t).join('\n');save();render();toast('Adicionado à pauta')};
function shNovidades(){if(ALVO)return[];const v=S.shVisto||{};return SH.meus.filter(x=>x.resposta&&x.resposta.visto&&x.resposta.visto>(v[x.id]||''))}
{const _h=V.home;V.home=p=>{const r=_h(p);if(ALVO||LIDMODO)return r;const n=shNovidades();if(!n.length)return r;const vv={resumo:'fbVer',pdi:'pdiVer',reun:'reunVer',rec:'recVer'};
 const txt=x=>{const pn=(x.lid_nome||'').split(' ')[0],rp=x.resposta;return x.tipo==='resumo'?(rp.comentario?pn+' comentou o resumo do feedback':pn+' deu ciência no resumo do feedback'):x.tipo==='pdi'?pn+' marcou ações do PDI':x.tipo==='reun'?pn+' sugeriu assuntos para a 1:1':pn+' respondeu'};
 const c=`<div class="card" style="margin-bottom:14px;border-left:4px solid var(--plum)"><p style="font-weight:600;margin-bottom:6px">Respostas dos liderados</p>${n.slice(0,4).map(x=>`<button class="row" style="min-height:0;padding:9px 10px;margin-top:4px" data-a="go" data-v="${vv[x.tipo]}" data-id="${x.item_id}"><span class="grow sm">${esc(txt(x))}</span>${ic('chev')}</button>`).join('')}</div>`;
 const i=r.h.indexOf('</section>');r.h=i>=0?r.h.slice(0,i+10)+c+r.h.slice(i+10):c+r.h;return r}}

/* --- liderado: meu espaço --- */
let shPautaTxt={};
V.meuEspaco=()=>{const G={};SH.minhas.forEach(x=>{(G[x.lider_id]=G[x.lider_id]||{nome:x.lider_nome||'Seu gestor',rows:[]}).rows.push(x)});const ids=Object.keys(G);
 if(!ids.length)return {t:'Meu espaço',h:`<div class="empty card"><p>Ainda não há nada compartilhado com você.</p><p class="sm mut" style="margin-top:6px">Quando seu gestor cadastrar seu e-mail, seus PDIs, próximas 1:1, reconhecimentos e resumos de conversas aparecem aqui.</p></div>`};
 const t=hoje();
 return {t:'Meu espaço',h:`<p class="sm mut" style="margin-bottom:12px">Aqui ficam os registros que seu gestor compartilhou com você. Você pode dar ciência, comentar, marcar ações do PDI e sugerir assuntos para a 1:1.</p>`+ids.map(id=>{const g=G[id],R=tp=>g.rows.filter(x=>x.tipo===tp);
  const reun=R('reun').filter(x=>x.dados.data>=t).sort((a,b)=>(a.dados.data+a.dados.hora).localeCompare(b.dados.data+b.dados.hora)),res=R('resumo').sort((a,b)=>String(b.dados.data).localeCompare(String(a.dados.data))),pdi=R('pdi'),rec=R('rec').sort((a,b)=>String(b.dados.data).localeCompare(String(a.dados.data)));
  return `${ids.length>1?`<h2 style="margin:18px 0 4px">Com ${esc(g.nome)}</h2>`:`<p class="sm" style="margin-bottom:8px">Gestor: <b>${esc(g.nome)}</b></p>`}
  ${reun.length?`<div class="sec"><h3>Próximas 1:1</h3></div>${reun.map(x=>{const pa=(x.resposta&&x.resposta.pauta)||[];return `<div class="card" style="margin-bottom:10px"><p><span class="agtp" style="--c:#E8604C">1:1</span><br><b style="font-weight:600">${esc(fd(x.dados.data))}${x.dados.hora?' às '+esc(x.dados.hora):''}</b>${x.dados.modelo?` <span class="sm mut">· ${esc(x.dados.modelo)}</span>`:''}</p>
   ${pa.length?`<p class="sm" style="margin-top:8px">Assuntos que você sugeriu:</p><ul class="sm" style="margin:4px 0 0;padding-left:18px">${pa.map(p=>`<li>${esc(p)}</li>`).join('')}</ul>`:''}
   <div style="display:flex;gap:6px;margin-top:8px"><input id="shp_${x.id}" placeholder="Sugerir um assunto para a conversa" value="${esc(shPautaTxt[x.id]||'')}" style="flex:1"><button class="btn sm" data-a="shPauta" data-id="${x.id}">Sugerir</button></div></div>`}).join('')}`:''}
  ${res.length?`<div class="sec"><h3>Resumos de conversas</h3></div>${res.map(x=>{const rp=x.resposta||{};return `<div class="card" style="margin-bottom:10px"><p><span class="agtp" style="--c:#4A2D5E">Feedback</span><br><b style="font-weight:600">${esc(x.dados.titulo||'Conversa de feedback')}</b> <span class="sm mut">· ${esc(fd(x.dados.data))}</span></p><p class="sm" style="white-space:pre-line;margin-top:8px">${esc(x.dados.texto||'')}</p>
   ${x.dados.cie?(rp.ciencia?`<p class="sm" style="margin-top:10px">${ic('check')} Você deu ciência em ${esc(fdh(rp.ciencia))}.</p>`:`<button class="btn sm" style="margin-top:10px" data-a="shCiencia" data-id="${x.id}">${ic('check')} Dar ciência</button><p class="xs mut" style="margin-top:4px">Dar ciência indica que você recebeu e leu, não que concorda.</p>`):''}
   ${x.dados.com!==false?`<label class="f" style="margin-top:10px">Seu comentário (opcional)<textarea id="shc_${x.id}" placeholder="Se quiser, registre a sua visão sobre a conversa">${esc(rp.comentario||'')}</textarea></label><button class="btn sm line" data-a="shComentar" data-id="${x.id}">${rp.comentario?'Atualizar comentário':'Enviar comentário'}</button>${rp.comentario_em?`<span class="xs mut" style="margin-left:8px">enviado em ${esc(fdh(rp.comentario_em))}</span>`:''}`:''}</div>`}).join('')}`:''}
  ${pdi.length?`<div class="sec"><h3>Meu PDI</h3></div>${pdi.map(x=>{const fe=(x.resposta&&x.resposta.feitas)||[];return `<div class="card" style="margin-bottom:10px"><p><span class="agtp" style="--c:#3B7DD8">PDI</span><br><b style="font-weight:600">${esc(x.dados.comp)}</b>${x.dados.prazo?` <span class="sm mut">· até ${esc(fd(x.dados.prazo))}</span>`:''}</p><p class="sm" style="margin-top:6px">${esc(x.dados.obj)}</p>${x.dados.result?`<p class="sm mut" style="margin-top:4px">Resultado esperado: ${esc(x.dados.result)}</p>`:''}
   ${(x.dados.acoes||[]).length?`<p class="sm" style="font-weight:600;margin-top:10px">Ações</p>${x.dados.acoes.map((a,i)=>{const feito=a.ok||fe.includes(a.t);return `<label class="row" style="min-height:0;padding:9px 10px;margin-top:6px;cursor:${a.ok?'default':'pointer'}"><input type="checkbox" ${feito?'checked':''} ${a.ok?'disabled':''} data-shfeita="${x.id}" data-t="${esc(a.t)}" style="width:20px;min-height:20px;flex:none"><span class="grow sm">${esc(a.t)}${a.prazo?` <span class="mut">· até ${esc(fd(a.prazo))}</span>`:''}${a.ok?' <span class="xs mut">(confirmada pelo gestor)</span>':fe.includes(a.t)?' <span class="xs mut">(aguardando confirmação)</span>':''}</span></label>`}).join('')}`:''}</div>`}).join('')}`:''}
  ${rec.length?`<div class="sec"><h3>Reconhecimentos</h3></div>${rec.map(x=>`<div class="card" style="margin-bottom:10px"><p><span class="agtp" style="--c:#22A894">Reconhecimento</span> <span class="sm mut">· ${esc(fd(x.dados.data))}</span></p><p class="sm" style="white-space:pre-line;margin-top:6px">${esc(x.dados.msg)}</p></div>`).join('')}`:''}`}).join('')}};
async function shResp(id,resp,ok){const {data,error}=await SB.rpc('responder_share',{p_id:id,p_resp:resp});if(error){toast(/email_nao_confirmado/.test(error.message||'')?'Confirme seu e-mail pelo link que enviamos para continuar.':'Não consegui enviar agora.');return false}
 const x=SH.minhas.find(y=>y.id===id);if(x)x.resposta=data;if(ok)toast(ok);render();return true}
A.shCiencia=d=>shResp(d.id,{ciencia:true},'Ciência registrada');
A.shComentar=d=>{const t=(val('shc_'+d.id)||'').trim();if(!t)return toast('Escreva o comentário.');shResp(d.id,{comentario:t},'Comentário enviado')};
A.shPauta=d=>{const t=(val('shp_'+d.id)||'').trim();if(!t)return toast('Escreva o assunto.');const x=SH.minhas.find(y=>y.id===d.id);const pa=[...((x&&x.resposta&&x.resposta.pauta)||[]),t];shPautaTxt[d.id]='';shResp(d.id,{pauta:pa},'Assunto sugerido')};
document.addEventListener('change',e=>{const c=e.target.closest&&e.target.closest('[data-shfeita]');if(!c)return;const x=SH.minhas.find(y=>y.id===c.dataset.shfeita);if(!x)return;let fe=[...((x.resposta&&x.resposta.feitas)||[])];if(c.checked){if(!fe.includes(c.dataset.t))fe.push(c.dataset.t)}else fe=fe.filter(t=>t!==c.dataset.t);shResp(x.id,{feitas:fe},c.checked?'Ação marcada como feita':'Marcação retirada')});
{const _mg=menuGroups;menuGroups=()=>{const G=_mg();if(!SH.minhas.length)return G;const c=G.find(g=>g[0]==='Conta');const it=['user','Meu espaço (liderado)','meuEspaco'];if(c)c[1].unshift(it);else G.push(['Conta',[it]]);return G}}
{const _r=render;render=function(...a){if(LIDMODO&&USER){document.body.classList.remove('modo-alvo');const v=V.meuEspaco();app.className='lidmodo';app.innerHTML=`<div class="lmwrap"><header class="lmhd"><span class="lmbrand"><span class="wm">${LOGO}</span>rumo<b>Feedback</b></span><button class="btn sm ghost" data-a="sair">Sair</button></header><main><h1 style="font-size:22px;margin-bottom:6px">Meu espaço</h1>${v.h}<div class="card" style="margin-top:20px"><p class="sm">Você também lidera pessoas ou faz devolutivas de seleção?</p><button class="btn sm line" style="margin-top:8px" data-a="lidModoSair">Configurar meu Prumo Feedback</button></div></main></div>`;return}return _r.apply(this,a)}}
A.lidModoSair=()=>{LIDMODO=false;if(S.demoHash){S=blank();S.owner=USER.id}render()};
