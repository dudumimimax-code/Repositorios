// Oficina 3D · veículo por dentro
// Carrega a lataria (GLB) do veículo escolhido, encaixa as peças feitas em código
// e cuida do clique, da ficha e das marcações.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CATALOGO, SISTEMAS } from './catalogo.js';
import { VEICULOS, PADRAO } from './veiculos.js';

const ID_VEICULO = VEICULOS[location.hash.slice(1)] ? location.hash.slice(1) : PADRAO;
const CFG = VEICULOS[ID_VEICULO];
const PRONTOS = ['carro', 'picape', 'moto']; // os outros entram quando as peças estiverem prontas
const MODULO_PECAS = { carro: './pecas.js', picape: './pecas_picape.js' };
// medidas do hatch, onde as peças de pecas.js foram encaixadas (os outros carros usam as mesmas peças, esticadas)
const HATCH = { entreEixos: 2.313, bitola: 1.292, raio: 0.318, chao: -0.687, meio: -0.0485 };
const CHAO_Y = 0;
const EIXO_Y = new THREE.Vector3(0, 1, 0);
const CORES_STATUS = { ok: new THREE.Color(0x2e9e5b), atencao: new THREE.Color(0xf2a400), trocar: new THREE.Color(0xe03131) };
const NOME_STATUS = { ok: 'OK', atencao: 'Atenção', trocar: 'Trocar' };
const CHAVE_STATUS = 'oficina3d:status:' + ID_VEICULO;

const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------------------
// Cena
// ---------------------------------------------------------------------------
const canvas = $('cena');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const cena = new THREE.Scene();
cena.background = new THREE.Color(0x0e1319);
const pmrem = new THREE.PMREMGenerator(renderer);
cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
cena.environmentIntensity = 0.85;

const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 60);
camera.position.set(3.6, 1.7, 3.4);

const controles = new OrbitControls(camera, canvas);
controles.target.set(0, -0.15, 0.25);
controles.enableDamping = true;
controles.dampingFactor = 0.08;
controles.minDistance = 0.6;
controles.maxDistance = 9;
controles.maxPolarAngle = Math.PI * 0.53;

const sol = new THREE.DirectionalLight(0xffffff, 1.6);
sol.position.set(3, 6, 4);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 15 });
sol.shadow.bias = -0.0004;
cena.add(sol);
cena.add(new THREE.HemisphereLight(0xcfe3ff, 0x1a1f26, 0.6));

// chão: sombra + grade discreta
const chao = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.ShadowMaterial({ opacity: 0.4 }));
chao.rotation.x = -Math.PI / 2;
chao.position.y = CHAO_Y;
chao.receiveShadow = true;
cena.add(chao);
const grade = new THREE.PolarGridHelper(5, 16, 10, 64, 0x2a3644, 0x1a222c);
grade.position.y = CHAO_Y + 0.001;
cena.add(grade);

// ---------------------------------------------------------------------------
// Material "raio-X" da lataria (brilha nas bordas, transparente no meio)
// ---------------------------------------------------------------------------
const matFantasma = new THREE.ShaderMaterial({
  uniforms: { cor: { value: new THREE.Color(0x7fb8ff) }, forca: { value: 0.55 } },
  vertexShader: `
    varying vec3 vN; varying vec3 vV;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal);
      vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform vec3 cor; uniform float forca;
    varying vec3 vN; varying vec3 vV;
    void main() {
      float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4);
      gl_FragColor = vec4(cor, clamp(0.025 + f * forca, 0.0, 0.7));
    }`,
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
});

// ---------------------------------------------------------------------------
// Estado
// ---------------------------------------------------------------------------
const pecas = new Map(); // id → { id, base, lado, info, raiz, malhas[], centro, direcao, doModelo }
const lataria = { corpo: [], vidros: [], interior: [] };
let modo = 'raiox';
const sistemas = new Set(); // sistemas escolhidos no filtro (vazio = tudo)
let selecionada = null;
let sobre = null;
let explosao = 0;
let direcaoExplosao = () => new THREE.Vector3();
let status = lerStatus();

function lerStatus() {
  try {
    const antigo = ID_VEICULO === 'hatch' ? localStorage.getItem('oficina3d:status') : null; // versão de um veículo só
    return JSON.parse(localStorage.getItem(CHAVE_STATUS) || antigo) || {};
  } catch { return {}; }
}
function salvarStatus() {
  try { localStorage.setItem(CHAVE_STATUS, JSON.stringify(status)); } catch { /* modo anônimo */ }
}

function nomeCompleto(p) {
  return p.lado ? `${p.info.nome} · ${p.lado}` : p.info.nome;
}

// ---------------------------------------------------------------------------
// Registro das peças
// ---------------------------------------------------------------------------
function registrar(id, base, lado, raiz, malhas, doModelo) {
  const info = CATALOGO[base];
  if (!info) { console.warn('Peça sem ficha no catálogo:', base); return; }
  let p = pecas.get(id);
  if (!p) {
    p = { id, base, lado, info, raiz, malhas: [], doModelo, centro: new THREE.Vector3(), direcao: new THREE.Vector3(), direcaoMundo: new THREE.Vector3(), basePos: raiz.position.clone() };
    pecas.set(id, p);
  }
  for (const m of malhas) {
    // cada malha ganha o próprio material, para poder pintar o status sem afetar as outras
    m.material = m.material.clone();
    m.userData.pecaId = id;
    m.userData.base = {
      cor: m.material.color ? m.material.color.clone() : null,
      emissivo: m.material.emissive ? m.material.emissive.clone() : null,
      opacidade: m.material.opacity,
      transparente: m.material.transparent,
      depthWrite: m.material.depthWrite,
    };
    p.malhas.push(m);
  }
}

