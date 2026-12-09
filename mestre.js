// Painel do mestre: abre os locais com a senha, mostra/esconde cada um e publica no GitHub.
(function(){
"use strict";
const C=Object.assign({},window.MAPA_CONFIG||{});
if(/\.github\.io$/.test(location.hostname)){C.owner=location.hostname.split(".")[0];const seg=location.pathname.split("/").filter(Boolean)[0];if(seg&&!/\.html$/.test(seg))C.repo=seg;}
const BRANCH=C.branch||"main";
const TK="mapa-apoc-token-"+C.owner+"-"+C.repo;
const $=id=>document.getElementById(id);
const esc=Mapa.esc;
let senha=null,dados=null,token=localStorage.getItem(TK)||"";
let pendRev=false,pendEnc=false;

function toast(m){const t=$("toast");t.textContent=m;t.style.display="block";clearTimeout(t._h);t._h=setTimeout(()=>t.style.display="none",2600);}
function pub(cls,txt){const p=$("pub");p.className=cls;p.textContent=txt;}

// ---------- leitura dos arquivos ----------
async function lerArquivo(nome){
  if(token){try{const r=await fetch(api(nome)+"?ref="+BRANCH,{headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github.raw"},cache:"no-store"});if(r.ok)return await r.text();}catch(e){}}
  const r=await fetch(nome+"?t="+Date.now(),{cache:"no-store"});if(!r.ok)throw new Error("não achei "+nome);return await r.text();}
function api(nome){return "https://api.github.com/repos/"+C.owner+"/"+C.repo+"/contents/"+nome;}

// ---------- login ----------
$("fLogin").addEventListener("submit",async e=>{e.preventDefault();const s=$("senha").value;if(!s)return;
  $("bEntrar").disabled=true;$("loginErr").textContent="abrindo…";
  try{const env=JSON.parse(await lerArquivo("locais-mestre.enc.json"));dados=await Cripto.decifrar(env,s);senha=s;}
  catch(err){$("loginErr").textContent=err&&err.name==="OperationError"?"Senha errada.":"Erro: "+(err.message||err);$("bEntrar").disabled=false;return;}
  // quem está revelado de verdade é o que está publicado em revelados.json
  try{const rv=JSON.parse(await lerArquivo("revelados.json"));const ids=new Set((rv.locais||[]).map(l=>l.id));for(const l of dados.locais)l.revelado=ids.has(l.id);}catch(e){}
  $("login").remove();$("painel").hidden=false;render();estadoPub();});

// esqueceu a senha: abre o backup em texto puro e passa a usar a senha digitada como nova
$("bBackup").onclick=()=>{const s=$("senha").value;if(s.length<6){$("loginErr").textContent="Primeiro digite a NOVA senha no campo acima (mínimo 6 caracteres), depois escolha o backup.";return;}$("fBackup").click();};
$("fBackup").onchange=()=>{const f=$("fBackup").files[0];if(!f)return;const r=new FileReader();r.onload=()=>{
  try{const j=JSON.parse(r.result);if(!j||!Array.isArray(j.locais))throw 0;dados=j;senha=$("senha").value;}catch(e){$("loginErr").textContent="Esse arquivo não é o backup dos locais.";return;}
  $("login").remove();$("painel").hidden=false;render();estadoPub();marcar("enc");marcar("rev");toast("Backup aberto com a senha nova. Publique (ou baixe os arquivos) para valer no site.");};r.readAsText(f);};

// ---------- lista e mapa ----------
function render(){
  Mapa.setLocais(dados.locais.map(l=>({id:l.id,n:l.n,e:l.e,x:l.x,y:l.y,d:l.d,c:l.c,cat:l.cat,oculto:!l.revelado})),
    '<div><span class="dot" style="background:#777;border-style:dashed"></span>🔒 Oculto para os jogadores</div>');
  const grupos=new Map();for(const l of dados.locais){const g=l.cat||"Outros";if(!grupos.has(g))grupos.set(g,[]);grupos.get(g).push(l);}
  let h="";for(const [g,ls] of grupos){const on=ls.filter(l=>l.revelado).length;h+="<h5>"+esc(g)+" · "+on+"/"+ls.length+"</h5>";
    for(const l of ls)h+='<div class="item'+(l.revelado?"":" off")+'"><label class="sw2" title="Mostrar para os jogadores"><input type="checkbox" data-id="'+esc(l.id)+'"'+(l.revelado?" checked":"")+'><span></span></label><span>'+esc(l.e||"•")+'</span><span class="nm" data-id="'+esc(l.id)+'">'+esc(l.n)+"</span></div>";}
  $("lista").innerHTML=h;
  $("bBase").textContent=dados.locais.some(l=>l.id==="base-jogadores")?"🏕️ Mover base dos jogadores":"🏕️ Colocar base dos jogadores";}
$("lista").addEventListener("change",e=>{const cb=e.target.closest("input[data-id]");if(!cb)return;const l=dados.locais.find(x=>x.id===cb.dataset.id);
  l.revelado=cb.checked;render();toast(l.n+(l.revelado?" agora aparece para os jogadores":" foi escondido dos jogadores"));marcar("rev");});
$("lista").addEventListener("click",e=>{const n=e.target.closest(".nm");if(!n)return;Mapa.focar(n.dataset.id);abrirEditor(n.dataset.id);});
Mapa.aoClicarLocal(L=>abrirEditor(L.id));

// ---------- editor ----------
let editId=null,colocar=null;
function abrirEditor(id){const l=dados.locais.find(x=>x.id===id);if(!l)return;editId=id;$("config").hidden=true;const ed=$("editor");ed.hidden=false;
  ed.innerHTML='<b>'+esc(l.n)+'</b> '+(l.revelado?'<span style="color:#8fe0a0">· visível</span>':'<span style="color:#ffb3c4">· oculto</span>')+
  '<label>Nome</label><input id="eN" maxlength="80" value="'+esc(l.n)+'">'+
  '<div class="r2"><div><label>Ícone (emoji)</label><input id="eE" maxlength="8" value="'+esc(l.e||"")+'"></div><div><label>Cor</label><input id="eC" type="color" value="'+esc(l.c||"#8a8296")+'" style="height:32px;padding:2px"></div></div>'+
  '<label>Categoria (aparece na legenda)</label><input id="eK" maxlength="40" value="'+esc(l.cat||"")+'">'+
  '<label>Descrição (os jogadores veem quando estiver visível)</label><textarea id="eD" maxlength="600">'+esc(l.d||"")+'</textarea>'+
  '<div class="r2" style="margin-top:8px"><button class="btn pri" id="eOk">Salvar</button><button class="btn" id="eMov">Mover no mapa</button></div>'+
  '<div class="r2" style="margin-top:6px"><button class="btn" id="eFechar">Fechar</button>'+(l.novo?'<button class="btn danger" id="eDel">Apagar</button>':"")+'</div>';
  $("eOk").onclick=()=>{l.n=$("eN").value.trim()||l.n;l.e=$("eE").value.trim();l.c=$("eC").value;l.cat=$("eK").value.trim();l.d=$("eD").value.trim();render();ed.hidden=true;toast("Salvo.");marcar("enc");if(l.revelado)marcar("rev");};
  $("eMov").onclick=()=>{colocar={tipo:"mover",l};document.body.classList.add("colocando");toast("Clique no mapa onde o local deve ficar.");};
  $("eFechar").onclick=()=>{ed.hidden=true;};
  if($("eDel"))$("eDel").onclick=()=>{dados.locais=dados.locais.filter(x=>x!==l);ed.hidden=true;render();marcar("enc");if(l.revelado)marcar("rev");};}
$("bBase").onclick=()=>{colocar={tipo:"base"};document.body.classList.add("colocando");toast("Clique no mapa onde fica a base dos jogadores.");};
$("bNovo").onclick=()=>{colocar={tipo:"novo"};document.body.classList.add("colocando");toast("Clique no mapa onde fica o novo local.");};
Mapa.aoClicarMapa((x,y)=>{if(!colocar)return;const c=colocar;colocar=null;document.body.classList.remove("colocando");
  if(c.tipo==="mover"){c.l.x=x;c.l.y=y;render();marcar("enc");if(c.l.revelado)marcar("rev");toast("Local movido.");return;}
  if(c.tipo==="base"){let b=dados.locais.find(l=>l.id==="base-jogadores");
    if(b){b.x=x;b.y=y;}else{b={id:"base-jogadores",n:"Base dos jogadores",e:"🏕️",c:"#3fbf6a",cat:"Base dos jogadores",d:"",x,y,revelado:true,novo:true};dados.locais.push(b);}
    render();marcar("enc");if(b.revelado)marcar("rev");abrirEditor(b.id);toast("Base marcada. Já está visível para os jogadores (desligue na lista se quiser esconder).");return;}
  if(c.tipo==="novo"){const l={id:"n"+Date.now().toString(36),n:"Novo local",e:"📍",c:"#8a8296",cat:"Outros",d:"",x,y,revelado:false,novo:true};dados.locais.push(l);render();marcar("enc");abrirEditor(l.id);}});

// ---------- arquivos gerados ----------
function textoRevelados(){return JSON.stringify({atualizado:new Date().toISOString(),locais:dados.locais.filter(l=>l.revelado).map(l=>({id:l.id,n:l.n,e:l.e,x:l.x,y:l.y,d:l.d,c:l.c,cat:l.cat}))},null,1);}
async function textoEnc(s){dados.atualizado=new Date().toISOString();return JSON.stringify(await Cripto.cifrar(dados,s||senha),null,1);}
function baixar(nome,txt){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"application/json"}));a.download=nome;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},800);}

// ---------- publicar no GitHub ----------
let timer=null,fila=Promise.resolve();
function marcar(o){if(o==="rev")pendRev=true;if(o==="enc")pendEnc=true;
  if(!token){pub("err","⚠️ Sem token: mudanças NÃO publicadas. Use ⚙️ Configurar → Baixar arquivos, ou cole um token.");return;}
  pub("wait","⏳ publicando…");clearTimeout(timer);timer=setTimeout(()=>{fila=fila.then(publicar);},1200);}
async function putFile(nome,texto,msg){
  for(let t=0;t<4;t++){
    let sha;const g=await fetch(api(nome)+"?ref="+BRANCH,{headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json"},cache:"no-store"});
    if(g.ok)sha=(await g.json()).sha;else if(g.status!==404)throw new Error(erroGH(g.status));
    const p=await fetch(api(nome),{method:"PUT",headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","Content-Type":"application/json"},
      body:JSON.stringify({message:msg,content:Cripto.utf8b64(texto),sha,branch:BRANCH})});
    if(p.ok)return;
    if(p.status===409||p.status===422){await new Promise(r=>setTimeout(r,700));continue;}
    throw new Error(erroGH(p.status));}
  throw new Error("conflito ao salvar, tente de novo");}
function erroGH(s){return s===401?"token inválido ou expirado (crie outro em ⚙️ Configurar)":s===403||s===404?"o token não tem permissão de escrita neste repositório":"erro "+s+" do GitHub";}
async function publicar(){const fazerEnc=pendEnc,fazerRev=pendRev;pendEnc=pendRev=false;if(!fazerEnc&&!fazerRev)return;
  try{if(fazerEnc)await putFile("locais-mestre.enc.json",await textoEnc(),"Mestre: locais atualizados");
    if(fazerRev)await putFile("revelados.json",textoRevelados(),"Mestre: locais revelados atualizados");
    const h=new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});
    pub("ok","✅ Publicado às "+h+". Os jogadores veem em até ~1–2 min.");}
  catch(e){if(fazerEnc)pendEnc=true;if(fazerRev)pendRev=true;pub("err","❌ Não publicou: "+e.message+". Clique para tentar de novo.");}}
$("pub").addEventListener("click",()=>{if(token&&(pendEnc||pendRev)){pub("wait","⏳ publicando…");fila=fila.then(publicar);}});
function estadoPub(){if(!token)pub("err","⚠️ Sem token do GitHub. Você ainda pode baixar os arquivos e subir pelo site do GitHub (⚙️ Configurar).");
  else pub("ok","🔗 Conectado ao GitHub ("+C.owner+"/"+C.repo+"). Mudanças são publicadas sozinhas.");}

// ---------- configurações ----------
$("bConfig").onclick=()=>{const c=$("config");if(!c.hidden){c.hidden=true;return;}$("editor").hidden=true;c.hidden=false;
  c.innerHTML='<b>Token do GitHub</b><p>Cole aqui o token (fica salvo só neste navegador). Veja o README para criar.</p>'+
  '<input id="cTok" type="password" placeholder="github_pat_..." value="'+esc(token)+'">'+
  '<div class="r2" style="margin-top:6px"><button class="btn pri" id="cSalvar">Salvar e testar</button><button class="btn" id="cApagar">Apagar token</button></div>'+
  '<b style="display:block;margin-top:12px">Sem token (manual)</b><p>Baixe e suba os arquivos pelo site do GitHub (botão "Add file → Upload files").</p>'+
  '<div class="r2"><button class="btn" id="cRev">Baixar revelados.json</button><button class="btn" id="cEnc">Baixar locais-mestre.enc.json</button></div>'+
  '<b style="display:block;margin-top:12px">Senha</b><label>Nova senha</label><input id="cS1" type="password"><label>Repita a nova senha</label><input id="cS2" type="password">'+
  '<div class="r2" style="margin-top:6px"><button class="btn" id="cSenha">Trocar senha</button></div>'+
  '<b style="display:block;margin-top:12px">Cópia de segurança</b><p>Arquivo em texto puro, com todos os segredos. Guarde só no seu computador, nunca suba para o GitHub.</p>'+
  '<button class="btn" id="cBkp">Baixar backup (texto puro)</button>';
  $("cSalvar").onclick=async()=>{const t=$("cTok").value.trim();if(!t)return;
    try{const r=await fetch("https://api.github.com/repos/"+C.owner+"/"+C.repo,{headers:{Authorization:"Bearer "+t,Accept:"application/vnd.github+json"},cache:"no-store"});
      if(!r.ok)throw new Error(erroGH(r.status));const j=await r.json();if(j.permissions&&!j.permissions.push)throw new Error("o token só pode ler, precisa de Contents: Read and write");
      token=t;localStorage.setItem(TK,t);estadoPub();toast("Token funcionando.");if(pendEnc||pendRev){pub("wait","⏳ publicando…");fila=fila.then(publicar);}}
    catch(e){toast("Token não funcionou: "+e.message);}};
  $("cApagar").onclick=()=>{token="";localStorage.removeItem(TK);$("cTok").value="";estadoPub();toast("Token apagado deste navegador.");};
  $("cRev").onclick=()=>{baixar("revelados.json",textoRevelados());pendRev=false;};
  $("cEnc").onclick=async()=>{baixar("locais-mestre.enc.json",await textoEnc());pendEnc=false;};
  $("cSenha").onclick=async()=>{const a=$("cS1").value,b=$("cS2").value;if(a.length<6)return toast("Use pelo menos 6 caracteres.");if(a!==b)return toast("As senhas não batem.");
    senha=a;$("cS1").value=$("cS2").value="";if(token){marcar("enc");toast("Senha trocada. Publicando o arquivo novo…");}else{baixar("locais-mestre.enc.json",await textoEnc());toast("Senha trocada. Suba o arquivo baixado no GitHub.");}};
  $("cBkp").onclick=()=>baixar("locais-mestre.json",JSON.stringify(dados,null,1));};
addEventListener("beforeunload",e=>{if(pendEnc||pendRev){e.preventDefault();e.returnValue="";}});
})();
