// Passeio: andar por setas, olhar em 360 graus, abrir e fechar quadros
const $=s=>document.querySelector(s),PARADAS=[2.4,-8,-16,-24,-32,-35.3],PI=Math.PI;
const E={i:0,x:0,y:1.68,z:PARADAS[0]+2.2,yaw:0,pit:.02,ox:0,oy:0,luz:1,perto:.08},vel={y:0,p:0};let anim=null,foco=null,arr=null,mouse=[0,0],virou=0,tGir=0;
const curva=t=>t*t*t*(t*(6*t-15)+10),lim=(v,a,b)=>Math.min(b,Math.max(a,v)),volta=a=>a-2*PI*Math.round(a/(2*PI)),perto=(alvo,de)=>de+volta(alvo-de);
function ir(para,seg=1.5,fim){const de={...E};vel.y=vel.p=0;if(calmo||celular)seg=.001;anim={de,para,seg,t0:performance.now(),fim}}
function parada(i){if(foco||i<0||i>=PARADAS.length)return;E.i=i;Som.passo();ir({z:PARADAS[i],x:0,y:1.68,yaw:perto(0,E.yaw),pit:i===5?.16:.02},1.7);hud();esconderDica();$('#ti').classList.add('some')}
const andar=d=>parada(E.i+d);
function girar(a){if(foco)return;const b=anim&&anim.para.yaw!==undefined?anim.para.yaw:E.yaw;const alvo=Math.round((b+a)/(PI/2))*PI/2;ir({...(anim?anim.para:{}),yaw:alvo,pit:.02},.9);esconderDica()}
const daqui=()=>quadros.filter(q=>Math.abs(q.z-PARADAS[E.i])<(E.i===5?5:3));
const nome=q=>q.dados.c||q.dados.t;
function hud(){$('#tr').disabled=E.i===0;$('#fr').disabled=E.i===PARADAS.length-1;setaF.visible=E.i<PARADAS.length-1;setaT.visible=E.i>0;const z=PARADAS[E.i];setaF.position.set(0,1.36,z-2.9);setaT.position.set(0,1.36,z+2.9)}
const rumo=q=>Math.atan2(-(q.s*W-E.x),-(q.z-E.z));   // direção do quadro vista daqui
let chL,chR;function chips(){let l=null,r=null;if(!anim&&!foco)for(const q of daqui()){const d=volta(rumo(q)-E.yaw);if(Math.abs(d)<.5)continue;if(d>0){if(!l||d<l[1])l=[q,d]}else if(!r||d>r[1])r=[q,d]}
 const set=(el,v,seta)=>{const q=v&&v[0];el.classList.toggle('some',!q);if(q&&el.dataset.q!==nome(q)){el.dataset.q=nome(q);el.innerHTML='';const a=document.createElement('span');a.textContent=nome(q);const s=`<svg viewBox="0 0 24 24"><path d="${seta}"/></svg>`;el.innerHTML=el.id==='le'?s:'';el.append(a);if(el.id==='ld')el.insertAdjacentHTML('beforeend',s)}};set($('#le'),l,'m15 18-6-6 6-6');set($('#ld'),r,'m9 18 6-6-6-6');chL=l&&l[0];chR=r&&r[0]}
const olhar=q=>{if(q)ir({yaw:perto(rumo(q),E.yaw),pit:.05},.9);esconderDica()};
$('#le').onclick=()=>olhar(chL);$('#ld').onclick=()=>olhar(chR);$('#fr').onclick=()=>andar(1);$('#tr').onclick=()=>andar(-1);$('#ge').onclick=()=>girar(PI/2);$('#gd').onclick=()=>girar(-PI/2);
function esconderDica(){$('#di').classList.add('some')}

/* ---------- abrir um quadro ---------- */
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),ok='<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>';
function painel(p){const demo=window.DEMOS&&DEMOS[p.k];let a='';if(demo)a+=`<button data-demo="${p.k}" class="b">${demo.b||'Testar a demo'}</button>`;if(p.u)a+=`<a class="b" href="${p.u}" target="_blank" rel="noopener">${demo?'Ver projeto completo':esc(p.ut)}</a>`;if(p.u2)a+=`<a class="b" href="${p.u2}" target="_blank" rel="noopener">${esc(p.ut2)}</a>`;if(p.u3)a+=`<a class="b" href="${p.u3}" target="_blank" rel="noopener">${esc(p.ut3)}</a>`;
 $('#pa').innerHTML=`<h2>${esc(p.t)}</h2><p>${esc(p.d)}</p><div class="ac">${a}</div>${p.n?`<div class="n"><b>${esc(p.n)}</b><span>${esc(p.l)}</span></div>`:''}${p.f.length?`<ul>${p.f.map(x=>`<li>${ok}${esc(x)}</li>`).join('')}</ul>`:''}${p.s?`<p class="s">${esc(p.s)}</p>`:''}${p.o?`<p class="o">${esc(p.o)}</p>`:''}${p.fechado?`<p class="o">${esc(p.fechado)}</p>`:''}`;$('#pa').scrollTop=0}
