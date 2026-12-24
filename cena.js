// Cena: arquitetura, luz, plantas, ipê, água. Medidas em metros.
const W=4.6,PE=3.9,RY=2.35,VAO=8,NV=6,FIM=4-VAO*NV;              // meia largura, altura da parede, altura do arco, vão, nº de vãos
const celular=matchMedia('(max-width:760px),(pointer:coarse)').matches,calmo=matchMedia('(prefers-reduced-motion: reduce)').matches;
const V=(x,y,z)=>new THREE.Vector3(x,y,z),juntar=l=>THREE.BufferGeometryUtils.mergeBufferGeometries(l.map(g=>g.index?g.toNonIndexed():g));
const cv=document.getElementById('c'),R=new THREE.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance'});
R.debug.checkShaderErrors=/[?&]erros/.test(location.search);R.outputEncoding=THREE.LinearEncoding;R.shadowMap.enabled=true;R.shadowMap.type=celular?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;
const cena=new THREE.Scene;cena.background=new THREE.Color(1.5,1.32,1.02);cena.fog=new THREE.Fog('#b98448',22,120);
const cam=new THREE.PerspectiveCamera(60,1,.08,120);cam.rotation.order='YXZ';
{const p=new THREE.PMREMGenerator(R);cena.environment=p.fromScene(new THREE.RoomEnvironment,.04).texture;p.dispose()}
const U={t:{value:0},luz:{value:1}};
const std=(o)=>{const m=new THREE.MeshStandardMaterial({roughness:.9,envMapIntensity:.24,...o});MATS.push([m,m.envMapIntensity]);return m},MATS=[];
const malha=(g,m,x=0,y=0,z=0,s=true)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=s;o.receiveShadow=true;cena.add(o);return o};
// repete a textura pelas coordenadas do mundo, para a parede não esticar
function uvMundo(g,e){const p=g.attributes.position,n=g.attributes.normal,u=[];for(let i=0;i<p.count;i++){const a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i)),c=Math.abs(n.getZ(i)),x=p.getX(i),y=p.getY(i),z=p.getZ(i);a>b&&a>c?u.push(z/e,y/e):b>c?u.push(x/e,z/e):u.push(x/e,y/e)}g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));return g}

/* ---------- sombra suave (PCSS): quanto mais longe do objeto, mais macia ---------- */
const DIR=V(.52,-1,-.2).normalize();
if(!celular){let c=THREE.ShaderChunk.shadowmap_pars_fragment;
 c=c.replace('#ifdef USE_SHADOWMAP',`#ifdef USE_SHADOWMAP
 vec2 disco(int i,float a){float r=sqrt((float(i)+.5)/14.),t=float(i)*2.39996+a;return r*vec2(cos(t),sin(t));}
 float PCSS(sampler2D m,vec4 sc){vec3 c=sc.xyz;float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;vec2 esc=vec2(1./13.,1./56.);float n=0.,s=0.;
  for(int i=0;i<14;i++){float d=unpackRGBAToDepth(texture2D(m,c.xy+disco(i,a)*esc*.32));if(d<c.z-.0006){s+=d;n+=1.;}}
  if(n<1.)return 1.;float pen=clamp((c.z-s/n)*30.*.055,.018,.42);float v=0.;for(int i=0;i<14;i++)v+=step(c.z-.0006,unpackRGBAToDepth(texture2D(m,c.xy+disco(i,a)*esc*pen)));return v/14.;}`)
 .replace('#if defined( SHADOWMAP_TYPE_PCF )','if(frustumTest)return PCSS(shadowMap,shadowCoord);\n#if defined( SHADOWMAP_TYPE_PCF )');
 THREE.ShaderChunk.shadowmap_pars_fragment=c}
const sol=new THREE.DirectionalLight('#ffce8a',3.7);sol.castShadow=true;sol.position.set(0,0,-20).addScaledVector(DIR,-16);sol.target.position.set(0,0,-20);
Object.assign(sol.shadow.camera,{left:-28,right:28,top:6.5,bottom:-6.5,near:1,far:31});sol.shadow.mapSize.set(4096,celular?1024:2048);sol.shadow.bias=-.0014;sol.shadow.normalBias=.06;
sol.shadow.camera.up.set(1,0,0);cena.add(sol,sol.target);
const hemi=new THREE.HemisphereLight('#ffe9c8','#9a5f34',.3);cena.add(hemi);
const rebate=new THREE.DirectionalLight('#ffb673',.24);rebate.position.set(6,-3,8);cena.add(rebate);

/* ---------- paredes, abóbada, arcos ---------- */
const mP=std({color:'#fff',map:T.rebocoCor,bumpMap:T.reboco,bumpScale:.012,side:THREE.DoubleSide}),mArco=std({color:'#f3e3c9',bumpMap:T.reboco,bumpScale:.008,map:T.rebocoCor}),
 mBronze=std({color:'#6b4a26',metalness:.85,roughness:.38,envMapIntensity:1}),mMad=std({color:'#3a2415',roughness:.42,envMapIntensity:.7}),mPedra=std({color:'#d8c9b2',map:T.pedra,bumpMap:T.pedra,bumpScale:.05,roughness:.95});
