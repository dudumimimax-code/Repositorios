// Peças da picape média diesel 4x4 (tipo Hilux, S10, Ranger), feitas em código.
// Quadro padrão: chão em y = 0, frente em z +, esquerda em x +. Medidas tiradas da picape do pacote:
// eixo dianteiro z = 1,6, traseiro z = −1,6, centro da roda y = 0,376, roda em x = ±0,73.
// Diferenças do hatch: motor longitudinal, chassi de longarinas, caixa de transferência,
// dois cardãs, diferencial dianteiro e traseiro, bandeja dupla na frente e feixe de molas atrás.
import * as THREE from 'three';
import { MAT, v, malha, caixa, cilindro, tubo, mola, coifa, polia, correia, discoFreio, texturaColmeia, texturaEtiqueta } from './geo.js';

const EIXO_D = 1.6, EIXO_T = -1.6, RODA_Y = 0.376, CUBO_X = 0.6;
const CIL_Z = [1.64, 1.5, 1.36, 1.22]; // 4 cilindros em linha, ao longo do carro
const EZ = v(0, 0, 1), EX = v(1, 0, 0);
const LADOS = [{ s: 1, nome: 'esquerdo', sufixo: 'e' }, { s: -1, nome: 'direito', sufixo: 'd' }];

const pintado = new THREE.MeshStandardMaterial({ color: 0x24272c, metalness: 0.45, roughness: 0.55 }); // chassi pintado
const feixe = new THREE.MeshStandardMaterial({ color: 0x33363b, metalness: 0.6, roughness: 0.5 });