$('#pa').addEventListener('click',e=>{const d=e.target.closest('[data-demo]');if(d){e.preventDefault();abrirDemo(d.dataset.demo)}});
function abrir(q){if(foco===q)return;Som.abrir();const antes=foco?foco.antes:{x:E.x,y:1.68,z:PARADAS[E.i],yaw:E.yaw,pit:.02};if(foco)soltar(foco.q);foco={q,antes};E.i=PARADAS.reduce((m,z,i)=>Math.abs(z-q.z)<Math.abs(PARADAS[m]-q.z)?i:m,0);if(q.dados.k==='contato')E.i=5;antes.z=PARADAS[E.i];
 painel(q.dados);if(celular){let im=q.te.material.map.image;im=im.toDataURL?im.toDataURL('image/webp',.9):im.src||arqTela(q.dados.k);$('#qi').src=im;$('#qi').alt='Tela do projeto: '+nome(q);$('#qm').classList.add('on')}document.body.classList.add('foco');$('#pa').classList.add('on');$('#vo').classList.add('on');const mob=innerWidth<=760,pw=mob?0:$('#pa').offsetWidth,ph=mob?innerHeight*.54-30:0,fv=Math.tan(cam.fov*PI/360),fh=fv*cam.aspect,d=Math.max((QW+.9)/2/(fh*(1-pw/innerWidth)),(QH+.9)/2/(fv*(1-ph/innerHeight)))+.35;
 if(celular){E.x=0;E.z=PARADAS[E.i];E.yaw=perto(rumo(q),E.yaw);E.pit=.02;anim=null;hud();setTimeout(()=>$('#vo').focus({preventScroll:true}),50);return}
 ir({x:q.s*(W-.1-Math.min(d,6.5)),y:ALT,z:q.z,yaw:perto(-q.s*PI/2,E.yaw),pit:0,ox:pw/2,oy:ph/2,luz:.38,perto:Math.max(.08,Math.min(d,6.5)-.75)},1.4,()=>tocar(q));setTimeout(()=>$('#vo').focus({preventScroll:true}),50)}
function fechar(){if(!foco)return;Som.fechar();const {q,antes}=foco;soltar(q);foco=null;$('#qm').classList.remove('on');hud();document.body.classList.remove('foco');$('#pa').classList.remove('on');$('#vo').classList.remove('on');ir(celular?{...antes,x:0,yaw:perto(rumo(q),E.yaw)}:{...antes,x:0,yaw:perto(-q.s*PI/2,E.yaw),ox:0,oy:0,luz:1,perto:.08},1.2);cv.focus({preventScroll:true})}
$('#vo').onclick=fechar;
const videos={};window.chegouVideo=(k,b)=>{const q=quadros.find(q=>q.dados.k===k),v=document.createElement('video');v.muted=v.loop=v.playsInline=true;v.src=URL.createObjectURL(new Blob([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],{type:'video/mp4'}));const t=new THREE.VideoTexture(v);t.encoding=THREE.sRGBEncoding;videos[k]={v,t};if(foco&&foco.q===q)tocar(q)};
function tocar(q){const k=q.dados.k;if(!q.dados.v||calmo||!foco||foco.q!==q)return;const o=videos[k];if(!o){if(!q.ped){q.ped=1;const s=document.createElement('script');s.src=`dados/video-${k}.js`;document.body.append(s)}return}o.v.play().then(()=>{if(foco&&foco.q===q)q.te.material.map=o.t}).catch(()=>{})}
function soltar(q){const o=videos[q.dados.k];if(o)o.v.pause();q.te.material.map=q.tex}