const ZM=(4+FIM)/2,COMP=4-FIM;
for(const s of[-1,1]){const g=new THREE.PlaneGeometry(COMP,PE+.3);g.rotateY(-s*Math.PI/2);malha(uvMundo(g.translate(s*W,PE/2-.15,ZM),2.4),mP)}
// anteparo invisível: não deixa o sol vazar nos cantos
{const m=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false});for(const s of[-1,1])malha(new THREE.BoxGeometry(.5,PE+1.2,COMP+1),m,s*(W+.3),(PE+1.2)/2-.6,ZM)}
const frontal=(z,n)=>{const f=new THREE.Shape;f.moveTo(-W,-.3);f.lineTo(W,-.3);f.lineTo(W,PE);f.absellipse(0,PE,W,RY,0,Math.PI);const g=new THREE.ShapeGeometry(f,48);if(n<0)g.rotateY(Math.PI);malha(uvMundo(g.translate(0,0,z),2.4),mP)};frontal(FIM,1);frontal(4,-1);
const el=(a,k=0)=>[(W+k)*Math.cos(a),PE+(RY+k)*Math.sin(a)];
function abobada(z0,z1,a0,a1){const p=[],n=[],q=[],N=Math.max(4,Math.round((a1-a0)*14));for(let i=0;i<=N;i++){const a=a0+(a1-a0)*i/N,[x,y]=el(a),m=V(-Math.cos(a)/W,-Math.sin(a)/RY,0).normalize();for(const z of[z0,z1]){p.push(x,y,z);n.push(m.x,m.y,0)}if(i<N){const b=i*2;q.push(b,b+2,b+1,b+1,b+2,b+3)}}const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setIndex(q);return uvMundo(g,2.4)}
const A0=.62,A1=Math.PI-.62,LAR=2.3,teto=[],ferro=[],PANOS=4;
for(let b=0;b<NV;b++){const zc=-VAO*b,za=zc+VAO/2,zb=zc-VAO/2,s0=zc+LAR/2,s1=zc-LAR/2;teto.push(abobada(za,s0,0,Math.PI),abobada(s1,zb,0,Math.PI),abobada(s0,s1,0,A0),abobada(s0,s1,A1,Math.PI));
 const arcoG=(z,r)=>{const c=new THREE.CatmullRomCurve3(Array.from({length:15},(_,i)=>{const [x,y]=el(A0+(A1-A0)*i/14);return V(x,y,z)}));return new THREE.TubeGeometry(c,28,r,8)};
 ferro.push(arcoG(s0,.085),arcoG(s1,.085));for(let i=0;i<=PANOS;i++){const [x,y]=el(A0+(A1-A0)*i/PANOS),g=new THREE.CylinderGeometry(.045,.045,LAR,8);g.rotateX(Math.PI/2);ferro.push(g.translate(x,y,zc))}}
malha(juntar(teto),mP);malha(juntar(ferro),mBronze);
const colunas=[],perfil=[[.36,0],[.36,.1],[.33,.14],[.3,.2],[.24,.27],[.215,.36],[.225,1.6],[.2,PE-.42],[.21,PE-.38],[.24,PE-.33],[.3,PE-.2],[.34,PE-.14],[.34,PE]].map(p=>new THREE.Vector2(...p));
for(let b=0;b<=NV;b++){const z=4-VAO*b+(b===0?-.02:b===NV?.02:0);for(const s of[-1,1])colunas.push(new THREE.LatheGeometry(perfil,28).translate(s*(W-.12),0,z));const c=new THREE.CatmullRomCurve3(Array.from({length:25},(_,i)=>{const [x,y]=el(Math.PI*i/24,-.12);return V(x,y,z)}));colunas.push(new THREE.TubeGeometry(c,60,.2,14))}
malha(uvMundo(juntar(colunas),1.6),mArco);
{const r=[];for(const s of[-1,1]){const f=new THREE.Shape;f.moveTo(0,0);f.lineTo(.07,0);f.lineTo(.07,.15);f.quadraticCurveTo(.06,.21,0,.22);const g=new THREE.ExtrudeGeometry(f,{depth:COMP,bevelEnabled:false,curveSegments:6});if(s>0)g.scale(-1,1,1);r.push(g.translate(s*W,0,FIM))}const m=malha(juntar(r),mMad);m.material=mMad.clone();m.material.side=THREE.DoubleSide;MATS.push([m.material,.7])}
// sombra de contato: escurece onde as superfícies se encontram
const mAO=(t,o)=>new THREE.MeshBasicMaterial({map:t,color:'#2a1608',transparent:true,opacity:o,depthWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:-2});
const ao=(w,h,o,f)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mAO(T.faixa,o));f(m);m.renderOrder=1;cena.add(m)};
for(const s of[-1,1]){ao(COMP,1.1,.34,m=>{m.rotation.y=-s*Math.PI/2;m.position.set(s*(W-.012),.55,ZM)});ao(COMP,1.3,.42,m=>{m.rotation.set(-Math.PI/2,0,s*Math.PI/2);m.rotation.order='XYZ';m.position.set(s*(W-.65),.006,ZM)});ao(COMP,.9,.22,m=>{m.rotation.set(0,-s*Math.PI/2,Math.PI);m.position.set(s*(W-.012),PE-.45,ZM)})}
const contato=(x,z,r,o=.62)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(r*2,r*2),mAO(T.mancha,o));m.rotation.x=-Math.PI/2;m.position.set(x,.008,z);m.renderOrder=1;cena.add(m)};