// Junta as malhas de uma peça por material (menos chamadas de desenho no celular)
function juntarPorMaterial(grupo) {
  grupo.updateMatrixWorld(true);
  const inversa = new THREE.Matrix4().copy(grupo.matrixWorld).invert();
  const porMaterial = new Map();
  const manter = [];
  grupo.traverse((o) => {
    if (!o.isMesh) return;
    if (o.userData.capa) { manter.push(o); return; }
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inversa, o.matrixWorld));
    for (const nome of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(nome)) geo.deleteAttribute(nome);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.clearGroups();
    if (!porMaterial.has(o.material)) porMaterial.set(o.material, []);
    porMaterial.get(o.material).push(geo);
  });
  const capas = manter.map((o) => {
    const m = o.clone();
    m.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inversa, o.parent.matrixWorld));
    return m;
  });
  grupo.clear();
  for (const [mat, geos] of porMaterial) {
    const m = new THREE.Mesh(mergeGeometries(geos, false), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    grupo.add(m);
  }
  for (const c of capas) grupo.add(c);
  const malhas = [];
  grupo.traverse((o) => { if (o.isMesh) malhas.push(o); });
  return malhas;
}

const mecanica = new THREE.Group();
mecanica.name = 'mecanica';
cena.add(mecanica);

async function montarMecanica(info) {
  const mod = await import(MODULO_PECAS[CFG.mecanica]);
  if (CFG.mecanica === 'carro') {
    // as peças foram feitas no hatch: esticamos para a bitola, o entre-eixos e a roda deste carro
    const k = new THREE.Vector3(info.bitola / HATCH.bitola, info.raio / HATCH.raio, info.entreEixos / HATCH.entreEixos);
    mecanica.scale.copy(k);
    mecanica.position.set(0, -HATCH.chao * k.y, -HATCH.meio * k.z);
  }
  direcaoExplosao = mod.explodir;
  for (const g of mod.montarPecas(CFG, info)) {
    const { id, base, lado } = g.userData.peca;
    mecanica.add(g);
    const malhas = juntarPorMaterial(g);
    if (g.userData.pneu) malhas.forEach((m) => { m.userData.pneu = true; });
    registrar(id, base, lado, g, malhas, false);
  }
}

// ---------------------------------------------------------------------------
// Lataria: carrega, separa (no pacote de carros), coloca no quadro padrão e classifica
// ---------------------------------------------------------------------------
const veiculo = new THREE.Group();
veiculo.name = 'veiculo';
cena.add(veiculo);

// tira triângulos de fora do veículo (o escaneamento veio com chão e meio-fio)
function recortar(m, fora) {
  const g = m.geometry, pos = g.attributes.position, idx = g.index;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const n = idx ? idx.count : pos.count;
  const manter = [];
  for (let i = 0; i < n; i += 3) {
    const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
    a.fromBufferAttribute(pos, i0).applyMatrix4(m.matrixWorld);
    b.fromBufferAttribute(pos, i1).applyMatrix4(m.matrixWorld);
    c.fromBufferAttribute(pos, i2).applyMatrix4(m.matrixWorld);
    if (!fora(a.add(b).add(c).multiplyScalar(1 / 3))) manter.push(i0, i1, i2);
  }
  g.setIndex(manter);
}

// o pacote traz 10 carros espalhados e girados: pega um, acha as 4 rodas e calcula o giro
function separarDoPacote(todas) {
  const corpo = todas.filter((m) => m.name.startsWith(CFG.doPacote));
  const caixa = new THREE.Box3();
  corpo.forEach((m) => caixa.expandByObject(m));
  caixa.expandByScalar(0.05);
  const centroDe = (m) => new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
  const rodas = [];
  for (const m of todas) {
    if (!m.name.startsWith('Wheel')) continue;
    const c = centroDe(m);
    if (c.x < caixa.min.x || c.x > caixa.max.x || c.z < caixa.min.z || c.z > caixa.max.z) continue;
    let r = rodas.find((r) => r.c.distanceTo(c) < 0.3);
    if (!r) rodas.push(r = { c, malhas: [], caixa: new THREE.Box3() });
    r.malhas.push(m);
    r.caixa.expandByObject(m);
  }
  rodas.forEach((r) => r.caixa.getCenter(r.c));
  if (rodas.length !== 4) console.warn('Esperava 4 rodas e achei', rodas.length);
  // o par de rodas mais próximas é um eixo; as outras duas, o outro
  let melhor = null;
  for (let i = 1; i < 4; i++) {
    const outros = [1, 2, 3].filter((j) => j !== i);
    const d = rodas[0].c.distanceTo(rodas[i].c) + rodas[outros[0]].c.distanceTo(rodas[outros[1]].c);
    if (!melhor || d < melhor.d) melhor = { d, e1: [rodas[0], rodas[i]], e2: outros.map((j) => rodas[j]) };
  }
  const meio = (e) => e[0].c.clone().add(e[1].c).multiplyScalar(0.5);
  let A = meio(melhor.e1), B = meio(melhor.e2);
  if ((A.x + A.z < B.x + B.z) !== !!CFG.inverter) [A, B] = [B, A]; // A = eixo da frente
  const frente = A.clone().sub(B).setY(0).normalize();
  const rotY = -Math.atan2(frente.x, frente.z);
  const chao = Math.min(...rodas.map((r) => r.caixa.min.y));
  const M = A.clone().add(B).multiplyScalar(0.5);
  const giro = { rotY, pos: M.clone().setY(0).applyAxisAngle(EIXO_Y, rotY).negate().setY(-chao) };
  // nomeia cada roda pela posição (frente/trás, esquerda/direita)
  for (const r of rodas) {
    const rel = r.c.clone().sub(M).applyAxisAngle(EIXO_Y, rotY);
    const eixo = rel.z > 0 ? 'dianteiro' : 'traseiro', lado = rel.x > 0 ? 'esquerdo' : 'direito';
    const peca = { id: `pneu_${eixo[0]}${lado[0]}`, base: 'pneu', lado: `${eixo} ${lado}`, pneu: true };
    r.malhas.forEach((m) => { m.userData.roda = peca; });
  }
  const info = {
    entreEixos: A.distanceTo(B),
    bitola: (melhor.e1[0].c.distanceTo(melhor.e1[1].c) + melhor.e2[0].c.distanceTo(melhor.e2[1].c)) / 2,
    raio: rodas.reduce((s, r) => s + (r.caixa.max.y - r.caixa.min.y) / 2, 0) / rodas.length,
  };
  return { malhas: [...corpo, ...rodas.flatMap((r) => r.malhas)], info, giro };
}