/* ---------- mouse, toque, rolagem, teclado ---------- */
const raio=new THREE.Raycaster,pt=new THREE.Vector2;function mira(x,y){const w=innerWidth,h=innerHeight;pt.set((x/w)*2-1,-(y/h)*2+1);raio.setFromCamera(pt,cam);const l=raio.intersectObjects(alvos.filter(a=>a.userData.q||a.parent.visible),false).filter(h=>h.distance<17);return l[0]&&l[0].object.userData}
const dedos=new Set;cv.addEventListener('pointerdown',e=>{dedos.add(e.pointerId);cv.setPointerCapture(e.pointerId);arr={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,m:0,t:performance.now()};vel.y=vel.p=0});
cv.addEventListener('pointermove',e=>{mouse=[e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1];if(!arr){if(e.pointerType==='mouse'){const u=foco?null:mira(e.clientX,e.clientY);cv.classList.toggle('cl',!!u);sobre=u&&u.q||null;sobreSeta=u&&u.seta||0}return}
 const dx=e.clientX-arr.x,dy=e.clientY-arr.y;arr.x=e.clientX;arr.y=e.clientY;arr.m=Math.max(arr.m,Math.hypot(e.clientX-arr.x0,e.clientY-arr.y0));if(foco||arr.m<7)return;cv.classList.add('ar');if(anim){if(anim.para.z!==undefined){delete anim.para.yaw;delete anim.para.pit}else anim=null}const k=cam.fov*PI/180/innerHeight*1.15;E.yaw+=dx*k;E.pit=lim(E.pit+dy*k,-.7,.95);vel.y=dx*k*60;vel.p=dy*k*60;virou+=Math.abs(dx);if(virou>160)esconderDica();$('#ti').classList.add('some')});
let sobre=null,sobreSeta=0;function solta(e){dedos.delete(e.pointerId);cv.classList.remove('ar');if(!arr)return;const m=arr.m;arr=null;if(e.type==='pointercancel')return;if(m<7){vel.y=vel.p=0;const u=mira(e.clientX,e.clientY);if(foco){if(!u||u.q!==foco.q)fechar()}else if(u&&u.seta)andar(u.seta);else if(u&&u.q)abrir(u.q)}}
cv.addEventListener('pointerup',solta);cv.addEventListener('pointercancel',solta);
let trava=0;addEventListener('wheel',e=>{if(e.target.closest&&e.target.closest('#pa,dialog'))return;const n=performance.now();if(n<trava||Math.abs(e.deltaY)<8)return;trava=n+950;if(foco)fechar();else andar(e.deltaY>0?1:-1)},{passive:true});
addEventListener('keydown',e=>{if(document.querySelector('dialog[open]'))return;const k=e.key;if(k==='Escape')return fechar();if(foco)return;if(k==='ArrowUp'||k==='w'||k==='W')andar(1);else if(k==='ArrowDown'||k==='s'||k==='S')andar(-1);else if(k==='ArrowLeft'||k==='a'||k==='A')girar(PI/2);else if(k==='ArrowRight'||k==='d'||k==='D')girar(-PI/2);else if(k==='Enter'&&document.activeElement===cv){const q=daqui().sort((a,b)=>Math.abs(volta(rumo(a)-E.yaw))-Math.abs(volta(rumo(b)-E.yaw)))[0];if(q)abrir(q)}else return;if(k.startsWith('Arrow'))e.preventDefault()});

/* ---------- menu ---------- */
const abrirK=k=>{$('#li').close();$('#ti').classList.add('some');abrir(quadros.find(q=>q.dados.k===k))};
$('#ls').innerHTML=PROJETOS.map(p=>`<button data-k="${p.k}">${esc(p.t)}<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg></button>`).join('');$('#ls').onclick=e=>{const b=e.target.closest('button');if(b)abrirK(b.dataset.k)};
$('#bl').onclick=()=>$('#li').showModal();$('#fe').onclick=()=>$('#li').close();$('#bc').onclick=()=>abrirK('contato');$('#in').onclick=()=>abrirK('sobre');

