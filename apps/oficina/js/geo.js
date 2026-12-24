// Ajudantes de geometria para montar as peças em código.
// Coordenadas do carro: x = lado (+ esquerdo/motorista), y = altura, z = comprimento (+ frente). Unidade ≈ metro.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const Y = new THREE.Vector3(0, 1, 0);
export const v = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- Materiais base (cada peça recebe cópias, para poder pintar o status) ----------
const std = (cor, metal, rug, extra = {}) => new THREE.MeshStandardMaterial({ color: cor, metalness: metal, roughness: rug, ...extra });
export const MAT = {
  aluminio: std(0xb9bdc3, 0.85, 0.32),
  ferro: std(0x5d6066, 0.75, 0.55),
  aco: std(0x3b3e44, 0.7, 0.42),
  cromado: std(0xdfe3e8, 1.0, 0.12),
  plastico: std(0x1f2124, 0.05, 0.72),
  plasticoCinza: std(0x4a4d52, 0.05, 0.65),
  borracha: std(0x121314, 0.0, 0.92),
  mola: std(0x4a6fa5, 0.5, 0.38),
  pinca: std(0x6e737a, 0.75, 0.42),
  disco: std(0x8d9198, 0.9, 0.38),
  escape: std(0x77685b, 0.65, 0.6),
  escapeQuente: std(0xa89b8c, 0.9, 0.25),
  cobre: std(0xb87333, 0.95, 0.3),
  amarelo: std(0xf2c230, 0.1, 0.5),
  bateria: std(0x26292e, 0.05, 0.55),
  bateriaTopo: std(0x2f5fa8, 0.1, 0.5),
  liquidoRosa: std(0xff7bb5, 0.0, 0.25, { transparent: true, opacity: 0.85 }),
  reservatorio: std(0xf3f1ea, 0.0, 0.35, { transparent: true, opacity: 0.55 }),
  tubo: std(0xc4c8cd, 0.9, 0.3),
  laranja: std(0xd9772b, 0.2, 0.5),
};

// ---------- Primitivas ----------
export function malha(geo, mat) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Caixa com cantos arredondados, centrada em (cx, cy, cz)
export function caixa(c, tam, mat, raio = 0.008) {
  const r = Math.min(raio, Math.min(tam[0], tam[1], tam[2]) / 2 - 0.0005);
  const geo = r > 0.001 ? new RoundedBoxGeometry(tam[0], tam[1], tam[2], 3, r) : new THREE.BoxGeometry(...tam);
  const m = malha(geo, mat);
  m.position.copy(c);
  return m;
}

// Cilindro entre dois pontos
export function cilindro(a, b, raio, mat, seg = 24, raioB = raio, aberto = false) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const comp = dir.length();
  const geo = new THREE.CylinderGeometry(raioB, raio, comp, seg, 1, aberto);
  const m = malha(geo, mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(Y, dir.normalize());
  return m;
}

// Tubo seguindo uma curva suave por pontos
export function tubo(pontos, raio, mat, seg = 64, fechado = false, tensao = 0.5) {
  const curva = new THREE.CatmullRomCurve3(pontos, fechado, 'catmullrom', tensao);
  return malha(new THREE.TubeGeometry(curva, seg, raio, 12, fechado), mat);
}

// Mola helicoidal entre dois pontos
export function mola(a, b, raioMola, raioArame, voltas, mat) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const comp = dir.length();
  const pts = [];
  const n = voltas * 24;
  for (let i = 0; i <= n; i++) {
    const t = i / n, ang = t * voltas * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(ang) * raioMola, t * comp, Math.sin(ang) * raioMola));
  }
  const curva = new THREE.CatmullRomCurve3(pts);
  const m = malha(new THREE.TubeGeometry(curva, n * 2, raioArame, 8, false), mat);
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(Y, dir.normalize());
  return m;
}

// Coifa sanfonada (homocinética, caixa de direção) entre dois pontos
export function coifa(a, b, r1, r2, gomos, mat) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const comp = dir.length();
  const perfil = [];
  const n = gomos * 2;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const base = r1 + (r2 - r1) * t;
    const r = base * (i % 2 === 0 ? 0.82 : 1.0);
    perfil.push(new THREE.Vector2(r, t * comp));
  }
  const m = malha(new THREE.LatheGeometry(perfil, 24), mat);
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(Y, dir.normalize());
  return m;
}