function carregarVeiculo() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  // o modelo vem embutido em um arquivo .js, sem depender de rede
  const s = document.createElement('script');
  s.src = CFG.modelo + '.js';
  s.onerror = () => { $('carregando').querySelector('span').textContent = 'Não consegui carregar o modelo.'; };
  document.body.append(s);
  s.onload = () => loader.parse(Uint8Array.from(atob(window.GLB[CFG.modelo]), (c) => c.charCodeAt(0)).buffer, '', async (gltf) => {
    const raiz = gltf.scene;
    raiz.updateMatrixWorld(true);
    let malhas = [];
    raiz.traverse((o) => { if (o.isMesh) malhas.push(o); });
    let info = CFG.medidas, giro = null;
    if (CFG.doPacote) ({ malhas, info, giro } = separarDoPacote(malhas));
    // classifica antes de mudar de pai (o hatch usa o nome do grupo "Car_Interior")
    for (const o of malhas) o.userData.classe = CFG.classificar(o);
    if (CFG.recortar) for (const o of malhas) recortar(o, CFG.recortar);
    // modelos escaneados às vezes vêm sem normais: sem elas o raio-X não desenha o contorno
    for (const o of malhas) if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    for (const o of malhas) veiculo.attach(o);
    if (giro) {
      veiculo.rotation.y = giro.rotY;
      veiculo.position.copy(giro.pos);
    } else {
      const a = CFG.ajuste;
      veiculo.scale.setScalar(a.escala);
      veiculo.rotation.y = a.rotY;
      veiculo.position.set(...a.centro).applyAxisAngle(EIXO_Y, a.rotY).multiplyScalar(a.escala).negate();
    }
    veiculo.updateMatrixWorld(true);

    for (const o of malhas) {
      const cl = o.userData.classe;
      if (cl.tipo === 'ocultar') { o.visible = false; continue; }
      o.castShadow = true;
      o.receiveShadow = true;
      if (cl.tipo === 'peca') {
        o.userData.pneu = !!cl.peca.pneu;
        o.userData.interior = !!cl.interior;
        registrar(cl.peca.id, cl.peca.base, cl.peca.lado || null, o, [o], true);
        continue;
      }
      o.userData.materialReal = o.material;
      if (cl.tipo === 'vidro') lataria.vidros.push(o);
      else if (cl.tipo === 'interior') lataria.interior.push(o);
      else lataria.corpo.push(o);
    }

    await montarMecanica(info);
    enquadrar();
    calcularCentros();
    aplicarModo();
    montarInterface();
    for (const p of pecas.values()) if (status[p.id] === 'trocar') tirarPeca(p);
    $('carregando').classList.add('fim');
    setTimeout(() => { $('carregando').hidden = true; }, 450);
    setTimeout(() => $('dicaUso').classList.add('some'), 6000);
  }, (erro) => {
    console.error(erro);
    $('carregando').querySelector('span').textContent = 'Não consegui carregar o modelo.';
  });
}

// câmera inicial conforme o tamanho do veículo
const vistaInicial = { alvo: new THREE.Vector3(), cam: new THREE.Vector3() };
function enquadrar() {
  const caixa = new THREE.Box3();
  veiculo.traverse((o) => { if (o.isMesh && o.visible) caixa.expandByObject(o); }); // ignora o disco de chão escondido
  const tam = caixa.getSize(new THREE.Vector3());
  const L = Math.max(tam.x, tam.z);
  vistaInicial.alvo.set(0, tam.y * 0.42, L * 0.04);
  vistaInicial.cam.set(L * 0.78, tam.y * 0.5 + L * 0.24, L * 0.74);
  controles.target.copy(vistaInicial.alvo);
  camera.position.copy(vistaInicial.cam);
  controles.minDistance = L * 0.17;
  controles.maxDistance = L * 2.6;
  controles.update();
}

// centro de cada peça e direção da vista explodida (calculada no quadro das peças)
function calcularCentros() {
  mecanica.updateMatrixWorld(true);
  const caixa = new THREE.Box3();
  for (const p of pecas.values()) {
    caixa.makeEmpty();
    for (const m of p.malhas) caixa.expandByObject(m);
    caixa.getCenter(p.centro);
    if (p.doModelo) { p.direcao.set(0, 0, 0); p.direcaoMundo.set(0, 0, 0); continue; }
    p.direcao.copy(direcaoExplosao(mecanica.worldToLocal(p.centro.clone()), p));
    p.direcaoMundo.copy(p.direcao).multiply(mecanica.scale);
  }
}

