// Peças internas do carro, feitas em código e encaixadas no hatch genérico.
// Cada peça é um THREE.Group com userData.peca = { id, base, lado } e liga ao catalogo.js pela "base".
// Eixos: x + = lado esquerdo (motorista), y = altura, z + = frente. Chão em y = -0,687.
import * as THREE from 'three';
import { MAT, v, caixa, cilindro, tubo, mola, coifa, polia, correia, discoFreio, texturaColmeia, texturaEtiqueta } from './geo.js';

// Medidas tiradas do modelo (rodas e eixos)
const EIXO_D = 1.108;   // z do eixo dianteiro
const EIXO_T = -1.205;  // z do eixo traseiro
const RODA_Y = -0.369;  // altura do centro da roda
const CIL_X = [-0.244, -0.131, -0.019, 0.094]; // centro dos 4 cilindros (motor transversal)
const EX = v(1, 0, 0), EZ = v(0, 0, 1);

const LADOS = [
  { s: 1, nome: 'esquerdo', sufixo: 'e' },
  { s: -1, nome: 'direito', sufixo: 'd' },
];

export function montarPecas() {
  const pecas = [];
  const peca = (id, base, lado, construir) => {
    const g = new THREE.Group();
    g.name = id;
    construir(g);
    g.userData.peca = { id, base, lado: lado || null };
    pecas.push(g);
    return g;
  };

  // =====================================================================
  // MOTOR (transversal, 4 cilindros)
  // =====================================================================
  peca('bloco', 'bloco', null, (g) => {
    g.add(caixa(v(-0.075, -0.14, 1.29), [0.45, 0.32, 0.26], MAT.aluminio, 0.02));
    // nervuras laterais do bloco
    for (const x of CIL_X) {
      g.add(caixa(v(x, -0.15, 1.425), [0.03, 0.26, 0.012], MAT.aluminio, 0.004));
      g.add(caixa(v(x, -0.15, 1.155), [0.03, 0.26, 0.012], MAT.aluminio, 0.004));
    }
    // vareta de óleo (alça amarela)
    g.add(tubo([v(0.12, -0.1, 1.43), v(0.13, 0.08, 1.45), v(0.135, 0.2, 1.44)], 0.004, MAT.aco, 24));
    const alca = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 8, 24), MAT.amarelo);
    alca.position.set(0.135, 0.215, 1.44);
    g.add(alca);
  });

  peca('cabecote', 'cabecote', null, (g) => {
    g.add(caixa(v(-0.075, 0.07, 1.29), [0.44, 0.1, 0.24], MAT.aluminio, 0.012));
    // tampa de válvulas
    g.add(caixa(v(-0.075, 0.15, 1.29), [0.42, 0.06, 0.2], MAT.plastico, 0.025));
    // tampa de óleo
    g.add(cilindro(v(0.06, 0.17, 1.34), v(0.06, 0.2, 1.34), 0.022, MAT.amarelo, 24));
  });

  peca('velas_bobinas', 'velas_bobinas', null, (g) => {
    for (const x of CIL_X) {
      g.add(caixa(v(x, 0.205, 1.29), [0.045, 0.05, 0.06], MAT.plasticoCinza, 0.008));
      g.add(caixa(v(x, 0.205, 1.25), [0.03, 0.025, 0.02], MAT.plastico, 0.004)); // conector
    }
    // chicote das bobinas
    g.add(tubo([v(-0.28, 0.22, 1.24), ...CIL_X.map((x) => v(x, 0.225, 1.245)), v(0.16, 0.2, 1.23)], 0.006, MAT.plastico, 64));
  });

  peca('carter', 'carter', null, (g) => {
    g.add(caixa(v(-0.075, -0.36, 1.29), [0.41, 0.12, 0.22], MAT.aluminio, 0.02));
    g.add(cilindro(v(-0.1, -0.42, 1.35), v(-0.1, -0.435, 1.35), 0.012, MAT.aco, 6)); // bujão
  });

  peca('filtro_oleo', 'filtro_oleo', null, (g) => {
    g.add(cilindro(v(-0.05, -0.22, 1.16), v(-0.05, -0.22, 1.085), 0.04, MAT.laranja, 28));
    g.add(cilindro(v(-0.05, -0.22, 1.085), v(-0.05, -0.22, 1.078), 0.03, MAT.aco, 28));
  });

  // Lado da distribuição (x negativo): correia dentada atrás da capa
  peca('correia_dentada', 'correia_dentada', null, (g) => {
    const X = -0.315;
    const pol = [[-0.2, 1.29, 0.05], [0.08, 1.22, 0.055], [0.08, 1.36, 0.055], [-0.05, 1.21, 0.035], [-0.03, 1.4, 0.028]];
    for (const [py, pz, r] of pol) g.add(polia(v(X, py, pz), EX, r, 0.022, MAT.aco));
    const c = correia(X, pol, 0.006, MAT.borracha);
    c.scale.set(3.2, 1, 1); // correia larga e chata
    c.position.x = X * (1 - 3.2);
    g.add(c);
    // capa da correia (plástico translúcido)
    const capa = caixa(v(-0.343, -0.05, 1.29), [0.008, 0.42, 0.27], MAT.plastico.clone(), 0.004);
    capa.material.transparent = true; capa.material.opacity = 0.35; capa.material.depthWrite = false;
    capa.userData.capa = true;
    g.add(capa);
  });

  peca('bomba_agua', 'bomba_agua', null, (g) => {
    g.add(cilindro(v(-0.3, -0.05, 1.21), v(-0.27, -0.05, 1.21), 0.045, MAT.aluminio, 24));
  });

  // Correia de acessórios (fora da capa): virabrequim, alternador, compressor do ar e tensor
  peca('correia_acessorios', 'correia_acessorios', null, (g) => {
    const X = -0.365;
    const pol = [[-0.2, 1.29, 0.065], [0.07, 1.48, 0.032], [-0.27, 1.46, 0.05], [-0.02, 1.4, 0.025]];
    for (const [py, pz, r] of pol) g.add(polia(v(X, py, pz), EX, r, 0.022, MAT.ferro));
    const c = correia(X, pol, 0.005, MAT.borracha);
    c.scale.set(3, 1, 1);
    c.position.x = X * (1 - 3);
    g.add(c);
  });

  peca('coxins', 'coxins', null, (g) => {
    // coxim do lado da distribuição, do câmbio e o de baixo (anti-torção)
    g.add(cilindro(v(-0.42, 0.04, 1.3), v(-0.36, 0.04, 1.3), 0.04, MAT.borracha, 20));
    g.add(caixa(v(-0.47, 0.04, 1.3), [0.05, 0.05, 0.12], MAT.aco, 0.006));
    g.add(cilindro(v(0.47, -0.02, 1.27), v(0.53, -0.02, 1.27), 0.04, MAT.borracha, 20));
    g.add(cilindro(v(-0.05, -0.38, 1.1), v(-0.05, -0.38, 1.02), 0.035, MAT.borracha, 20));
    g.add(caixa(v(-0.05, -0.4, 1.06), [0.06, 0.02, 0.12], MAT.aco, 0.004));
  });

  peca('admissao', 'admissao', null, (g) => {
    // plenum (caixa de ar) e 4 dutos curvos até o cabeçote
    g.add(caixa(v(-0.08, 0.075, 1.055), [0.4, 0.09, 0.07], MAT.plastico, 0.03));
    for (const x of CIL_X) {
      g.add(tubo([v(x, 0.06, 1.17), v(x, 0.14, 1.15), v(x, 0.15, 1.1), v(x, 0.11, 1.07)], 0.019, MAT.plastico, 24));
    }
    // corpo de borboleta (TBI)
    g.add(cilindro(v(0.12, 0.085, 1.06), v(0.18, 0.085, 1.06), 0.033, MAT.aluminio, 28));
    g.add(caixa(v(0.15, 0.13, 1.06), [0.04, 0.03, 0.04], MAT.plastico, 0.006));
    // duto até a caixa do filtro de ar
    g.add(tubo([v(0.18, 0.085, 1.06), v(0.22, 0.09, 1.09), v(0.25, 0.09, 1.14)], 0.032, MAT.borracha, 24));
  });

  peca('filtro_ar', 'filtro_ar', null, (g) => {
    g.add(caixa(v(0.33, 0.09, 1.23), [0.26, 0.13, 0.2], MAT.plastico, 0.02));
    g.add(caixa(v(0.33, 0.158, 1.23), [0.24, 0.012, 0.18], MAT.plasticoCinza, 0.004));
    // tomada de ar para a frente
    g.add(tubo([v(0.4, 0.11, 1.33), v(0.4, 0.12, 1.38), v(0.38, 0.12, 1.55)], 0.03, MAT.plastico, 24));
  });

  peca('flauta_bicos', 'flauta_bicos', null, (g) => {
    g.add(cilindro(v(-0.29, -0.005, 1.14), v(0.12, -0.005, 1.14), 0.012, MAT.aluminio, 16));
    for (const x of CIL_X) {
      g.add(cilindro(v(x, -0.005, 1.145), v(x, 0.015, 1.17), 0.009, MAT.plasticoCinza, 12));
      g.add(caixa(v(x, -0.02, 1.13), [0.016, 0.015, 0.012], MAT.plastico, 0.003));
    }
  });

  // =====================================================================
  // ARREFECIMENTO
  // =====================================================================
  peca('radiador', 'radiador', null, (g) => {
    const t = texturaColmeia();
    t.repeat.set(4, 2);
    const nucleo = new THREE.MeshStandardMaterial({ map: t, metalness: 0.6, roughness: 0.5 });
    g.add(caixa(v(-0.03, -0.11, 1.585), [0.8, 0.42, 0.035], nucleo, 0.002));
    g.add(caixa(v(-0.45, -0.11, 1.585), [0.06, 0.46, 0.05], MAT.plastico, 0.006)); // caixa lateral
    g.add(caixa(v(0.39, -0.11, 1.585), [0.06, 0.46, 0.05], MAT.plastico, 0.006));
    g.add(cilindro(v(-0.45, 0.12, 1.585), v(-0.45, 0.15, 1.585), 0.018, MAT.plasticoCinza, 16)); // tampa
  });

  peca('ventoinha', 'ventoinha', null, (g) => {
    const c = v(-0.12, -0.15, 1.54);
    // defletor (moldura)
    g.add(caixa(v(-0.12, -0.13, 1.56), [0.4, 0.36, 0.012], MAT.plastico, 0.01));
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.008, 8, 40), MAT.plastico);
    aro.position.copy(c);
    g.add(aro);
    // motor e pás
    g.add(cilindro(v(-0.12, -0.15, 1.52), v(-0.12, -0.15, 1.555), 0.04, MAT.aco, 24));
    for (let i = 0; i < 7; i++) {
      const pa = caixa(v(0, 0.075, 0), [0.05, 0.11, 0.006], MAT.plasticoCinza, 0.002);
      const piv = new THREE.Group();
      piv.position.copy(c);
      pa.rotation.y = 0.35;
      piv.add(pa);
      piv.rotation.z = (i / 7) * Math.PI * 2;
      g.add(piv);
    }
  });

  peca('valvula_termostatica', 'valvula_termostatica', null, (g) => {
    g.add(cilindro(v(0.05, 0.1, 1.41), v(0.05, 0.1, 1.46), 0.03, MAT.aluminio, 20));
  });

  peca('mangueiras', 'mangueiras', null, (g) => {
    // superior: termostática → entrada do radiador
    g.add(tubo([v(0.05, 0.1, 1.45), v(0.07, 0.11, 1.5), v(0.1, 0.1, 1.53), v(0.16, 0.07, 1.565)], 0.02, MAT.borracha, 32));
    // inferior: saída do radiador → bomba / bloco
    g.add(tubo([v(0.3, -0.29, 1.565), v(0.26, -0.3, 1.5), v(0.16, -0.22, 1.45), v(0.12, -0.15, 1.43)], 0.02, MAT.borracha, 32));
    // reservatório → radiador
    g.add(tubo([v(-0.42, 0.02, 1.32), v(-0.44, 0.05, 1.45), v(-0.45, 0.12, 1.56)], 0.007, MAT.borracha, 24));
  });

  peca('reservatorio', 'reservatorio', null, (g) => {
    g.add(caixa(v(-0.42, 0.075, 1.235), [0.11, 0.15, 0.16], MAT.reservatorio, 0.02));
    g.add(caixa(v(-0.42, 0.045, 1.235), [0.1, 0.085, 0.15], MAT.liquidoRosa, 0.015));
    g.add(cilindro(v(-0.42, 0.15, 1.235), v(-0.42, 0.175, 1.235), 0.025, MAT.plasticoCinza, 20));
  });

  // =====================================================================
  // TRANSMISSÃO
  // =====================================================================
  peca('cambio', 'cambio', null, (g) => {
    // carcaça da embreagem (sino) e caixa de marchas
    g.add(cilindro(v(0.17, -0.2, 1.29), v(0.27, -0.2, 1.29), 0.15, MAT.aluminio, 40, 0.16));
    g.add(caixa(v(0.37, -0.2, 1.27), [0.2, 0.26, 0.26], MAT.aluminio, 0.04));
    g.add(cilindro(v(0.27, -0.3, 1.14), v(0.42, -0.3, 1.14), 0.07, MAT.aluminio, 28)); // diferencial
    // trambulador (varões até a alavanca)
    g.add(tubo([v(0.3, -0.06, 1.2), v(0.18, -0.1, 1.0), v(0.05, -0.32, 0.8), v(0.0, -0.33, 0.45)], 0.007, MAT.aco, 48));
    g.add(tubo([v(0.32, -0.06, 1.23), v(0.2, -0.12, 1.0), v(0.03, -0.34, 0.8), v(-0.01, -0.35, 0.45)], 0.007, MAT.aco, 48));
  });

  peca('embreagem', 'embreagem', null, (g) => {
    // platô, disco e volante (dentro do sino; aparecem na vista explodida)
    g.add(cilindro(v(0.155, -0.2, 1.29), v(0.17, -0.2, 1.29), 0.14, MAT.ferro, 40)); // volante
    g.add(cilindro(v(0.172, -0.2, 1.29), v(0.18, -0.2, 1.29), 0.11, MAT.cobre, 40)); // disco (lona)
    g.add(cilindro(v(0.182, -0.2, 1.29), v(0.21, -0.2, 1.29), 0.12, MAT.aco, 40)); // platô
    g.add(cilindro(v(0.21, -0.2, 1.29), v(0.23, -0.2, 1.29), 0.03, MAT.cromado, 20)); // rolamento
    // cabo da embreagem até o pedal
    g.add(tubo([v(0.3, -0.05, 1.3), v(0.32, 0.02, 1.15), v(0.33, -0.12, 0.96), v(0.32, -0.22, 0.92)], 0.005, MAT.plastico, 32));
  });

  for (const L of LADOS) {
    const s = L.s;
    peca('semieixo_' + L.sufixo, 'semieixo', L.nome, (g) => {
      const roda = v(s * 0.555, RODA_Y, EIXO_D);
      const saida = s > 0 ? v(0.43, -0.32, 1.13) : v(0.1, -0.33, 1.12);
      if (s < 0) {
        // eixo intermediário com mancal, passando atrás do motor
        g.add(cilindro(saida, v(-0.1, -0.345, 1.115), 0.018, MAT.aco, 16));
        g.add(caixa(v(-0.1, -0.345, 1.115), [0.04, 0.06, 0.06], MAT.ferro, 0.006));
      }
      const ini = s > 0 ? saida : v(-0.1, -0.345, 1.115);
      const dir = new THREE.Vector3().subVectors(roda, ini).normalize();
      const c1 = ini.clone().addScaledVector(dir, 0.07);
      const c2 = roda.clone().addScaledVector(dir, -0.08);
      g.add(cilindro(c1, c2, 0.014, MAT.aco, 16));
      // juntas homocinéticas (tulipa) com coifas
      g.add(cilindro(ini, ini.clone().addScaledVector(dir, 0.03), 0.04, MAT.aco, 20));
      g.add(coifa(ini.clone().addScaledVector(dir, 0.03), c1, 0.038, 0.016, 5, MAT.borracha));
      g.add(coifa(c2, roda.clone().addScaledVector(dir, -0.025), 0.016, 0.04, 5, MAT.borracha));
      g.add(cilindro(roda.clone().addScaledVector(dir, -0.025), roda, 0.042, MAT.aco, 20));
    });
  }

  // =====================================================================
  // SUSPENSÃO DIANTEIRA (McPherson) + DIREÇÃO + FREIO DIANTEIRO
  // =====================================================================
  peca('agregado', 'agregado', null, (g) => {
    for (const s of [1, -1]) {
      g.add(caixa(v(s * 0.24, -0.44, 1.17), [0.05, 0.04, 0.42], MAT.aco, 0.008));
      g.add(caixa(v(s * 0.24, -0.44, 1.02), [0.08, 0.05, 0.07], MAT.aco, 0.008));
    }
    g.add(caixa(v(0, -0.44, 1.0), [0.5, 0.04, 0.05], MAT.aco, 0.008));
  });

  peca('barra_estabilizadora', 'barra_estabilizadora', null, (g) => {
    g.add(tubo([v(0.48, -0.38, 1.2), v(0.44, -0.44, 1.34), v(0.3, -0.46, 1.38), v(-0.3, -0.46, 1.38), v(-0.44, -0.44, 1.34), v(-0.48, -0.38, 1.2)], 0.011, MAT.aco, 96));
    for (const s of [1, -1]) g.add(cilindro(v(s * 0.26, -0.46, 1.38), v(s * 0.2, -0.46, 1.38), 0.02, MAT.borracha, 16));
  });

  peca('caixa_direcao', 'caixa_direcao', null, (g) => {
    g.add(cilindro(v(-0.24, -0.32, 1.0), v(0.24, -0.32, 1.0), 0.026, MAT.aluminio, 24));
    g.add(cilindro(v(0.16, -0.32, 1.0), v(0.22, -0.32, 1.0), 0.04, MAT.aluminio, 24)); // pinhão
    for (const s of [1, -1]) g.add(coifa(v(s * 0.24, -0.32, 1.0), v(s * 0.31, -0.32, 1.0), 0.03, 0.014, 6, MAT.borracha));
    g.add(caixa(v(-0.05, -0.29, 1.0), [0.04, 0.03, 0.05], MAT.aco, 0.005)); // suporte
  });

  peca('coluna_direcao', 'coluna_direcao', null, (g) => {
    const pts = [v(0.21, -0.3, 1.0), v(0.25, -0.2, 0.94), v(0.29, -0.02, 0.76), v(0.32, 0.14, 0.52)];
    g.add(cilindro(pts[0], pts[1], 0.012, MAT.aco, 12));
    g.add(cilindro(pts[1], pts[2], 0.012, MAT.aco, 12));
    g.add(cilindro(pts[2], pts[3], 0.022, MAT.plastico, 16));
    for (const p of pts.slice(0, 3)) g.add(caixa(p, [0.03, 0.03, 0.03], MAT.cromado, 0.006)); // cruzetas
  });

  for (const L of LADOS) {
    const s = L.s;
    const cubo = v(s * 0.57, RODA_Y, EIXO_D);
    const topo = v(s * 0.5, 0.12, 1.06);
    const base = v(s * 0.55, -0.24, 1.1);

    peca('amortecedor_d' + L.sufixo, 'amortecedor_dianteiro', L.nome, (g) => {
      const dir = new THREE.Vector3().subVectors(topo, base).normalize();
      const meio = base.clone().addScaledVector(dir, 0.2);
      g.add(cilindro(base, meio, 0.026, MAT.aco, 20)); // corpo
      g.add(cilindro(meio, topo, 0.009, MAT.cromado, 12)); // haste
      const pratoBaixo = meio.clone().addScaledVector(dir, -0.04);
      const pratoCima = topo.clone().addScaledVector(dir, -0.04);
      g.add(cilindro(pratoBaixo, pratoBaixo.clone().addScaledVector(dir, 0.008), 0.075, MAT.aco, 28));
      g.add(cilindro(pratoCima, pratoCima.clone().addScaledVector(dir, 0.01), 0.075, MAT.aco, 28));
      g.add(mola(pratoBaixo.clone().addScaledVector(dir, 0.008), pratoCima, 0.062, 0.008, 6, MAT.mola));
      g.add(coifa(meio.clone().addScaledVector(dir, 0.01), pratoCima.clone().addScaledVector(dir, -0.01), 0.018, 0.018, 7, MAT.borracha));
      // coxim do amortecedor (na torre)
      g.add(cilindro(topo, topo.clone().addScaledVector(dir, 0.03), 0.055, MAT.borracha, 24));
      g.add(cilindro(topo.clone().addScaledVector(dir, 0.03), topo.clone().addScaledVector(dir, 0.04), 0.04, MAT.aco, 24));
    });

    peca('manga_' + L.sufixo, 'cubo_rolamento', L.nome, (g) => {
      // manga de eixo (ferro) + cubo com rolamento
      g.add(caixa(v(s * 0.55, RODA_Y + 0.03, EIXO_D), [0.035, 0.24, 0.07], MAT.ferro, 0.012));
      g.add(cilindro(v(s * 0.54, RODA_Y, EIXO_D), v(s * 0.6, RODA_Y, EIXO_D), 0.05, MAT.ferro, 24));
      g.add(caixa(v(s * 0.535, RODA_Y + 0.03, EIXO_D - 0.08), [0.02, 0.03, 0.1], MAT.ferro, 0.006)); // braço de direção
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        g.add(cilindro(v(s * 0.6, RODA_Y + Math.sin(a) * 0.035, EIXO_D + Math.cos(a) * 0.035), v(s * 0.64, RODA_Y + Math.sin(a) * 0.035, EIXO_D + Math.cos(a) * 0.035), 0.006, MAT.cromado, 8));
      }
    });

    peca('bandeja_' + L.sufixo, 'bandeja', L.nome, (g) => {
      const pivo = v(s * 0.53, -0.455, EIXO_D + 0.005);
      const frente = v(s * 0.26, -0.44, 1.3);
      const tras = v(s * 0.26, -0.44, 1.02);
      g.add(tubo([pivo, v(s * 0.42, -0.45, 1.19), frente], 0.016, MAT.aco, 32));
      g.add(tubo([pivo, v(s * 0.4, -0.45, 1.06), tras], 0.018, MAT.aco, 32));
      g.add(caixa(v(s * 0.4, -0.448, 1.14), [0.18, 0.012, 0.16], MAT.aco, 0.004)); // chapa
      g.add(cilindro(frente.clone().add(v(0, 0, -0.025)), frente.clone().add(v(0, 0, 0.025)), 0.024, MAT.borracha, 16)); // buchas
      g.add(cilindro(tras.clone().add(v(s * 0.025, 0, 0)), tras.clone().add(v(-s * 0.025, 0, 0)), 0.026, MAT.borracha, 16));
      g.add(cilindro(pivo, pivo.clone().add(v(0, 0.05, 0)), 0.018, MAT.ferro, 16)); // pivô
    });

    peca('bieleta_' + L.sufixo, 'bieleta', L.nome, (g) => {
      const a = v(s * 0.48, -0.38, 1.2), b = v(s * 0.54, -0.16, 1.09);
      g.add(cilindro(a, b, 0.007, MAT.aco, 10));
      for (const p of [a, b]) {
        const esf = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), MAT.borracha);
        esf.position.copy(p);
        g.add(esf);
      }
    });

    peca('barra_axial_' + L.sufixo, 'barra_axial', L.nome, (g) => {
      const a = v(s * 0.31, -0.32, 1.0), b = v(s * 0.535, -0.335, EIXO_D - 0.12);
      g.add(cilindro(a, b.clone().lerp(a, 0.22), 0.009, MAT.aco, 12));
      g.add(cilindro(b.clone().lerp(a, 0.22), b, 0.012, MAT.ferro, 12)); // terminal
      const esf = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), MAT.ferro);
      esf.position.copy(b);
      g.add(esf);
    });

    peca('disco_d' + L.sufixo, 'disco_freio', L.nome, (g) => {
      g.add(discoFreio(v(s * 0.615, RODA_Y, EIXO_D), 0.125, s, MAT.disco));
    });

    peca('pinca_d' + L.sufixo, 'pinca_pastilha', L.nome, (g) => {
      const ang = 2.2; // posição atrás e acima do eixo
      const c = v(s * 0.615, RODA_Y + Math.sin(ang) * 0.1, EIXO_D + Math.cos(ang) * 0.1);
      const piv = new THREE.Group();
      piv.position.copy(c);
      piv.rotation.x = -(ang - Math.PI / 2);
      piv.add(caixa(v(s * -0.012, 0, 0), [0.05, 0.05, 0.11], MAT.pinca, 0.012)); // corpo
      piv.add(caixa(v(s * 0.025, 0, 0), [0.012, 0.035, 0.09], MAT.pinca, 0.004)); // ponte
      piv.add(caixa(v(s * 0.0155, 0, 0), [0.008, 0.04, 0.085], MAT.cobre, 0.002)); // pastilha externa
      piv.add(caixa(v(s * -0.0155, 0, 0), [0.008, 0.04, 0.085], MAT.cobre, 0.002)); // pastilha interna
      piv.add(cilindro(v(s * -0.04, 0.0, 0.02), v(s * -0.05, 0.03, 0.03), 0.005, MAT.cromado, 8)); // sangrador
      g.add(piv);
    });
  }

  // =====================================================================
  // FREIOS: servo, ABS, tubulação, freio traseiro
  // =====================================================================
  peca('servo_freio', 'servo_freio', null, (g) => {
    g.add(cilindro(v(0.36, 0.02, 0.97), v(0.36, 0.02, 1.07), 0.1, MAT.aco, 40));
    g.add(cilindro(v(0.36, 0.02, 1.07), v(0.36, 0.02, 1.16), 0.025, MAT.aluminio, 20)); // cilindro mestre
    g.add(caixa(v(0.36, 0.085, 1.115), [0.07, 0.05, 0.06], MAT.reservatorio, 0.01)); // reservatório
    g.add(caixa(v(0.36, 0.075, 1.115), [0.065, 0.025, 0.055], MAT.amarelo, 0.006)); // fluido
    g.add(cilindro(v(0.36, 0.11, 1.115), v(0.36, 0.125, 1.115), 0.018, MAT.plastico, 16));
  });

  peca('modulo_abs', 'modulo_abs', null, (g) => {
    g.add(caixa(v(-0.19, -0.07, 1.02), [0.11, 0.08, 0.08], MAT.aluminio, 0.008));
    g.add(caixa(v(-0.19, -0.07, 0.97), [0.09, 0.07, 0.03], MAT.plastico, 0.008));
  });

  peca('linhas_freio', 'linhas_freio', null, (g) => {
    const r = 0.0035;
    g.add(tubo([v(0.36, 0.0, 1.12), v(0.2, -0.13, 1.05), v(-0.13, -0.07, 1.03)], r, MAT.tubo, 48));
    g.add(tubo([v(-0.14, -0.08, 1.02), v(0.2, -0.13, 0.99), v(0.45, -0.13, 1.0), v(0.53, -0.22, 1.05), v(0.6, -0.29, 1.04)], r, MAT.tubo, 64));
    g.add(tubo([v(-0.24, -0.08, 1.02), v(-0.45, -0.14, 1.0), v(-0.53, -0.22, 1.05), v(-0.6, -0.29, 1.04)], r, MAT.tubo, 64));
    g.add(tubo([v(-0.2, -0.11, 0.98), v(-0.12, -0.46, 0.9), v(-0.12, -0.47, 0.3), v(-0.12, -0.47, -0.5), v(-0.12, -0.47, -0.95)], r, MAT.tubo, 96));
    for (const s of [1, -1]) {
      g.add(tubo([v(-0.12, -0.47, -0.95), v(s * 0.3, -0.44, -1.05), v(s * 0.5, -0.38, -1.18), v(s * 0.58, -0.32, -1.2)], r, MAT.tubo, 48));
    }
    // flexíveis na roda (borracha)
    for (const s of [1, -1]) g.add(tubo([v(s * 0.53, -0.22, 1.05), v(s * 0.58, -0.26, 1.06), v(s * 0.6, -0.29, 1.04)], 0.006, MAT.borracha, 16));
  });

  peca('freio_mao_cabos', 'freio_mao', null, (g) => {
    g.add(tubo([v(0.0, -0.3, -0.05), v(0.03, -0.45, -0.2), v(0.06, -0.575, -0.5), v(0.06, -0.575, -0.62)], 0.004, MAT.aco, 32));
    for (const s of [1, -1]) {
      g.add(tubo([v(0.06, -0.575, -0.62), v(s * 0.25, -0.575, -0.85), v(s * 0.48, -0.45, -1.1), v(s * 0.56, -0.4, -1.2)], 0.004, MAT.aco, 48));
    }
  });

  // =====================================================================
  // SUSPENSÃO TRASEIRA (eixo de torção) + FREIO TRASEIRO (tambor)
  // =====================================================================
  peca('eixo_traseiro', 'eixo_traseiro', null, (g) => {
    g.add(caixa(v(0, -0.42, -1.05), [1.0, 0.06, 0.07], MAT.aco, 0.012));
    for (const s of [1, -1]) {
      g.add(caixa(v(s * 0.55, -0.385, -0.99), [0.05, 0.07, 0.44], MAT.aco, 0.012)); // braço
      g.add(cilindro(v(s * 0.52, -0.36, -0.78), v(s * 0.58, -0.36, -0.78), 0.03, MAT.borracha, 16)); // bucha
      g.add(caixa(v(s * 0.47, -0.405, -1.18), [0.09, 0.02, 0.1], MAT.aco, 0.006)); // prato da mola
    }
  });

  for (const L of LADOS) {
    const s = L.s;
    peca('mola_t' + L.sufixo, 'mola_traseira', L.nome, (g) => {
      g.add(mola(v(s * 0.47, -0.395, -1.18), v(s * 0.47, -0.16, -1.18), 0.055, 0.009, 5, MAT.mola));
    });
    peca('amortecedor_t' + L.sufixo, 'amortecedor_traseiro', L.nome, (g) => {
      const a = v(s * 0.53, -0.43, -1.3), b = v(s * 0.5, -0.02, -1.38);
      g.add(cilindro(a, a.clone().lerp(b, 0.62), 0.024, MAT.aco, 20));
      g.add(cilindro(a.clone().lerp(b, 0.62), b, 0.008, MAT.cromado, 12));
      g.add(coifa(a.clone().lerp(b, 0.6), a.clone().lerp(b, 0.95), 0.02, 0.02, 7, MAT.borracha));
      for (const p of [a, b]) g.add(cilindro(p.clone().add(v(-0.02, 0, 0)), p.clone().add(v(0.02, 0, 0)), 0.02, MAT.borracha, 14));
    });
    peca('tambor_t' + L.sufixo, 'tambor_freio', L.nome, (g) => {
      const c = v(s * 0.6, RODA_Y, EIXO_T);
      g.add(cilindro(v(s * 0.565, RODA_Y, EIXO_T), v(s * 0.57, RODA_Y, EIXO_T), 0.13, MAT.aco, 40)); // espelho
      g.add(cilindro(v(s * 0.57, RODA_Y, EIXO_T), v(s * 0.635, RODA_Y, EIXO_T), 0.115, MAT.ferro, 40)); // tambor
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        g.add(caixa(c.clone().add(v(0, Math.sin(a) * 0.115, Math.cos(a) * 0.115)), [0.055, 0.01, 0.01], MAT.ferro, 0.002)); // aletas
      }
      g.add(cilindro(v(s * 0.635, RODA_Y, EIXO_T), v(s * 0.645, RODA_Y, EIXO_T), 0.04, MAT.aco, 20));
    });
  }

  // =====================================================================
  // ELÉTRICA
  // =====================================================================
  peca('bateria', 'bateria', null, (g) => {
    const etiqueta = new THREE.MeshStandardMaterial({ map: texturaEtiqueta('12V 60Ah'), roughness: 0.5 });
    g.add(caixa(v(0.385, 0.06, 1.445), [0.18, 0.17, 0.16], MAT.bateria, 0.01));
    const topo = caixa(v(0.385, 0.148, 1.445), [0.17, 0.008, 0.15], etiqueta, 0.002);
    g.add(topo);
    g.add(cilindro(v(0.33, 0.15, 1.5), v(0.33, 0.17, 1.5), 0.01, MAT.cobre, 12)); // polo +
    g.add(cilindro(v(0.44, 0.15, 1.5), v(0.44, 0.17, 1.5), 0.01, MAT.aco, 12)); // polo -
    g.add(tubo([v(0.33, 0.17, 1.5), v(0.3, 0.17, 1.42), v(0.26, 0.06, 1.35), v(0.22, -0.18, 1.12)], 0.007, MAT.laranja, 32)); // cabo +
    g.add(tubo([v(0.44, 0.17, 1.5), v(0.5, 0.12, 1.5), v(0.53, 0.0, 1.45)], 0.007, MAT.plastico, 24)); // cabo -
    g.add(caixa(v(0.385, -0.03, 1.445), [0.2, 0.012, 0.18], MAT.aco, 0.002)); // suporte
  });

  peca('alternador', 'alternador', null, (g) => {
    g.add(cilindro(v(-0.345, 0.07, 1.48), v(-0.2, 0.07, 1.48), 0.06, MAT.aluminio, 32));
    for (let i = 0; i < 6; i++) {
      const x = -0.33 + i * 0.024;
      g.add(cilindro(v(x, 0.07, 1.48), v(x + 0.008, 0.07, 1.48), 0.064, MAT.aluminio, 32));
    }
    g.add(caixa(v(-0.19, 0.07, 1.48), [0.03, 0.06, 0.06], MAT.plastico, 0.008));
  });

  peca('motor_partida', 'motor_partida', null, (g) => {
    g.add(cilindro(v(0.17, -0.2, 1.095), v(0.31, -0.2, 1.095), 0.045, MAT.aco, 24));
    g.add(cilindro(v(0.2, -0.15, 1.095), v(0.29, -0.15, 1.095), 0.02, MAT.aco, 16)); // solenoide
  });

  peca('ecu', 'ecu', null, (g) => {
    g.add(caixa(v(-0.36, 0.08, 1.005), [0.12, 0.09, 0.03], MAT.aluminio, 0.006));
    g.add(caixa(v(-0.36, 0.13, 1.005), [0.08, 0.02, 0.025], MAT.plastico, 0.004));
    g.add(tubo([v(-0.36, 0.14, 1.005), v(-0.3, 0.17, 1.05), v(-0.2, 0.17, 1.15), v(-0.1, 0.2, 1.22)], 0.008, MAT.plastico, 32));
  });

  // =====================================================================
  // AR-CONDICIONADO
  // =====================================================================
  peca('compressor_ac', 'compressor_ac', null, (g) => {
    g.add(cilindro(v(-0.345, -0.27, 1.46), v(-0.19, -0.27, 1.46), 0.055, MAT.aluminio, 28));
    g.add(tubo([v(-0.2, -0.22, 1.46), v(-0.15, -0.15, 1.5), v(-0.4, -0.05, 1.6), v(-0.42, 0.0, 1.62)], 0.008, MAT.aluminio, 32));
  });

  peca('condensador', 'condensador', null, (g) => {
    const t = texturaColmeia('#4d5157', '#2a2c30');
    t.repeat.set(4, 2);
    g.add(caixa(v(-0.03, -0.1, 1.625), [0.78, 0.38, 0.018], new THREE.MeshStandardMaterial({ map: t, metalness: 0.6, roughness: 0.5 }), 0.002));
  });

  // =====================================================================
  // ESCAPAMENTO
  // =====================================================================
  peca('coletor_escape', 'coletor_escape', null, (g) => {
    const col = v(-0.07, -0.08, 1.47);
    for (const x of CIL_X) g.add(tubo([v(x, 0.04, 1.41), v(x, 0.01, 1.45), v((x + col.x) / 2, -0.04, 1.47), col], 0.017, MAT.escapeQuente, 24));
    g.add(cilindro(col, v(-0.07, -0.4, 1.47), 0.028, MAT.escapeQuente, 20));
    g.add(caixa(v(-0.07, 0.0, 1.47), [0.44, 0.1, 0.012], MAT.cromado, 0.004)); // protetor de calor
  });

  peca('sonda_lambda', 'sonda_lambda', null, (g) => {
    g.add(cilindro(v(-0.07, -0.3, 1.497), v(-0.07, -0.3, 1.53), 0.009, MAT.cromado, 12));
    g.add(tubo([v(-0.07, -0.3, 1.53), v(-0.0, -0.25, 1.5), v(0.05, -0.1, 1.44)], 0.004, MAT.plastico, 24));
  });

  peca('catalisador', 'catalisador', null, (g) => {
    g.add(tubo([v(-0.07, -0.4, 1.47), v(-0.04, -0.52, 1.38), v(0, -0.53, 1.1), v(0, -0.53, 0.82)], 0.026, MAT.escape, 48));
    const corpo = cilindro(v(0, -0.53, 0.82), v(0, -0.53, 0.5), 0.065, MAT.escapeQuente, 32);
    corpo.scale.set(1.25, 1, 1);
    g.add(corpo);
    g.add(cilindro(v(0, -0.53, 0.84), v(0, -0.53, 0.82), 0.04, MAT.escape, 20, 0.065));
    g.add(cilindro(v(0, -0.53, 0.5), v(0, -0.53, 0.48), 0.065, MAT.escape, 20, 0.03));
  });

  peca('silencioso_intermediario', 'silencioso_intermediario', null, (g) => {
    g.add(tubo([v(0, -0.53, 0.48), v(0, -0.53, 0.0)], 0.025, MAT.escape, 16));
    const corpo = cilindro(v(-0.02, -0.53, 0.0), v(-0.02, -0.53, -0.38), 0.06, MAT.escape, 32);
    corpo.scale.set(1.3, 1, 1);
    g.add(corpo);
    g.add(tubo([v(-0.02, -0.53, -0.38), v(-0.12, -0.53, -0.55), v(-0.3, -0.53, -0.75), v(-0.3, -0.5, -1.15), v(-0.3, -0.46, -1.3)], 0.025, MAT.escape, 64));
  });

  peca('silencioso_traseiro', 'silencioso_traseiro', null, (g) => {
    g.add(caixa(v(-0.26, -0.45, -1.42), [0.38, 0.12, 0.2], MAT.escape, 0.04));
    g.add(tubo([v(-0.38, -0.45, -1.52), v(-0.38, -0.46, -1.62), v(-0.38, -0.47, -1.7)], 0.024, MAT.escape, 16));
    g.add(cilindro(v(-0.38, -0.47, -1.67), v(-0.38, -0.47, -1.73), 0.03, MAT.cromado, 20)); // ponteira
    for (const x of [-0.4, -0.12]) g.add(cilindro(v(x, -0.39, -1.42), v(x, -0.35, -1.42), 0.012, MAT.borracha, 10)); // coxins
  });

  // =====================================================================
  // COMBUSTÍVEL
  // =====================================================================
  peca('tanque', 'tanque', null, (g) => {
    g.add(caixa(v(0.19, -0.46, -0.77), [0.58, 0.18, 0.42], MAT.plastico, 0.05));
    for (const z of [-0.65, -0.89]) g.add(caixa(v(0.19, -0.555, z), [0.62, 0.008, 0.025], MAT.aco, 0.002)); // cintas
    // bocal de abastecimento
    g.add(tubo([v(0.42, -0.4, -0.95), v(0.38, -0.32, -1.1), v(0.36, -0.28, -1.3), v(0.46, -0.12, -1.45), v(0.6, 0.06, -1.48)], 0.022, MAT.borracha, 64));
    g.add(cilindro(v(0.6, 0.06, -1.48), v(0.63, 0.07, -1.48), 0.03, MAT.aco, 20));
  });

  peca('bomba_combustivel', 'bomba_combustivel', null, (g) => {
    g.add(cilindro(v(0.12, -0.37, -0.75), v(0.12, -0.355, -0.75), 0.06, MAT.plasticoCinza, 28));
    g.add(caixa(v(0.12, -0.345, -0.75), [0.04, 0.02, 0.03], MAT.plastico, 0.004));
  });

  peca('filtro_combustivel', 'filtro_combustivel', null, (g) => {
    g.add(cilindro(v(0.3, -0.47, 0.32), v(0.3, -0.47, 0.18), 0.03, MAT.cromado, 24));
  });

  peca('linha_combustivel', 'linha_combustivel', null, (g) => {
    g.add(tubo([v(0.3, -0.37, -0.55), v(0.3, -0.47, -0.4), v(0.3, -0.47, 0.18)], 0.005, MAT.tubo, 48));
    g.add(tubo([v(0.3, -0.47, 0.32), v(0.3, -0.47, 0.85), v(0.3, -0.4, 1.0), v(0.13, -0.22, 1.13), v(0.13, 0.0, 1.13), v(0.12, -0.005, 1.14)], 0.005, MAT.tubo, 96));
  });

  return pecas;
}