/* ---------- piso de madeira com reflexo do ambiente ---------- */
const ZA=-VAO*5-.2,RA=2.15;   // centro e raio do espelho d'água
const espelho=new THREE.Reflector(new THREE.PlaneGeometry(1,1),{textureWidth:16,textureHeight:16,clipBias:.003,multisample:0});espelho.rotation.x=-Math.PI/2;espelho.updateMatrixWorld();
espelho.getRenderTarget().texture.type=THREE.HalfFloatType;const UR={tR:{value:espelho.getRenderTarget().texture},mR:{value:espelho.material.uniforms.textureMatrix.value},t:U.t,tN:{value:T.ruido}};
const img=(k,cor)=>{const t=new THREE.TextureLoader(carga).load(TEX[k]);if(cor)t.encoding=THREE.sRGBEncoding;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t};
let imagensProntas=false;const somem=[],carga=new THREE.LoadingManager;carga.onLoad=()=>imagensProntas=true;
const mPiso=std({map:img('madeira_diffuse',1),bumpMap:img('madeira_bump'),bumpScale:.004,roughnessMap:img('madeira_roughness'),roughness:.72,envMapIntensity:.25,color:'#c89468'});
[mPiso.map,mPiso.bumpMap,mPiso.roughnessMap].forEach(t=>t.repeat.set(.42,.21));
mPiso.onBeforeCompile=s=>{Object.assign(s.uniforms,UR);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 mR;varying vec4 vR;varying vec3 vW;').replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;vR=mR*modelMatrix*vec4(position,1.);');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tR,tN;varying vec4 vR;varying vec3 vW;').replace('#include <fog_fragment>',`{vec2 q=vR.xy/vR.w;float d=texture2D(tN,vW.xz*.31).r-.5;q+=vec2(d*.006,0.);if(length(vW.xz-vec2(0.,${ZA.toFixed(2)}))<${(RA-.03).toFixed(2)})discard;vec3 r=vec3(0.);float k=0.;for(int i=-3;i<=3;i++)for(int j=-1;j<=1;j++){float w=1./(1.+float(i*i)*.22+float(j*j));r+=min(texture2D(tR,q+vec2(float(j)*.0022,float(i)*.0052)).rgb,vec3(1.6))*w;k+=w;}
 float f=pow(1.-clamp(dot(normalize(cameraPosition-vW),vec3(0.,1.,0.)),0.,1.),3.);gl_FragColor.rgb=mix(gl_FragColor.rgb,r/k,(.07+.5*f)*(1.25-roughnessFactor));if(!(gl_FragColor.r>=0.&&gl_FragColor.r<50.))gl_FragColor=vec4(.42,.26,.14,1.);}\n#include <fog_fragment>`)};
{const g=new THREE.PlaneGeometry(W*2,COMP,9,Math.round(COMP));g.rotateX(-Math.PI/2);g.translate(0,0,ZM);const p=g.attributes.position,u=g.attributes.uv;for(let k=0;k<p.count;k++)u.setXY(k,p.getX(k),-p.getZ(k));somem.push(malha(g,mPiso,0,0,0,false))}

/* ---------- espelho d'água com correnteza (flow map) ---------- */
{const b=new THREE.Mesh(new THREE.CircleGeometry(RA,72).rotateX(-Math.PI/2),std({color:'#1f2f27',roughness:1}));b.position.set(0,-.32,ZA);cena.add(b);
 const borda=new THREE.LatheGeometry([[RA-.06,-.34],[RA-.06,.12],[RA-.02,.17],[RA+.1,.19],[RA+.26,.17],[RA+.31,.11],[RA+.31,0]].map(p=>new THREE.Vector2(...p)),96);uvMundo(borda,1.1);const m=malha(borda,mPedra,0,0,ZA);m.material=mPedra.clone();m.material.side=THREE.DoubleSide;MATS.push([m.material,.35]);
 const agua=new THREE.ShaderMaterial({transparent:true,uniforms:{...UR,luz:U.luz},vertexShader:'uniform mat4 mR;varying vec4 vR;varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;vR=mR*vec4(vW.x,0.,vW.z,1.);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
 fragmentShader:`uniform sampler2D tR,tN;uniform float t,luz;varying vec4 vR;varying vec3 vW;float h(vec2 p){return texture2D(tN,p).r;}
 vec2 n(vec2 p){float e=.012;float a=h(p);return vec2(h(p+vec2(e,0.))-a,h(p+vec2(0.,e))-a);}
 void main(){vec2 c=vW.xz-vec2(0.,${ZA.toFixed(2)});float r=length(c);vec2 fl=normalize(vec2(-c.y,c.x)+c*.35)*.11/(.5+r*.35);float a=fract(t*.16),b=fract(t*.16+.5);vec2 g=mix(n(vW.xz*.23-fl*a),n(vW.xz*.23+.37-fl*b),abs(a-.5)*2.);
 float an=sin(r*17.-t*1.7)*.009*smoothstep(2.1,.5,r);g+=normalize(c)*an;vec3 v=normalize(cameraPosition-vW);float f=.12+.88*pow(1.-max(dot(v,normalize(vec3(-g.x*3.,1.,-g.y*3.))),0.),3.);
 vec3 re=texture2D(tR,vR.xy/vR.w+g*.16).rgb;vec3 fu=mix(vec3(.03,.075,.06),vec3(.12,.17,.11),smoothstep(1.2,2.1,r))*luz;float br=pow(max(0.,dot(normalize(vec3(-g.x*3.,1.,-g.y*3.)),normalize(v+vec3(-.45,.87,.17)))),220.)*3.*luz;gl_FragColor=vec4(mix(fu,re,clamp(f+.18,0.,1.))+vec3(1.,.85,.55)*br,.97);}`});
 const a=new THREE.Mesh(new THREE.CircleGeometry(RA-.05,72).rotateX(-Math.PI/2),agua);a.position.set(0,.03,ZA);cena.add(a);somem.push(a)}
