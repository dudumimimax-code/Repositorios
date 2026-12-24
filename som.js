// Som da galeria, todo feito em código: um coro suave ao fundo e sinos nos cliques. Só começa depois do primeiro toque da pessoa.
const Som=(()=>{let c,geral,trilha,sala,ligado=true,prox=0,ac=0,rel;try{ligado=localStorage.getItem('som')!=='0'}catch{}
 const hz=m=>440*2**((m-69)/12);
 // ré maior, sol com quarta aumentada, si menor, lá suspenso
 const ACORDES=[[50,57,64,66,73],[43,59,62,66,73],[47,54,57,62,69],[45,52,59,62,71]],SINOS=[74,78,81,83,86,88];
 function montar(x){c=x;geral=c.createGain();geral.gain.value=ligado?.9:0;const lim=c.createDynamicsCompressor();lim.threshold.value=-14;lim.ratio.value=4;geral.connect(lim).connect(c.destination);
  sala=c.createConvolver();const n=c.sampleRate*4.5|0,b=c.createBuffer(2,n,c.sampleRate);for(let k=0;k<2;k++){const d=b.getChannelData(k);let u=0;for(let i=0;i<n;i++){u+=((Math.random()*2-1)-u)*(.55-.42*i/n);d[i]=u*Math.pow(1-i/n,2.6)*Math.min(1,i/900)}}sala.buffer=b;const v=c.createGain();v.gain.value=.9;sala.connect(v).connect(geral);
  trilha=c.createGain();trilha.gain.value=0;trilha.gain.linearRampToValueAtTime(1,c.currentTime+5);const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=1500;f.Q.value=.3;trilha.connect(f);f.connect(sala);const seco=c.createGain();seco.gain.value=.35;f.connect(seco).connect(geral);prox=c.currentTime+.1}
 function voz(m,t,dur,vol,tipo,det,pan){const o=c.createOscillator(),g=c.createGain(),p=c.createStereoPanner();o.type=tipo;o.frequency.value=hz(m);o.detune.value=det;p.pan.value=pan;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+dur*.38);g.gain.linearRampToValueAtTime(vol*.8,t+dur*.6);g.gain.linearRampToValueAtTime(0,t+dur);o.connect(g).connect(p).connect(trilha);o.start(t);o.stop(t+dur+.1)}
 function sino(m,t,vol,dest,dur=2.6){[[1,1],[2.01,.35],[3.02,.13],[5.4,.05]].forEach(([k,v])=>{const o=c.createOscillator(),g=c.createGain();o.frequency.value=hz(m)*k;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol*v,t+.012);g.gain.exponentialRampToValueAtTime(1e-4,t+dur/Math.sqrt(k));o.connect(g);g.connect(dest||geral);g.connect(sala);o.start(t);o.stop(t+dur+.1)})}
 function sopro(t,dur,vol,de,ate){const n=c.sampleRate*dur|0,b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/n)**2;const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=b;f.type='bandpass';f.Q.value=.8;f.frequency.setValueAtTime(de,t);f.frequency.exponentialRampToValueAtTime(ate,t+dur);g.gain.value=vol;s.connect(f).connect(g);g.connect(geral);g.connect(sala);s.start(t)}
 // agenda a música com folga; cada acorde se mistura com o próximo
 function tocarAte(fim){while(prox<fim){const a=ACORDES[ac++%4],D=15;a.forEach((m,i)=>{const v=[.05,.04,.032,.026,.015][i],p=(i%2?1:-1)*(.15+i*.12);voz(m,prox,D,v,'sine',-5,p);voz(m,prox,D,v*.8,'sine',6,-p);if(i<3)voz(m+12,prox+1,D-1,v*.28,'triangle',3,p)});
  for(let k=0;k<2;k++)sino(SINOS[Math.random()*6|0],prox+1.5+k*4+Math.random()*3,.011,trilha,4.5);prox+=9}}
 const pronto=()=>ligado&&c&&c.state!=='closed';
 function acordar(){if(!ligado)return;if(!c){const A=window.AudioContext||window.webkitAudioContext;if(!A)return;montar(new A);tocarAte(c.currentTime+12);rel=setInterval(()=>{if(c.state==='running')tocarAte(c.currentTime+12)},3000)}if(c.state==='suspended'&&!document.hidden)c.resume()}
 for(const e of['pointerup','keydown','click'])addEventListener(e,acordar,{capture:true,passive:true});
 document.addEventListener('visibilitychange',()=>{if(c)document.hidden?c.suspend():ligado&&c.resume()});
 return{montar,tocarAte,get ligado(){return ligado},
  alternar(){ligado=!ligado;try{localStorage.setItem('som',ligado?'1':'0')}catch{}if(ligado)acordar();if(c){geral.gain.cancelScheduledValues(c.currentTime);geral.gain.setTargetAtTime(ligado?.9:0,c.currentTime,.12)}return ligado},
  baixar(v){if(c)trilha.gain.setTargetAtTime(v?.25:1,c.currentTime,.6)},
  abrir(){if(pronto()){const t=c.currentTime+.01;sopro(t,1.1,.05,300,2400);[74,78,81,86].forEach((m,i)=>sino(m,t+.05+i*.085,.05-.006*i))}},
  fechar(){if(pronto()){const t=c.currentTime+.01;sopro(t,.8,.035,1800,350);[81,74].forEach((m,i)=>sino(m,t+i*.11,.034,0,1.8))}},
  passo(){if(pronto()){const t=c.currentTime+.01;sopro(t,1.3,.03,260,620);sino(62,t,.022,0,1.2)}},
  demo(){if(pronto()){const t=c.currentTime+.01;[78,85].forEach((m,i)=>sino(m,t+i*.07,.04,0,1.6))}}}})();
