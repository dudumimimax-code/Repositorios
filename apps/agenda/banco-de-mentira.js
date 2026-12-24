// Faz o papel do banco (Supabase) dentro da galeria: mesmas perguntas, respostas fictícias, nada sai do navegador.
// As duas telas (paciente e painel) conversam pela página da galeria, então a consulta marcada aparece na hora no painel.
(function () {
  var MIN = 60000, DIA = 864e5, FUSO = -3 * 3600000;           // São Paulo, sem horário de verão
  var clinica = { id: 'c1', slug: 'clinica-sorriso', nome: 'Clínica Sorriso (demonstração)', fuso: 'America/Sao_Paulo', duracao_min: 30 };
  var s = 20261224, rnd = function () { s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  var NOMES = 'Ana Souza,Bruno Lima,Carla Dias,Diego Rocha,Elaine Nunes,Fábio Teixeira,Gabriela Moreira,Hugo Barbosa,Isabela Gomes,João Ferraz,Karina Alves,Lucas Cardoso,Mariana Prado,Paulo Reis,Rafaela Castro,Sérgio Pinto'.split(',');
  var MOTIVOS = ['Limpeza', 'Avaliação', 'Dor de dente', 'Clareamento', 'Manutenção do aparelho'];
  var hoje0 = Math.floor((Date.now() + FUSO) / DIA) * DIA - FUSO;  // meia-noite de hoje em São Paulo
  var iso = function (ms) { return new Date(ms).toISOString(); };
  var SLOTS = []; [[8, 12], [14, 18]].forEach(function (p) { for (var h = p[0]; h < p[1]; h += .5) SLOTS.push(h); });
  var bd = { clinicas: [clinica], membros: [{ clinica_id: 'c1', user_id: 'u1', nome: 'Dra. Marina Duarte' }], agendamentos: [], bloqueios: [] }, id = 1;
  for (var d = -95; d <= 24; d++) {
    var dia = hoje0 + d * DIA, sem = new Date(dia + 12 * 3600000).getUTCDay();
    if (sem === 0 || sem === 6) continue;
    SLOTS.forEach(function (h) {
      var chance = (d > 10 ? .22 : d > 4 ? .36 : .58) * (h === 9 || h === 14.5 || h === 15 ? 1.3 : 1), a = rnd(), b = rnd(), c = rnd(), e = rnd();
      if (a > chance) return;
      var ini = dia + h * 3600000, passou = ini < Date.now();
      bd.agendamentos.push({ id: String(id++), clinica_id: 'c1', inicio: iso(ini), fim: iso(ini + 30 * MIN), paciente_nome: NOMES[Math.floor(b * NOMES.length)],
        paciente_telefone: '1190000' + String(1000 + Math.floor(b * 160)).slice(-4), observacao: MOTIVOS[Math.floor(c * c * MOTIVOS.length)],
        status: passou ? (e < .1 ? 'faltou' : e < .15 ? 'cancelado' : 'atendido') : (e < .45 ? 'confirmado' : 'agendado'), criado_em: iso(ini - (1 + e * 9) * DIA) });
    });
  }
  var prox = hoje0 + 3 * DIA; while ([0, 6].indexOf(new Date(prox + 12 * 3600000).getUTCDay()) >= 0) prox += DIA;
  bd.bloqueios.push({ id: 'b1', clinica_id: 'c1', inicio: iso(prox + 16 * 3600000), fim: iso(prox + 18 * 3600000), motivo: 'Curso' });
  bd.agendamentos = bd.agendamentos.filter(function (a) { return !(a.inicio >= bd.bloqueios[0].inicio && a.inicio < bd.bloqueios[0].fim); });

  var ouvintes = [];
  function chegou(x) { if (bd.agendamentos.some(function (a) { return a.id === x.id; })) return; bd.agendamentos.push(x); ouvintes.forEach(function (f) { f({ eventType: 'INSERT', new: x }); }); }
  window.addEventListener('message', function (e) { if (e.source !== window.parent || !e.data || !e.data.agenda) return; [].concat(e.data.agenda).forEach(chegou); });
  if (window.parent !== window) window.parent.postMessage({ agendaPronta: true }, '*');

  function Consulta(tab) { this.t = tab; this.f = []; this.op = 'ler'; }
  var C = Consulta.prototype, filtro = function (fn) { return function (c, v) { this.f.push(function (l) { return fn(l[c], v); }); return this; }; };
  C.select = function (c, o) { if (o && o.count) this.contar = 1; return this; };
  C.eq = filtro(function (a, b) { return a === b; }); C.neq = filtro(function (a, b) { return a !== b; });
  C.gte = filtro(function (a, b) { return a >= b; }); C.gt = filtro(function (a, b) { return a > b; }); C.lt = filtro(function (a, b) { return a < b; });
  C.order = function (c) { this.ord = c; return this; }; C.limit = function (n) { this.n = n; return this; }; C.maybeSingle = function () { this.um = 1; return this; };
  C.update = function (v) { this.op = 'mudar'; this.v = v; return this; }; C.insert = function (v) { this.op = 'por'; this.v = v; return this; }; C.delete = function () { this.op = 'tirar'; return this; };
  C.rodar = function () {
    var f = this.f, bate = function (l) { return f.every(function (g) { return g(l); }); }, tab = bd[this.t] || [], v = this.v;
    if (this.op === 'por') { tab.push(Object.assign({ id: 'n' + id++ }, v)); return { data: null, error: null }; }
    var l = tab.filter(bate);
    if (this.op === 'mudar') l.forEach(function (x) { Object.assign(x, v); });
    if (this.op === 'tirar') bd[this.t] = tab.filter(function (x) { return !bate(x); });
    var o = this.ord; if (o) l = l.slice().sort(function (a, b) { return a[o] < b[o] ? -1 : 1; });
    if (this.n) l = l.slice(0, this.n);
    return this.contar ? { data: null, count: l.length, error: null } : { data: this.um ? l[0] || null : l.map(function (x) { return Object.assign({}, x); }), error: null };
  };
  C.then = function (a, b) { var eu = this; return new Promise(function (r) { setTimeout(function () { r(eu.rodar()); }, 90); }).then(a, b); };

  function livres(dia) {
    var base = Date.parse(dia + 'T00:00:00Z') - FUSO, sem = new Date(base + 12 * 3600000).getUTCDay();
    if (sem === 0 || sem === 6) return [];
    return SLOTS.map(function (h) { return iso(base + h * 3600000); }).filter(function (h) {
      return Date.parse(h) > Date.now() && !bd.agendamentos.some(function (a) { return a.inicio === h && a.status !== 'cancelado'; }) && !bd.bloqueios.some(function (b) { return h >= b.inicio && h < b.fim; });
    }).map(function (h) { return { horario: h }; });
  }
  var espera = function (v) { return new Promise(function (r) { setTimeout(function () { r(v); }, 120); }); };
  var sessao = { user: { id: 'u1', email: 'demonstracao@exemplo.com' } };
  window.CONFIG = { SUPABASE_URL: '', SUPABASE_KEY: '' };
  window.supabase = { createClient: function () { return {
    auth: { getSession: function () { return espera({ data: { session: sessao } }); }, onAuthStateChange: function () {}, signOut: function () { return espera({}); }, signInWithPassword: function () { return espera({ data: { session: sessao }, error: null }); } },
    from: function (t) { return new Consulta(t); },
    functions: { invoke: function () { return Promise.reject(new Error('fora da demonstração')); } },
    channel: function () { return { on: function (a, b, f) { ouvintes.push(f); return this; }, subscribe: function () { return this; } }; }, removeChannel: function () {},
    rpc: function (n, p) {
      if (n === 'clinica_publica') return espera({ data: [clinica], error: null });
      if (n === 'horarios_livres') return espera({ data: livres(p.p_dia), error: null });
      if (n === 'agendar') {
        if (!livres(iso(Date.parse(p.p_horario) + FUSO).slice(0, 10)).some(function (l) { return l.horario === p.p_horario; })) return espera({ data: null, error: { code: '23505', message: 'Horário indisponível' } });
        var x = { id: 'p' + Date.now(), clinica_id: 'c1', inicio: p.p_horario, fim: iso(Date.parse(p.p_horario) + 30 * MIN), paciente_nome: p.p_nome, paciente_telefone: p.p_telefone, observacao: p.p_obs, status: 'agendado', criado_em: iso(Date.now()) };
        bd.agendamentos.push(x); if (window.parent !== window) window.parent.postMessage({ agendou: x }, '*');
        return espera({ data: x.id, error: null });
      }
      return espera({ data: null, error: { message: 'sem função' } });
    } }; } };
})();