// pedras com relevo de verdade (displacement)
function pedra(r,s){const g=new THREE.IcosahedronGeometry(r,celular?10:18),p=g.attributes.position,k=V();for(let i=0;i<p.count;i++){k.fromBufferAttribute(p,i);const n=k.clone().normalize(),a=(x,y)=>{const X=((x*40+s*31)%256+256)%256|0,Y=((y*40+s*17)%256+256)%256|0;return ruidoV[Y*256+X]-.5};const d=(a(n.x+n.z*.7,n.y)+a(n.y+n.x*.3,n.z))*.75;k.addScaledVector(n,d*r);k.y*=.62;p.setXYZ(i,k.x,k.y,k.z)}const g2=THREE.BufferGeometryUtils.mergeVertices((g.deleteAttribute('uv'),g.deleteAttribute('normal'),g),1e-4);g2.computeVertexNormals();return uvMundo(g2,.8)}
[[.55,.3,.42,1],[-.62,.12,.36,2],[.1,-.72,.44,3],[-1.35,1.15,.24,4],[1.5,-.75,.27,5],[1.12,1.3,.17,6]].forEach(([x,z,r,s])=>malha(pedra(r,s),mPedra,x,.04,ZA+z));

/* ---------- ipê-amarelo: galhos fractais, flores com alpha mask ---------- */
const mCasca=std({map:T.casca,bumpMap:T.casca,bumpScale:.02,roughness:1}),mFlor=std({map:T.ipe,alphaTest:.45,alphaToCoverage:true,side:THREE.DoubleSide,roughness:.75,emissive:'#ffb300',emissiveMap:T.ipe,emissiveIntensity:.22});
const vento=(m,f)=>{m.onBeforeCompile=s=>{s.uniforms.t=U.t;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float t;').replace('#include <begin_vertex>',`#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat fa=instanceMatrix[3].x*2.+instanceMatrix[3].z*1.7+instanceMatrix[0].x*9.;\n${f}\n#endif`)}};
vento(mFlor,'transformed.xy+=vec2(sin(t*1.1+fa),cos(t*.9+fa))*.018;');
{const gal=[],flor=[],q=new THREE.Quaternion,cima=V(0,1,0);semente=77;
 (function ramo(p,d,L,r,n){const fim=p.clone().addScaledVector(d,L),g=new THREE.CylinderGeometry(r*.68,r,L*1.03,n>4?12:n>2?7:5,1,true);q.setFromUnitVectors(cima,d);g.translate(0,L/2,0).applyQuaternion(q).translate(p.x,p.y,p.z);gal.push(g);
  if(n<=3)for(let i=0;i<(n?1:3);i++)flor.push(p.clone().lerp(fim,entre(.35,1.15)).add(V(entre(-.13,.13),entre(-.08,.12),entre(-.13,.13))));
  if(!n)return;const k=n>4?3:entre(0,1)<.62?3:2,gi=rnd()*6.28;for(let i=0;i<k;i++){const t=gi+i*6.28/k+entre(-.4,.4),ab=n>4?entre(.42,.62):entre(.36,.78),lado=V(Math.cos(t),0,Math.sin(t)),e=d.clone().multiplyScalar(Math.cos(ab)).addScaledVector(lado,Math.sin(ab)).add(V(0,.1,0)).normalize();ramo(fim.clone(),e,L*entre(.7,.86),r*.66,n-1)}})(V(0,-.2,ZA),V(.05,1,.02).normalize(),1.35,.17,6);
 malha(juntar(gal),mCasca);const pl=new THREE.PlaneGeometry(.52,.52),cr=juntar([pl,pl.clone().rotateY(1.57)]),I=new THREE.InstancedMesh(cr,mFlor,flor.length),o=new THREE.Object3D,c=new THREE.Color;
 flor.forEach((p,i)=>{o.position.copy(p);o.rotation.set(rnd()*3,rnd()*6.3,rnd()*3);o.scale.setScalar(entre(.6,1.12));o.updateMatrix();I.setMatrixAt(i,o.matrix);I.setColorAt(i,c.setHSL(entre(.115,.145),1,entre(.62,.82)))});I.castShadow=I.receiveShadow=true;I.frustumCulled=false;cena.add(I);
 // pétalas caídas
 const f=new THREE.InstancedMesh(new THREE.PlaneGeometry(.075,.075).rotateX(-Math.PI/2),std({map:T.petala,alphaTest:.4,alphaToCoverage:true,side:THREE.DoubleSide}),260);for(let i=0;i<260;i++){const a=rnd()*6.28,r=Math.sqrt(rnd())*3.6,x=Math.cos(a)*r,z=Math.sin(a)*r;o.position.set(Math.max(-W+.2,Math.min(W-.2,x)),r<RA-.1?.042:r<RA+.33?.2:.012,ZA+Math.max(-3.4,z));o.rotation.set(0,rnd()*6,0);o.scale.setScalar(entre(.7,1.3));o.updateMatrix();f.setMatrixAt(i,o.matrix)}f.receiveShadow=true;f.frustumCulled=false;cena.add(f)}
// pétalas caindo
const NQ=calmo?0:26,caindo=new THREE.InstancedMesh(new THREE.PlaneGeometry(.08,.08),std({map:T.petala,alphaTest:.4,alphaToCoverage:true,side:THREE.DoubleSide,emissive:'#ffb300',emissiveIntensity:.15}),Math.max(1,NQ)),qd=Array.from({length:NQ},()=>[entre(-1.9,1.9),rnd(),entre(-1.9,1.9),rnd()*6,entre(.05,.09)]);caindo.frustumCulled=false;caindo.count=NQ;cena.add(caindo);

/* ---------- vasos e folhagem ---------- */
const mFronde=std({map:T.fronde,alphaTest:.4,alphaToCoverage:true,side:THREE.DoubleSide,roughness:.55,envMapIntensity:.5,emissive:'#3f5a14',emissiveMap:T.fronde,emissiveIntensity:.18});vento(mFronde,'transformed.x+=sin(t*.8+fa)*.05*uv.y*uv.y;transformed.y+=cos(t*.7+fa)*.03*uv.y;');
const gFronde=(()=>{const N=12,p=[],u=[],q=[];for(let i=0;i<=N;i++){const k=i/N,a=.18+k*1.75,y=Math.sin(a)*.95-.17+k*.05,z=(1-Math.cos(a))*.82;for(const s of[-1,0,1]){p.push(s*.3,y+(s?.09*(1-k*.5):0),z);u.push(.5+s*.5,k)}if(i<N){const b=i*3;q.push(b,b+1,b+3,b+1,b+4,b+3,b+1,b+2,b+4,b+2,b+5,b+4)}}const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(q);g.computeVertexNormals();return g})();
const gPote=new THREE.LatheGeometry([[0,0],[.2,0],[.235,.03],[.29,.2],[.32,.4],[.315,.5],[.335,.52],[.335,.56],[.3,.56],[.285,.5],[0,.48]].map(p=>new THREE.Vector2(...p)),40),mPotes=['#b9623c','#efe4d2','#4e5a44'].map(c=>std({color:c,roughness:.7,bumpMap:T.reboco,bumpScale:.004}));
const mt=[],potes=[[],[],[]],talos=[];
function palmeira(x,z,h,c,n=13){potes[c].push(gPote.clone().scale(h*.62,h*.62,h*.62).translate(x,0,z));contato(x,z,.62*h);const o=new THREE.Object3D;o.rotation.order='YXZ';for(let i=0;i<n;i++){const k=i/n,a=i*2.4+rnd()*.4,b=h*.3+k*h*.55,cx=x+Math.cos(a)*.05,cz=z+Math.sin(a)*.05;talos.push(new THREE.CylinderGeometry(.012,.018,b,5).translate(cx,b/2+.1,cz));o.position.set(cx,b,cz);o.rotation.set(entre(-.28,.12)+(1-k)*.35,a,entre(-.15,.15));const s=h*entre(.72,.95);o.scale.set(s,s,s);o.updateMatrix();mt.push(o.matrix.clone())}}
const vasos=[];semente=31;
for(let b=0;b<NV;b++){const z=4-VAO*b-.85;palmeira(-3.78,z,entre(1.12,1.28),b%3);vasos.push([-3.2,z-.72,1.05]);if(b){vasos.push([3.78,z+.1,1.75],[3.25,z-.62,1.05])}else palmeira(3.78,z,1.25,1);if(b&&b%2===0)palmeira(3.75,z+1.7,1.35,(b+1)%3,9)}
palmeira(-3.5,FIM+.9,2.1,1);palmeira(3.5,FIM+.9,2.2,0);vasos.push([-2.75,FIM+.75,1.3],[2.7,FIM+.8,1.4]);
potes.forEach((l,i)=>l.length&&malha(juntar(l),mPotes[i]));malha(juntar(talos),std({color:'#7c8a3e',roughness:.7}));
{const I=new THREE.InstancedMesh(gFronde,mFronde,mt.length),c=new THREE.Color;mt.forEach((m,i)=>{I.setMatrixAt(i,m);I.setColorAt(i,c.setHSL(entre(.2,.27),.35,entre(.68,.95)))});I.castShadow=I.receiveShadow=true;I.frustumCulled=false;cena.add(I)}
// calatheas (modelo pronto)
// entra depois do primeiro quadro, para a galeria abrir sem esperar por ela
const trazerCalatheas=()=>new Promise(ok=>{const s=document.createElement('script');s.src='dados/planta.js';s.onerror=ok;s.onload=()=>{const b=Uint8Array.from(atob(PLANTA),c=>c.charCodeAt(0)).buffer;new THREE.GLTFLoader().parse(b,'',g=>{g.scene.updateMatrixWorld(true);g.scene.traverse(o=>{if(!o.isMesh)return;const m=o.material;m.envMapIntensity=.45;MATS.push([m,.45]);if(m.alphaTest>0){m.side=THREE.DoubleSide;m.alphaToCoverage=true;m.roughness=.5;m.metalness=0}const I=new THREE.InstancedMesh(o.geometry,m,vasos.length),d=new THREE.Object3D;vasos.forEach(([x,z,s],i)=>{d.position.set(x,0,z);d.rotation.set(0,i*1.9,0);d.scale.setScalar(s);d.updateMatrix();I.setMatrixAt(i,d.matrix.clone().multiply(o.matrixWorld))});I.castShadow=I.receiveShadow=true;I.frustumCulled=false;cena.add(I)});vasos.forEach(([x,z,s])=>contato(x,z,.34*s));ok()},e=>{console.warn(e);ok()})};document.body.append(s)});

/* ---------- raios de sol com volume e poeira ---------- */
const raios=[],feixes=[];{const g=new THREE.PlaneGeometry(1,1,1,1);g.translate(0,-.5,0);
 for(let b=0;b<NV;b++)for(let i=0;i<PANOS;i++){const [x,y]=el(A0+(A1-A0)*(i+.5)/PANOS),t=Math.min(y/-DIR.y,(W-x)/DIR.x);if(t<1.2)continue;
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{o:{value:V(x,y,-VAO*b)},d:{value:DIR},L:{value:t},w:{value:1.5},f:{value:b*4+i},t:U.t,tN:{value:T.ruido},luz:U.luz},
 vertexShader:'uniform vec3 o,d;uniform float L,w;varying vec2 u;varying float ds;void main(){u=vec2(position.x*2.,-position.y);vec3 c=o+d*(L*-position.y);vec3 l=normalize(cross(d,cameraPosition-c));vec3 p=c+l*position.x*w*(1.+.22*-position.y);ds=distance(p,cameraPosition);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
 fragmentShader:'uniform sampler2D tN;uniform float t,f,luz;varying vec2 u;varying float ds;void main(){float e=exp(-u.x*u.x*3.4)-.033;float a=e*smoothstep(0.,.1,u.y)*pow(1.-u.y,.7);float r=texture2D(tN,vec2(u.x*.17+f*.13+t*.004,u.y*.03+f*.07)).r;float n=texture2D(tN,vec2(u.x*.2+f*.31,u.y*.5-t*.012)).r;a*=.12+1.9*r*r*r+.3*n*r;a*=smoothstep(1.,5.5,ds);gl_FragColor=vec4(vec3(1.,.8,.5)*a*.62*luz,1.);}'});
 const r=new THREE.Mesh(g,m);r.frustumCulled=false;r.renderOrder=5;cena.add(r);raios.push(r);feixes.push([x,y,-VAO*b,t])}
}
// poeira: desce devagar por dentro de cada feixe, gira no ar e brilha quando passa no meio da luz
{const N=calmo?200:celular?700:2200,o=new Float32Array(N*4),s=new Float32Array(N*4);for(let i=0;i<N;i++){const solta=i%6===0,f=feixes[Math.floor(rnd()*feixes.length)];if(solta)o.set([entre(-4,4),entre(4,5.4),entre(FIM+1,3),-5.2],i*4);else o.set(f,i*4);s.set([rnd(),rnd()+rnd()+rnd()-1.5,rnd()+rnd()+rnd()-1.5,rnd()],i*4)}
 const G=new THREE.BufferGeometry;G.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));G.setAttribute('o',new THREE.BufferAttribute(o,4));G.setAttribute('s',new THREE.BufferAttribute(s,4));
 const q=new THREE.Points(G,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:U.t,luz:U.luz,px:{value:1},d:{value:DIR}},vertexShader:`attribute vec4 o,s;uniform float t,px;uniform vec3 d;varying float a;varying float bl;
 void main(){float solta=step(o.w,0.),L=abs(o.w),k=fract(s.x+t*(.011+.013*s.w));vec3 dir=mix(d,vec3(0.,-1.,0.),solta);
  vec3 p=o.xyz+dir*(L*k)+vec3(s.y,0.,s.z)*mix(.62,2.2,solta);p+=vec3(sin(t*.31+s.x*60.)+.5*sin(t*.73+s.w*40.),.35*sin(t*.5+s.y*30.),cos(t*.27+s.w*70.)+.5*cos(t*.61+s.x*50.))*.13;
  vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float dist=max(.35,-m.z);gl_PointSize=min(px*22.,px*(1.5+3.2*s.w*s.w)*6.4/dist);bl=smoothstep(1.7,.6,dist);
  float meio=exp(-dot(s.yz,s.yz)*1.1),pisca=.45+.55*pow(.5+.5*sin(t*(.7+s.w)+s.x*90.),2.);a=mix(meio,.3,solta)*pisca*smoothstep(0.,.08,k)*smoothstep(1.,.9,k)*smoothstep(.3,.9,-m.z)*mix(1.,.45,bl)*step(.02,p.y);}`,
 fragmentShader:'uniform float luz;varying float a,bl;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.86,.6)*a*smoothstep(.5,mix(.12,0.,bl),r)*2.6*luz,1.);}'}));q.frustumCulled=false;q.renderOrder=6;cena.add(q);U.px=q.material.uniforms.px}