// Peças que já vêm no modelo baixado: ligamos pelo nome da malha.
// Retorna a base do catálogo e o lado.
export function pecaDoModelo(nome) {
  const n = nome.toLowerCase();
  const lado = n.includes('left') ? 'esquerdo' : n.includes('right') ? 'direito' : null;
  const eixo = n.includes('back') ? 'traseiro' : 'dianteiro';
  if (n.includes('tire')) {
    const id = 'pneu_' + (eixo === 'dianteiro' ? 'd' : 't') + (lado === 'esquerdo' ? 'e' : 'd');
    return { id, base: 'pneu', lado: `${eixo} ${lado}` };
  }
  if (n.startsWith('front light') || n.startsWith('interior headlight') || n.startsWith('interior front light')) return { id: 'farois', base: 'farol' };
  if (n.startsWith('rear light') || n.startsWith('interior rear light') || n.startsWith('breaking rear light') || n.includes('reverse light') || n.includes('signal light') || n.includes('signallight')) return { id: 'lanternas', base: 'lanterna' };
  if (n.startsWith('windshield wiper')) return { id: 'palhetas', base: 'palheta' };
  if (n.startsWith('brake pedal')) return { id: 'pedal_freio', base: 'pedal_freio' };
  if (n.startsWith('clutch pedal')) return { id: 'pedal_embreagem', base: 'pedal_embreagem' };
  if (n.startsWith('hand brake')) return { id: 'freio_mao_alavanca', base: 'freio_mao' };
  if (n.startsWith('steering wheel')) return { id: 'volante', base: 'volante' };
  return null;
}

// Direção de cada peça na vista explodida (no quadro do hatch).
// No cofre as peças se abrem a partir do meio do motor; no resto do carro, para os lados e para baixo.
export function explodir(c) {
  const noCofre = c.z > 0.6;
  const miolo = noCofre ? new THREE.Vector3(-0.05, -0.12, 1.29) : new THREE.Vector3(0, -0.3, c.z);
  return new THREE.Vector3(
    (c.x - miolo.x) * (noCofre ? 1.1 : 0.55),
    (c.y - miolo.y) * (noCofre ? 1.3 : 0.5) + 0.04,
    (c.z - miolo.z) * 0.7,
  );
}
