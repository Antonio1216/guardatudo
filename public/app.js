// Descarte — interface (conversa com o servidor local em server.js)
{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const PRI=[{n:'Aguardando',c:'var(--p2)'},{n:'Recolhido',c:'var(--ok)'}];
const pi=x=>x&&x.status==='recolhido'?1:0;
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fmtD=s=>{if(!s)return'';const[y,m,d]=s.split('-');return d+'/'+m+'/'+y};
let items=[],st='all',lst='',sst='',sel=null;
const pats=x=>(x.patrimonio||[]).filter(Boolean);
const etqs=x=>((x.etiquetas&&x.etiquetas.length)?x.etiquetas:[x.etiqueta]).filter(Boolean).slice(0,3);

function toast(t){const e=$('#toast');e.textContent=t;e.classList.remove('hide');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.add('hide'),3200)}
function ask(t,p){return new Promise(r=>{$('#cfT').textContent=t;$('#cfP').textContent=p||'';$('#cfOv').classList.remove('hide');$('#cfY').onclick=()=>{$('#cfOv').classList.add('hide');r(true)};$('#cfN').onclick=()=>{$('#cfOv').classList.add('hide');r(false)}})}

/* ---------- API do servidor local ---------- */
async function api(url,opt){const r=await fetch(url,opt);if(!r.ok)throw new Error((await r.json().catch(()=>({}))).erro||r.status);return r.json()}
/* No APK (Android) tudo fica dentro do app; no Termux, no servidor local */
const NATIVE=!!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform());
const FS=NATIVE?Capacitor.Plugins.Filesystem:null,SH=NATIVE?Capacitor.Plugins.Share:null;
let fsBase='',mem={},memT=null;
const b64=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(String(f.result).split(',')[1]);f.readAsDataURL(b)});
async function storeInit(){if(!NATIVE)return;try{await FS.mkdir({path:'fotos',directory:'DATA',recursive:true})}catch(e){}
 fsBase=(await FS.getUri({path:'fotos',directory:'DATA'})).uri;
 try{mem=JSON.parse((await FS.readFile({path:'itens.json',directory:'DATA',encoding:'utf8'})).data)||{}}catch(e){mem={}}}
async function memWrite(){await FS.writeFile({path:'itens.tmp',directory:'DATA',encoding:'utf8',data:JSON.stringify(mem)});try{await FS.deleteFile({path:'itens.json',directory:'DATA'})}catch(e){}await FS.rename({from:'itens.tmp',to:'itens.json',directory:'DATA'})}
const allF=x=>[...(x.photos||[]),...etqs(x)].filter(Boolean);
async function loadItems(){return NATIVE?Object.values(mem):api('/api/itens')}
async function saveItem(it){if(!NATIVE)return api('/api/itens/'+it.id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(it)});
 const a=mem[it.id];if(a)for(const f of allF(a))if(!allF(it).includes(f))delFoto(f);mem[it.id]=JSON.parse(JSON.stringify(it));await memWrite();return it}
async function delItem(id){if(!NATIVE)return api('/api/itens/'+id,{method:'DELETE'});const a=mem[id];if(a){allF(a).forEach(delFoto);delete mem[id];await memWrite()}}
async function putFoto(id,blob,t){const n=id+(t?'_t':'')+'.jpg';if(!NATIVE)return api('/api/fotos/'+id+(t?'?t=1':''),{method:'PUT',body:blob});
 await FS.writeFile({path:'fotos/'+n,directory:'DATA',data:await b64(blob),recursive:true})}
function delFoto(id){if(!NATIVE)return api('/api/fotos/'+id,{method:'DELETE'}).catch(()=>{});for(const n of[id+'.jpg',id+'_t.jpg'])FS.deleteFile({path:'fotos/'+n,directory:'DATA'}).catch(()=>{})}
const fotoUrl=(id,t)=>NATIVE?Capacitor.convertFileSrc(fsBase+'/'+id+(t?'_t':'')+'.jpg'):'/fotos/'+id+(t?'_t':'')+'.jpg';

/* ---------- fotos (comprime no aparelho, mantendo alta qualidade) ---------- */
function loadImg(src){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('img'));i.src=src})}
async function resize(blob,max,q){const u=URL.createObjectURL(blob);try{const i=await loadImg(u);let w=i.naturalWidth,h=i.naturalHeight;const k=Math.min(1,max/Math.max(w,h));w=Math.round(w*k);h=Math.round(h*k);const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(i,0,0,w,h);return await new Promise(r=>c.toBlob(r,'image/jpeg',q))}finally{URL.revokeObjectURL(u)}}
async function savePhoto(file){const full=await resize(file,2560,.92),th=await resize(full,360,.8),id=uid();
 await putFoto(id,full);await putFoto(id,th,1);return id}
const blob2url=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});

/* ---------- lista ---------- */
function filtered(){const q=$('#q').value.trim().toLowerCase(),t=today();let a=items.filter(x=>{if(st==='pend'&&x.done)return false;if(st==='done'&&!x.done)return false;if(st==='late'&&(x.done||!x.due||x.due>=t))return false;if(st==='photo'&&!x.photos.length)return false;if(st==='ag'&&pi(x))return false;if(st==='rec'&&!pi(x))return false;if(lst&&x.list!==lst)return false;if(sst&&(x.setor||'')!==sst)return false;if(q&&!(x.title+' '+x.notes+' '+x.list+' '+x.tags.join(' ')+' '+pats(x).join(' ')+' '+(x.serie||'')+' '+(x.tipo||'')+' '+(x.marca||'')+' '+(x.modelo||'')+' '+(x.setor||'')).toLowerCase().includes(q))return false;return true});
 const s=$('#sort').value;a.sort((x,y)=>x.done-y.done||(s==='due'?(x.due||'9999').localeCompare(y.due||'9999'):s==='pri'?pi(x)-pi(y):s==='az'?x.title.localeCompare(y.title,'pt'):y.updated-x.updated));return a}