// ---------------------------------------------------------------------------
// Modos de ver: lataria, raio-X, só mecânica
// ---------------------------------------------------------------------------
function aplicarModo() {
  const interior = $('mostrarInterior').checked;
  veiculo.visible = true;
  for (const o of lataria.corpo) {
    o.visible = modo !== 'mecanica';
    o.material = modo === 'raiox' ? matFantasma : o.userData.materialReal;
    o.renderOrder = modo === 'raiox' ? 10 : 0;
    o.castShadow = modo === 'lataria';
  }
  for (const o of lataria.vidros) o.visible = modo === 'lataria';
  for (const o of lataria.interior) o.visible = modo === 'lataria' || (modo === 'raiox' && interior);
  mecanica.visible = modo !== 'lataria';
  for (const p of pecas.values()) {
    if (!p.doModelo) continue;
    for (const m of p.malhas) {
      // pedais, volante e freio de mão ficam junto com o interior na lataria; pneus e luzes sempre
      m.visible = modo === 'lataria' ? true : (m.userData.interior ? true : modo === 'raiox' || m.userData.pneu);
    }
  }
  document.querySelectorAll('.modos button').forEach((b) => b.classList.toggle('ativo', b.dataset.modo === modo));
  for (const p of pecas.values()) pintar(p);
}

// ---------------------------------------------------------------------------
// Pintura de cada peça: status, seleção, filtro de sistema
// ---------------------------------------------------------------------------
// peça selecionada: amarelo vivo pulsando, com uma aura que brilha em volta
const COR_SEL = new THREE.Color(0xffc400);
const matAura = new THREE.ShaderMaterial({
  uniforms: { cor: { value: new THREE.Color(0xffd21a) }, pulso: { value: 1 }, espessura: { value: 0.006 } },
  vertexShader: `
    uniform float espessura;
    varying vec3 vN; varying vec3 vV;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position + normal * espessura, 1.0);
      vN = normalize(normalMatrix * normal);
      vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform vec3 cor; uniform float pulso;
    varying vec3 vN; varying vec3 vV;
    void main() {
      float borda = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
      gl_FragColor = vec4(cor * (0.6 + 1.6 * borda) * pulso, (0.15 + 0.85 * borda) * pulso);
    }`,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
let auras = [];
function trocarAura(p) {
  for (const a of auras) a.parent && a.parent.remove(a);
  auras = [];
  if (!p) return;
  for (const m of p.malhas) {
    if (!m.geometry.attributes.normal || m.userData.capa) continue;
    const a = new THREE.Mesh(m.geometry, matAura);
    a.renderOrder = 20;
    a.raycast = () => {}; // a aura não atrapalha o clique
    m.add(a);
    auras.push(a);
  }
}
function pintar(p) {
  const st = status[p.id];
  const foraDoFiltro = sistemas.size > 0 && !sistemas.has(p.info.sistema);
  const sel = selecionada === p;
  const hover = sobre === p && !sel;
  for (const m of p.malhas) {
    const b = m.userData.base;
    const mat = m.material;
    if (b.cor) {
      mat.color.copy(b.cor);
      if (st) mat.color.lerp(CORES_STATUS[st], 0.75);
    }
    if (b.emissivo) {
      mat.emissive.copy(b.emissivo);
      if (st) mat.emissive.copy(CORES_STATUS[st]).multiplyScalar(0.22);
      if (sel) mat.emissive.copy(COR_SEL);
      else if (hover) mat.emissive.add(new THREE.Color(0x1c3550));
    }
    // pneus ficam meio transparentes no raio-X, para ver os freios
    const pneuFantasma = m.userData.pneu && modo !== 'lataria' && !sel && !st;
    const fantasma = foraDoFiltro || pneuFantasma;
    mat.transparent = fantasma || b.transparente;
    mat.opacity = foraDoFiltro ? 0.07 : pneuFantasma ? 0.28 : b.opacidade;
    mat.depthWrite = fantasma ? false : b.depthWrite;
    mat.needsUpdate = true;
  }
}
function pintarTudo() { for (const p of pecas.values()) pintar(p); }

// ---------------------------------------------------------------------------
// Vista explodida
// ---------------------------------------------------------------------------
function aplicarExplosao() {
  for (const p of pecas.values()) {
    if (p.doModelo) continue;
    p.raiz.position.copy(p.basePos).addScaledVector(p.direcao, explosao);
    if (p.troca) posicionarTroca(p);
  }
}

// ---------------------------------------------------------------------------
// Clique e passar o mouse
// ---------------------------------------------------------------------------
const raio = new THREE.Raycaster();
const ponteiro = new THREE.Vector2();
let inicioToque = null;

function alvos() {
  const lista = [];
  for (const p of pecas.values()) {
    if (sistemas.size && !sistemas.has(p.info.sistema)) continue;
    if (!p.doModelo && !mecanica.visible) continue;
    for (const m of p.malhas) if (m.visible && !m.userData.capa) lista.push(m);
  }
  return lista;
}

function pecaEm(x, y) {
  const r = canvas.getBoundingClientRect();
  ponteiro.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  raio.setFromCamera(ponteiro, camera);
  const hit = raio.intersectObjects(alvos(), false)[0];
  return hit ? pecas.get(hit.object.userData.pecaId) : null;
}

canvas.addEventListener('pointerdown', (e) => { inicioToque = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerup', (e) => {
  if (!inicioToque) return;
  const moveu = Math.hypot(e.clientX - inicioToque.x, e.clientY - inicioToque.y) > 6;
  inicioToque = null;
  if (moveu) return;
  const p = pecaEm(e.clientX, e.clientY);
  if (p) selecionar(p, true);
  else fecharFicha();
});

let ultimoMov = null;
canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') ultimoMov = e; });
canvas.addEventListener('pointerleave', () => { ultimoMov = null; definirSobre(null); });

function definirSobre(p, e) {
  const rotulo = $('rotulo');
  if (p !== sobre) {
    const antes = sobre;
    sobre = p;
    if (antes) pintar(antes);
    if (p) pintar(p);
    canvas.style.cursor = p ? 'pointer' : '';
  }
  if (p && e) {
    rotulo.hidden = false;
    rotulo.textContent = nomeCompleto(p);
    rotulo.style.left = e.clientX + 'px';
    rotulo.style.top = e.clientY + 'px';
  } else rotulo.hidden = true;
}

// ---------------------------------------------------------------------------
// Seleção, câmera e ficha
// ---------------------------------------------------------------------------
let voo = null;
function voarPara(p, minimo = 0.28) {
  const alvo = p.centro.clone();
  if (!p.doModelo) alvo.addScaledVector(p.direcaoMundo, explosao);
  const dir = camera.position.clone().sub(controles.target).normalize();
  const L = controles.maxDistance / 2.6;
  const dist = THREE.MathUtils.clamp(camera.position.distanceTo(controles.target), L * minimo, L * Math.max(minimo, 0.56));
  voo = {
    t: 0,
    alvoIni: controles.target.clone(), alvoFim: alvo,
    camIni: camera.position.clone(), camFim: alvo.clone().addScaledVector(dir, dist),
  };
}

// volta a câmera para a vista do começo (sai da câmera livre, se estiver nela)
function recentralizar() {
  if (livre.ativo) alternarLivre();
  voo = {
    t: 0,
    alvoIni: controles.target.clone(), alvoFim: vistaInicial.alvo.clone(),
    camIni: camera.position.clone(), camFim: vistaInicial.cam.clone(),
  };
}

function selecionar(p, voar) {
  const antes = selecionada;
  selecionada = p;
  if (antes) { pintar(antes); for (const m of antes.malhas) if (m.material.emissiveIntensity !== undefined) m.material.emissiveIntensity = 1; }
  pintar(p);
  trocarAura(p);
  mostrarFicha(p);
  if (voar && !livre.ativo) voarPara(p);
  fecharGavetas();
}

function mostrarFicha(p) {
  const f = p.info;
  $('fichaSistema').textContent = SISTEMAS[f.sistema];
  $('fichaNome').textContent = nomeCompleto(p);
  $('fichaFaz').textContent = f.faz;
  const lista = (el, itens) => { el.replaceChildren(...itens.map((t) => Object.assign(document.createElement('li'), { textContent: t }))); };
  lista($('fichaSinais'), f.sinais);
  lista($('fichaDefeitos'), f.defeitos);
  $('fichaTroca').textContent = f.troca;
  document.querySelectorAll('#fichaStatus button').forEach((b) => b.classList.toggle('ativo', status[p.id] === b.dataset.status));
  $('instalar').hidden = !p.troca;
  $('ficha').hidden = false;
  $('ficha').scrollTop = 0;
}

function fecharFicha() {
  $('ficha').hidden = true;
  const antes = selecionada;
  selecionada = null;
  trocarAura(null);
  if (antes) { pintar(antes); for (const m of antes.malhas) if (m.material.emissiveIntensity !== undefined) m.material.emissiveIntensity = 1; }
}

$('fecharFicha').addEventListener('click', fecharFicha);
$('fichaStatus').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || !selecionada) return;
  const st = b.dataset.status;
  if (status[selecionada.id] === st) delete status[selecionada.id];
  else status[selecionada.id] = st;
  if (status[selecionada.id] === 'trocar') { tirarPeca(selecionada); if (!livre.ativo) voarPara(selecionada, 0.62); }
  else if (selecionada.troca) devolverPeca(selecionada);
  salvarStatus();
  mostrarFicha(selecionada);
  pintar(selecionada);
  atualizarOrcamento();
});