// barra retangular entre dois pontos (longarina, lâmina de mola)
function barra(a, b, larg, alt, mat) {
  const d = b.clone().sub(a);
  const m = malha(new THREE.BoxGeometry(larg, alt, d.length()), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(EZ, d.normalize());
  return m;
}
function barras(pts, larg, alt, mat, g) {
  for (let i = 0; i < pts.length - 1; i++) g.add(barra(pts[i], pts[i + 1], larg, alt, mat));
}
// cruzeta de cardã
function cruzeta(c, g) {
  g.add(cilindro(c.clone().add(v(-0.04, 0, 0)), c.clone().add(v(0.04, 0, 0)), 0.012, MAT.aco, 10));
  g.add(cilindro(c.clone().add(v(0, -0.04, 0)), c.clone().add(v(0, 0.04, 0)), 0.012, MAT.aco, 10));
}

export function montarPecas() {
  const pecas = [];
  const peca = (id, base, lado, construir, extra = {}) => {
    const g = new THREE.Group();
    g.name = id;
    construir(g);
    g.userData.peca = { id, base, lado: lado || null };
    Object.assign(g.userData, extra);
    pecas.push(g);
    return g;
  };

  // =====================================================================
  // CHASSI (longarinas e travessas)
  // =====================================================================
  peca('chassi', 'chassi', null, (g) => {
    for (const s of [1, -1]) {
      const x = s * 0.45;
      barras([v(x, 0.53, 2.32), v(x, 0.52, 1.0), v(x, 0.47, 0.2), v(x, 0.47, -0.9), v(x, 0.65, -1.22), v(x, 0.66, -2.05), v(x, 0.62, -2.62)], 0.06, 0.15, pintado, g);
      // suportes da carroceria
      for (const z of [0.9, -0.2, -1.05, -2.3]) g.add(caixa(v(s * 0.52, z < -1 ? 0.7 : 0.52, z), [0.08, 0.04, 0.06], pintado, 0.005));
    }
    for (const [z, y] of [[2.28, 0.47], [1.86, 0.49], [-0.88, 0.45], [-2.0, 0.66], [-2.58, 0.6]]) g.add(caixa(v(0, y, z), [0.84, 0.07, 0.06], pintado, 0.008));
    // travessa do câmbio (em X)
    g.add(barra(v(0.42, 0.45, 0.8), v(-0.42, 0.42, 0.3), 0.05, 0.05, pintado));
    g.add(barra(v(-0.42, 0.45, 0.8), v(0.42, 0.42, 0.3), 0.05, 0.05, pintado));
  }, { fixo: true });

  // =====================================================================
  // MOTOR DIESEL (longitudinal, 4 cilindros, turbo)
  // =====================================================================
  peca('bloco', 'motor_diesel', null, (g) => {
    g.add(caixa(v(0, 0.66, 1.43), [0.34, 0.3, 0.66], MAT.ferro, 0.025));
    for (const z of CIL_Z) {
      g.add(caixa(v(0.172, 0.66, z), [0.012, 0.25, 0.03], MAT.ferro, 0.004));
      g.add(caixa(v(-0.172, 0.66, z), [0.012, 0.25, 0.03], MAT.ferro, 0.004));
    }
    // carcaça do volante (sino), ligando ao câmbio
    g.add(cilindro(v(0, 0.62, 1.1), v(0, 0.62, 0.96), 0.2, MAT.aluminio, 32, 0.17));
    // vareta de óleo
    g.add(tubo([v(0.16, 0.6, 1.2), v(0.19, 0.85, 1.2), v(0.2, 0.98, 1.18)], 0.004, MAT.aco, 24));
    const alca = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 8, 24), MAT.amarelo);
    alca.position.set(0.2, 0.995, 1.18);
    g.add(alca);
  });

  peca('cabecote', 'cabecote', null, (g) => {
    g.add(caixa(v(0, 0.86, 1.43), [0.32, 0.11, 0.62], MAT.aluminio, 0.012));
    g.add(caixa(v(0, 0.945, 1.43), [0.24, 0.06, 0.56], MAT.plastico, 0.025));
    g.add(cilindro(v(-0.07, 0.97, 1.6), v(-0.07, 1.0, 1.6), 0.025, MAT.amarelo, 24)); // tampa de óleo
  });

  peca('carter', 'carter', null, (g) => {
    g.add(caixa(v(0.04, 0.46, 1.3), [0.3, 0.12, 0.36], MAT.aluminio, 0.02));
    g.add(caixa(v(0.04, 0.5, 1.6), [0.3, 0.05, 0.24], MAT.aluminio, 0.015));
    g.add(cilindro(v(0.04, 0.4, 1.25), v(0.04, 0.39, 1.25), 0.014, MAT.aco, 6));
  });

  peca('filtro_oleo', 'filtro_oleo', null, (g) => {
    g.add(cilindro(v(0.2, 0.56, 1.32), v(0.2, 0.47, 1.32), 0.045, MAT.laranja, 28));
  });

  peca('bicos_diesel', 'bicos_diesel', null, (g) => {
    // tubo comum (common rail) e um bico por cilindro, com as linhas de alta pressão
    g.add(cilindro(v(0.15, 0.97, 1.7), v(0.15, 0.97, 1.16), 0.014, MAT.aco, 16));
    for (const z of CIL_Z) {
      g.add(cilindro(v(0.02, 0.9, z), v(0.02, 1.02, z), 0.012, MAT.cromado, 14));
      g.add(caixa(v(0.02, 1.03, z), [0.03, 0.025, 0.03], MAT.plastico, 0.004));
      g.add(tubo([v(0.15, 0.97, z), v(0.1, 1.0, z), v(0.035, 1.0, z)], 0.004, MAT.aco, 16));
    }
  });

  peca('bomba_alta_pressao', 'bomba_alta_pressao', null, (g) => {
    g.add(cilindro(v(0.19, 0.72, 1.82), v(0.19, 0.72, 1.7), 0.06, MAT.aluminio, 24));
    g.add(caixa(v(0.19, 0.8, 1.74), [0.07, 0.06, 0.08], MAT.aluminio, 0.01));
    g.add(tubo([v(0.19, 0.83, 1.74), v(0.17, 0.92, 1.72), v(0.15, 0.97, 1.7)], 0.005, MAT.aco, 24));
  });

  peca('velas_aquecedoras', 'velas_aquecedoras', null, (g) => {
    for (const z of CIL_Z) {
      g.add(cilindro(v(-0.13, 0.84, z - 0.04), v(-0.17, 0.89, z - 0.04), 0.006, MAT.cromado, 10));
    }
    g.add(tubo(CIL_Z.map((z) => v(-0.175, 0.9, z - 0.04)), 0.004, MAT.cobre, 32)); // barramento
  });

  peca('turbina', 'turbina', null, (g) => {
    // lado quente (gases) e lado frio (ar), um caracol de cada lado
    const quente = malha(new THREE.TorusGeometry(0.055, 0.032, 12, 28), MAT.escapeQuente);
    quente.position.set(-0.3, 0.8, 1.44);
    g.add(quente);
    const frio = malha(new THREE.TorusGeometry(0.06, 0.03, 12, 28), MAT.aluminio);
    frio.position.set(-0.3, 0.8, 1.56);
    g.add(frio);
    g.add(cilindro(v(-0.3, 0.8, 1.43), v(-0.3, 0.8, 1.58), 0.04, MAT.aco, 20));
    // atuador da válvula de alívio
    g.add(cilindro(v(-0.36, 0.86, 1.6), v(-0.36, 0.86, 1.66), 0.028, MAT.ferro, 16));
  });

  peca('coletor_escape', 'coletor_escape', null, (g) => {
    for (const z of CIL_Z) g.add(tubo([v(-0.16, 0.85, z), v(-0.21, 0.84, z), v(-0.25, 0.81, (z + 1.44) / 2), v(-0.29, 0.8, 1.44)], 0.022, MAT.escape, 20));
  });

  peca('intercooler', 'intercooler', null, (g) => {
    const mat = new THREE.MeshStandardMaterial({ map: texturaColmeia('#80858c', '#4b4f55'), metalness: 0.7, roughness: 0.4 });
    g.add(caixa(v(0, 0.5, 2.27), [0.6, 0.16, 0.05], mat, 0.004));
    for (const s of [1, -1]) g.add(caixa(v(s * 0.32, 0.5, 2.27), [0.04, 0.18, 0.07], MAT.aluminio, 0.01));
    // tubos: turbina → intercooler → coletor de admissão
    g.add(tubo([v(-0.3, 0.8, 1.6), v(-0.36, 0.7, 1.9), v(-0.36, 0.52, 2.18), v(-0.33, 0.5, 2.25)], 0.028, MAT.tubo, 48));
    g.add(tubo([v(0.33, 0.5, 2.25), v(0.37, 0.56, 2.1), v(0.32, 0.8, 1.9), v(0.24, 0.86, 1.62)], 0.028, MAT.tubo, 48));
  });

  peca('admissao', 'admissao', null, (g) => {
    g.add(caixa(v(0.22, 0.86, 1.43), [0.08, 0.09, 0.52], MAT.aluminio, 0.025));
    for (const z of CIL_Z) g.add(tubo([v(0.22, 0.86, z), v(0.19, 0.86, z), v(0.16, 0.86, z)], 0.02, MAT.aluminio, 12));
  });

  peca('filtro_ar', 'filtro_ar', null, (g) => {
    g.add(caixa(v(0.5, 0.85, 1.9), [0.26, 0.2, 0.34], MAT.plastico, 0.025));
    g.add(caixa(v(0.5, 0.955, 1.9), [0.24, 0.012, 0.32], MAT.plasticoCinza, 0.004));
    // duto até a entrada da turbina, passando na frente do motor
    g.add(tubo([v(0.42, 0.9, 1.78), v(0.2, 0.98, 1.84), v(-0.15, 0.96, 1.82), v(-0.3, 0.86, 1.68), v(-0.3, 0.8, 1.6)], 0.035, MAT.borracha, 48));
  });

  peca('filtro_diesel', 'filtro_diesel', null, (g) => {
    // filtro com separador de água, preso na parede corta-fogo
    g.add(cilindro(v(0.55, 0.72, 0.92), v(0.55, 0.9, 0.92), 0.05, MAT.aco, 24));
    g.add(cilindro(v(0.55, 0.66, 0.92), v(0.55, 0.72, 0.92), 0.045, MAT.reservatorio, 24)); // copo de água
    g.add(cilindro(v(0.55, 0.9, 0.92), v(0.55, 0.95, 0.92), 0.03, MAT.plastico, 16)); // bomba de escorva
    g.add(caixa(v(0.55, 0.81, 0.86), [0.1, 0.04, 0.02], pintado, 0.004));
  });

  peca('correia_acessorios', 'correia_acessorios', null, (g) => {
    // montada girada: a correia fica num plano de frente para o carro
    const sub = new THREE.Group();
    sub.rotation.y = Math.PI / 2;
    const pol = [[0.5, 0, 0.09], [0.82, 0.24, 0.045], [0.58, -0.22, 0.06], [0.78, 0, 0.06], [0.86, -0.2, 0.05], [0.68, 0.13, 0.03]];
    for (const [py, px, r] of pol) sub.add(polia(v(-1.8, py, px), EX, r, 0.025, MAT.ferro));
    const c = correia(-1.8, pol, 0.005, MAT.borracha);
    c.scale.set(3, 1, 1);
    c.position.x = -1.8 * (1 - 3);
    sub.add(c);
    g.add(sub);
  });

  peca('alternador', 'alternador', null, (g) => {
    g.add(cilindro(v(0.24, 0.82, 1.78), v(0.24, 0.82, 1.64), 0.065, MAT.aluminio, 28));
  });
  peca('compressor_ac', 'compressor_ac', null, (g) => {
    g.add(cilindro(v(-0.22, 0.58, 1.78), v(-0.22, 0.58, 1.58), 0.06, MAT.aluminio, 28));
    g.add(tubo([v(-0.22, 0.64, 1.62), v(-0.35, 0.8, 1.9), v(-0.3, 0.85, 2.16)], 0.009, MAT.aluminio, 32));
  });
  peca('motor_partida', 'motor_partida', null, (g) => {
    g.add(cilindro(v(-0.17, 0.5, 1.05), v(-0.17, 0.5, 0.88), 0.045, MAT.ferro, 24));
    g.add(cilindro(v(-0.12, 0.55, 1.0), v(-0.12, 0.55, 0.9), 0.025, MAT.aco, 16));
  });

  peca('coxins', 'coxins', null, (g) => {
    for (const s of [1, -1]) {
      g.add(cilindro(v(s * 0.3, 0.6, 1.42), v(s * 0.39, 0.6, 1.42), 0.04, MAT.borracha, 20));
      g.add(caixa(v(s * 0.41, 0.56, 1.42), [0.05, 0.08, 0.1], pintado, 0.006));
    }
    g.add(caixa(v(0, 0.47, 0.55), [0.12, 0.04, 0.08], MAT.borracha, 0.01)); // coxim do câmbio
  });

  // =====================================================================
  // ARREFECIMENTO
  // =====================================================================
  peca('radiador', 'radiador', null, (g) => {
    const mat = new THREE.MeshStandardMaterial({ map: texturaColmeia(), metalness: 0.6, roughness: 0.45 });
    g.add(caixa(v(0, 0.74, 2.12), [0.68, 0.44, 0.05], mat, 0.004));
    for (const s of [1, -1]) g.add(caixa(v(s * 0.36, 0.74, 2.12), [0.05, 0.48, 0.07], MAT.plastico, 0.01));
  });
  peca('condensador', 'condensador', null, (g) => {
    const mat = new THREE.MeshStandardMaterial({ map: texturaColmeia('#4c5157', '#2a2d31'), metalness: 0.6, roughness: 0.5 });
    g.add(caixa(v(0, 0.78, 2.19), [0.66, 0.34, 0.02], mat, 0.003));
  });
  peca('ventoinha', 'ventoinha_viscosa', null, (g) => {
    // hélice presa na bomba d'água, com a embreagem viscosa no meio
    g.add(cilindro(v(0, 0.78, 1.98), v(0, 0.78, 1.92), 0.075, MAT.aluminio, 28));
    for (let i = 0; i < 7; i++) {
      const p = caixa(v(0, 0.78, 2.0), [0.07, 0.19, 0.012], MAT.plastico, 0.004);
      p.geometry.translate(0, 0.13, 0);
      p.rotation.z = (i / 7) * Math.PI * 2;
      p.rotateY(0.35);
      g.add(p);
    }
    const anel = malha(new THREE.TorusGeometry(0.32, 0.01, 8, 48), MAT.plastico);
    anel.position.set(0, 0.76, 2.03);
    g.add(anel);
  });
  peca('bomba_agua', 'bomba_agua', null, (g) => {
    g.add(cilindro(v(0, 0.78, 1.82), v(0, 0.78, 1.9), 0.05, MAT.aluminio, 24));
  });
  peca('valvula_termostatica', 'valvula_termostatica', null, (g) => {
    g.add(cilindro(v(0, 0.9, 1.72), v(0, 0.9, 1.8), 0.035, MAT.aluminio, 20));
  });
  peca('mangueiras', 'mangueiras', null, (g) => {
    g.add(tubo([v(0, 0.9, 1.8), v(-0.05, 0.93, 1.95), v(-0.22, 0.92, 2.08)], 0.022, MAT.borracha, 32));
    g.add(tubo([v(0.25, 0.56, 2.1), v(0.2, 0.6, 1.95), v(0.05, 0.72, 1.86)], 0.022, MAT.borracha, 32));
  });
  peca('reservatorio', 'reservatorio', null, (g) => {
    g.add(caixa(v(-0.5, 0.92, 1.45), [0.14, 0.14, 0.16], MAT.reservatorio, 0.03));
    g.add(caixa(v(-0.5, 0.9, 1.45), [0.12, 0.1, 0.14], MAT.liquidoRosa, 0.025));
    g.add(cilindro(v(-0.5, 0.99, 1.45), v(-0.5, 1.02, 1.45), 0.025, MAT.amarelo, 20));
  });

  // =====================================================================
  // TRANSMISSÃO 4x4
  // =====================================================================
  peca('embreagem', 'embreagem', null, (g) => {
    g.add(cilindro(v(0, 0.62, 1.08), v(0, 0.62, 1.06), 0.15, MAT.aco, 40)); // volante
    g.add(cilindro(v(0, 0.62, 1.055), v(0, 0.62, 1.045), 0.12, MAT.cobre, 40)); // disco
    g.add(cilindro(v(0, 0.62, 1.04), v(0, 0.62, 1.01), 0.125, MAT.aluminio, 40)); // platô
    g.add(cilindro(v(0, 0.62, 1.0), v(0, 0.62, 0.985), 0.035, MAT.cromado, 20)); // rolamento
  });
  peca('cambio', 'cambio', null, (g) => {
    g.add(cilindro(v(0, 0.61, 0.95), v(0, 0.6, 0.48), 0.13, MAT.aluminio, 28, 0.1));
    g.add(caixa(v(0, 0.66, 0.7), [0.2, 0.1, 0.3], MAT.aluminio, 0.03));
    g.add(cilindro(v(0, 0.71, 0.62), v(0, 0.92, 0.58), 0.012, MAT.aco, 12)); // alavanca
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.025, 16, 12), MAT.plastico).translateX(0).translateY(0.93).translateZ(0.58));
  });
  peca('caixa_transferencia', 'caixa_transferencia', null, (g) => {
    g.add(caixa(v(-0.04, 0.56, 0.34), [0.3, 0.24, 0.2], MAT.aluminio, 0.04));
    g.add(cilindro(v(-0.17, 0.62, 0.38), v(-0.17, 0.9, 0.48), 0.01, MAT.aco, 10)); // alavanca da reduzida
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.02, 14, 10), MAT.plastico).translateX(-0.17).translateY(0.91).translateZ(0.48));
  });
  peca('cardan_t', 'cardan', 'traseiro', (g) => {
    const a = v(0, 0.5, 0.22), m = v(0, 0.46, -0.6), b = v(0, 0.42, -1.42);
    g.add(cilindro(a, m, 0.035, MAT.aco, 18));
    g.add(cilindro(m, b, 0.035, MAT.aco, 18));
    for (const c of [a, m, b]) cruzeta(c, g);
    g.add(caixa(v(0, 0.47, -0.62), [0.16, 0.05, 0.05], MAT.borracha, 0.01)); // mancal central
  });
  peca('cardan_d', 'cardan', 'dianteiro', (g) => {
    const a = v(-0.16, 0.46, 0.45), b = v(-0.16, 0.42, 1.46);
    g.add(cilindro(a, b, 0.028, MAT.aco, 18));
    cruzeta(a, g); cruzeta(b, g);
  });
  peca('diferencial_d', 'diferencial', 'dianteiro', (g) => {
    const c = v(-0.16, 0.4, EIXO_D);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 16), MAT.aluminio).translateX(c.x).translateY(c.y).translateZ(c.z));
    g.add(cilindro(c, v(-0.16, 0.42, 1.48), 0.05, MAT.aluminio, 18));
    g.add(cilindro(v(-0.26, 0.4, EIXO_D), v(0.14, 0.4, EIXO_D), 0.05, MAT.aluminio, 18));
  });
  for (const L of LADOS) {
    peca('semieixo_' + L.sufixo, 'semieixo', `dianteiro ${L.nome}`, (g) => {
      const de = v(L.s > 0 ? 0.15 : -0.27, 0.4, EIXO_D), ate = v(L.s * 0.55, RODA_Y, EIXO_D);
      const dir = ate.clone().sub(de).normalize();
      g.add(cilindro(de.clone().addScaledVector(dir, 0.07), ate.clone().addScaledVector(dir, -0.07), 0.014, MAT.aco, 14));
      g.add(coifa(de, de.clone().addScaledVector(dir, 0.08), 0.04, 0.02, 4, MAT.borracha));
      g.add(coifa(ate.clone().addScaledVector(dir, -0.08), ate, 0.02, 0.045, 4, MAT.borracha));
    });
  }
  peca('diferencial_t', 'diferencial', 'traseiro', (g) => {
    const c = v(0, RODA_Y, EIXO_T);
    const banjo = new THREE.Mesh(new THREE.SphereGeometry(0.15, 28, 20), MAT.ferro);
    banjo.scale.set(1, 1, 0.75);
    banjo.position.copy(c);
    g.add(banjo);
    g.add(cilindro(c.clone().add(v(0, 0, -0.1)), c.clone().add(v(0, 0, -0.13)), 0.13, MAT.aco, 28)); // tampa
    g.add(cilindro(c.clone().add(v(0, 0.02, 0.08)), v(0, 0.42, -1.42), 0.05, MAT.ferro, 18)); // nariz do pinhão
  });
  peca('eixo_rigido', 'eixo_rigido', null, (g) => {
    g.add(cilindro(v(-0.64, RODA_Y, EIXO_T), v(0.64, RODA_Y, EIXO_T), 0.045, MAT.ferro, 20));
    for (const s of [1, -1]) {
      g.add(cilindro(v(s * 0.58, RODA_Y, EIXO_T), v(s * 0.6, RODA_Y, EIXO_T), 0.09, MAT.ferro, 20)); // flange
      g.add(caixa(v(s * 0.48, RODA_Y + 0.055, EIXO_T), [0.09, 0.02, 0.12], MAT.ferro, 0.004)); // assento da mola
    }
  });

  // =====================================================================
  // SUSPENSÃO E DIREÇÃO
  // =====================================================================
  for (const L of LADOS) {
    const s = L.s;
    peca('bandeja_inf_' + L.sufixo, 'bandeja', `inferior ${L.nome}`, (g) => {
      const pivo = v(s * 0.6, 0.25, EIXO_D);
      g.add(cilindro(v(s * 0.38, 0.33, 1.45), pivo, 0.022, pintado, 12));
      g.add(cilindro(v(s * 0.38, 0.33, 1.78), pivo, 0.022, pintado, 12));
      for (const z of [1.45, 1.78]) g.add(cilindro(v(s * 0.38, 0.33, z - 0.03), v(s * 0.38, 0.33, z + 0.03), 0.03, MAT.borracha, 14));
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), MAT.aco).translateX(pivo.x).translateY(pivo.y).translateZ(pivo.z));
    });
    peca('bandeja_sup_' + L.sufixo, 'bandeja', `superior ${L.nome}`, (g) => {
      const pivo = v(s * 0.57, 0.58, EIXO_D);
      g.add(cilindro(v(s * 0.42, 0.63, 1.5), pivo, 0.017, pintado, 12));
      g.add(cilindro(v(s * 0.42, 0.63, 1.72), pivo, 0.017, pintado, 12));
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.024, 14, 10), MAT.aco).translateX(pivo.x).translateY(pivo.y).translateZ(pivo.z));
    });
    peca('manga_' + L.sufixo, 'cubo_rolamento', L.nome, (g) => {
      g.add(cilindro(v(s * 0.6, 0.25, EIXO_D), v(s * 0.57, 0.58, EIXO_D), 0.03, MAT.ferro, 14));
      g.add(cilindro(v(s * 0.56, RODA_Y, EIXO_D), v(s * 0.66, RODA_Y, EIXO_D), 0.06, MAT.ferro, 24)); // cubo
      g.add(cilindro(v(s * 0.58, 0.42, EIXO_D), v(s * 0.58, 0.44, 1.46), 0.015, MAT.ferro, 10)); // braço de direção
    });
    peca('amortecedor_d' + L.sufixo, 'amortecedor_picape', `dianteiro ${L.nome}`, (g) => {
      const a = v(s * 0.5, 0.31, EIXO_D + 0.02), b = v(s * 0.44, 0.8, EIXO_D + 0.04);
      g.add(cilindro(a, a.clone().lerp(b, 0.55), 0.026, MAT.aco, 18));
      g.add(cilindro(a.clone().lerp(b, 0.5), b, 0.01, MAT.cromado, 12));
      g.add(mola(a.clone().lerp(b, 0.22), a.clone().lerp(b, 0.92), 0.055, 0.009, 6, MAT.mola));
      g.add(cilindro(b, b.clone().add(v(0, 0.025, 0)), 0.065, MAT.borracha, 20)); // coxim
    });
    peca('disco_d' + L.sufixo, 'disco_freio', `dianteiro ${L.nome}`, (g) => {
      g.add(discoFreio(v(s * 0.62, RODA_Y, EIXO_D), 0.155, s, MAT.disco));
    });
    peca('pinca_d' + L.sufixo, 'pinca_pastilha', `dianteiro ${L.nome}`, (g) => {
      const c = v(s * 0.62, RODA_Y + 0.07, EIXO_D - 0.12);
      g.add(caixa(c, [0.075, 0.12, 0.07], MAT.pinca, 0.015));
      g.add(cilindro(c.clone().add(v(-s * 0.035, 0, 0)), c.clone().add(v(-s * 0.06, 0, 0)), 0.026, MAT.pinca, 16));
    });
    peca('barra_axial_' + L.sufixo, 'barra_axial', L.nome, (g) => {
      g.add(cilindro(v(s * 0.3, 0.5, 1.44), v(s * 0.57, 0.44, 1.46), 0.011, MAT.aco, 12));
      g.add(coifa(v(s * 0.24, 0.5, 1.44), v(s * 0.3, 0.5, 1.44), 0.025, 0.014, 4, MAT.borracha));
    });
    // traseira: feixe de molas, amortecedor e tambor
    peca('feixe_' + L.sufixo, 'feixe_molas', L.nome, (g) => {
      const x = s * 0.48;
      for (let i = 0; i < 5; i++) {
        const meia = 0.68 - i * 0.12, y0 = RODA_Y - 0.055 - i * 0.011;
        const pts = [];
        for (let k = 0; k <= 10; k++) {
          const t = (k / 10) * 2 - 1;
          pts.push(v(x, y0 + 0.11 * t * t * (meia / 0.68) ** 2 + (i === 0 ? 0.0 : 0), EIXO_T + 0.06 + t * meia));
        }
        barras(pts, 0.06, 0.009, feixe, g);
      }
      // olhal dianteiro e jumelo traseiro presos no chassi
      g.add(cilindro(v(x - 0.035, 0.43, EIXO_T + 0.74), v(x + 0.035, 0.43, EIXO_T + 0.74), 0.022, MAT.borracha, 14));
      g.add(barra(v(x, 0.43, EIXO_T + 0.74), v(x, 0.6, EIXO_T + 0.74), 0.04, 0.03, pintado));
      g.add(barra(v(x, 0.43, EIXO_T - 0.62), v(x, 0.6, EIXO_T - 0.67), 0.05, 0.03, MAT.aco));
      // grampos (abraçadeiras em U)
      for (const dz of [-0.05, 0.05]) {
        g.add(cilindro(v(x - 0.04, RODA_Y + 0.07, EIXO_T + dz), v(x - 0.04, RODA_Y - 0.1, EIXO_T + dz), 0.007, MAT.cromado, 8));
        g.add(cilindro(v(x + 0.04, RODA_Y + 0.07, EIXO_T + dz), v(x + 0.04, RODA_Y - 0.1, EIXO_T + dz), 0.007, MAT.cromado, 8));
      }
    });
    peca('amortecedor_t' + L.sufixo, 'amortecedor_traseiro', L.nome, (g) => {
      const a = v(s * 0.55, 0.3, EIXO_T + s * 0.08), b = v(s * 0.4, 0.74, EIXO_T + s * 0.3);
      g.add(cilindro(a, a.clone().lerp(b, 0.6), 0.025, MAT.aco, 18));
      g.add(cilindro(a.clone().lerp(b, 0.55), b, 0.009, MAT.cromado, 12));
    });
    peca('tambor_t' + L.sufixo, 'tambor_freio', `traseiro ${L.nome}`, (g) => {
      g.add(cilindro(v(s * 0.6, RODA_Y, EIXO_T), v(s * 0.69, RODA_Y, EIXO_T), 0.15, MAT.ferro, 36));
      g.add(cilindro(v(s * 0.69, RODA_Y, EIXO_T), v(s * 0.7, RODA_Y, EIXO_T), 0.08, MAT.aco, 24));
    });
  }

  peca('barra_estabilizadora', 'barra_estabilizadora', null, (g) => {
    g.add(tubo([v(0.5, 0.33, 1.72), v(0.44, 0.36, 1.95), v(0.2, 0.37, 1.97), v(-0.2, 0.37, 1.97), v(-0.44, 0.36, 1.95), v(-0.5, 0.33, 1.72)], 0.014, MAT.ferro, 64));
    for (const s of [1, -1]) g.add(cilindro(v(s * 0.5, 0.33, 1.72), v(s * 0.52, 0.27, 1.68), 0.008, MAT.aco, 8)); // bieletas
  });
  peca('caixa_direcao', 'caixa_direcao', null, (g) => {
    g.add(cilindro(v(-0.24, 0.5, 1.44), v(0.24, 0.5, 1.44), 0.03, MAT.aluminio, 20));
    g.add(cilindro(v(0.18, 0.5, 1.44), v(0.2, 0.6, 1.4), 0.03, MAT.aluminio, 16));
  });
  peca('coluna_direcao', 'coluna_direcao', null, (g) => {
    g.add(tubo([v(0.2, 0.6, 1.4), v(0.26, 0.74, 1.1), v(0.33, 0.92, 0.8), v(0.38, 1.12, 0.48)], 0.013, MAT.aco, 48));
    cruzeta(v(0.26, 0.74, 1.1), g);
    g.add(cilindro(v(0.38, 1.12, 0.48), v(0.385, 1.15, 0.43), 0.035, MAT.plastico, 20));
  });

  // =====================================================================
  // FREIOS
  // =====================================================================
  peca('servo_freio', 'servo_freio', null, (g) => {
    g.add(cilindro(v(0.38, 0.92, 0.76), v(0.38, 0.92, 0.9), 0.12, MAT.aco, 36));
    g.add(cilindro(v(0.38, 0.92, 0.9), v(0.38, 0.92, 1.04), 0.03, MAT.aluminio, 18)); // cilindro mestre
    g.add(caixa(v(0.38, 0.99, 0.98), [0.08, 0.06, 0.06], MAT.reservatorio, 0.012));
  });
  peca('modulo_abs', 'modulo_abs', null, (g) => {
    g.add(caixa(v(-0.48, 0.9, 0.98), [0.12, 0.1, 0.1], MAT.aluminio, 0.01));
    g.add(caixa(v(-0.48, 0.9, 1.04), [0.12, 0.1, 0.03], MAT.plastico, 0.006));
  });
  peca('linhas_freio', 'linhas_freio', null, (g) => {
    g.add(tubo([v(-0.48, 0.86, 0.98), v(-0.42, 0.6, 1.2), v(-0.55, 0.5, 1.55), v(-0.62, 0.45, 1.5)], 0.004, MAT.tubo, 48));
    g.add(tubo([v(-0.48, 0.86, 0.98), v(0.0, 0.75, 1.1), v(0.42, 0.6, 1.25), v(0.62, 0.45, 1.5)], 0.004, MAT.tubo, 48));
    g.add(tubo([v(-0.44, 0.84, 0.95), v(-0.4, 0.45, 0.6), v(-0.4, 0.44, -0.9), v(-0.1, 0.55, -1.5), v(0.0, 0.5, -1.55)], 0.004, MAT.tubo, 64));
    g.add(tubo([v(0.0, 0.5, -1.55), v(-0.3, 0.43, -1.6), v(-0.58, 0.4, -1.6)], 0.003, MAT.tubo, 24));
    g.add(tubo([v(0.0, 0.5, -1.55), v(0.3, 0.43, -1.6), v(0.58, 0.4, -1.6)], 0.003, MAT.tubo, 24));
  });
  peca('freio_mao_cabos', 'freio_mao', null, (g) => {
    g.add(tubo([v(0.05, 0.42, 0.1), v(0.05, 0.42, -0.8), v(0.3, 0.38, -1.3), v(0.58, 0.36, -1.52)], 0.004, MAT.aco, 48));
    g.add(tubo([v(0.05, 0.42, -0.8), v(-0.3, 0.38, -1.3), v(-0.58, 0.36, -1.52)], 0.004, MAT.aco, 48));
  });

  // =====================================================================
  // ELÉTRICA
  // =====================================================================
  peca('bateria', 'bateria', null, (g) => {
    g.add(caixa(v(-0.5, 0.82, 1.88), [0.24, 0.2, 0.17], MAT.bateria, 0.01));
    const topo = caixa(v(-0.5, 0.925, 1.88), [0.24, 0.012, 0.17], new THREE.MeshStandardMaterial({ map: texturaEtiqueta('12V 90Ah'), roughness: 0.5 }), 0.003);
    g.add(topo);
    g.add(cilindro(v(-0.42, 0.93, 1.83), v(-0.42, 0.95, 1.83), 0.01, MAT.cobre, 10));
    g.add(cilindro(v(-0.58, 0.93, 1.83), v(-0.58, 0.95, 1.83), 0.01, MAT.aco, 10));
  });
  peca('ecu', 'ecu', null, (g) => {
    g.add(caixa(v(-0.45, 0.95, 0.84), [0.18, 0.04, 0.13], MAT.aluminio, 0.008));
  });

  // =====================================================================
  // ESCAPAMENTO
  // =====================================================================
  peca('catalisador', 'catalisador', null, (g) => {
    g.add(tubo([v(-0.3, 0.8, 1.42), v(-0.34, 0.66, 1.32), v(-0.3, 0.42, 1.1), v(-0.28, 0.38, 0.85)], 0.03, MAT.escape, 48)); // tubo de descida
    g.add(cilindro(v(-0.28, 0.38, 0.85), v(-0.28, 0.38, 0.18), 0.075, MAT.escapeQuente, 28));
  });
  peca('silencioso_traseiro', 'silencioso_traseiro', null, (g) => {
    g.add(cilindro(v(-0.28, 0.38, 0.18), v(-0.3, 0.38, -0.3), 0.028, MAT.escape, 16));
    g.add(caixa(v(-0.3, 0.38, -0.68), [0.24, 0.14, 0.76], MAT.escape, 0.05));
    g.add(tubo([v(-0.3, 0.4, -1.06), v(-0.28, 0.52, -1.35), v(-0.28, 0.52, -1.85), v(-0.32, 0.38, -2.2), v(-0.34, 0.36, -2.5)], 0.028, MAT.escape, 64));
  });

  // =====================================================================
  // COMBUSTÍVEL
  // =====================================================================
  peca('tanque', 'tanque', null, (g) => {
    g.add(caixa(v(0.65, 0.42, -0.66), [0.3, 0.24, 0.72], pintado, 0.04));
    g.add(tubo([v(0.72, 0.52, -0.95), v(0.8, 0.7, -1.02), v(0.86, 0.95, -1.06)], 0.025, MAT.borracha, 32));
    g.add(cilindro(v(0.86, 0.95, -1.06), v(0.9, 0.96, -1.06), 0.035, MAT.plastico, 20));
  });
  peca('bomba_combustivel', 'bomba_combustivel', null, (g) => {
    g.add(cilindro(v(0.62, 0.54, -0.5), v(0.62, 0.57, -0.5), 0.06, MAT.plastico, 24));
  });
  peca('linha_combustivel', 'linha_combustivel', null, (g) => {
    g.add(tubo([v(0.6, 0.57, -0.5), v(0.4, 0.45, -0.3), v(0.4, 0.44, 0.5), v(0.5, 0.6, 0.85), v(0.55, 0.68, 0.92)], 0.005, MAT.tubo, 64));
    g.add(tubo([v(0.55, 0.95, 0.92), v(0.35, 0.9, 1.3), v(0.2, 0.8, 1.72)], 0.005, MAT.tubo, 48));
  });

  // pneus: vêm do modelo
  return pecas;
}

// Vista explodida: o cofre abre a partir do meio do motor; o resto vai para os lados e para baixo.
// O chassi fica parado como referência.
export function explodir(c, p) {
  if (p && p.raiz.userData.fixo) return new THREE.Vector3();
  if (c.z > 0.85) {
    const miolo = new THREE.Vector3(0, 0.7, 1.45);
    return new THREE.Vector3((c.x - miolo.x) * 1.4, (c.y - miolo.y) * 1.3 + 0.12, (c.z - miolo.z) * 0.8);
  }
  return new THREE.Vector3(c.x * 0.8, (c.y - 0.55) * 0.8 - 0.05, 0);
}