/* ---------- quadros ---------- */
const QW=3.1,QH=QW/1.6,ALT=2.02,quadros=[],alvos=[];
const gMold=(()=>{const a=QW/2+.27,b=QH/2+.27,f=new THREE.Shape;f.moveTo(-a,-b);f.lineTo(a,-b);f.lineTo(a,b);f.lineTo(-a,b);const c=a-.1,d=b-.1,h=new THREE.Path;h.moveTo(-c,-d);h.lineTo(-c,d);h.lineTo(c,d);h.lineTo(c,-d);f.holes.push(h);return new THREE.ExtrudeGeometry(f,{depth:.07,bevelEnabled:true,bevelThickness:.025,bevelSize:.022,bevelSegments:4})})();
const mPasse=std({color:'#fbf4e6',roughness:1}),mLamp=new THREE.MeshBasicMaterial({color:new THREE.Color(3,2.3,1.35)});
function quadro(z,s,dados,tex){const g=new THREE.Group;g.position.set(s*(W-.03),ALT,z);g.rotation.y=-s*Math.PI/2;const corpo=new THREE.Group;g.add(corpo);
 const mo=new THREE.Mesh(gMold,mMad),pa=new THREE.Mesh(new THREE.PlaneGeometry(QW+.4,QH+.4),mPasse),te=new THREE.Mesh(new THREE.PlaneGeometry(QW,QH),new THREE.MeshBasicMaterial({map:tex,fog:false}));pa.position.z=.035;te.position.z=.045;mo.castShadow=true;corpo.add(mo,pa,te);
 const br=new THREE.Mesh(new THREE.CapsuleGeometry(.028,1.1,4,10).rotateZ(Math.PI/2),mBronze),lu=new THREE.Mesh(new THREE.BoxGeometry(1,.012,.022),mLamp),ha=new THREE.Mesh(new THREE.CylinderGeometry(.011,.011,.24,6).rotateX(Math.PI/2),mBronze);br.position.set(0,QH/2+.44,.25);lu.position.set(0,QH/2+.411,.25);ha.position.set(0,QH/2+.44,.12);g.add(br,lu,ha);
 const lq=new THREE.Mesh(new THREE.PlaneGeometry(4.6,3.5),new THREE.MeshBasicMaterial({map:T.leque,color:new THREE.Color(1,.72,.36),transparent:true,opacity:.42,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));lq.position.set(0,-.62,.015);g.add(lq);
 const so=new THREE.Mesh(new THREE.PlaneGeometry(QW+1.5,QH+1.4),mAO(T.mancha,.75));so.position.set(.05,-.17,.012);so.renderOrder=1;g.add(so);
 cena.add(g);const q={g,corpo,te,dados,z,s,tex,lq};te.userData.q=q;mo.userData.q=q;pa.userData.q=q;quadros.push(q);alvos.push(te,pa,mo);return q}
PROJETOS.forEach((p,i)=>quadro(-VAO*(1+(i>>1)),i%2?1:-1,p,img(p.k,1)));
const fonte=(p,t)=>`${p} ${t}px Manrope, system-ui, sans-serif`;
function linhas(x,t,l){const o=[];let a='';for(const p of t.split(' ')){const n=a?a+' '+p:p;if(x.measureText(n).width>l&&a){o.push(a);a=p}else a=n}o.push(a);return o}
function criarPlacas(){
 const foto=new Image,ts=escrito(1024,640,(x,w,h)=>{x.fillStyle='#1f1a14';x.fillRect(0,0,w,h)});foto.onload=()=>{const x=ts.image.getContext('2d');x.drawImage(foto,85,0,470,640,0,0,470,640);x.fillStyle='#fffaf1';x.fillRect(470,0,554,640);x.fillStyle='#1f1a14';x.font=fonte(800,72);x.fillText('Carlos',520,150);x.fillText('Eduardo',520,226);x.font=fonte(600,33);['Dados, automação','e IA para quem','ainda faz na mão.'].forEach((l,i)=>x.fillText(l,520,320+i*46));x.fillStyle='#f5b81c';x.fillRect(520,540,120,10);ts.needsUpdate=true};foto.src=TEX.carlos;quadro(0,-1,Object.assign(SOBRE,{k:'sobre',c:'Quem sou'}),ts);
 quadro(-VAO*5,-1,Object.assign(CONTATO,{k:'contato',c:'Fale comigo'}),escrito(1024,640,(x,w,h)=>{x.fillStyle='#f5b81c';x.fillRect(0,0,w,h);x.fillStyle='#1f1a14';x.font=fonte(800,104);x.fillText('Este quadro',70,250);x.fillText('é seu.',70,362);x.font=fonte(600,38);x.fillText('Clique para falar comigo',72,500)}));
 for(const q of quadros){const t=escrito(512,160,(x,w,h)=>{x.fillStyle='#f6ead2';x.fillRect(0,0,w,h);x.fillStyle='#1f1a14';let s=46;x.font=fonte(800,s);let l=linhas(x,q.dados.t,450);if(l.length>2)l=l.slice(0,2);l.forEach((k,i)=>x.fillText(k,30,(l.length>1?66:98)+i*52))}),m=new THREE.Mesh(new THREE.BoxGeometry(.86,.27,.02),[mBronze,mBronze,mBronze,mBronze,std({map:t,roughness:.6}),mBronze]);m.position.set(0,-QH/2-.56,.012);q.g.add(m)}
 const lt=escrito(2048,640,(x,w,h)=>{x.clearRect(0,0,w,h);x.fillStyle='#2b180a';x.font=fonte(800,150);x.fillText('Eu entro na operação',20,190);x.fillText('e volto com o',20,350);x.fillText('sistema pronto.',20,510)}),lm=new THREE.Mesh(new THREE.PlaneGeometry(5,1.5625),new THREE.MeshBasicMaterial({map:lt,transparent:true,fog:false,polygonOffset:true,polygonOffsetFactor:-2}));lm.position.set(W-.02,2.15,0);lm.rotation.y=-Math.PI/2;cena.add(lm)}
// setas que flutuam na altura do olhar
function seta(dir){const f=new THREE.Shape;f.moveTo(0,.3);f.lineTo(.42,-.12);f.lineTo(.42,-.32);f.lineTo(0,.08);f.lineTo(-.42,-.32);f.lineTo(-.42,-.12);const g=new THREE.ExtrudeGeometry(f,{depth:.05,bevelEnabled:true,bevelSize:.025,bevelThickness:.02,bevelSegments:4});g.rotateX(-Math.PI/2);
 const s=new THREE.Group;s.rotation.order='YXZ';s.rotation.set(.62,dir<0?Math.PI:0,0);s.scale.setScalar(.6);const mats=[1,.5].map((o,i)=>{const mt=new THREE.MeshStandardMaterial({color:'#f09a00',emissive:'#ff8a00',emissiveIntensity:.22,roughness:.45,metalness:.1,transparent:true,fog:false}),m=new THREE.Mesh(g,mt);m.position.z=i*.52;m.scale.setScalar(1-i*.16);s.add(m);mt.userData.o=o;return mt});
 const al=new THREE.Mesh(new THREE.SphereGeometry(.85,10,8),new THREE.MeshBasicMaterial({visible:false}));al.userData.seta=dir;s.add(al);alvos.push(al);
 cena.add(s);
 s.userData.op=(v,t)=>mats.forEach((m,i)=>{m.opacity=v*(i?.35+.3*Math.sin(t*2.6+1.4):.82+.18*Math.sin(t*2.6))});return s}
const setaF=seta(1),setaT=seta(-1);

/* ---------- imagem final: brilho (bloom) e cor ---------- */
const alvo=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:4}),comp=new THREE.EffectComposer(R,alvo);comp.addPass(new THREE.RenderPass(cena,cam));
const bloom=new THREE.UnrealBloomPass(new THREE.Vector2(4,4),.34,.7,1.02);if(!celular)comp.addPass(bloom);
const fim=new THREE.ShaderPass({uniforms:{tDiffuse:{value:null}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform sampler2D tDiffuse;varying vec2 v;void main(){vec3 c=min(max(texture2D(tDiffuse,v).rgb,vec3(0.)),vec3(40.));float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p>=.76){float d=.24,n=1.-d*d/(p+d-.76);c*=n/p;float g=1.-1./(.15*(p-n)+1.);c=mix(c,vec3(n),g);}
 c+=o*.6;c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),c));float r=length(v-.5);c*=1.-.32*smoothstep(.45,.85,r);c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;gl_FragColor=vec4(clamp(c,0.,1.),1.);}`});comp.addPass(fim);
let dpr=Math.min(devicePixelRatio||1,celular?1.6:1.75),lw=0,lh=0;
function medir(){lw=innerWidth;lh=innerHeight;R.setPixelRatio(dpr);R.setSize(lw,lh,false);comp.setPixelRatio(dpr);comp.setSize(lw,lh);const e=celular?.4:.6;espelho.getRenderTarget().setSize(Math.round(lw*dpr*e),Math.round(lh*dpr*e));cam.aspect=lw/lh;cam.fov=lw<lh?76:60;cam.updateProjectionMatrix();if(U.px)U.px.value=dpr*lh/800}
medir();addEventListener('resize',medir);
const oo=new THREE.Object3D;let qref=0;
function desenhar(t){U.t.value=calmo?0:t;for(let i=0;i<NQ;i++){const q=qd[i],k=(q[1]+t*q[4]*.55)%1;oo.position.set(q[0]+Math.sin(t*.9+q[3])*.3,3.9*(1-k)+.06,ZA+q[2]+Math.cos(t*.7+q[3])*.3);oo.rotation.set(t*1.4+q[3],t+q[3],0);oo.scale.setScalar(Math.min(1,(1-k)*9));oo.updateMatrix();caindo.setMatrixAt(i,oo.matrix)}caindo.instanceMatrix.needsUpdate=true;
 if(!celular||qref++%2===0){somem.forEach(o=>o.visible=false);espelho.onBeforeRender(R,cena,cam);somem.forEach(o=>o.visible=true)}comp.render()}
// luz ambiente cai quando um quadro é aberto
function luzes(k){U.luz.value=k;sol.intensity=3.7*k;hemi.intensity=.3*k;rebate.intensity=.24*k;MATS.forEach(([m,e])=>m.envMapIntensity=e*k);cena.background.setRGB(1.5*k,1.32*k,1.02*k);cena.fog.color.set('#b98448').multiplyScalar(k)}