// ---------------------------------------------------------------------------
// Interface: modos, sistemas, gavetas
// ---------------------------------------------------------------------------
function montarInterface() {
  document.querySelectorAll('.modos button').forEach((b) => b.addEventListener('click', () => { modo = b.dataset.modo; aplicarModo(); }));
  $('mostrarInterior').addEventListener('change', aplicarModo);
  $('explodir').addEventListener('input', (e) => { explosao = +e.target.value; aplicarExplosao(); });

  // botões de sistema, com a contagem de peças
  const contagem = {};
  for (const p of pecas.values()) contagem[p.info.sistema] = (contagem[p.info.sistema] || 0) + 1;
  const nav = $('sistemas');
  const botao = (chave, texto, n) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.sistema = chave || '';
    b.textContent = texto;
    if (n) b.append(Object.assign(document.createElement('small'), { textContent: n }));
    b.addEventListener('click', () => filtrarSistema(chave));
    return b;
  };
  nav.append(botao(null, 'Tudo'));
  for (const [chave, nome] of Object.entries(SISTEMAS)) if (contagem[chave]) nav.append(botao(chave, nome, contagem[chave]));
  nav.firstChild.classList.add('ativo');

  $('btnPecas').addEventListener('click', () => abrirGaveta('gavetaPecas'));
  $('btnOrcamento').addEventListener('click', () => abrirGaveta('gavetaOrcamento'));
  document.querySelectorAll('[data-fechar]').forEach((b) => b.addEventListener('click', () => { $(b.dataset.fechar).hidden = true; }));
  $('busca').addEventListener('input', montarListaPecas);
  $('copiarResumo').addEventListener('click', copiarResumo);
  $('limparStatus').addEventListener('click', () => {
    status = {};
    for (const p of pecas.values()) if (p.troca) devolverPeca(p);
    salvarStatus();
    pintarTudo();
    atualizarOrcamento();
    if (selecionada) mostrarFicha(selecionada);
  });
  montarListaPecas();
  atualizarOrcamento();
}

