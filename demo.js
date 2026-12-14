'use strict';
const $=s=>document.querySelector(s), main=$('main'), home=main.innerHTML;
const cities=['Goianinha','Canguaretama','Natal'];
const zones=[
 [['Centro',-6.266,-35.21],['Batalha',-6.271,-35.216],['Novo Horizonte',-6.263,-35.204]],
 [['Centro',-6.38,-35.129],['Barra do Cunhaú',-6.322,-35.038],['Piquiri',-6.359,-35.15]],
 [['Tirol',-5.795,-35.209],['Ponta Negra',-5.875,-35.18],['Alecrim',-5.8,-35.223]]
];
const sectors=['Serviços Urbanos','Limpeza Urbana','Obras','Meio Ambiente','Mobilidade'];
const categories=['Iluminação','Limpeza','Pavimentação','Áreas verdes','Sinalização'];
const examples=['Poste apagado perto da praça','Coleta pendente na calçada','Buraco na pista','Árvore com galho quebrado','Faixa de pedestres apagada'];
const stages=['Recebida','Em análise','Resolvida','Arquivada'];
const day=86400000,now=Date.now(), key='cidadaon-v3';
const date=n=>new Date(n).toLocaleDateString('pt-BR');
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const id=n=>'RN-'+String(n).padStart(3,'0');
const inside=(city,lat,lon)=>{
 const ring=limites.features.find(f=>f.properties.nome===city).geometry.coordinates[0];
 let hit=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [x,y]=ring[i],[a,b]=ring[j];
  if((y>lat)!==(b>lat)&&lon<(a-x)*(lat-y)/(b-y)+x)hit=!hit;
 }
 return hit;
};
function seed(){
 return Array.from({length:300},(_,i)=>{
  const ci=i%3, city=cities[ci],z=zones[ci][Math.floor(i/3)%3],cat=(i*7+Math.floor(i/13))%5;
  const step=i<3?i:[0,1,2,2,3,0,2,1,2,2,1][(i*7+ci)%11];
  const created=now-(i%91)*day,history=['Recebida'];
  if(step)history.push(stages[step]);
  let lat=z[1]+Math.sin(i*17)*.005,lon=z[2]+Math.cos(i*11)*.005;
  if(!inside(city,lat,lon))[,lat,lon]=zones[ci][0];
  return {id:id(i+1),city,area:z[0],lat,lon,category:categories[cat],sector:sectors[cat],step,history,created,
   deadline:created+(3+cat)*day,location:'Via de exemplo, '+(i+1),description:examples[cat],
   owner:i===2?'visitante':null,priority:i%8?'Normal':'Alta',agent:step?'Ana Costa':'',notes:[]};
 });
}
let db={cases:seed(),accounts:{visitante:'Marina Silva'},user:null,profile:'Gestão geral',city:cities[0],sector:sectors[0],log:[]};
try{db=JSON.parse(sessionStorage.getItem(key))||db}catch{}
const save=()=>{try{sessionStorage.setItem(key,JSON.stringify(db))}catch{$('.aviso').prepend('Espaço insuficiente. Alterações válidas só até recarregar. ')}};
let map,pending,filters={},page=0,photo;
const nav=(hash,label,primary=false)=>'<a class="botao botao--'+(primary?'primario':'secundario')+'" href="#'+hash+'">'+label+'</a>';
const submit=label=>'<button class="botao botao--primario">'+label+'</button>';
const opts=(list,v)=>list.map(x=>'<option '+(x===v?'selected':'')+'>'+esc(x)+'</option>').join('');
const select=(label,name,list,v)=>'<label>'+label+'<select name="'+name+'">'+opts(list,v)+'</select></label>';
const btn=(label,act)=>'<button type="button" class="botao botao--secundario" data-act="'+act+'">'+label+'</button>';
const error='<p role="alert"></p>';
const go=r=>{if(location.hash==='#'+r)render();else location.hash=r};
const tabs=[['inicio','Início'],['minhas','Cidadão'],['equipe','Atendimento'],['painel','Painel territorial'],['indicadores','Transparência']];
function screen(title,body,section){
 main.innerHTML='<div class="demo"><nav class="tabs" aria-label="Demonstração">'+tabs.map(([h,l])=>'<a href="#'+h+'" '+(h===section?'aria-current="page"':'')+'>'+l+'</a>').join('')+'</nav><h1>'+title+'</h1>'+body+'</div>';
}
const badge=c=>'<span class="tag s'+c.step+'">'+stages[c.step]+'</span>';
function auth(create=false){
 screen(create?'Criar conta de teste':'Entrar como cidadão','<form class="cartao narrow" id="'+(create?'signup':'login')+'"><p>Simulação local. Use uma identidade fictícia. Não é necessário informar senha nem e-mail real.</p>'+
 (create?'<label>Nome fictício<input name="nome" value="Joana Lima" required maxlength="48"></label><label>Identificador de teste<input name="alias" required value="joana'+Object.keys(db.accounts).length+'" pattern="[a-z0-9]{3,20}" maxlength="20"></label>':select('Conta de demonstração','alias',Object.keys(db.accounts)))+
 error+submit(create?'Simular cadastro':'Entrar na conta')+nav(create?'login':'cadastro',create?'Já tenho conta':'Criar conta de teste')+'</form>','minhas');
}
function register(personal){
 if(personal&&!db.user)return auth();
 screen(personal?'Nova denúncia':'Registrar denúncia anônima','<form class="cartao" id="new"><p>'+(personal?'Vinculada à conta de '+esc(db.accounts[db.user]):'Sem vínculo com sua conta. Guarde o protocolo.')+' Use apenas dados inventados.</p><div class="fields">'+select('Município','city',cities)+select('Bairro','area',zones[0].map(z=>z[0]))+select('Categoria','category',categories)+'</div><label>Endereço fictício<input required name="location" maxlength="110" value="Praça de exemplo, 12"></label><label>Descrição da ocorrência<textarea name="description" maxlength="700" rows="3" required>'+examples[0]+'</textarea></label><label>Foto opcional · JPEG ou PNG até 5 MB<input type="file" id="photo" accept="image/jpeg,image/png"></label><div id="preview"></div><p>Local aproximado · toque no mapa para ajustar o ponto fictício ou remova a marcação.</p><div id="map"></div><output id="position"></output>'+btn('Remover ponto','remove')+error+submit('Enviar denúncia de teste')+'</form>',personal?'minhas':'inicio');
 const f=$('#new');f.dataset.personal=personal?'1':'0';
 f.elements.city.onchange=()=>{f.elements.area.innerHTML=opts(zones[cities.indexOf(f.elements.city.value)].map(z=>z[0]));pin()};
 f.elements.area.onchange=pin;f.elements.category.onchange=()=>{f.elements.description.value=examples[f.elements.category.selectedIndex]};
 photo=null;$('#photo').onchange=async e=>{
  const input=e.target,file=input.files[0];photo=null;$('#preview').replaceChildren();
  if(!file)return;
  const b=f.querySelector('.botao--primario');
  b.disabled=true;
  try{
   if(file.size>5242880||!['image/jpeg','image/png'].includes(file.type))throw Error();
   const img=await createImageBitmap(file);if(img.width*img.height>16000000)throw Error();
   const canvas=document.createElement('canvas'),scale=Math.min(480/Math.max(img.width,img.height),1);
   canvas.width=img.width*scale;canvas.height=img.height*scale;canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close();
   if(input.files[0]===file){photo=canvas.toDataURL('image/jpeg',.7);$('#preview').append(canvas)}
  }catch{input.value='';f.querySelector('[role=alert]').textContent='Escolha uma imagem JPEG ou PNG válida, de até 5 MB e 16 megapixels.'}
  finally{b.disabled=false}
 };
 pin();
}
function baseMap(){
 if(map)map.remove();
 map=L.map('map',{scrollWheelZoom:false});L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',maxZoom:18}).addTo(map);
 return map;
}
let mark,point;
function setPoint(coords){
 if(mark)mark.remove();point=coords;
 if(coords)mark=L.circleMarker(coords,{color:'#fff',weight:3,fillColor:'#09685e',fillOpacity:1,radius:10}).addTo(map);
 $('#position').textContent=coords?coords.map(n=>n.toFixed(5)).join(', '):'Sem marcação';
}
function pin(){
 const f=$('#new'),city=f.elements.city.value,z=zones[cities.indexOf(city)][f.elements.area.selectedIndex];
 const center=inside(city,z[1],z[2])?z.slice(1):zones[cities.indexOf(city)][0].slice(1);
 baseMap().setView(center,14);L.geoJSON(limites,{style:{color:'#0f6b66',fillOpacity:.08}}).addTo(map);setPoint(center);
 map.on('click',e=>{const {lat,lng}=e.latlng;if(inside(city,lat,lng)){setPoint([lat,lng]);$('#new [role=alert]').textContent=''}else $('#new [role=alert]').textContent='Escolha um ponto no município selecionado.'});
}
const scope=()=>db.cases.filter(c=>db.profile==='Gestão geral'||(db.city===c.city&&(db.profile==='Gestão municipal'||db.sector===c.sector)));
const late=c=>c.step<2&&c.deadline<Date.now();
const due=c=>c.step>=2?'Encerrada':(late(c)?'Vencida em ':'Até ')+date(c.deadline);
function profile(){
 return '<details class="profile"><summary>Trocar perfil · '+db.profile+(db.profile==='Gestão geral'?'':' · '+db.city)+(db.profile==='Secretaria'?' · '+db.sector:'')+'</summary><form id="scope"><p>Gestão geral vê as três cidades. Gestão municipal vê uma cidade. Secretaria vê apenas sua fila. Todos os acessos são simulados.</p><div class="fields">'+select('Perfil','profile',['Gestão geral','Gestão municipal','Secretaria'],db.profile)+select('Município','city',cities,db.city)+select('Secretaria','sector',sectors,db.sector)+'</div>'+submit('Aplicar perfil')+'</form></details>';
}
function metrics(rows){
 const data=[['Registradas',rows.length],['Em aberto',rows.filter(c=>c.step<2).length],['Vencidas',rows.filter(late).length],['Resolvidas',rows.filter(c=>c.step===2).length]];
 return '<dl class="stats">'+data.map(([label,n])=>'<div><dt>'+label+'</dt><dd>'+n+'</dd></div>').join('')+'</dl>';
}
function filterForm(){
 const optsCity=db.profile==='Gestão geral'?['Todas',...cities]:[db.city];
 return '<form id="filter" class="fields">'+select('Município','city',optsCity,filters.city)+select('Categoria','category',['Todas',...categories],filters.category)+select('Situação','stage',['Todas',...stages,'Prazo vencido'],filters.stage)+select('Período','period',['Todo o histórico','Últimos 30 dias','Últimos 7 dias'],filters.period)+'<label>Buscar protocolo ou bairro<input name="q" maxlength="64" value="'+esc(filters.q||'')+'"></label><div>'+submit('Filtrar')+btn('Limpar','clear')+'</div></form>';
}
function filtered(){
 const f=filters,days={'Últimos 7 dias':7,'Últimos 30 dias':30}[f.period];
 return scope().filter(c=>(!f.city||f.city==='Todas'||c.city===f.city)&&(!f.category||f.category==='Todas'||c.category===f.category)&&(!f.stage||f.stage==='Todas'||stages[c.step]===f.stage||f.stage==='Prazo vencido'&&late(c))&&(!days||Date.now()-c.created<day*days)&&(!f.q||(c.id+' '+c.area).toLowerCase().includes(f.q.toLowerCase().trim())));
}
function list(rows,staff){
 return rows.length?'<div class="queue">'+rows.map(c=>'<a href="#'+(staff?'atender':'caso')+'/'+c.id+'"><strong>'+c.id+'</strong><span>'+c.category+'<small>'+c.area+' · '+c.city+'</small></span>'+badge(c)+'<span>'+esc(c.agent||'Sem responsável')+'<small>'+due(c)+'</small></span></a>').join('')+'</div>':'<p class="cartao">Nenhuma denúncia neste recorte.</p>';
}
function team(){
 const r=filtered();page=Math.min(page,Math.max(0,Math.ceil(r.length/10)-1));
 screen('Painel de denúncias',profile()+filterForm()+metrics(r)+nav('painel','Inteligência territorial',true)+nav('atividades','Atividades da equipe')+list(r.slice(page*10,page*10+10),true)+(r.length>10?'<div class="pager">'+(page?btn('Anterior','prev'):'')+' Página '+(page+1)+' de '+Math.ceil(r.length/10)+' '+((page+1)*10<r.length?btn('Próxima','next'):'')+'</div>':''),'equipe');
}
function mine(){
 if(!db.user)return auth();
 const rows=db.cases.filter(c=>c.owner===db.user);
 screen('Minhas denúncias','<p>Olá, '+esc(db.accounts[db.user])+'. Aqui aparecem apenas os registros da sua conta.</p>'+nav('nova','Nova denúncia',true)+btn('Sair da conta','logout')+
 (rows.some(c=>c.notice)?'<p role="status" class="cartao">Há atualizações em '+rows.filter(c=>c.notice).map(c=>c.id).join(', ')+'. Abra o caso para conferir.</p>':'')+list(rows,false),'minhas');
}
function detail(c,staff){
 if(!c||(staff?!scope().includes(c):c.owner&&c.owner!==db.user))return screen('Caso indisponível','<p>Verifique o protocolo ou o perfil selecionado.</p>'+nav(staff?'equipe':'inicio','Voltar'));
 if(!staff&&c.owner){c.notice=false;save()}
 let action='';
 if(staff&&c.step<2){
  action='<form id="manage" class="cartao"><h2>Encaminhamento</h2><div class="fields">'+select('Secretaria','sector',sectors,c.sector)+select('Responsável','agent',['Sem responsável','Ana Costa','Lucas Lima','Bia Melo'],c.agent)+select('Prioridade','priority',['Normal','Alta','Urgente'],c.priority)+'</div><label>Justificativa interna<textarea name="note" maxlength="300" rows="2" required>Atendimento de demonstração</textarea></label>'+submit('Salvar encaminhamento')+'<button class="botao botao--primario" name="step" value="'+(c.step+1)+'">'+(c.step?'Marcar como resolvida':'Iniciar análise')+'</button><button class="botao botao--secundario" name="step" value="3">Arquivar</button></form>';
 }else if(!staff&&c.step===2&&!c.rating){
  action='<form id="review" class="cartao"><h2>O problema foi resolvido?</h2>'+select('Nota do atendimento','rating',[5,4,3,2,1])+submit('Avaliar')+select('Motivo para reabrir','reason',['Problema persiste','Solução incompleta','Problema voltou'])+'<button name="reopen" class="botao botao--secundario">Reabrir denúncia</button></form>';
 }
 const info='<section class="cartao">'+badge(c)+'<h2>'+c.category+' · '+c.city+'</h2><p>Secretaria de '+c.sector+' · '+due(c)+'</p>'+(staff||c.owner?'<p>'+esc(c.location)+' · '+c.area+'</p><p>'+esc(c.description)+'</p>'+(c.photo?'<img class="foto" alt="Imagem da ocorrência fictícia" src="'+c.photo+'">':''):'')+(c.rating?'<p>Nota registrada · '+c.rating+'/5</p>':'')+'<h2>Histórico</h2><ol>'+c.history.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol>'+(staff&&c.notes.length?'<h2>Notas internas</h2><p>'+c.notes.map(esc).join('<br>')+'</p>':'')+'</section>';
 screen('Denúncia '+c.id,info+action+(staff?nav('equipe','Voltar à fila')+(!c.owner||c.owner===db.user?nav('caso/'+c.id,'Ver como cidadão'):''):nav(c.owner?'minhas':'consultar',c.owner?'Minhas denúncias':'Outro protocolo')+nav('equipe','Simular atendimento')),staff?'equipe':'minhas');
}
function bars(rows,field,labels){
 const counts=labels.map(x=>rows.filter(c=>c[field]===x).length),max=Math.max(1,...counts);
 return labels.map((x,i)=>'<div class="bar"><span>'+(field==='step'?stages[x]:x)+'</span><i style="width:'+counts[i]*100/max+'%"></i><b>'+counts[i]+'</b></div>').join('');
}
function summary(rows){
 return '<div class="queue">'+cities.map(city=>{
 const group=rows.filter(c=>c.city===city),n=group.length;if(!n)return '';
 const done=group.filter(c=>c.step===2).length;
 return '<div><strong>'+city+'</strong><span>'+n+' registros</span><span>'+done+' resolvidos</span><b>'+Math.round(done*100/n)+'% de resolução</b></div>';
 }).join('')+'</div>';
}
function dashboard(publicView){
 const r=publicView?db.cases:filtered();
 const charts='<div class="charts"><section class="cartao"><h2>Por categoria</h2>'+bars(r,'category',categories)+'</section><section class="cartao"><h2>Por situação</h2>'+bars(r,'step',[0,1,2,3])+'</section></div>';
 screen(publicView?'Transparência por município':'Inteligência territorial',(publicView?'<p>Totais fictícios desta aba, sem dados individuais.</p>':profile()+filterForm())+metrics(r)+summary(r)+(!publicView?'<div class="exports">'+btn('Baixar CSV','csv')+btn('Imprimir / salvar PDF','print')+'</div>':'')+charts+(!publicView?'<section class="cartao"><h2>Mapa de calor</h2><p>Concentração de denúncias fictícias · '+r.filter(c=>c.lat!=null).length+' pontos. Do azul ao vermelho, a concentração aumenta.</p><div id="map"></div></section>':''),publicView?'indicadores':'painel');
 if(publicView)return;
 baseMap();const overlay=L.geoJSON(limites,{filter:f=>r.some(c=>c.city===f.properties.nome),style:{color:'#08746a',fillOpacity:.12,weight:2}}).addTo(map);
 if(overlay.getBounds().isValid())map.fitBounds(overlay.getBounds(),{padding:[12,12]});else map.setView([-6.1,-35.2],9);
 const points=r.filter(c=>c.lat!=null).map(c=>[c.lat,c.lon,.75]);
 L.heatLayer(points,{radius:24,blur:17,maxZoom:12,minOpacity:.5}).addTo(map);
}
function csv(){
 const r=filtered(),lines=[['Município','Categoria','Total','Em aberto','Resolvidas','Arquivadas','Vencidas']];
 for(const city of cities)for(const cat of categories){
  const a=r.filter(c=>c.city===city&&c.category===cat);
  if(a.length)lines.push([city,cat,a.length,a.filter(c=>c.step<2).length,a.filter(c=>c.step===2).length,a.filter(c=>c.step===3).length,a.filter(late).length]);
 }
 const a=document.createElement('a');a.download='cidadaon-demonstracao.csv';a.href=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(row=>row.join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
}
function render(){
 if(map){map.remove();map=null;mark=null}
 const [route,num]=location.hash.slice(1).split('/'),c=db.cases.find(v=>v.id===num);
 main.dataset.page=route||'inicio';
 $('#account').innerHTML=(db.user?nav('minhas','Minhas denúncias'):nav('login','Entrar')+nav('cadastro','Criar conta'))+nav('equipe','Área da equipe',true);
 switch(route){
 case 'cadastro':auth(true);break;
 case 'login':auth();break;
 case 'confirmar':
  if(!pending){auth(true);break}
  screen('Confirmar cadastro','<form class="cartao narrow" id="confirm"><p>Caixa de entrada simulada de '+esc(pending.alias)+'@example.invalid</p><p>Código de teste <code>15302648</code></p><label>Código de confirmação<input name="code" inputmode="numeric" value="15302648" required></label>'+error+submit('Confirmar código')+'</form>','minhas');break;
 case 'minhas':mine();break;
 case 'registrar':case 'nova':register(route==='nova');break;
 case 'recibo':
  if(!c||c.owner&&c.owner!==db.user){go('inicio');break}
  screen('Denúncia de teste registrada','<div class="cartao"><p>Protocolo desta aba</p><code>'+c.id+'</code><p>Secretaria de '+c.sector+' · '+due(c)+'</p>'+nav('caso/'+c.id,c.owner?'Ver denúncia':'Acompanhar pelo protocolo',true)+nav('equipe','Simular atendimento')+'</div>');break;
 case 'consultar':
  screen('Acompanhar pelo protocolo','<form id="consulta" class="cartao narrow"><p>Consulte uma denúncia anônima desta aba. Para casos identificados, entre na área do cidadão.</p><label>Protocolo<input name="number" value="'+db.cases.find(c=>!c.owner).id+'" required maxlength="20"></label>'+error+submit('Consultar andamento')+'</form>');break;
 case 'equipe':team();break;
 case 'caso':case 'atender':detail(c,route==='atender');break;
 case 'painel':case 'indicadores':dashboard(route==='indicadores');break;
 case 'atividades':{
  const events=db.log.filter(l=>scope().some(c=>c.id===l.id));
  screen('Atividades da equipe','<section class="cartao">'+(events.length?events.map(l=>'<p>'+l.id+' · '+l.time+' · '+esc(l.action)+'</p>').join(''):'Nenhuma ação da equipe neste recorte. Abra uma denúncia e atualize a situação para ver o histórico.')+'</section>'+nav('equipe','Voltar à fila'),'equipe');break;
 }
 default:main.innerHTML=home;
  if(db.user)main.querySelector('.acao__texto').textContent='Consulte seus registros e acompanhe os avisos da equipe.';
 }
 window.scrollTo(0,0);main.focus({preventScroll:true});
}
main.addEventListener('submit',event=>{
 event.preventDefault();
 const f=event.target,data=Object.fromEntries(new FormData(f)),c=db.cases.find(v=>v.id===location.hash.split('/')[1]);
 const fail=s=>f.querySelector('[role=alert]').textContent=s;
 switch(f.id){
 case 'signup':
  if(Object.hasOwn(db.accounts,data.alias))return fail('Este identificador já existe. Escolha outro.');
  if(!data.nome.trim())return fail('Informe um nome fictício.');
  pending=data;go('confirmar');break;
 case 'confirm':
  if(data.code!=='15302648')return fail('Use o código da caixa de entrada simulada.');
  db.accounts[pending.alias]=pending.nome;db.user=pending.alias;pending=null;go('minhas');break;
 case 'login':db.user=data.alias;go('minhas');break;
 case 'new':{
  if(!data.description.trim()||!data.location.trim())return fail('Preencha o endereço e a descrição.');
  const num=id(db.cases.length+1),category=categories.indexOf(data.category);
  db.cases.unshift({...data,id:num,created:Date.now(),deadline:Date.now()+day*(3+category),history:['Recebida'],notes:[],step:0,priority:'Normal',agent:'',sector:sectors[category],owner:f.dataset.personal==='1'?db.user:null,lat:point?.[0],lon:point?.[1],photo});
  photo=null;filters={};page=0;go('recibo/'+num);break;
 }
 case 'consulta':{
  const row=db.cases.find(x=>!x.owner&&x.id===data.number.trim().toUpperCase());
  if(!row)return fail('Protocolo anônimo não encontrado nesta aba.');
  go('caso/'+row.id);break;
 }
 case 'scope':Object.assign(db,data);filters={};page=0;render();break;
 case 'filter':filters=data;page=0;render();break;
 case 'manage':{
  if(!scope().includes(c)||c.step>1)return;
  const changed=c.sector!==data.sector;
  c.sector=data.sector;c.agent=changed||data.agent==='Sem responsável'?'':data.agent;c.priority=data.priority;c.notes.push(data.note);
  if(changed)c.history.push('Transferida para '+c.sector);
  if(event.submitter.name==='step'){c.step=Number(event.submitter.value);c.history.push(stages[c.step])}
  c.notice=!!c.owner;db.log.unshift({id:c.id,time:new Date().toLocaleString('pt-BR'),action:db.profile+' · '+c.sector+' · '+stages[c.step]+' · '+c.priority});
  if(!scope().includes(c))go('equipe');else render();break;
 }
 case 'review':
  if(c.step!==2||c.rating)return;
  if(event.submitter.name==='reopen'){c.step=1;c.history.push('Reaberta · '+data.reason+' · Em análise')}else c.rating=Number(data.rating);
  render();break;
 }
 save();
});
main.addEventListener('click',e=>{
 switch(e.target.closest('[data-act]')?.dataset.act){
 case 'prev':page--;render();break;
 case 'next':page++;render();break;
 case 'clear':filters={};page=0;render();break;
 case 'remove':setPoint(null);break;
 case 'csv':csv();break;
 case 'print':window.print();break;
 case 'logout':db.user=null;save();go('inicio');break;
 }
});
$('#reset').onclick=()=>{if(confirm('Apagar os testes desta aba e restaurar as 300 denúncias fictícias?')){try{sessionStorage.removeItem(key)}catch{} location.hash='inicio';location.reload()}};
$('.atalho').onclick=e=>{e.preventDefault();main.focus()};
window.addEventListener('hashchange',render);
render();