// Polia (disco com canal) com eixo na direção dada
export function polia(c, eixo, raio, largura, mat) {
  const g = new THREE.Group();
  const meia = eixo.clone().normalize().multiplyScalar(largura / 2);
  g.add(cilindro(c.clone().sub(meia), c.clone().add(meia), raio, mat, 32));
  g.add(cilindro(c.clone().sub(meia.clone().multiplyScalar(1.15)), c.clone().sub(meia.clone().multiplyScalar(0.6)), raio * 1.08, mat, 32));
  g.add(cilindro(c.clone().add(meia.clone().multiplyScalar(0.6)), c.clone().add(meia.clone().multiplyScalar(1.15)), raio * 1.08, mat, 32));
  g.add(cilindro(c.clone().sub(meia.clone().multiplyScalar(1.3)), c.clone().add(meia.clone().multiplyScalar(1.3)), raio * 0.28, MAT.aco, 16));
  return g;
}

// Correia passando por fora de polias num plano x = const (polias em [y, z, raio])
export function correia(x, polias, espessura, mat) {
  // pontos em volta de cada polia, para fora do centro do conjunto
  const cy = polias.reduce((s, p) => s + p[0], 0) / polias.length;
  const cz = polias.reduce((s, p) => s + p[1], 0) / polias.length;
  const ordenadas = [...polias].sort((a, b) => Math.atan2(a[0] - cy, a[1] - cz) - Math.atan2(b[0] - cy, b[1] - cz));
  const pts = [];
  for (const [py, pz, r] of ordenadas) {
    const base = Math.atan2(py - cy, pz - cz);
    for (const d of [-0.9, -0.45, 0, 0.45, 0.9]) {
      const ang = base + d;
      pts.push(new THREE.Vector3(x, py + Math.sin(ang) * (r + espessura), pz + Math.cos(ang) * (r + espessura)));
    }
  }
  const curva = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  const geo = new THREE.TubeGeometry(curva, 220, espessura, 6, true);
  const m = malha(geo, mat);
  m.scale.set(1, 1, 1);
  return m;
}

// Disco de freio ventilado com eixo em x
export function discoFreio(c, raio, lado, mat) {
  const g = new THREE.Group();
  const e = 0.011;
  const ex = new THREE.Vector3(1, 0, 0);
  const face = (dx) => {
    const geo = new THREE.RingGeometry(raio * 0.52, raio, 48);
    const m = malha(geo, mat);
    m.position.copy(c).add(new THREE.Vector3(dx, 0, 0));
    m.rotation.y = Math.PI / 2;
    m.material.side = THREE.DoubleSide;
    return m;
  };
  g.add(face(-e), face(e));
  // aletas de ventilação
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const r0 = raio * 0.55, r1 = raio * 0.97;
    const a = c.clone().add(new THREE.Vector3(0, Math.sin(ang) * r0, Math.cos(ang) * r0));
    const b = c.clone().add(new THREE.Vector3(0, Math.sin(ang + 0.25) * r1, Math.cos(ang + 0.25) * r1));
    g.add(cilindro(a, b, 0.006, MAT.ferro, 6));
  }
  // chapéu (centro) e borda
  g.add(cilindro(c.clone().add(new THREE.Vector3(-e, 0, 0)), c.clone().add(new THREE.Vector3(-e - 0.03 * lado, 0, 0)), raio * 0.52, mat, 32));
  const borda = malha(new THREE.CylinderGeometry(raio, raio, e * 2, 48, 1, true), mat);
  borda.position.copy(c);
  borda.quaternion.setFromUnitVectors(Y, ex);
  g.add(borda);
  return g;
}

// Textura de colmeia (radiador / condensador)
export function texturaColmeia(cor = '#6f7378', linha = '#3d4044') {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = cor; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = linha; ctx.lineWidth = 1;
  for (let x = 0; x < 256; x += 4) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, 256); ctx.stroke(); }
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) { ctx.beginPath(); ctx.moveTo(0, y + 1); ctx.lineTo(256, y + 1); ctx.stroke(); }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Texto pequeno pintado numa textura (etiqueta da bateria, etc.)
export function texturaEtiqueta(texto, fundo = '#2f5fa8', cor = '#ffffff') {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = fundo; ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = cor; ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(texto, 128, 64);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