// cada botão liga e desliga o seu sistema; "Tudo" limpa a escolha
function filtrarSistema(chave) {
  if (!chave) sistemas.clear();
  else if (sistemas.has(chave)) sistemas.delete(chave);
  else sistemas.add(chave);
  document.querySelectorAll('#sistemas button').forEach((b) => {
    const k = b.dataset.sistema || null;
    b.classList.toggle('ativo', k ? sistemas.has(k) : sistemas.size === 0);
    b.setAttribute('aria-pressed', String(k ? sistemas.has(k) : sistemas.size === 0));
  });
  if (selecionada && sistemas.size && !sistemas.has(selecionada.info.sistema)) fecharFicha();
  pintarTudo();
}

function abrirGaveta(id) {
  fecharGavetas();
  fecharFicha();
  $(id).hidden = false;
  if (id === 'gavetaPecas') { montarListaPecas(); $('busca').focus({ preventScroll: true }); }
}
function fecharGavetas() { $('gavetaPecas').hidden = true; $('gavetaOrcamento').hidden = true; }

function itemPeca(p, extra) {
  const b = document.createElement('button');
  b.type = 'button';
  const ponto = document.createElement('i');
  ponto.className = 'ponto ' + (status[p.id] || '');
  b.append(ponto, document.createTextNode(nomeCompleto(p)));
  if (extra) b.append(Object.assign(document.createElement('em'), { textContent: extra }));
  b.addEventListener('click', () => {
    if (sistemas.size && !sistemas.has(p.info.sistema)) filtrarSistema(p.info.sistema);
    if (modo === 'lataria' && !p.doModelo) { modo = 'raiox'; aplicarModo(); }
    selecionar(p, true);
  });
  return b;
}

function montarListaPecas() {
  const termo = $('busca').value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const lista = $('listaPecas');
  lista.replaceChildren();
  for (const [chave, nome] of Object.entries(SISTEMAS)) {
    const doSistema = [...pecas.values()]
      .filter((p) => p.info.sistema === chave)
      .filter((p) => !termo || (nomeCompleto(p) + ' ' + p.info.faz).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(termo))
      .sort((a, b) => nomeCompleto(a).localeCompare(nomeCompleto(b), 'pt'));
    if (!doSistema.length) continue;
    lista.append(Object.assign(document.createElement('h4'), { textContent: nome }));
    for (const p of doSistema) lista.append(itemPeca(p));
  }
  if (!lista.childElementCount) lista.append(Object.assign(document.createElement('div'), { className: 'vazio', textContent: 'Nenhuma peça com esse nome.' }));
}

function marcadas() {
  return [...pecas.values()].filter((p) => status[p.id] === 'trocar' || status[p.id] === 'atencao')
    .sort((a, b) => (status[a.id] === 'trocar' ? 0 : 1) - (status[b.id] === 'trocar' ? 0 : 1));
}

function atualizarOrcamento() {
  const itens = marcadas();
  const qtd = $('qtdOrcamento');
  qtd.textContent = itens.length;
  qtd.classList.toggle('zero', itens.length === 0);
  const lista = $('listaOrcamento');
  lista.replaceChildren();
  if (!itens.length) {
    lista.append(Object.assign(document.createElement('div'), { className: 'vazio', textContent: 'Nenhuma peça marcada ainda. Clique numa peça e marque Atenção ou Trocar.' }));
    return;
  }
  for (const p of itens) lista.append(itemPeca(p, NOME_STATUS[status[p.id]]));
  if ($('gavetaPecas').hidden === false) montarListaPecas();
}

async function copiarResumo() {
  const itens = marcadas();
  const linhas = itens.length
    ? itens.map((p) => `${status[p.id] === 'trocar' ? '🔴 Trocar' : '🟡 Atenção'}: ${nomeCompleto(p)}`)
    : ['Nenhuma peça marcada.'];
  const texto = [`*Avaliação ${CFG.artigo}*`, '', ...linhas, '', 'Valores: a oficina envia em seguida.'].join('\n');
  const botao = $('copiarResumo');
  try {
    await navigator.clipboard.writeText(texto);
    botao.textContent = 'Copiado!';
  } catch {
    botao.textContent = 'Não deu para copiar';
  }
  setTimeout(() => { botao.textContent = 'Copiar resumo para o WhatsApp'; }, 1800);
}

// ---------------------------------------------------------------------------
// Laço de desenho
// ---------------------------------------------------------------------------
function ajustarTamanho() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < 760 ? 50 : 38;
  // no celular a ficha cobre a metade de baixo: sobe a imagem para a peça ficar à vista
  const painelAberto = !$('ficha').hidden || !$('gavetaPecas').hidden || !$('gavetaOrcamento').hidden;
  if (w < 760 && painelAberto) camera.setViewOffset(w, h, 0, h * 0.26, w, h);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
new MutationObserver(ajustarTamanho).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
window.addEventListener('resize', ajustarTamanho);
ajustarTamanho();

const relogio = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(relogio.getDelta(), 0.05);
  if (voo) {
    voo.t = Math.min(1, voo.t + dt / 0.7);
    const k = 1 - Math.pow(1 - voo.t, 3);
    controles.target.lerpVectors(voo.alvoIni, voo.alvoFim, k);
    camera.position.lerpVectors(voo.camIni, voo.camFim, k);
    if (voo.t >= 1) voo = null;
  }
  if (livre.ativo) andarLivre(dt);
  else controles.update();
  if (ultimoMov && !voo) {
    definirSobre(pecaEm(ultimoMov.clientX, ultimoMov.clientY), ultimoMov);
    ultimoMov = null;
  }
  if (selecionada) {
    // pulso: a peça e a aura "respiram" juntas
    const t = relogio.elapsedTime;
    const pulso = 0.55 + 0.45 * Math.sin(t * 5.5);
    matAura.uniforms.pulso.value = 0.45 + 0.75 * pulso;
    matAura.uniforms.espessura.value = (controles.maxDistance / 2.6) * (0.0016 + 0.0014 * pulso);
    for (const m of selecionada.malhas) if (m.material.emissiveIntensity !== undefined) m.material.emissiveIntensity = 0.35 + 0.9 * pulso;
  }
  animarTrocas(dt);
  renderer.render(cena, camera);
});