/* ---------- laço principal ---------- */
let par=false,ult=0,som=0,qd0=0,pausa=false;
function quadroTela(n){requestAnimationFrame(quadroTela);if(document.hidden||pausa||(celular&&foco)){ult=n;return}if(celular&&!arr&&!anim&&Math.abs(vel.y)<.02&&(par=!par)&&n-ult<25)return;const dt=Math.min(.05,(n-ult)/1000||.016);
 // mede só quando está andando em ritmo cheio; se pesar, baixa a resolução até um limite que ainda dá para ler
 const chao=celular?1:.75;if(ult&&n-ult<250&&(!celular||arr)){som+=n-ult;if(++qd0===(celular?30:70)){const m=som/qd0;som=qd0=0;if(m>27){if(dpr>chao){dpr=Math.max(chao,dpr*.82);medir()}else if(celular&&!leve){leve=true;raios.forEach((r,i)=>{if(i%2)cena.remove(r)})}}}}ult=n;
 if(anim){const a=anim,t=lim((n-a.t0)/1000/a.seg,0,1),k=curva(t);for(const c in a.para)E[c]=a.de[c]+(a.para[c]-a.de[c])*k;if(t>=1){anim=null;a.fim&&a.fim()}}
 else if(!arr&&!foco){E.yaw+=vel.y*dt;E.pit=lim(E.pit+vel.p*dt,-.7,.95);const f=Math.exp(-dt*5);vel.y*=f;vel.p*=f}
 aplicar();quadros.forEach(q=>{const f=foco&&foco.q===q,al=f?1:sobre===q?.22:0;q.a=(q.a||0)+(al-(q.a||0))*Math.min(1,dt*6);q.corpo.position.z=q.a*.22;const tx=f?mouse[0]*.09:0,ty=f?mouse[1]*.06:0;q.corpo.rotation.y+=(tx-q.corpo.rotation.y)*Math.min(1,dt*5);q.corpo.rotation.x+=(ty-q.corpo.rotation.x)*Math.min(1,dt*5);q.lq.material.opacity=.42*(foco?(f?1:.3):1)+(sobre===q&&!foco?.22:0)});
 const ts=calmo?0:n/1000,pu=Math.sin(ts*2.4)*.05;[[setaF,1],[setaT,-1]].forEach(([s,d])=>{const v=foco||anim?0:sobreSeta===d?1.15:.95;s.userData.v=(s.userData.v||0)+(v-(s.userData.v||0))*Math.min(1,dt*7);s.userData.op(s.userData.v,ts);s.position.y=1.36+pu;s.position.z=PARADAS[E.i]-d*(2.9+pu*.8);s.scale.setScalar(sobreSeta===d?.66:.6)});chips();desenhar(n/1000)}
let luzAnt=1,leve=false;function aplicar(){cam.position.set(E.x,E.y,E.z);cam.rotation.set(E.pit,E.yaw,0);if(cam.near!==E.perto){cam.near=E.perto;cam.updateProjectionMatrix()}if(E.ox||E.oy)cam.setViewOffset(innerWidth,innerHeight,E.ox,E.oy,innerWidth,innerHeight);else if(cam.view)cam.clearViewOffset();cam.updateMatrixWorld();if(E.luz!==luzAnt){luzAnt=E.luz;luzes(E.luz)}}
addEventListener('resize',()=>{if(foco){const q=foco.q,a=foco.antes;foco=null;abrir(q);foco.antes=a}});
const ca=$('#ca');carga.onProgress=(u,a,b)=>ca.style.setProperty('--p',.1+.6*a/b);
Promise.all([new Promise(r=>{if(imagensProntas)r();carga.onLoad=r;setTimeout(r,8000)}),document.fonts?Promise.race([document.fonts.load('800 60px Manrope'),new Promise(r=>setTimeout(r,1200))]):0]).then(()=>{criarPlacas();hud();chips();aplicar();ca.style.setProperty('--p',.9);
 setTimeout(()=>{desenhar(0);R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=true;ca.style.setProperty('--p',1);ca.classList.add('ok');requestAnimationFrame(quadroTela);ir({z:PARADAS[0]},calmo?.01:2.6);window.pronto=true;setTimeout(()=>trazerCalatheas().then(()=>{R.shadowMap.needsUpdate=true}),celular?900:100)},60)}).catch(e=>{console.error(e);ca.firstElementChild.textContent='Seu navegador não abriu o 3D. Veja os projetos na lista.';ca.style.pointerEvents='none'});
window.pausa3d=v=>pausa=v;const dm=$('#dm');$('#df').onclick=()=>dm.close();dm.addEventListener('close',()=>{if(!dm.open){pausa=false;Som.baixar(false);$('#dc').innerHTML=''}});
const bs=$('#bs'),mostraSom=()=>{bs.setAttribute('aria-pressed',Som.ligado);bs.classList.toggle('mudo',!Som.ligado);bs.setAttribute('aria-label',Som.ligado?'Silenciar o som':'Ligar o som')};bs.onclick=()=>{Som.alternar();mostraSom()};mostraSom();