function renderChips(){const t=today(),c={all:items.length,pend:items.filter(x=>!x.done).length,late:items.filter(x=>!x.done&&x.due&&x.due<t).length,done:items.filter(x=>x.done).length,photo:items.filter(x=>x.photos.length).length,ag:items.filter(x=>!pi(x)).length,rec:items.filter(x=>pi(x)).length};
 $('#nPend').textContent=c.ag;
 $('#stChips').innerHTML=[['all','Todos'],['ag','Aguardando'],['rec','Recolhidos'],['pend','Pendentes'],['late','Atrasados'],['done','Concluídos'],['photo','Com fotos']].map(([k,n])=>`<button class="chip" data-st="${k}" aria-pressed="${st===k}">${n} · ${c[k]}</button>`).join('');
 const L=[...new Set(items.map(x=>x.list).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt'));if(lst&&!L.includes(lst))lst='';
 $('#listChips').innerHTML=L.length?[`<button class="chip" data-l="" aria-pressed="${!lst}">Todas as listas</button>`,...L.map(l=>{const a=items.filter(x=>x.list===l),ok=a.length&&a.every(x=>pi(x));return `<button class="chip" data-l="${esc(l)}" aria-pressed="${lst===l}">${ok?'✔ ':''}${esc(l)}</button>`})].join(''):'';
 $('#dlLists').innerHTML=L.map(l=>`<option value="${esc(l)}">`).join('');
 const uniq=k=>[...new Set(items.map(x=>x[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt'));
 const S=uniq('setor');if(sst&&!S.includes(sst))sst='';
 $('#setChips').innerHTML=S.length?[`<button class="chip" data-s="" aria-pressed="${!sst}">Todos os setores</button>`,...S.map(l=>`<button class="chip" data-s="${esc(l)}" aria-pressed="${sst===l}">🏢 ${esc(l)}</button>`)].join(''):'';
 $('#dlSetores').innerHTML=S.map(l=>`<option value="${esc(l)}">`).join('');
 $('#dlMarcas').innerHTML=uniq('marca').map(l=>`<option value="${esc(l)}">`).join('');
 $('#dlTipos').innerHTML=uniq('tipo').map(l=>`<option value="${esc(l)}">`).join('')}
function renderHead(){const h=$('#listHead');if(!lst){h.innerHTML='';return}const a=items.filter(x=>x.list===lst),r=a.filter(x=>pi(x)).length,all=a.length&&r===a.length,none=r===0;
 h.innerHTML=`<div class="lh ${all?'ok':''}"><div><div class="t1">📁 ${esc(lst)}</div><div class="t2">${a.length} equipamento${a.length===1?'':'s'} · ${r} recolhido${r===1?'':'s'}${all?' · lista recolhida ✔':none?' · aguardando recolhimento':''}</div></div>
 <div class="bar3"><i style="width:${a.length?Math.round(r/a.length*100):0}%"></i></div>
 <div class="seg"><button type="button" class="r" data-ls="recolhido" aria-pressed="${!!all}">✔ Recolhida</button><button type="button" class="a" data-ls="aguardando" aria-pressed="${none}">Aguardando</button></div></div>`}
function render(){renderChips();renderHead();const a=filtered(),t=today();
 if(!items.length){$('#list').innerHTML='<div class="empty"><b>Nenhum item ainda</b>Toque em “+ Novo item” para criar o primeiro. Você pode anexar até 4 fotos em cada um.</div>';return}
 if(!a.length){$('#list').innerHTML='<div class="empty"><b>Nada encontrado</b>Mude o filtro ou a pesquisa.</div>';return}
 $('#list').innerHTML=a.map(x=>`<div class="it ${x.done?'done':''} ${sel&&sel.has(x.id)?'sel':''}" data-id="${esc(x.id)}">
<button class="ck" role="checkbox" aria-checked="${sel?sel.has(x.id):x.done}" aria-label="Concluir" style="--pc:${PRI[pi(x)].c}" data-ck></button>
<div><button class="t" data-op>${esc(x.title)}</button> <span class="stb ${pi(x)?'ok':''}">${PRI[pi(x)].n}</span>
${(pats(x).length||x.serie||x.tipo||x.modelo||x.setor)?`<div class="idl">${pats(x).map(n=>`<b>Pat. ${esc(n)}</b>`).join('')}${x.serie?`<span>S/N ${esc(x.serie)}</span>`:''}${(x.tipo||x.marca||x.modelo)?`<span>${esc([x.tipo,x.marca,x.modelo].filter(Boolean).join(' · '))}</span>`:''}${x.setor?`<span>🏢 ${esc(x.setor)}</span>`:''}</div>`:''}${etqs(x).length?`<div class="etqs">${etqs(x).map(e=>`<img class="etq" alt="Patrimônio" loading="lazy" src="${fotoUrl(esc(e),1)}" data-op>`).join('')}</div>`:''}
<div class="meta">${x.list?`<span>📁 ${esc(x.list)}</span>`:''}${x.due?`<span class="${!x.done&&x.due<t?'late':''}">📅 ${fmtD(x.due)}</span>`:''}${x.photos.length?`<span>📷 ${x.photos.length}</span>`:''}${x.tags.map(g=>`<span class="tag">#${esc(g)}</span>`).join('')}</div>
${x.notes?`<div class="meta" style="margin-top:4px">${esc(x.notes.slice(0,140))}</div>`:''}</div>
<div class="th" data-op>${x.photos.slice(0,3).map(p=>`<img alt="" loading="lazy" src="${fotoUrl(esc(p),1)}">`).join('')}</div></div>`).join('')}

/* ---------- editor ---------- */
let cur=null,draft=[],etq=[],loMode=false,loEditIdx=-1;
function openEd(it,lo){loMode=!!lo;$('#saveBtn').textContent=loMode?(loEditIdx>=0?'Atualizar na lista':'Adicionar à lista'):'Salvar';$('#nextBtn').classList.toggle('hide',!loMode||loEditIdx>=0);cur=it||null;draft=it?[...it.photos]:[];etq=it?etqs(it):[];renderEtq();$('#edH').textContent=it?'Editar item':'Novo item';$('#fTitle').value=it?.title||'';$('#fNotes').value=it?.notes||'';$('#fList').value=it?.list||lst||'';$('#fDue').value=it?.due||'';$('#fTags').value=(it?.tags||[]).join(', ');$('#fSerie').value=it?.serie||'';$('#fTipo').value=it?.tipo||'';$('#fMarca').value=it?.marca||'';$('#fModelo').value=it?.modelo||'';$('#fSetor').value=it?.setor||(sst||'');setPri(pi(it));$('#delBtn').classList.toggle('hide',!it||loMode);renderSlots();$('#edOv').classList.remove('hide');setTimeout(()=>$('#fTitle').focus(),50)}
function setPri(p){$('#fPri').dataset.v=p;$('#fPri').innerHTML=PRI.map((x,i)=>`<button type="button" data-p="${i}" aria-pressed="${i==p}" style="border-color:${x.c};${i==p?'background:'+x.c:''}">${x.n}</button>`).join('')}
function renderSlots(){$('#slots').innerHTML=[0,1,2,3].map(i=>draft[i]?`<div class="slot"><img alt="Foto ${i+1}" src="${fotoUrl(esc(draft[i]),1)}" data-full="${esc(draft[i])}"><button type="button" class="x" data-rm="${i}" aria-label="Remover foto">✕</button></div>`:`<div class="slot">Foto ${i+1}</div>`).join('');
 $('#camBtn').disabled=$('#galBtn').disabled=draft.length>=4}
async function addFiles(fs){const free=4-draft.length;const list=[...fs].slice(0,free);if(fs.length>free)toast('Máximo de 4 fotos por item');
 for(const f of list){toast('Salvando foto…');try{draft.push(await savePhoto(f));renderSlots()}catch(e){toast('Não foi possível salvar uma das fotos')}}}
async function saveEd(e,next){e&&e.preventDefault&&e.preventDefault();const title=$('#fTitle').value.trim();if(!title)return;const now=Date.now();
 const it=cur?{...cur}:{id:uid(),created:now,done:false};
 Object.assign(it,{title,notes:$('#fNotes').value.trim(),list:$('#fList').value.trim(),due:$('#fDue').value,status:+$('#fPri').dataset.v?'recolhido':'aguardando',tags:$('#fTags').value.split(',').map(s=>s.trim()).filter(Boolean),photos:[...draft],updated:now,patrimonio:it.patrimonio||[],serie:$('#fSerie').value.trim(),tipo:$('#fTipo').value.trim(),marca:$('#fMarca').value.trim(),modelo:$('#fModelo').value.trim(),setor:$('#fSetor').value.trim(),etiqueta:etq[0]||'',etiquetas:[...etq]});
 if(loMode){it.list=$('#loName').value.trim();if(cur&&cur._ex)it._ex=true;if(loEditIdx>=0)LO.items[loEditIdx]=it;else LO.items.push(it);loSave();
  if(next){const keep={tipo:it.tipo,marca:it.marca,setor:it.setor,title:it.title,modelo:it.modelo};hideEd();openEd(null,true);$('#fTitle').value=keep.title;$('#fTipo').value=keep.tipo;$('#fMarca').value=keep.marca;$('#fSetor').value=keep.setor;$('#fModelo').value=keep.modelo;setTimeout(()=>$('#fSerie').focus(),60);toast('Adicionado ✓ ('+LO.items.length+' na lista)');return}
  hideEd();loEditIdx=-1;loRender();$('#loOv').classList.remove('hide');toast('Na lista: '+LO.items.length);return}
 try{await saveItem(it)}catch(err){return toast('Erro ao salvar: o servidor está rodando no Termux?')}
 const i=items.findIndex(x=>x.id===it.id);if(i<0)items.push(it);else items[i]=it;
 hideEd();render();toast('Salvo no celular');setTimeout(checkBackup,1500)}
function hideEd(){$('#edOv').classList.add('hide');cur=null;draft=[];loMode=false}
function cancelEd(){const wasLo=loMode;if(wasLo){setTimeout(()=>{loEditIdx=-1;loRender();$('#loOv').classList.remove('hide')},0)}for(const p of draft)if(!(cur?.photos||[]).includes(p))delFoto(p);for(const e of etq)if(!(cur?etqs(cur):[]).includes(e))delFoto(e);hideEd()}

/* ---------- backup no Google Drive (feito pelo servidor com rclone) ---------- */
function showBackup(b){const quando=b.ultimo?new Date(b.ultimo).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
 let cls='',t='Salvo no celular · ';
 if(!b.ativo)t+='backup do Google desligado (configure o rclone)';
 else if(b.rodando){cls='busy';t+='enviando para o Google Drive…'}
 else if(b.ok===false){cls='err';t+='backup falhou — '+b.msg}
 else if(b.ultimo){cls='on';t+='Google Drive ✓ '+quando}
 else{cls='busy';t+=b.msg}
 $('#sync').className=cls;$('#syncTxt').textContent=t;$('#mnSync').textContent=b.ativo?'O backup também roda sozinho 1 min após cada alteração':'Instale o rclone no Termux para ativar (veja o LEIAME)'}
async function checkBackup(){if(NATIVE){$('#sync').className='on';$('#syncTxt').textContent='Salvo no celular · backup: ⋯ Exportar → Backup completo';$('#mnSync').textContent='Gera o backup com fotos e abre o compartilhar (escolha o Google Drive)';return}try{showBackup(await api('/api/backup'))}catch(e){$('#sync').className='err';$('#syncTxt').textContent='Sem conexão com o servidor local — abra o Termux e rode: node server.js'}}
async function backupNow(){if(NATIVE){$('#mnOv').classList.add('hide');return exportAs('json',true)}toast('Enviando para o Google Drive…');$('#sync').className='busy';try{const b=await api('/api/backup',{method:'POST'});showBackup(b);toast(!b.ativo?'rclone não está instalado':b.ok?'Backup concluído ✓':'Backup falhou')}catch(e){toast('Sem conexão com o servidor')}}

/* ---------- exportação ---------- */
function loadLib(src,g){return window[g]?Promise.resolve(window[g]):new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=()=>ok(window[g]);s.onerror=()=>no(new Error('sem internet'));document.head.appendChild(s)})}
const rows=a=>a.map(x=>({'Patrimônio 1':pats(x)[0]||'','Patrimônio 2':pats(x)[1]||'','Patrimônio 3':pats(x)[2]||'','Nº de série':x.serie||'',Tipo:x.tipo||'',Marca:x.marca||'','Modelo/nome':x.modelo||'',Setor:x.setor||'','Fotos dos patrimônios':etqs(x).length,Título:x.title,Descrição:x.notes,Lista:x.list,Status:PRI[pi(x)].n,Data:fmtD(x.due),Etiquetas:x.tags.join(', '),Concluído:x.done?'Sim':'Não',Fotos:x.photos.length,Criado:new Date(x.created).toLocaleString('pt-BR'),Atualizado:new Date(x.updated).toLocaleString('pt-BR')}));
const stamp=()=>today()+'_'+new Date().toTimeString().slice(0,5).replace(':','h');
async function save(name,data){if(NATIVE){const b=data instanceof Blob?data:new Blob([data]);toast('Preparando arquivo…');try{const r=await FS.writeFile({path:name,directory:'CACHE',data:await b64(b)});await SH.share({title:name,files:[r.uri],dialogTitle:'Salvar ou enviar '+name})}catch(e){if(!/cancel/i.test(e.message||''))toast('Não foi possível compartilhar: '+(e.message||e))}return}const b=data instanceof Blob?data:new Blob([data]);const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);toast('Arquivo salvo em Downloads: '+name)}
const getBlob=async id=>(await fetch(fotoUrl(id))).blob();
async function exportAs(kind,all){const a=all?[...items]:filtered();if(!a.length){toast('Nenhum item para exportar');return}
 if(kind==='csv'){const r=rows(a),h=Object.keys(r[0]);const c=v=>'"'+String(v).replace(/"/g,'""')+'"';save('descarte_'+stamp()+'.csv','﻿'+[h.map(c).join(';'),...r.map(o=>h.map(k=>c(o[k])).join(';'))].join('\r\n'))}
 if(kind==='xlsx'){toast('Gerando planilha…');const X=await loadLib('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js','XLSX');const ws=X.utils.json_to_sheet(rows(a));ws['!cols']=[14,14,14,20,16,14,24,16,12,30,40,16,12,12,24,11,7,18,18].map(w=>({wch:w}));const wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,'Itens');save('descarte_'+stamp()+'.xlsx',new Blob([X.write(wb,{type:'array',bookType:'xlsx'})]))}
 if(kind==='json'){toast('Montando backup com fotos…');const out={app:'Descarte',versao:1,exportado:new Date().toISOString(),itens:[]};for(const x of a){const fotos=[];for(const p of x.photos){try{fotos.push({id:p,dados:await blob2url(await getBlob(p))})}catch(e){}}const etqLista=[];for(const eI of etqs(x)){try{etqLista.push(await blob2url(await getBlob(eI)))}catch(e){}}out.itens.push({...x,fotos,etqDados:etqLista[0]||'',etqLista})}save('descarte_backup_'+stamp()+'.json',new Blob([JSON.stringify(out)]))}
 if(kind==='pdf'){toast('Gerando PDF com fotos…');const J=(await loadLib('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js','jspdf')).jsPDF;const d=new J({unit:'mm',format:'a4'});const W=210,M=14;let y=M;
  d.setFont('helvetica','bold');d.setFontSize(20);d.text('Descarte',M,y+6);d.setFont('helvetica','normal');d.setFontSize(10);d.setTextColor(90);d.text(a.length+' itens · gerado em '+new Date().toLocaleString('pt-BR'),M,y+12);y+=22;
  for(const x of a){const notes=x.notes?d.splitTextToSize(x.notes,W-2*M):[];if(y+30>285){d.addPage();y=M}
   d.setDrawColor(220);d.line(M,y,W-M,y);y+=7;d.setTextColor(16);d.setFont('helvetica','bold');d.setFontSize(13);
   const tl=d.splitTextToSize((x.done?'[x] ':'[  ] ')+x.title,W-2*M);d.text(tl,M,y);y+=6*tl.length;
   d.setFont('helvetica','normal');d.setFontSize(9.5);d.setTextColor(90);const idt=[pats(x).length&&'Patrimônio: '+pats(x).join(' / '),x.serie&&'Nº série: '+x.serie,x.tipo&&'Tipo: '+x.tipo,x.marca&&'Marca: '+x.marca,x.modelo&&'Modelo: '+x.modelo,x.setor&&'Setor: '+x.setor].filter(Boolean);if(idt.length){d.setFont('helvetica','bold');d.setFontSize(10);d.setTextColor(30);const il=d.splitTextToSize(idt.join('   ·   '),W-2*M);d.text(il,M,y);y+=5*il.length;d.setFont('helvetica','normal');d.setFontSize(9.5);d.setTextColor(90)}
   for(const eI of etqs(x)){try{const src=await blob2url(await getBlob(eI)),im=await loadImg(src),ew=70,eh=ew*im.naturalHeight/im.naturalWidth;if(y+eh>287){d.addPage();y=M}d.addImage(src,'JPEG',M,y,ew,eh,undefined,'SLOW');d.setDrawColor(200);d.rect(M,y,ew,eh);y+=eh+4}catch(e){}}
   const meta=d.splitTextToSize([x.list&&'Lista: '+x.list,'Status: '+PRI[pi(x)].n,x.due&&'Data: '+fmtD(x.due),x.tags.length&&'Etiquetas: '+x.tags.join(', ')].filter(Boolean).join('   ·   '),W-2*M);d.text(meta,M,y);y+=5*meta.length;
   d.setTextColor(30);d.setFontSize(10.5);for(const l of notes){if(y>285){d.addPage();y=M}d.text(l,M,y);y+=5}
   if(x.photos.length){const s=(W-2*M-9)/4;if(y+s>287){d.addPage();y=M}let px=M;
    for(const p of x.photos){try{const src=await blob2url(await getBlob(p)),im=await loadImg(src),r=im.naturalWidth/im.naturalHeight;let w=s,h=s;if(r>1)h=s/r;else w=s*r;d.addImage(src,'JPEG',px+(s-w)/2,y+(s-h)/2,w,h,undefined,'MEDIUM')}catch(e){}px+=s+3}y+=s+4}
   y+=3}
  save('descarte_'+stamp()+'.pdf',d.output('blob'))}}
async function importJSON(f){try{const o=JSON.parse(await f.text());if(!o.itens)throw 0;let n=0;toast('Importando…');
 for(const r of o.itens){const ph=[];for(const p of(r.fotos||[]).slice(0,4)){try{ph.push(await savePhoto(await (await fetch(p.dados)).blob()))}catch(e){}}
  const etL=[];for(const dd of((r.etqLista&&r.etqLista.length)?r.etqLista:[r.etqDados]).filter(Boolean).slice(0,3)){try{const b=await (await fetch(dd)).blob();const eI=uid();await putFoto(eI,b);await putFoto(eI,await resize(b,600,.85),1);etL.push(eI)}catch(e){}}
  const it={id:r.id&&/^[a-z0-9_-]{4,40}$/i.test(r.id)?r.id:uid(),title:r.title||'Sem título',notes:r.notes||'',list:r.list||'',due:r.due||'',status:r.status==='recolhido'?'recolhido':'aguardando',tags:r.tags||[],patrimonio:(r.patrimonio||[]).slice(0,3),serie:r.serie||'',tipo:r.tipo||'',marca:r.marca||'',modelo:r.modelo||'',setor:r.setor||'',etiqueta:etL[0]||'',etiquetas:etL,done:!!r.done,created:r.created||Date.now(),updated:Date.now(),photos:ph};
  await saveItem(it);items=items.filter(x=>x.id!==it.id);items.push(it);n++}
 render();toast(n+' itens importados')}catch(e){toast('Arquivo inválido — use um JSON exportado pelo Descarte')}}

/* ---------- foto da etiqueta (recorte no formato da etiqueta) ---------- */
function renderEtq(){const b=$('#etqBox');b.classList.toggle('has',etq.length>0);b.innerHTML=etq.length?etq.map((f,i)=>`<div class="et"><img alt="Patrimônio ${i+1}" src="${fotoUrl(esc(f),1)}" data-full="${esc(f)}"><button type="button" class="x" data-rmetq="${i}" aria-label="Remover foto ${i+1}">✕</button></div>`).join(''):'Nenhuma foto de patrimônio';
 const full=etq.length>=3;$('#etqCam').textContent=full?'📷 Limite de 3 fotos':'📷 Fotografar patrimônio';$('#etqGal').textContent=full?'🖼 Limite de 3 fotos':'🖼 Galeria'}
const C={cv:null,W:0,H:0,s:1,min:1,tx:0,ty:0,asp:2.8,fw:0,fh:0,fx:0,fy:0,pts:new Map(),pinch:null};
async function openCrop(file){toast('Abrindo foto…');const u=URL.createObjectURL(file);try{const i=await loadImg(u);const k=Math.min(1,4096/Math.max(i.naturalWidth,i.naturalHeight));const c=$('#crCv');c.width=Math.round(i.naturalWidth*k);c.height=Math.round(i.naturalHeight*k);const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(i,0,0,c.width,c.height);C.cv=c}catch(e){return toast('Não foi possível abrir a imagem')}finally{URL.revokeObjectURL(u)}
 $('#crOv').classList.remove('hide');setAsp(C.asp)}
function layout(){const bx=$('#crBox'),bw=bx.clientWidth,bh=bx.clientHeight;C.W=C.cv.width;C.H=C.cv.height;C.fw=Math.min(bw*.92,bh*.8*C.asp);C.fh=C.fw/C.asp;C.fx=(bw-C.fw)/2;C.fy=(bh-C.fh)/2;
 const f=$('#crFr');f.style.left=C.fx+'px';f.style.top=C.fy+'px';f.style.width=C.fw+'px';f.style.height=C.fh+'px';C.min=Math.max(C.fw/C.W,C.fh/C.H)}
function setAsp(a){C.asp=a;for(const b of document.querySelectorAll('#crAsp button'))b.setAttribute('aria-pressed',+b.dataset.a===a);layout();C.s=C.min;C.tx=C.fx+(C.fw-C.W*C.s)/2;C.ty=C.fy+(C.fh-C.H*C.s)/2;$('#crZoom').value=1;draw()}
function clamp(){C.s=Math.max(C.min,Math.min(C.min*6,C.s));C.tx=Math.min(C.fx,Math.max(C.fx+C.fw-C.W*C.s,C.tx));C.ty=Math.min(C.fy,Math.max(C.fy+C.fh-C.H*C.s,C.ty))}
function draw(){clamp();$('#crCv').style.transform=`translate(${C.tx}px,${C.ty}px) scale(${C.s})`}
function zoomAt(ns,cx,cy){const k=ns/C.s;C.tx=cx-(cx-C.tx)*k;C.ty=cy-(cy-C.ty)*k;C.s=ns;draw();$('#crZoom').value=C.s/C.min}
function rotate(){const o=C.cv,c=document.createElement('canvas');c.width=o.height;c.height=o.width;const x=c.getContext('2d');x.translate(c.width,0);x.rotate(Math.PI/2);x.drawImage(o,0,0);o.width=c.width;o.height=c.height;o.getContext('2d').drawImage(c,0,0);setAsp(C.asp)}
async function doCrop(){const sx=(C.fx-C.tx)/C.s,sy=(C.fy-C.ty)/C.s,sw=C.fw/C.s,sh=C.fh/C.s;const ow=Math.round(Math.min(Math.max(sw,800),2400)),oh=Math.round(ow/C.asp);
 const c=document.createElement('canvas');c.width=ow;c.height=oh;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(C.cv,sx,sy,sw,sh,0,0,ow,oh);
 const full=await new Promise(r=>c.toBlob(r,'image/jpeg',.95));$('#crOv').classList.add('hide');toast('Salvando foto do patrimônio…');
 try{const id=uid();await putFoto(id,full);await putFoto(id,await resize(full,600,.85),1);etq.push(id);renderEtq();toast('Foto do patrimônio salva ('+etq.length+' de 3)')}catch(e){toast('Erro ao salvar a foto')}}
{const bx=$('#crBox');
 bx.addEventListener('pointerdown',e=>{bx.setPointerCapture(e.pointerId);C.pts.set(e.pointerId,{x:e.clientX,y:e.clientY});if(C.pts.size===2){const[a,b]=[...C.pts.values()];C.pinch={d:Math.hypot(a.x-b.x,a.y-b.y),s:C.s}}});
 bx.addEventListener('pointermove',e=>{const p=C.pts.get(e.pointerId);if(!p)return;const r=bx.getBoundingClientRect();
  if(C.pts.size===2&&C.pinch){C.pts.set(e.pointerId,{x:e.clientX,y:e.clientY});const[a,b]=[...C.pts.values()];zoomAt(C.pinch.s*Math.hypot(a.x-b.x,a.y-b.y)/C.pinch.d,(a.x+b.x)/2-r.left,(a.y+b.y)/2-r.top);return}
  C.tx+=e.clientX-p.x;C.ty+=e.clientY-p.y;C.pts.set(e.pointerId,{x:e.clientX,y:e.clientY});draw()});
 const up=e=>{C.pts.delete(e.pointerId);if(C.pts.size<2)C.pinch=null};bx.addEventListener('pointerup',up);bx.addEventListener('pointercancel',up);
 bx.addEventListener('wheel',e=>{e.preventDefault();const r=bx.getBoundingClientRect();zoomAt(C.s*(e.deltaY<0?1.1:0.9),e.clientX-r.left,e.clientY-r.top)},{passive:false});}
$('#crZoom').oninput=e=>{const bx=$('#crBox');zoomAt(C.min*+e.target.value,bx.clientWidth/2,bx.clientHeight/2)};
$('#crAsp').onclick=e=>{const b=e.target.closest('[data-a]');if(b)setAsp(+b.dataset.a)};
$('#crRot').onclick=rotate;$('#crNo').onclick=()=>$('#crOv').classList.add('hide');$('#crOk').onclick=doCrop;
window.addEventListener('resize',()=>{if(!$('#crOv').classList.contains('hide'))setAsp(C.asp)});
$('#etqCam').onclick=()=>{if(etq.length>=3)return toast('Máximo de 3 fotos de patrimônio — apague uma para trocar');$('#etqCamIn').click()};$('#etqGal').onclick=()=>{if(etq.length>=3)return toast('Máximo de 3 fotos de patrimônio — apague uma para trocar');$('#etqGalIn').click()};
for(const id of['#etqCamIn','#etqGalIn'])$(id).onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)openCrop(f)};
$('#etqBox').onclick=e=>{const rm=e.target.closest('[data-rmetq]');if(rm){const i=+rm.dataset.rmetq,f=etq[i];if(f&&!(cur?etqs(cur):[]).includes(f))delFoto(f);etq.splice(i,1);renderEtq();return}const im=e.target.closest('img');if(im){$('#lb img').src=fotoUrl(im.dataset.full);$('#lb').classList.remove('hide')}};

/* ---------- importar de prints/fotos (OCR) ---------- */
const clean=v=>{v=(v||'').replace(/^[\s:;.|-]+|[\s|]+$/g,'').trim();return /^[—–\-_.~]*$/.test(v)?'':v};
// junta as partes do patrimônio (ex.: "ALFO 0189", "TRANSNORDESTINA 001891") e ignora lixo do OCR (ícones lidos como "YW")
const fixPat=v=>{const t=clean(v).replace(/[|]/g,' ').split(/\s+/).filter(Boolean);if(!t.length)return'';const o=[t[0]];
 for(let i=1;i<t.length;i++){if(/\d/.test(t[i])||(!/\d/.test(o.join(''))&&/^[A-Z0-9\-\/.]{2,}$/.test(t[i])&&/\d/.test(t[i+1]||'')))o.push(t[i]);else break}
 return o.join(' ').toUpperCase()};
function parseOCR(txt){return parseLines(txt.split(/\n/).map(t=>({t})))}
function parseLines(L){const out=[];let c=null;
 for(const ln of L){let l=(ln.t||'').replace(/[“”"]/g,'').trim();if(!l)continue;let m;
  if(/^(remover|adicionar|ir para|in[ií]cio|acessibilidade)/i.test(l))continue;
  if((m=l.match(/^(\d{1,4})\s*[.)\-]\s*([^:]{2,})$/))&&!/equipamentos da|\(\d+\)\s*$/i.test(m[2])){c={n:+m[1],title:clean(m[2]),marca:'',tipo:'',modelo:'',setor:'',serie:'',pat:['','',''],y0:ln.y0,y1:ln.y1,fotos:[]};out.push(c);continue}
  if(!c)continue;
  if((m=l.match(/patrim\S*\s*([123])\s*[:;.]?\s*(.*)$/i))){c.pat[+m[1]-1]=fixPat(m[2]);continue}
  if((m=l.match(/patrim\S*\s*[:;]\s*(.*)$/i))){const i=c.pat.findIndex(v=>!v);if(i>=0)c.pat[i]=fixPat(m[1]);continue}
  let hit=false;
  for(const[k,re]of[['marca',/marca\s*[:;]\s*(.+?)(?=\s*[·•|\-–+*]\s*\S+\s*[:;]|$)/i],['tipo',/tipo\s*[:;]\s*(.+?)(?=\s*[·•|\-–+*]\s*\S+\s*[:;]|$)/i],['modelo',/modelo\S*\s*[:;]\s*(.+?)(?=\s*[·•|\-–+*]\s*\S+\s*[:;]|$)/i],['setor',/setor\s*[:;]\s*(.+?)(?=\s*[·•|\-–+*]\s*\S+\s*[:;]|$)/i],['serie',/(?:s[ée]rie|s\/n|serial)\S*\s*[:;]\s*(.+?)(?=\s*[·•|\-–+*]\s*\S+\s*[:;]|$)/i]]){
   if((m=l.match(re))){c[k]=k==='serie'?fixPat(m[1]):clean(m[1]);hit=true}}
 }
 return out}
// acha fotos dentro do print, na área de cada item (entre o título dele e o próximo)
function findPhotos(cv,ya,yb,boxes){const W=cv.width,H=cv.height;ya=Math.max(0,Math.round(ya));yb=Math.min(H,Math.round(yb));const h=yb-ya,min=Math.max(48,W*.14),res=[];if(h<min)return res;
 const px=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,ya,W,h).data,ink=new Uint8Array(W*h);
 for(let i=0,j=0;j<W*h;i+=4,j++){const r=px[i],g=px[i+1],b=px[i+2];ink[j]=(255-r)+(255-g)+(255-b)>75?1:0}
 for(const b of boxes){if(!(b.conf>=55&&/[A-Za-zÀ-ú0-9]{3}/.test(b.t)))continue;for(let y=Math.max(ya,b.y0-3);y<Math.min(yb,b.y1+3);y++)ink.fill(0,(y-ya)*W+Math.max(0,b.x0-3),(y-ya)*W+Math.min(W,b.x1+3))}
 const row=new Float32Array(h);for(let y=0;y<h;y++){let n=0;for(let x=0;x<W;x++)n+=ink[y*W+x];row[y]=n/W}
 for(let y=0;y<h;){if(row[y]<.06){y++;continue}let e=y;while(e<h&&row[e]>=.06)e++;const bh=e-y;
  if(bh>=min){const col=new Uint16Array(W);for(let yy=y;yy<e;yy++)for(let x=0;x<W;x++)col[x]+=ink[yy*W+x];
   for(let x=0;x<W;){if(col[x]<bh*.3){x++;continue}let xe=x;while(xe<W&&col[xe]>=bh*.3)xe++;
    if(xe-x>=min){let t=y,bt=e;const rw=xe-x,rc=yy=>{let n=0;for(let k=x;k<xe;k++)n+=ink[yy*W+k];return n/rw};while(t<bt&&rc(t)<.3)t++;while(bt>t&&rc(bt-1)<.3)bt--;
     const ay=ya+t,ah=bt-t;if(ah>=min&&!(ay<=2||ay+ah>=H-2)){// descarta botões/faixas de cor única
      const q=new Map();let tot=0;for(let yy=t;yy<bt;yy+=2)for(let k=x;k<xe;k+=2){const i=((yy*W)+k)*4,key=(px[i]>>4)<<8|(px[i+1]>>4)<<4|px[i+2]>>4;q.set(key,(q.get(key)||0)+1);tot++}
      const dom=Math.max(...q.values())/tot;if(!(dom>.45&&rw/ah>1.6)&&dom<.8)res.push({x:x,y:ay,w:rw,h:ah})}}
    x=xe}}
  y=e}
 return res.slice(0,4)}
async function cropBlob(cv,r){const c=document.createElement('canvas');c.width=r.w;c.height=r.h;c.getContext('2d').drawImage(cv,r.x,r.y,r.w,r.h,0,0,r.w,r.h);return new Promise(ok=>c.toBlob(ok,'image/jpeg',.95))}
function getLines(d){if(d.lines&&d.lines.length)return d.lines;const o=[];for(const b of d.blocks||[])for(const p of b.paragraphs||[])for(const l of p.lines||[])o.push(l);return o}
function ocrKey(o){return o.n+'|'+o.title.toLowerCase()}
function ocrMerge(a,b){for(const k of['marca','tipo','modelo','setor','serie'])if(!a[k]&&b[k])a[k]=b[k];b.pat.forEach((v,i)=>{if(!a.pat[i]&&v)a.pat[i]=v});if(!a.fotos.length&&b.fotos.length)a.fotos=b.fotos}
let ocItems=[],ocToList=false;
async function runOCR(files){if(!files.length)return;for(const o of ocItems)for(const f of o.fotos||[])URL.revokeObjectURL(f.u);ocItems=[];const seen=new Map();
 $('#ocOv').classList.remove('hide');$('#ocH').textContent='Lendo as imagens…';$('#ocList').innerHTML='';$('#ocOk').classList.add('hide');$('#ocAll').classList.add('hide');
 const bar=$('#ocBar'),msg=$('#ocMsg');bar.style.width='0';
 let T;try{msg.textContent='Baixando o leitor de texto (só na primeira vez, precisa de internet)…';T=await loadLib('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js','Tesseract')}catch(e){msg.textContent='Não consegui baixar o leitor de texto. Verifique a internet e tente de novo.';return}
 let w;try{w=await T.createWorker('por',1,{logger:m=>{if(m.status==='recognizing text')bar.style.width=Math.round(((cur.i+m.progress)/files.length)*100)+'%'}})}catch(e){msg.textContent='Erro ao iniciar o leitor de texto: '+e.message;return}
 const cur={i:0};
 for(;cur.i<files.length;cur.i++){msg.textContent=`Lendo imagem ${cur.i+1} de ${files.length}…`;
  try{const f=files[cur.i];const u=URL.createObjectURL(f);const im=await loadImg(u);URL.revokeObjectURL(u);
   // mantém o texto legível: ajusta pela LARGURA (prints longos não encolhem)
   const iw=im.naturalWidth,k=iw>1400?1400/iw:(iw<900?900/iw:1);
   const full=document.createElement('canvas');full.width=Math.round(iw*k);full.height=Math.round(im.naturalHeight*k);full.getContext('2d').drawImage(im,0,0,full.width,full.height);
   const TH=2200,OV=600,found=[];
   for(let ty=0;ty<full.height;ty+=TH-OV){const th=Math.min(TH,full.height-ty);if(ty>0&&th<OV)break;
    const cv=document.createElement('canvas');cv.width=full.width;cv.height=th;cv.getContext('2d').drawImage(full,0,ty,full.width,th,0,0,full.width,th);
    msg.textContent=`Lendo imagem ${cur.i+1} de ${files.length} (parte ${Math.floor(ty/(TH-OV))+1} de ${Math.max(1,Math.ceil((full.height-OV)/(TH-OV)))})…`;
    const r=await w.recognize(cv,{},{text:true,blocks:true});
    const L=getLines(r.data).map(l=>({t:l.text||'',conf:l.confidence,x0:l.bbox.x0,y0:l.bbox.y0,x1:l.bbox.x1,y1:l.bbox.y1}));
    const part=L.length?parseLines(L):parseOCR(r.data.text);
    for(let q=0;q<part.length;q++){const o=part[q];if(o.y1==null)continue;const end=q+1<part.length?part[q+1].y0:cv.height;
     for(const rc of findPhotos(cv,o.y1+2,end-2,L)){const b=await cropBlob(cv,rc);o.fotos.push({b,u:URL.createObjectURL(b)})}}
    found.push(...part);if(ty+th>=full.height)break}
   for(const o of found){const k=ocrKey(o);if(seen.has(k)){ocrMerge(seen.get(k),o);continue}seen.set(k,o);ocItems.push(o)}}catch(e){}
  bar.style.width=Math.round(((cur.i+1)/files.length)*100)+'%'}
 await w.terminate();ocItems.sort((a,b)=>a.n-b.n);for(const o of ocItems)o.dup=!!o.pat[0]&&(items.some(x=>pats(x).includes(o.pat[0]))||(ocToList&&LO.items.some(x=>pats(x).includes(o.pat[0]))));
 $('#ocOk').textContent=ocToList?'Adicionar à lista':'Importar selecionados';
 if(!ocItems.length){$('#ocH').textContent='Nada encontrado';msg.textContent='Não achei equipamentos nas imagens. Use prints nítidos, com os títulos numerados (1. NOTEBOOK) e os campos “Patrimônio 1:”, “Marca:”, “Tipo:”.';return}
 const nd=ocItems.filter(o=>o.dup).length;
 $('#ocH').textContent=`Encontrei ${ocItems.length} equipamento${ocItems.length>1?'s':''}`;
 msg.textContent='Confira e corrija se a leitura errou alguma letra (ex.: O e 0).'+(nd?` ${nd} já existe${nd>1?'m':''} no app e ficou desmarcado.`:'');
 const F=(i,k,l,v,w)=>`<label class="${w?'w':''}">${l}<input data-i="${i}" data-k="${k}" value="${esc(v)}"></label>`;
 $('#ocList').innerHTML=ocItems.map((o,i)=>`<div class="oc ${o.dup?'dup':''}"><div class="top"><input type="checkbox" data-c="${i}" ${o.dup?'':'checked'} aria-label="Importar"> <span>${o.n}.</span></div>
 ${o.dup?'<div class="warn">Patrimônio já cadastrado</div>':''}${o.fotos.length?`<div class="th" style="margin-top:6px">${o.fotos.map(f=>`<img src="${f.u}" alt="Foto encontrada">`).join('')}<span class="note" style="align-self:center">📷 ${o.fotos.length} foto${o.fotos.length>1?'s':''}</span></div>`:''}<div class="g">${F(i,'title','Nome',o.title,1)}${F(i,'p0','Patrimônio 1',o.pat[0])}${F(i,'p1','Patrimônio 2',o.pat[1])}${F(i,'p2','Patrimônio 3',o.pat[2])}${F(i,'serie','Nº de série',o.serie)}${F(i,'marca','Marca',o.marca)}${F(i,'tipo','Tipo',o.tipo)}${F(i,'modelo','Modelo/nome',o.modelo)}${F(i,'setor','Setor',o.setor)}</div></div>`).join('');
 $('#ocAll').classList.remove('hide');$('#ocOk').classList.remove('hide')}
$('#ocList').oninput=e=>{const t=e.target,i=t.dataset.i;if(i==null)return;const o=ocItems[+i],k=t.dataset.k;if(k[0]==='p'&&k.length===2)o.pat[+k[1]]=t.value.trim();else o[k]=t.value.trim()};
$('#ocTog').onchange=e=>{for(const c of document.querySelectorAll('#ocList [data-c]'))c.checked=e.target.checked};
$('#ocNo').onclick=()=>{$('#ocOv').classList.add('hide');if(ocToList){ocToList=false;loRender();$('#loOv').classList.remove('hide')}};
$('#ocOk').onclick=async()=>{const sel=[...document.querySelectorAll('#ocList [data-c]')].filter(c=>c.checked).map(c=>ocItems[+c.dataset.c]);if(!sel.length)return toast('Marque pelo menos um');
 $('#ocOk').disabled=true;let n=0;
 for(const o of sel){const now=Date.now();const it={id:uid(),created:now,updated:now,done:false,title:o.title||o.tipo||'Equipamento',notes:'',list:'',due:'',status:'aguardando',tags:[],photos:[],etiqueta:'',patrimonio:o.pat.filter(Boolean),serie:o.serie,tipo:o.tipo,marca:o.marca,modelo:o.modelo,setor:o.setor};
  for(const f of o.fotos.slice(0,4)){try{it.photos.push(await savePhoto(f.b))}catch(e){}}
  if(ocToList){it.list=$('#loName').value.trim();LO.items.push(it);n++;continue}
  try{await saveItem(it);items.push(it);n++}catch(e){}}
 $('#ocOk').disabled=false;$('#ocOv').classList.add('hide');
 if(ocToList){ocToList=false;loSave();loRender();$('#loOv').classList.remove('hide');toast(n+' adicionados à lista ✓');return}
 render();toast(n+' equipamentos importados ✓')};
$('#ocrIn').onchange=e=>{const f=[...e.target.files];e.target.value='';if(!f.length){ocToList=false;return}$('#mnOv').classList.add('hide');$('#loOv').classList.add('hide');runOCR(f)};

/* ---------- montar lista (salvar todos de uma vez) ---------- */
let LO={name:'',items:[]};
try{LO=JSON.parse(localStorage.getItem('descarte_lista'))||LO}catch(e){}
function loSave(){LO.name=$('#loName').value.trim();try{localStorage.setItem('descarte_lista',JSON.stringify(LO))}catch(e){}loBtn()}
function loBtn(){$('#loBtn').textContent=LO.items.length?`📋 Lista em montagem (${LO.items.length})`:'📋 Montar lista'}
function loRender(){$('#loName').value=LO.name||'';const n=LO.items.length;
 $('#loItems').innerHTML=n?LO.items.map((x,i)=>`<div class="loi">${(x.photos[0]||x.etiqueta)?`<img alt="" src="${fotoUrl(esc(x.photos[0]||x.etiqueta),1)}">`:'<img alt="" style="visibility:hidden">'}<div><div class="n">${i+1}. ${esc(x.title)}${x._ex?'<span class="tagx">já cadastrado</span>':''}</div><div class="s">${esc([pats(x).map(p=>'Pat. '+p).join(' / '),x.serie&&'S/N '+x.serie,x.marca,x.setor].filter(Boolean).join(' · '))}${x.photos.length?' · 📷 '+x.photos.length:''}</div></div><div><button type="button" data-ed="${i}" aria-label="Editar">✎</button> <button type="button" class="dg" data-rm="${i}" aria-label="Remover">✕</button></div></div>`).join(''):'<div class="loempty">Nenhum equipamento ainda.<br>Toque em <b>+ Adicionar equipamento</b>.</div>';
 $('#loSave').textContent=`Salvar todos (${n})`;$('#loSave').disabled=!n;loBtn()}
$('#loBtn').onclick=()=>{if(!LO.name){const d=new Date();LO.name='Lista '+String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')}loRender();$('#loOv').classList.remove('hide')};
$('#loName').oninput=loSave;
$('#loAdd').onclick=()=>{if(!$('#loName').value.trim())return toast('Dê um nome para a lista');loSave();$('#loOv').classList.add('hide');loEditIdx=-1;openEd(null,true)};
$('#nextBtn').onclick=()=>{if(!$('#fTitle').value.trim())return $('#fTitle').reportValidity();saveEd(null,true)};
$('#loItems').onclick=async e=>{const r=e.target.closest('[data-rm]'),ed=e.target.closest('[data-ed]');
 if(r){const i=+r.dataset.rm,x=LO.items[i];if(!(await ask('Tirar da lista?',x._ex?'“'+x.title+'” sai da lista, mas continua salvo no app.':'“'+x.title+'” sai da lista e as fotos dele são apagadas.')))return;if(!x._ex)[...x.photos,...etqs(x)].filter(Boolean).forEach(delFoto);LO.items.splice(i,1);loSave();loRender();return}
 if(ed){loEditIdx=+ed.dataset.ed;$('#loOv').classList.add('hide');openEd(LO.items[loEditIdx],true)}};
function pkRender(){const q=$('#pkQ').value.trim().toLowerCase(),inL=new Set(LO.items.map(x=>x.id));
 const a=items.filter(x=>!inL.has(x.id)&&(!q||(x.title+' '+pats(x).join(' ')+' '+(x.serie||'')+' '+(x.marca||'')+' '+(x.modelo||'')+' '+(x.setor||'')+' '+(x.list||'')).toLowerCase().includes(q))).sort((x,y)=>y.updated-x.updated);
 $('#pkList').innerHTML=a.length?a.map(x=>`<label class="pk"><input type="checkbox" value="${esc(x.id)}"><img alt="" ${(x.photos[0]||x.etiqueta)?`src="${fotoUrl(esc(x.photos[0]||x.etiqueta),1)}"`:'style="visibility:hidden"'}><div><div class="n">${esc(x.title)}</div><div class="s">${esc([pats(x).map(p=>'Pat. '+p).join(' / '),x.marca,x.setor,x.list&&'Lista: '+x.list].filter(Boolean).join(' · '))}</div></div></label>`).join(''):'<div class="loempty">Nenhum equipamento encontrado.</div>';$('#pkAll').checked=false}
$('#loPick').onclick=()=>{if(!items.length)return toast('Ainda não há equipamentos salvos');loSave();$('#pkQ').value='';pkRender();$('#loOv').classList.add('hide');$('#pkOv').classList.remove('hide')};
$('#pkQ').oninput=pkRender;
$('#pkAll').onchange=e=>{for(const c of document.querySelectorAll('#pkList input'))c.checked=e.target.checked};
$('#pkNo').onclick=()=>{$('#pkOv').classList.add('hide');loRender();$('#loOv').classList.remove('hide')};
$('#pkOk').onclick=()=>{const ids=[...document.querySelectorAll('#pkList input:checked')].map(c=>c.value);if(!ids.length)return toast('Marque pelo menos um');
 for(const id of ids){const x=items.find(y=>y.id===id);if(x)LO.items.push({...JSON.parse(JSON.stringify(x)),_ex:true})}
 loSave();$('#pkOv').classList.add('hide');loRender();$('#loOv').classList.remove('hide');toast(ids.length+' adicionado'+(ids.length>1?'s':'')+' à lista')};
$('#loOcr').onclick=()=>{if(!$('#loName').value.trim())return toast('Dê um nome para a lista');loSave();ocToList=true;$('#ocrIn').click()};
$('#loClose').onclick=()=>{loSave();$('#loOv').classList.add('hide')};
$('#loDrop').onclick=async()=>{if(!(await ask('Descartar a lista toda?','Os equipamentos novos desta lista e as fotos deles serão apagados. Os que já estavam cadastrados continuam no app.')))return;for(const x of LO.items)if(!x._ex)[...x.photos,...etqs(x)].filter(Boolean).forEach(delFoto);LO={name:'',items:[]};loSave();$('#loOv').classList.add('hide');toast('Lista descartada')};
$('#loSave').onclick=async()=>{const name=$('#loName').value.trim();if(!name)return toast('Dê um nome para a lista');if(!LO.items.length)return;$('#loSave').disabled=true;let n=0;
 for(const x0 of LO.items){const{_ex,...x}=x0;x.list=name;x.updated=Date.now();try{await saveItem(x);const i=items.findIndex(y=>y.id===x.id);if(i<0)items.push(x);else items[i]=x;n++}catch(e){}}
 const ok=n===LO.items.length;if(ok){LO={name:'',items:[]};loSave()}
 $('#loOv').classList.add('hide');lst=name;st='all';$('#q').value='';render();
 $('#lsH').textContent=ok?'Lista salva ✓':'Salvo em parte';$('#lsP').textContent=`“${name}”: ${n} equipamento${n>1?'s':''} salvo${n>1?'s':''}. Quer exportar ou fazer backup desta lista agora?`;$('#lsOv').classList.remove('hide')};
$('#lsOv').onclick=async e=>{const b=e.target.closest('[data-e]');if(!b)return;$('#lsOv').classList.add('hide');if(b.dataset.e==='close')return;try{await exportAs(b.dataset.e)}catch(err){toast('Erro ao exportar. PDF e Excel precisam de internet na primeira vez.')}};
loBtn();

/* ---------- seleção em lote ---------- */
function selUpd(){const on=!!sel;document.body.classList.toggle('selmode',on);$('#selBar').classList.toggle('hide',!on);$('#fab').classList.toggle('hide',on);
 $('#selBtn').textContent=on?'☑ Selecionando…':'☑ Selecionar';if(on){$('#selN').textContent=sel.size+' selecionado'+(sel.size===1?'':'s');for(const b of['#selRec','#selAg','#selDel'])$(b).disabled=!sel.size}}
async function bulkStatus(ids,stt){let n=0;const now=Date.now();for(const id of ids){const it=items.find(x=>x.id===id);if(!it)continue;if((it.status||'aguardando')===stt){n++;continue}it.status=stt;it.updated=now;try{await saveItem(it);n++}catch(e){}}render();return n}
$('#selBtn').onclick=()=>{sel=sel?null:new Set();selUpd();render()};
$('#selNo').onclick=()=>{sel=null;selUpd();render()};
$('#selAll').onclick=()=>{const ids=filtered().map(x=>x.id);const all=ids.every(id=>sel.has(id));for(const id of ids)all?sel.delete(id):sel.add(id);selUpd();render()};
$('#selRec').onclick=async()=>{const n=await bulkStatus([...sel],'recolhido');sel=null;selUpd();render();toast(n+' marcados como Recolhido ✔')};
$('#selAg').onclick=async()=>{const n=await bulkStatus([...sel],'aguardando');sel=null;selUpd();render();toast(n+' marcados como Aguardando')};
$('#selDel').onclick=async()=>{const ids=[...sel];if(!(await ask('Apagar '+ids.length+' equipamento'+(ids.length>1?'s':'')+'?','Eles e as fotos deles serão apagados do celular. Isso não pode ser desfeito.')))return;
 let n=0;for(const id of ids){try{await delItem(id);n++}catch(e){}}items=items.filter(x=>!ids.includes(x.id));sel=null;selUpd();render();toast(n+' apagados')};

$('#listHead').onclick=async e=>{const b=e.target.closest('[data-ls]');if(!b||!lst)return;const v=b.dataset.ls,a=items.filter(x=>x.list===lst);
 if(!(await ask(v==='recolhido'?'Marcar a lista como recolhida?':'Voltar a lista para aguardando?','Os '+a.length+' equipamentos de “'+lst+'” ficarão como “'+(v==='recolhido'?'Recolhido':'Aguardando')+'”.')))return;
 const n=await bulkStatus(a.map(x=>x.id),v);toast('“'+lst+'”: '+n+' '+(v==='recolhido'?'recolhidos ✔':'aguardando'))};

/* ---------- eventos ---------- */
$('#fab').onclick=()=>openEd();
$('#q').oninput=render;$('#sort').onchange=render;
$('#stChips').onclick=e=>{const b=e.target.closest('[data-st]');if(b){st=b.dataset.st;render()}};
$('#setChips').onclick=e=>{const b=e.target.closest('[data-s]');if(b){sst=b.dataset.s;render()}};
$('#listChips').onclick=e=>{const b=e.target.closest('[data-l]');if(b){lst=b.dataset.l;render()}};
$('#list').onclick=async e=>{const r=e.target.closest('.it');if(!r)return;const it=items.find(x=>x.id===r.dataset.id);if(!it)return;
 if(sel){if(sel.has(it.id))sel.delete(it.id);else sel.add(it.id);selUpd();render();return}
 if(e.target.closest('[data-ck]')){it.done=!it.done;it.updated=Date.now();render();try{await saveItem(it);if(it.done)toast('Concluído ✓')}catch(err){toast('Erro ao salvar')}}else if(e.target.closest('[data-op]'))openEd(it)};
$('#fPri').onclick=e=>{const b=e.target.closest('[data-p]');if(b)setPri(+b.dataset.p)};
$('#camBtn').onclick=()=>$('#camIn').click();$('#galBtn').onclick=()=>$('#galIn').click();
$('#camIn').onchange=e=>{addFiles(e.target.files);e.target.value=''};$('#galIn').onchange=e=>{addFiles(e.target.files);e.target.value=''};
$('#slots').onclick=e=>{const x=e.target.closest('[data-rm]');if(x){const p=draft.splice(+x.dataset.rm,1)[0];if(!(cur?.photos||[]).includes(p))delFoto(p);renderSlots();return}
 const im=e.target.closest('img');if(im){$('#lb img').src=fotoUrl(im.dataset.full);$('#lb').classList.remove('hide')}};
$('#lbX').onclick=()=>$('#lb').classList.add('hide');
$('#ed').onsubmit=saveEd;$('#cancelBtn').onclick=cancelEd;
$('#delBtn').onclick=async()=>{const it=cur;if(!it)return;if(await ask('Excluir este item?','“'+it.title+'” e as fotos dele serão apagados do celular. A cópia no Google Drive vai para a pasta “lixeira”.')){hideEd();try{await delItem(it.id);items=items.filter(x=>x.id!==it.id);render();toast('Item excluído')}catch(e){toast('Erro ao excluir')}}};
$('#menuBtn').onclick=()=>{const n=filtered().length;$('#mnOv h2').textContent=lst?`Exportar lista “${lst}” (${n})`:`Exportar e backup (${n} itens)`;$('#mnDel').classList.toggle('hide',!lst);$('#mnRec').classList.toggle('hide',!lst);$('#mnOv').classList.remove('hide');checkBackup()};
$('#mnOv').onclick=async e=>{if(e.target===$('#mnOv'))return $('#mnOv').classList.add('hide');const b=e.target.closest('[data-x]');if(!b)return;const k=b.dataset.x;
 if(k==='close')return $('#mnOv').classList.add('hide');if(k==='import')return $('#impIn').click();if(k==='dellist'){const a=items.filter(x=>x.list===lst);if(!(await ask('Excluir a lista “'+lst+'”?','Os '+a.length+' equipamentos desta lista e as fotos deles serão apagados. Faça um backup antes, se quiser guardar.')))return;$('#mnOv').classList.add('hide');let n=0;for(const x of a){try{await delItem(x.id);n++}catch(e){}}items=items.filter(x=>!(x.list===lst&&a.includes(x)));lst='';render();return toast(n+' equipamentos excluídos')}
 if(k==='reclist'){const a=items.filter(x=>x.list===lst);$('#mnOv').classList.add('hide');const n=await bulkStatus(a.map(x=>x.id),'recolhido');return toast('Lista “'+lst+'”: '+n+' recolhidos ✔')}
 if(k==='ocr'){ocToList=false;return $('#ocrIn').click()}if(k==='sync')return backupNow();
 $('#mnOv').classList.add('hide');try{await exportAs(k)}catch(err){toast('Erro ao exportar. PDF e Excel precisam de internet na primeira vez.')}};
$('#impIn').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f){$('#mnOv').classList.add('hide');importJSON(f)}};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('#crOv').classList.contains('hide'))return $('#crOv').classList.add('hide');if(!$('#lb').classList.contains('hide'))$('#lbX').click();else if(!$('#edOv').classList.contains('hide'))cancelEd();else $('#mnOv').classList.add('hide')}});

/* ---------- início ---------- */
(async()=>{
 try{await storeInit();items=(await loadItems()).map(x=>({tags:[],photos:[],notes:'',list:'',due:'',priority:0,...x}))}
 catch(e){if(NATIVE){$('#list').innerHTML='<div class="empty"><b>Erro ao abrir os dados</b>'+esc(e.message||e)+'</div>'}else $('#list').innerHTML='<div class="empty"><b>Servidor desligado</b>Abra o Termux e rode: <code>cd guardatudo && node server.js</code></div>'}
 render();checkBackup();setInterval(checkBackup,20000);
})();
}