// ---------------------------------------------------------------------------
// Câmera livre: anda pelo veículo como num jogo
// Computador: WASD ou setas para andar, Q/E para descer e subir, Shift corre, arrastar o mouse olha.
// Celular: arrastar o dedo olha; o controle redondo anda; ▲ ▼ sobem e descem.
// ---------------------------------------------------------------------------
const livre = { ativo: false, yaw: 0, pitch: 0, teclas: new Set(), olhar: null, joy: { x: 0, y: 0 }, altura: 0 };
const toque = window.matchMedia('(pointer: coarse)').matches;

function alternarLivre() {
  livre.ativo = !livre.ativo;
  $('btnLivre').classList.toggle('ativo', livre.ativo);
  $('btnLivre').setAttribute('aria-pressed', String(livre.ativo));
  $('controlesLivre').hidden = !livre.ativo;
  controles.enabled = !livre.ativo;
  const dica = $('dicaUso');
  if (livre.ativo) {
    voo = null;
    const d = controles.target.clone().sub(camera.position).normalize();
    livre.yaw = Math.atan2(-d.x, -d.z);
    livre.pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
    dica.textContent = toque ? 'Arraste para olhar · use o controle para andar' : 'WASD ou setas: andar · Q/E: descer e subir · Shift: rápido · arraste para olhar';
  } else {
    const d = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
    controles.target.copy(camera.position).addScaledVector(d, controles.maxDistance / 2.6 * 0.4);
    dica.textContent = 'Arraste para girar · pinça ou roda para zoom · toque numa peça';
  }
  dica.classList.remove('some');
  clearTimeout(alternarLivre.t);
  alternarLivre.t = setTimeout(() => dica.classList.add('some'), 5000);
}

function andarLivre(dt) {
  camera.rotation.set(livre.pitch, livre.yaw, 0, 'YXZ');
  const t = livre.teclas;
  const frente = (t.has('KeyW') || t.has('ArrowUp') ? 1 : 0) - (t.has('KeyS') || t.has('ArrowDown') ? 1 : 0) - livre.joy.y;
  const lado = (t.has('KeyD') || t.has('ArrowRight') ? 1 : 0) - (t.has('KeyA') || t.has('ArrowLeft') ? 1 : 0) + livre.joy.x;
  const sobe = (t.has('KeyE') || t.has('Space') ? 1 : 0) - (t.has('KeyQ') ? 1 : 0) + livre.altura;
  if (!frente && !lado && !sobe) return;
  const L = controles.maxDistance / 2.6;
  const vel = L * 0.35 * (t.has('ShiftLeft') || t.has('ShiftRight') ? 2.5 : 1) * dt;
  const dir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
  const direita = new THREE.Vector3(Math.cos(livre.yaw), 0, -Math.sin(livre.yaw));
  camera.position.addScaledVector(dir, frente * vel).addScaledVector(direita, lado * vel);
  camera.position.y = Math.max(0.05, camera.position.y + sobe * vel);
}

canvas.addEventListener('pointerdown', (e) => {
  if (!livre.ativo) return;
  livre.olhar = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
window.addEventListener('pointermove', (e) => {
  const o = livre.olhar;
  if (!livre.ativo || !o || o.id !== e.pointerId) return;
  const k = toque ? 0.006 : 0.004;
  livre.yaw -= (e.clientX - o.x) * k;
  livre.pitch = THREE.MathUtils.clamp(livre.pitch - (e.clientY - o.y) * k, -1.5, 1.5);
  o.x = e.clientX; o.y = e.clientY;
});
window.addEventListener('pointerup', (e) => { if (livre.olhar && livre.olhar.id === e.pointerId) livre.olhar = null; });
canvas.addEventListener('wheel', (e) => {
  if (!livre.ativo) return;
  e.preventDefault();
  const dir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
  camera.position.addScaledVector(dir, -e.deltaY * 0.0015 * (controles.maxDistance / 2.6) * 0.3);
}, { passive: false });
window.addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, select, textarea')) return;
  if (e.code === 'KeyC' && !e.ctrlKey && !e.metaKey) { alternarLivre(); return; }
  if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey) { recentralizar(); return; }
  if (!livre.ativo) return;
  livre.teclas.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
window.addEventListener('keyup', (e) => livre.teclas.delete(e.code));
window.addEventListener('blur', () => livre.teclas.clear());

// controle redondo (joystick) para o celular
(function joystick() {
  const base = $('joystick'), manche = $('manche');
  let id = null;
  const mover = (e) => {
    const r = base.getBoundingClientRect();
    let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const n = Math.hypot(x, y);
    if (n > 1) { x /= n; y /= n; }
    livre.joy.x = x; livre.joy.y = y;
    manche.style.transform = `translate(${x * 34}px, ${y * 34}px)`;
  };
  const soltar = () => { id = null; livre.joy.x = livre.joy.y = 0; manche.style.transform = ''; };
  base.addEventListener('pointerdown', (e) => { id = e.pointerId; base.setPointerCapture(id); mover(e); });
  base.addEventListener('pointermove', (e) => { if (e.pointerId === id) mover(e); });
  base.addEventListener('pointerup', soltar);
  base.addEventListener('pointercancel', soltar);
  for (const [bid, valor] of [['sobe', 1], ['desce', -1]]) {
    const b = $(bid);
    b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); livre.altura = valor; });
    for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => { livre.altura = 0; });
  }
  $('btnLivre').addEventListener('click', alternarLivre);
  $('btnCentro').addEventListener('click', recentralizar);
  $('sairLivre').addEventListener('click', alternarLivre);
})();

