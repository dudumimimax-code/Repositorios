// Lista dos veículos do Oficina 3D.
// Todo veículo é colocado no mesmo "quadro": chão em y = 0, frente para z +, lado esquerdo em x +,
// meio do entre-eixos em z = 0. As peças de cada um são montadas em código (pecas*.js).
//
// tipo de mecânica:
//   'carro'  → pecas.js (motor transversal, tração dianteira), ajustado ao tamanho de cada carro
//   'picape' → pecas_picape.js (diesel longitudinal, chassi, 4x4, feixe de molas)
//   'moto'   → pecas_moto.js (motor de cada moto: 1 cilindro, V2 ou 4 cilindros)

const PACOTE = 'pacote_carros';
const CRED_PACOTE = '“Generic passenger car pack”, de Comrade1280 (Sketchfab, CC-BY 4.0)';

// Peças que já vêm no hatch baixado: ligamos pelo nome da malha.
function pecaDoHatch(nome) {
  const n = nome.toLowerCase().replace(/_/g, ' ');
  const lado = n.includes('left') ? 'esquerdo' : n.includes('right') ? 'direito' : null;
  const eixo = n.includes('back') ? 'traseiro' : 'dianteiro';
  if (n.includes('tire')) {
    const id = 'pneu_' + (eixo === 'dianteiro' ? 'd' : 't') + (lado === 'esquerdo' ? 'e' : 'd');
    return { id, base: 'pneu', lado: `${eixo} ${lado}`, pneu: true };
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

function classificarHatch(o) {
  if (o.name.startsWith('Circle')) return { tipo: 'ocultar' }; // disco de chão que veio junto
  let interior = false;
  for (let a = o.parent; a; a = a.parent) if (a.name === 'Car_Interior') interior = true;
  const peca = pecaDoHatch(o.name);
  if (peca) return { tipo: 'peca', peca, interior };
  const mat = (o.material.name || '').toLowerCase();
  if (/glass|window|windshield|mirror/.test(mat) && !/black/.test(mat)) return { tipo: 'vidro' };
  return { tipo: interior ? 'interior' : 'corpo' };
}

// carros do pacote: vidro some no raio-X, o resto vira "fantasma"
function classificarPacote(o) {
  if (o.userData.roda) return { tipo: 'peca', peca: o.userData.roda };
  if (/_Glass_/i.test(o.name)) return { tipo: 'vidro' };
  return { tipo: 'corpo' };
}

export const VEICULOS = {
  // ------------------------------------------------------------------ carros
  hatch: {
    nome: 'Hatch', grupo: 'Carros', artigo: 'do seu carro', mecanica: 'carro', interior: true,
    modelo: 'hatch',
    ajuste: { escala: 1, rotY: 0, centro: [0, -0.687, -0.0485] },
    medidas: { entreEixos: 2.313, bitola: 1.292, raio: 0.318 },
    classificar: classificarHatch,
    credito: '“Car Generic Hatchback GameReady with interior”, de Kinetic Vehicles (Sketchfab, licença Standard)',
  },
  sedan: {
    nome: 'Sedã', grupo: 'Carros', artigo: 'do seu carro', mecanica: 'carro',
    modelo: PACOTE, doPacote: 'Sedan_Body', inverter: true,
    classificar: classificarPacote, credito: CRED_PACOTE,
  },
  suv: {
    nome: 'SUV', grupo: 'Carros', artigo: 'do seu carro', mecanica: 'carro',
    modelo: PACOTE, doPacote: 'SUV_Body', inverter: true,
    classificar: classificarPacote, credito: CRED_PACOTE,
  },
  minivan: {
    nome: 'Minivan / utilitário', grupo: 'Carros', artigo: 'do seu carro', mecanica: 'carro',
    modelo: PACOTE, doPacote: 'minivan_body', inverter: false,
    classificar: classificarPacote, credito: CRED_PACOTE,
  },
  picape: {
    nome: 'Picape diesel 4x4', grupo: 'Carros', artigo: 'da sua picape', mecanica: 'picape',
    modelo: PACOTE, doPacote: 'Pickup_Body', inverter: false,
    classificar: classificarPacote, credito: CRED_PACOTE,
  },

};

export const PADRAO = 'hatch';
