// Texturas desenhadas em código: reboco, folha de palmeira, flor de ipê, casca, ruído e luz
let semente=9;const rnd=()=>(semente=(semente*16807)%2147483647)/2147483647,entre=(a,b)=>a+(b-a)*rnd();
function pinta(w,h,f,cor=true){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(cor)t.encoding=THREE.sRGBEncoding;t.anisotropy=8;return t}
// ruído suave que repete sem emenda
function campo(n,oit=5){const g=new Float32Array(n*n);let amp=1,tot=0;for(let o=0;o<oit;o++){const q=4<<o,v=Array.from({length:q*q},rnd);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const X=x/n*q,Y=y/n*q,i=X|0,j=Y|0,s=t=>t*t*(3-2*t),a=s(X-i),b=s(Y-j),p=(i,j)=>v[(j%q)*q+i%q];g[y*n+x]+=amp*((p(i,j)*(1-a)+p(i+1,j)*a)*(1-b)+(p(i,j+1)*(1-a)+p(i+1,j+1)*a)*b)}tot+=amp;amp*=.52}return g.map(v=>v/tot)}
const ruidoN=256,ruidoV=campo(ruidoN);
const texRuido=(f,cor)=>pinta(ruidoN,ruidoN,x=>{const d=x.createImageData(ruidoN,ruidoN);ruidoV.forEach((v,i)=>{const c=f(v,i);d.data.set([c[0],c[1],c[2],255],i*4)});x.putImageData(d,0,0)},cor);
const T={
 ruido:texRuido(v=>{const c=Math.max(0,Math.min(255,(v-.25)*510));return [c,c,c]},false),
 reboco:texRuido((v,i)=>{const c=140+(v-.5)*230+(rnd()-.5)*22;return [c,c,c]},false),
 rebocoCor:texRuido(v=>{const k=(v-.5)*44;return [226+k,212+k,190+k]}),
 pedra:texRuido(v=>{const k=(v-.5)*170+(rnd()-.5)*16;return [142+k,132+k,118+k]}),
 casca:pinta(128,256,(x,w,h)=>{x.fillStyle='#6d5a48';x.fillRect(0,0,w,h);for(let i=0;i<420;i++){x.strokeStyle=rnd()<.5?'rgba(40,28,18,.5)':'rgba(170,148,122,.4)';x.lineWidth=entre(.6,3);const a=rnd()*w,b=rnd()*h;x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(a+entre(-7,7),b+20,a+entre(-5,5),b+entre(25,70));x.stroke()}}),
 fronde:pinta(256,1024,(x,w,h)=>{x.clearRect(0,0,w,h);const n=44;for(let i=0;i<n;i++)for(const s of[-1,1]){const y=h-30-i*(h-50)/n+(s>0?8:0),k=i/n,L=w*.49*Math.pow(Math.sin(Math.PI*(.12+k*.86)),.6),up=60+k*62,g=x.createLinearGradient(w/2,y,w/2+s*L,y-up);g.addColorStop(0,`hsl(${98+entre(-8,8)},46%,${entre(20,27)}%)`);g.addColorStop(1,`hsl(${86+entre(-8,8)},50%,${entre(34,44)}%)`);x.fillStyle=g;x.beginPath();x.moveTo(w/2,y);x.quadraticCurveTo(w/2+s*L*.5,y-up*.72-9,w/2+s*L,y-up);x.quadraticCurveTo(w/2+s*L*.55,y-up*.42+8,w/2,y+7);x.fill();x.strokeStyle='rgba(215,235,160,.35)';x.lineWidth=1;x.beginPath();x.moveTo(w/2,y+2);x.quadraticCurveTo(w/2+s*L*.5,y-up*.58,w/2+s*L*.96,y-up*.98);x.stroke()}x.strokeStyle='#8f9c4c';x.lineWidth=7;x.beginPath();x.moveTo(w/2,h);x.lineTo(w/2,26);x.stroke()}),
 ipe:pinta(256,256,(x,w,h)=>{x.clearRect(0,0,w,h);for(let i=0;i<30;i++){const a=rnd()*6.28,r=Math.sqrt(rnd())*w*.36,cx=w/2+Math.cos(a)*r,cy=h/2+Math.sin(a)*r,R=entre(17,29),b=entre(47,62);for(let p=0;p<5;p++){const t=p*1.257+a;x.fillStyle=`hsl(${entre(43,50)},97%,${b+entre(-5,5)}%)`;x.beginPath();x.ellipse(cx+Math.cos(t)*R*.52,cy+Math.sin(t)*R*.52,R*.58,R*.44,t,0,7);x.fill()}x.fillStyle='#c77d08';x.beginPath();x.arc(cx,cy,R*.2,0,7);x.fill()}}),
 petala:pinta(64,64,(x)=>{x.clearRect(0,0,64,64);x.fillStyle='#ffc81f';x.beginPath();x.ellipse(32,32,26,17,.4,0,7);x.fill();x.fillStyle='#e09a10';x.beginPath();x.ellipse(24,36,9,5,.4,0,7);x.fill()}),
 // máscaras de luz e de sombra
 mancha:pinta(128,128,(x)=>{const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.45,'rgba(255,255,255,.42)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128)}),
 faixa:pinta(8,128,(x)=>{const g=x.createLinearGradient(0,0,0,128);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.6,'rgba(255,255,255,.22)');g.addColorStop(1,'rgba(255,255,255,1)');x.fillStyle=g;x.fillRect(0,0,8,128)}),
 leque:pinta(256,256,(x,w,h)=>{const d=x.createImageData(w,h);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const u=(i/w-.5)*2,v=j/h,e=.32+v*.62,a=Math.max(0,1-Math.pow(Math.abs(u)/e,2.2))*Math.pow(1-v,1.25)*Math.min(1,v*16);d.data.set([255,255,255,a*255],(j*w+i)*4)}x.putImageData(d,0,0)})
};
T.leque.wrapS=T.leque.wrapT=T.faixa.wrapS=T.faixa.wrapT=T.mancha.wrapS=T.mancha.wrapT=T.fronde.wrapT=THREE.ClampToEdgeWrapping;
function escrito(w,h,f){return pinta(w,h,(x)=>f(x,w,h))}