// ---------------------------------------------------------------------------
// Troca de peça: marcar "Trocar" tira a peça do carro; "Instalar peça nova" encaixa outra no lugar
// ---------------------------------------------------------------------------
const suave = (x) => x * x * x * (x * (6 * x - 15) + 10);
const ondas = [];
function tirarPeca(p) {
  if (p.troca) return;
  // para fora e para cima, saindo do centro do veículo
  const L = controles.maxDistance / 2.6;
  const fora = p.centro.clone().sub(new THREE.Vector3(0, 0, p.centro.z * 0.55));
  fora.y = 0;
  if (fora.length() < 0.12) fora.set(0, 0, p.centro.z >= 0 ? 1 : -1);
  fora.normalize().multiplyScalar(L * 0.12).add(new THREE.Vector3(0, L * 0.1, 0));
  const origem = p.raiz.parent.worldToLocal(p.centro.clone());
  const local = p.raiz.parent.worldToLocal(p.centro.clone().add(fora)).sub(origem);
  p.troca = { fase: 'sair', t: 0, local };
}
function devolverPeca(p) { if (p.troca) { p.troca.fase = 'voltar'; p.troca.t = 0; } }
function instalarNova(p) {
  if (!p.troca) return;
  p.troca.fase = 'nova'; p.troca.t = 0;
}
function posicionarTroca(p) {
  const { fase, t, local } = p.troca;
  p.raiz.position.copy(p.basePos);
  if (!p.doModelo) p.raiz.position.addScaledVector(p.direcao, explosao);
  let k = 1;
  if (fase === 'sair') k = suave(Math.min(1, t / 1.1));
  if (fase === 'voltar') k = 1 - suave(Math.min(1, t / 0.7));
  if (fase === 'nova') k = t < 0.5 ? 1 + suave(t / 0.5) * 2.2 : 3.2 * (1 - suave(Math.min(1, (t - 0.5) / 1)));
  p.raiz.position.addScaledVector(local, k);
  if (fase === 'fora') p.raiz.position.addScaledVector(local, Math.sin(t * 1.8) * 0.03);
}
function animarTrocas(dt) {
  for (const p of pecas.values()) {
    const x = p.troca;
    if (!x) continue;
    x.t += dt;
    posicionarTroca(p);
    if (x.fase === 'sair' && x.t >= 1.1) { x.fase = 'fora'; x.t = 0; }
    else if (x.fase === 'voltar' && x.t >= 0.7) { p.troca = null; p.raiz.position.copy(p.basePos); aplicarExplosao(); }
    else if (x.fase === 'nova') {
      if (x.t >= 0.5 && !x.trocou) { x.trocou = true; status[p.id] = 'ok'; salvarStatus(); pintar(p); atualizarOrcamento(); }
      if (x.t >= 1.5) {
        p.troca = null; p.raiz.position.copy(p.basePos); aplicarExplosao();
        const o = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ uniforms: { a: { value: 1 } }, vertexShader: matAura.vertexShader.replace('uniform float espessura;', '').replace(' + normal * espessura', ''), fragmentShader: 'uniform float a; varying vec3 vN; varying vec3 vV; void main(){ float b=pow(1.-abs(dot(normalize(vN),normalize(vV))),3.); gl_FragColor=vec4(vec3(.25,1.,.5)*b*a,b*a); }', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        o.position.copy(p.centro); if (!p.doModelo) o.position.addScaledVector(p.direcaoMundo, explosao);
        cena.add(o); ondas.push({ o, t: 0 });
        if (selecionada === p) mostrarFicha(p);
      }
    }
  }
  for (let i = ondas.length - 1; i >= 0; i--) {
    const w = ondas[i]; w.t += dt;
    w.o.scale.setScalar(0.05 + (controles.maxDistance / 2.6) * 0.16 * (1 - Math.pow(1 - Math.min(1, w.t / 0.9), 3)));
    w.o.material.uniforms.a.value = Math.max(0, 1 - w.t / 0.9);
    if (w.t > 0.9) { cena.remove(w.o); w.o.geometry.dispose(); w.o.material.dispose(); ondas.splice(i, 1); }
  }
}
$('instalar').addEventListener('click', () => { if (selecionada) { instalarNova(selecionada); $('instalar').hidden = true; } });

// atalho para testes no console
window.oficina3d = { pecas, cena, camera, controles, veiculo, mecanica, selecionar: (id) => selecionar(pecas.get(id), true) };

// ---------------------------------------------------------------------------
// Escolha do veículo (troca pela URL: ?v=picape)
// ---------------------------------------------------------------------------
(function montarEscolha() {
  const sel = $('veiculo');
  const grupos = {};
  for (const [id, v] of Object.entries(VEICULOS)) {
    if (!PRONTOS.includes(v.mecanica)) continue;
    if (!grupos[v.grupo]) sel.append(grupos[v.grupo] = Object.assign(document.createElement('optgroup'), { label: v.grupo }));
    grupos[v.grupo].append(new Option(v.nome, id, false, id === ID_VEICULO));
  }
  sel.addEventListener('change', () => { location.hash = sel.value; location.reload(); });
  document.title = `Oficina 3D · ${CFG.nome}`;
  $('creditos').textContent = `Modelo: ${CFG.credito}. Peças mecânicas: feitas em código.`;
  $('caixaInterior').hidden = !CFG.interior;
  $('tituloPecas').textContent = CFG.mecanica === 'moto' ? 'Peças da moto' : 'Peças do veículo';
})();
carregarVeiculo();
