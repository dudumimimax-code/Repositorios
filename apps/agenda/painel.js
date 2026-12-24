
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    nomeClinica: $('nome-clinica'), usuario: $('usuario'), btnSair: $('btn-sair'), aviso: $('aviso'),
    telaLogin: $('tela-login'), telaSemVinculo: $('tela-sem-vinculo'), telaAgenda: $('tela-agenda'),
    formLogin: $('form-login'), email: $('email'), senha: $('senha'), erroLogin: $('erro-login'), btnEntrar: $('btn-entrar'),
    btnVerSenha: $('btn-ver-senha'), avisoCaps: $('aviso-caps'), topo: $('topo'),
    verSemana: $('ver-semana'), verMes: $('ver-mes'), btnVoltarVisao: $('btn-voltar-visao'), txtVoltarVisao: $('txt-voltar-visao'), btnAnterior: $('btn-anterior'), btnHoje: $('btn-hoje'),
    btnProximo: $('btn-proximo'), txtAnterior: $('txt-anterior'), txtProximo: $('txt-proximo'),
    comLaterais: $('com-laterais'), areaDeslizar: $('area-deslizar'),
    btnAnteriorLado: $('btn-anterior-lado'), btnProximoLado: $('btn-proximo-lado'),
    txtAnteriorLado: $('txt-anterior-lado'), txtProximoLado: $('txt-proximo-lado'),
    tituloPeriodo: $('titulo-periodo'), periodoNav: $('periodo-nav'), resumo: $('resumo-agenda'),
    btnVoltarAtual: $('btn-voltar-atual'), txtVoltarAtual: $('txt-voltar-atual'), carregando: $('carregando'),
    listaDia: $('lista-dia'), gradeSemana: $('grade-semana'), gradeMes: $('grade-mes'),
    caixaBloquear: $('caixa-bloquear'), formBloqueio: $('form-bloqueio'), bloqData: $('bloq-data'),
    bloqAteData: $('bloq-ate-data'), bloqInteiro: $('bloq-inteiro'), bloqHoras: $('bloq-horas'),
    bloqInicio: $('bloq-inicio'), bloqFim: $('bloq-fim'), bloqMotivo: $('bloq-motivo'),
    erroBloqueio: $('erro-bloqueio'), btnBloquear: $('btn-bloquear'), listaBloqueios: $('lista-bloqueios'),
    secaoGoogle: $('secao-google'), googleLigado: $('google-ligado'), googleDesligado: $('google-desligado'),
    googleAgendaLigada: $('google-agenda-ligada'), googleRobo: $('google-robo'), btnCopiarRobo: $('btn-copiar-robo'),
    formGoogle: $('form-google'), googleEmail: $('google-email'), erroGoogle: $('erro-google'),
    btnConectarGoogle: $('btn-conectar-google'), btnDesconectarGoogle: $('btn-desconectar-google'),
    abaAgenda: $('aba-agenda'), abaDashboard: $('aba-dashboard'), tituloDashboard: $('titulo-dashboard'),
    dashSubtitulo: $('dash-subtitulo'), dashExemplo: $('dash-exemplo'), dashPouco: $('dash-pouco'),
    btnDashExemplo: $('btn-dash-exemplo'), btnDashReais: $('btn-dash-reais'), dashCarregando: $('dash-carregando'),
    dashNumeros: $('dash-numeros'), dashPico: $('dash-pico'), dashMapa: $('dash-mapa'), dashMotivos: $('dash-motivos'),
    dashPeriodo: document.querySelectorAll('#secao-dashboard [data-dias]')
  };

  var STATUS = {
    agendado:   { texto: 'Agendada',   simbolo: '•' },
    confirmado: { texto: 'Confirmada', simbolo: '•' },
    atendido:   { texto: 'Atendida',   simbolo: '✓' },
    faltou:     { texto: 'Faltou',     simbolo: '✗' },
    cancelado:  { texto: 'Cancelada',  simbolo: '—' }
  };

  var db = window.supabase.createClient(window.CONFIG.SUPABASE_URL, window.CONFIG.SUPABASE_KEY);
  var clinica = null;        // { id, nome, fuso, duracao_min }
  var modo = 'semana';       // 'semana' | 'mes' | 'dia' (dia = detalhe aberto)
  var origem = 'semana';     // aba para onde o "voltar" do dia retorna
  var dataRef = null;        // 'AAAA-MM-DD' no fuso da clínica
  var agendamentos = [];
  var bloqueiosPeriodo = [];
  var canal = null;
  var rolarPara = null;      // id da consulta para centralizar na tela depois de carregar
  var focarDepois = null;    // id da consulta para devolver o foco após redesenhar
  var novos = {};            // ids que chegaram em tempo real (destaque)
  var nomeDoutor = '';       // ex.: "Dra. Ana Teste" (vazio se não cadastrado)

  function fuso() { return (clinica && clinica.fuso) || 'America/Sao_Paulo'; }
  function fmt(op) { return new Intl.DateTimeFormat('pt-BR', Object.assign({ timeZone: fuso() }, op)); }
  function hoje() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: fuso(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  }
  function partes(iso) { return iso.split('-').map(Number); }
  function somarDias(iso, n) {
    var p = partes(iso);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n, 12)).toISOString().slice(0, 10);
  }
  function diaSemana(iso) { var p = partes(iso); return new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay(); }
  function meioDia(iso) { var p = partes(iso); return new Date(Date.UTC(p[0], p[1] - 1, p[2], 12)); }
  function diaDoInstante(ms) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: fuso(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
  }
  function paraUTC(iso, hora) {
    var p = partes(iso), h = (hora || '00:00').split(':').map(Number);
    var chute = Date.UTC(p[0], p[1] - 1, p[2], h[0], h[1]);
    function desvio(ms) {
      var f = new Intl.DateTimeFormat('en-US', { timeZone: fuso(), hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
        .formatToParts(new Date(ms)).reduce(function (o, x) { o[x.type] = +x.value; return o; }, {});
      return Date.UTC(f.year, f.month - 1, f.day, f.hour, f.minute) - ms;
    }
    var ms = chute - desvio(chute);
    ms = chute - desvio(ms);
    return new Date(ms).toISOString();
  }
  function hora(ts) { return fmt({ hour: '2-digit', minute: '2-digit' }).format(new Date(ts)); }
  function diaLongo(iso) { return fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(meioDia(iso)); }
  function diaCurto(iso) { return fmt({ weekday: 'short', day: '2-digit', month: '2-digit' }).format(meioDia(iso)).replace('.', ''); }
  function inicioSemana(iso) { var d = diaSemana(iso); return somarDias(iso, d === 0 ? -6 : 1 - d); } // segunda-feira

  function telefoneBonito(d) {
    if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
    if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return d;
  }

  function avisar(texto, tipo, acao) {
    el.aviso.textContent = '';
    el.aviso.className = 'aviso';
    if (!texto) return;
    setTimeout(function () {
      el.aviso.className = 'aviso aviso--' + (tipo || 'info') + (acao ? ' aviso--com-acao' : '');
      el.aviso.appendChild(criar('span', 'aviso__texto', texto));
      if (acao) {
        var b = criar('button', 'aviso__acao', acao.rotulo);
        b.type = 'button';
        b.addEventListener('click', function () { avisar(''); acao.fn(); });
        el.aviso.appendChild(b);
      }
    }, 60);
  }
  function criar(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto != null) e.textContent = texto;
    return e;
  }
  function mostrarTela(nome) {
    el.telaLogin.hidden = nome !== 'login';
    el.telaSemVinculo.hidden = nome !== 'sem-vinculo';
    el.telaAgenda.hidden = nome !== 'agenda';
    el.btnSair.hidden = nome === 'login';
    el.topo.hidden = nome === 'login'; // o login tem a própria marca
  }

  el.formLogin.addEventListener('submit', function (e) {
    e.preventDefault();
    el.erroLogin.textContent = '';
    var email = el.email.value.trim(), senha = el.senha.value;
    if (!email || !senha) {
      el.erroLogin.textContent = 'Preencha e-mail e senha.';
      (email ? el.senha : el.email).focus();
      return;
    }
    el.btnEntrar.setAttribute('aria-busy', 'true');
    el.btnEntrar.textContent = 'Entrando…';
    el.email.removeAttribute('aria-invalid');
    el.senha.removeAttribute('aria-invalid');
    db.auth.signInWithPassword({ email: email, password: senha }).then(function (r) {
      el.btnEntrar.removeAttribute('aria-busy');
      el.btnEntrar.textContent = 'Entrar';
      if (r.error) {
        var errada = /invalid/i.test(r.error.message);
        el.erroLogin.textContent = errada
          ? 'E-mail ou senha incorretos. Confira e tente de novo.'
          : 'Não foi possível entrar agora. Verifique a internet e tente de novo.';
        if (errada) { el.email.setAttribute('aria-invalid', 'true'); el.senha.setAttribute('aria-invalid', 'true'); }
        el.senha.select();
        el.senha.focus();
        return;
      }
      el.senha.value = '';
      verSenha(false);
      entrar(r.data.session);
    }, function () {
      el.btnEntrar.removeAttribute('aria-busy');
      el.btnEntrar.textContent = 'Entrar';
      el.erroLogin.textContent = 'Não foi possível entrar agora. Verifique a internet e tente de novo.';
    });
  });

  function verSenha(ver) {
    el.senha.type = ver ? 'text' : 'password';
    el.btnVerSenha.setAttribute('aria-pressed', ver ? 'true' : 'false');
  }
  el.btnVerSenha.addEventListener('click', function () {
    verSenha(el.senha.type === 'password');
    el.senha.focus();
  });

  function conferirCaps(e) {
    if (e.getModifierState) el.avisoCaps.hidden = !e.getModifierState('CapsLock');
  }
  el.senha.addEventListener('keydown', conferirCaps);
  el.senha.addEventListener('keyup', conferirCaps);
  el.senha.addEventListener('blur', function () { el.avisoCaps.hidden = true; });

  [el.email, el.senha].forEach(function (c) {
    c.addEventListener('input', function () {
      el.email.removeAttribute('aria-invalid'); el.senha.removeAttribute('aria-invalid');
      el.erroLogin.textContent = '';
    });
  });

  el.btnSair.addEventListener('click', function () {
    if (canal) { db.removeChannel(canal); canal = null; }
    db.auth.signOut().then(function () {
      clinica = null;
      el.nomeClinica.textContent = 'Painel do consultório';
      el.usuario.textContent = '';
      el.usuario.removeAttribute('title');
      nomeDoutor = '';
      document.title = 'Painel do consultório';
      mostrarTela('login');
      avisar('Você saiu do painel.', 'info');
      el.email.focus();
    });
  });

  function mostrarNomeDoutor(usuario) {
    db.from('membros').select('nome').eq('clinica_id', clinica.id).eq('user_id', usuario.id).maybeSingle()
      .then(function (r) {
        var nome = r.data && r.data.nome && r.data.nome.trim();
        if (nome) {
          nomeDoutor = nome;
          if (modo === 'dia') desenhar(); // atualiza a saudação do dia vazio
          el.usuario.textContent = nome;
          el.usuario.title = usuario.email;
        }
      });
  }

  function entrar(sessao) {
    avisar(''); // limpa avisos antigos, como "Você saiu do painel"
    el.usuario.textContent = sessao.user.email;
    db.from('clinicas').select('id, nome, fuso, duracao_min').order('nome').then(function (r) {
      if (r.error) {
        mostrarTela('agenda');
        avisar('Não foi possível ler a agenda. Confira se o script 04 do banco foi rodado.', 'erro');
        return;
      }
      if (!r.data.length) {
        mostrarTela('sem-vinculo');
        $('titulo-sem-vinculo').focus();
        return;
      }
      clinica = r.data[0];
      el.nomeClinica.textContent = clinica.nome;
      mostrarNomeDoutor(sessao.user);
      document.title = 'Painel · ' + clinica.nome;
      dataRef = hoje();
      modo = 'semana';
      origem = 'semana';
      atualizarControles();
      el.bloqData.value = dataRef;
      el.bloqData.min = dataRef;
      el.bloqAteData.min = dataRef;
      mostrarTela('agenda');
      ouvirTempoReal();
      carregar();
      carregarBloqueios();
      carregarGoogle();
      el.tituloPeriodo.focus();
    });
  }

  function primeiroDoMes(iso) { return iso.slice(0, 8) + '01'; }
  function somarMeses(iso, n) {
    var p = partes(iso);
    return new Date(Date.UTC(p[0], p[1] - 1 + n, 1, 12)).toISOString().slice(0, 10);
  }

  function periodo() {
    if (modo === 'dia') return { de: dataRef, ate: somarDias(dataRef, 1) };
    if (modo === 'semana') { var seg = inicioSemana(dataRef); return { de: seg, ate: somarDias(seg, 7) }; }
    var ini = primeiroDoMes(dataRef), ultimo = somarDias(somarMeses(dataRef, 1), -1);
    return { de: inicioSemana(ini), ate: somarDias(inicioSemana(ultimo), 7), mesDe: ini, mesAte: somarMeses(dataRef, 1) };
  }

  var ROTULOS = {
    dia: ['Dia anterior', 'Próximo dia'],
    semana: ['Semana anterior', 'Próxima semana'],
    mes: ['Mês anterior', 'Próximo mês']
  };

  function atualizarControles() {
    el.verSemana.setAttribute('aria-pressed', String(modo === 'semana'));
    el.verMes.setAttribute('aria-pressed', String(modo === 'mes'));
    el.btnVoltarVisao.hidden = modo !== 'dia';
    el.txtVoltarVisao.textContent = origem === 'mes' ? 'Voltar para o mês' : 'Voltar para a semana';
    el.txtAnterior.textContent = ROTULOS[modo][0];
    el.txtProximo.textContent = ROTULOS[modo][1];
    el.txtAnteriorLado.textContent = ROTULOS[modo][0];
    el.txtProximoLado.textContent = ROTULOS[modo][1];
    el.comLaterais.hidden = modo === 'dia';
    el.btnAnterior.hidden = el.btnProximo.hidden = modo !== 'dia';
    el.periodoNav.classList.toggle('periodo-nav--sem-setas', modo !== 'dia');
  }

  function trocarModo(novo) {
    if (modo === 'dia' && novo !== 'dia' && history.state && history.state.painelDia) {
      history.replaceState(null, '');
    }
    modo = novo;
    if (novo !== 'dia') origem = novo;
    atualizarControles();
    carregar(true);
  }

  function abrirDia(dia) {
    dataRef = dia;
    if (!(history.state && history.state.painelDia)) history.pushState({ painelDia: true }, '');
    trocarModo('dia');
  }
  function irParaConsulta(id, dia) {
    mostrarAba('agenda');
    focarDepois = id;
    rolarPara = id;
    if (modo === 'dia' && dataRef === dia) carregar();
    else abrirDia(dia);
  }
  function voltarVisao() {
    if (history.state && history.state.painelDia) history.back();
    else trocarModo(origem);
  }
  window.addEventListener('popstate', function () { if (clinica && modo === 'dia') trocarModo(origem); });

  el.verSemana.addEventListener('click', function () { dataRef = hoje(); trocarModo('semana'); });
  el.verMes.addEventListener('click', function () { dataRef = hoje(); trocarModo('mes'); });
  el.btnVoltarAtual.addEventListener('click', function () { dataRef = hoje(); carregar(true); });
  el.btnVoltarVisao.addEventListener('click', voltarVisao);
  el.btnHoje.addEventListener('click', function () { abrirDia(hoje()); });
  function andar(sentido) {
    if (modo === 'mes') dataRef = somarMeses(dataRef, sentido);
    else dataRef = somarDias(dataRef, sentido * (modo === 'dia' ? 1 : 7));
    carregar(true);
  }
  el.btnAnterior.addEventListener('click', function () { andar(-1); });
  el.btnProximo.addEventListener('click', function () { andar(1); });
  el.btnAnteriorLado.addEventListener('click', function () { andar(-1); });
  el.btnProximoLado.addEventListener('click', function () { andar(1); });

  var toque = null;
  el.areaDeslizar.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) { toque = null; return; }
    toque = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  el.areaDeslizar.addEventListener('touchend', function (e) {
    if (!toque || modo === 'dia') return;
    var dx = e.changedTouches[0].clientX - toque.x, dy = e.changedTouches[0].clientY - toque.y;
    toque = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) andar(dx < 0 ? 1 : -1);
  }, { passive: true });

  var pedido = 0; // ignora respostas antigas quando a pessoa navega rápido
  function carregar(anunciar) {
    var p = periodo();
    var de = paraUTC(p.de), ate = paraUTC(p.ate);
    var meu = ++pedido;
    el.carregando.hidden = false;

    Promise.all([
      db.from('agendamentos').select('id, inicio, fim, paciente_nome, paciente_telefone, observacao, status')
        .eq('clinica_id', clinica.id).gte('inicio', de).lt('inicio', ate).order('inicio'),
      db.from('bloqueios').select('id, inicio, fim, motivo')
        .eq('clinica_id', clinica.id).lt('inicio', ate).gt('fim', de).order('inicio')
    ]).then(function (rs) {
      if (meu !== pedido) return;
      el.carregando.hidden = true;
      if (rs[0].error || rs[1].error) { avisar('Não foi possível carregar a agenda. Verifique a internet.', 'erro'); return; }
      agendamentos = rs[0].data;
      bloqueiosPeriodo = rs[1].data;
      desenhar();
      if (anunciar && !(document.activeElement && document.activeElement.closest && document.activeElement.closest('[data-id]'))) el.tituloPeriodo.focus();
    }).catch(function () {
      if (meu !== pedido) return;
      el.carregando.hidden = true;
      avisar('Sem conexão. A agenda será atualizada quando a internet voltar.', 'erro');
    });
  }

  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

  function desenhar() {
    var ativo = document.activeElement && document.activeElement.closest && document.activeElement.closest('[data-id]');
    if (ativo && !focarDepois) focarDepois = ativo.dataset.id;
    var p = periodo();
    var curto = fmt({ day: 'numeric', month: 'long' });

    var lista = agendamentos;
    el.tituloPeriodo.removeAttribute('aria-label');
    if (modo === 'dia') {
      el.tituloPeriodo.textContent = (dataRef === hoje() ? 'Hoje, ' : '') + diaLongo(dataRef);
    } else if (modo === 'semana') {
      var fimSem = somarDias(p.de, 6);
      el.tituloPeriodo.textContent = (p.de.slice(5, 7) === fimSem.slice(5, 7) ? String(partes(p.de)[2]) : curto.format(meioDia(p.de))) +
        ' a ' + curto.format(meioDia(fimSem));
      el.tituloPeriodo.setAttribute('aria-label', 'Semana de ' + el.tituloPeriodo.textContent);
    } else {
      var nomeMes = fmt({ month: 'long', year: 'numeric' }).format(meioDia(p.mesDe));
      el.tituloPeriodo.textContent = nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1);
      lista = agendamentos.filter(function (a) { var d = diaDoInstante(new Date(a.inicio).getTime()); return d >= p.mesDe && d < p.mesAte; });
    }

    var ativas = lista.filter(function (a) { return a.status !== 'cancelado'; }).length;
    var canceladas = lista.length - ativas;
    var vazio = { dia: '', semana: 'Nenhuma consulta nesta semana.', mes: 'Nenhuma consulta neste mês.' }[modo];
    var noAtual = modo === 'dia' ? dataRef === hoje() :
      modo === 'semana' ? inicioSemana(dataRef) === inicioSemana(hoje()) :
      primeiroDoMes(dataRef) === primeiroDoMes(hoje());
    el.btnVoltarAtual.hidden = noAtual;
    el.txtVoltarAtual.textContent = { dia: 'Voltar para hoje', semana: 'Voltar para a semana atual', mes: 'Voltar para o mês atual' }[modo];

    el.resumo.textContent = ativas === 0 ? vazio :
      plural(ativas, 'consulta', 'consultas') + (canceladas ? ' · ' + plural(canceladas, 'cancelada', 'canceladas') : '');

    el.listaDia.hidden = modo !== 'dia';
    el.gradeSemana.hidden = modo !== 'semana';
    el.gradeMes.hidden = modo !== 'mes';
    if (modo === 'dia') desenharDia();
    else if (modo === 'semana') desenharSemana(p.de);
    else desenharMes(p);

    if (focarDepois) {
      var alvo = document.querySelector('[data-id="' + focarDepois + '"] .consulta__nome');
      if (alvo) alvo.focus({ preventScroll: true });
      focarDepois = null;
    }
    if (rolarPara) {
      var cartao = document.querySelector('[data-id="' + rolarPara + '"]');
      if (cartao) cartao.scrollIntoView({ block: 'center' });
      rolarPara = null;
    }
  }

  function desenharDia() {
    el.listaDia.textContent = '';
    var itens = agendamentos.map(function (a) { return { tipo: 'consulta', ts: a.inicio, a: a }; })
      .concat(bloqueiosPeriodo.map(function (b) { return { tipo: 'bloqueio', ts: b.inicio, b: b }; }))
      .sort(function (x, y) {
        var cx = x.tipo === 'consulta' && x.a.status === 'cancelado', cy = y.tipo === 'consulta' && y.a.status === 'cancelado';
        if (cx !== cy) return cx ? 1 : -1;
        return new Date(x.ts) - new Date(y.ts);
      });

    if (!itens.length) {
      el.listaDia.appendChild(diaVazio());
      return;
    }

    var proximaId = null;
    if (dataRef >= hoje()) {
      var agora = new Date();
      var proxima = agendamentos.filter(function (a) {
        return (a.status === 'agendado' || a.status === 'confirmado') && (dataRef > hoje() || new Date(a.fim) >= agora);
      })[0];
      if (proxima) proximaId = proxima.id;
    }

    itens.forEach(function (it) {
      el.listaDia.appendChild(it.tipo === 'consulta' ? cartaoConsulta(it.a, it.a.id === proximaId) : cartaoBloqueio(it.b));
    });
  }

  function saudacao() {
    var p = nomeDoutor.split(/\s+/).filter(Boolean);
    if (!p.length) return '';
    return /^dr(a)?\.?$/i.test(p[0]) && p[1] ? p[0] + ' ' + p[1] : p[0];
  }

  var ICONE_AGENDA = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M9 15.5l2 2 4-4"/></svg>';

  function diaVazio() {
    var ehHoje = dataRef === hoje(), futuro = dataRef > hoje();
    var nome = saudacao();
    var li = criar('li', 'dia-vazio');
    var icone = criar('div', 'dia-vazio__icone');
    icone.innerHTML = ICONE_AGENDA;
    li.appendChild(icone);

    var titulo, texto;
    if (ehHoje) {
      titulo = 'Nenhuma consulta hoje' + (nome ? ', ' + nome : '') + '.';
      texto = 'Aproveite o dia! Quando um paciente agendar pelo QR Code, a consulta aparece aqui na hora.';
    } else if (futuro) {
      titulo = 'Agenda livre neste dia.';
      texto = 'Os horários estão abertos para os pacientes. Os agendamentos aparecem aqui na hora.';
    } else {
      titulo = 'Nenhuma consulta neste dia.';
      texto = '';
    }
    li.appendChild(criar('p', 'dia-vazio__titulo', titulo));
    if (texto) li.appendChild(criar('p', 'dia-vazio__texto', texto));

    var b = criar('button', 'botao botao--leve dia-vazio__acao', 'Ver a agenda do mês');
    b.type = 'button';
    b.addEventListener('click', function () { trocarModo('mes'); });
    li.appendChild(b);
    return li;
  }

  function cartaoBloqueio(b) {
    var li = criar('li', 'consulta consulta--bloqueio');
    var dia = dataRef;
    var inicioNoDia = diaDoInstante(new Date(b.inicio).getTime()) === dia ? hora(b.inicio) : '00:00';
    var fimNoDia = diaDoInstante(new Date(b.fim).getTime()) === dia ? hora(b.fim) : '24:00';
    li.appendChild(criar('p', 'consulta__hora', inicioNoDia));
    var corpo = criar('div', 'consulta__corpo');
    corpo.appendChild(criar('p', 'consulta__nome-bloqueio', 'Bloqueado até ' + fimNoDia));
    if (b.motivo) corpo.appendChild(criar('p', 'consulta__obs', b.motivo));
    li.appendChild(corpo);
    return li;
  }

  var ICONE_TELEFONE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>';
  var ICONE_MENSAGEM = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z"/></svg>';

  function chip(href, icone, texto, rotulo) {
    var a = criar('a', 'chip-contato');
    a.href = href;
    a.innerHTML = icone;
    a.appendChild(criar('span', null, texto));
    a.setAttribute('aria-label', rotulo);
    return a;
  }

  function cartaoConsulta(a, ehProxima) {
    var st = STATUS[a.status] || STATUS.agendado;
    var concluida = a.status === 'atendido' || a.status === 'faltou' || a.status === 'cancelado';
    var classes = 'consulta consulta--' + a.status;
    if (ehProxima) classes += ' consulta--proxima';
    if (novos[a.id]) classes += ' consulta--nova';
    if (concluida) classes += ' consulta--concluida';
    var li = criar('li', classes);
    li.dataset.id = a.id;

    li.appendChild(criar('p', 'consulta__hora', hora(a.inicio)));

    var corpo = criar('div', 'consulta__corpo');
    var cab = criar('div', 'consulta__cab');
    var nome = criar('h3', 'consulta__nome', a.paciente_nome);
    nome.tabIndex = -1;
    cab.appendChild(nome);
    if (ehProxima) cab.appendChild(criar('span', 'selo selo--proxima', 'Próximo'));
    var selo = criar('span', 'selo selo--' + a.status);
    var simb = criar('span', null, st.simbolo);
    simb.setAttribute('aria-hidden', 'true');
    selo.appendChild(simb);
    selo.appendChild(document.createTextNode(st.texto));
    cab.appendChild(selo);
    if (novos[a.id]) cab.appendChild(criar('span', 'selo selo--novo', 'Nova'));
    corpo.appendChild(cab);

    if (a.status !== 'atendido' && a.status !== 'cancelado') {
      var contato = criar('p', 'consulta__contato');
      var tel = telefoneBonito(a.paciente_telefone);
      contato.appendChild(chip('tel:+55' + a.paciente_telefone, ICONE_TELEFONE, tel, 'Ligar para ' + a.paciente_nome + ', ' + tel));
      var zap = chip('https://wa.me/55' + a.paciente_telefone, ICONE_MENSAGEM, 'WhatsApp', 'Abrir WhatsApp de ' + a.paciente_nome + ' (abre em nova aba)');
      zap.target = '_blank';
      zap.rel = 'noopener';
      contato.appendChild(zap);
      corpo.appendChild(contato);
    }

    if (a.observacao && !concluida) corpo.appendChild(criar('p', 'consulta__obs', a.observacao));
    li.appendChild(corpo);

    var acoes = criar('div', 'consulta__acoes');
    acoes.setAttribute('role', 'group');
    acoes.setAttribute('aria-label', 'Ações para ' + a.paciente_nome);
    if (!concluida) {
      acoes.appendChild(botaoStatus(a, 'atendido', 'Atendido', null, 'botao botao--primario-compacto'));
      acoes.appendChild(botaoStatus(a, 'faltou', 'Faltou', null, 'botao botao--leve botao--alerta'));
      acoes.appendChild(botaoDoisToques({
        texto: 'Cancelar', confirmar: 'Confirmar cancelamento', classe: 'botao botao--leve botao--perigo',
        aviso: 'Toque de novo em "Confirmar cancelamento" para cancelar a consulta de ' + a.paciente_nome + '.',
        acao: function () { mudarStatus(a, 'cancelado'); }
      }));
    } else {
      acoes.appendChild(botaoStatus(a, 'agendado', 'Desfazer', 'Desfazer: voltar ' + a.paciente_nome + ' para agendada'));
    }
    li.appendChild(acoes);
    return li;
  }

  function botaoStatus(a, novo, texto, rotulo, classe) {
    var b = criar('button', classe || 'botao botao--leve', texto);
    b.type = 'button';
    if (rotulo) b.setAttribute('aria-label', rotulo);
    b.addEventListener('click', function () { mudarStatus(a, novo); });
    return b;
  }

  function botaoDoisToques(op) {
    var b = criar('button', op.classe, op.texto);
    b.type = 'button';
    if (op.rotulo) b.setAttribute('aria-label', op.rotulo);
    var tempo = null;
    b.addEventListener('click', function () {
      if (b.dataset.confirmar) { clearTimeout(tempo); op.acao(); return; }
      b.dataset.confirmar = '1';
      b.textContent = op.confirmar;
      if (op.rotulo) b.setAttribute('aria-label', op.confirmar + ': ' + op.rotulo);
      avisar(op.aviso, 'info');
      tempo = setTimeout(function () {
        delete b.dataset.confirmar;
        b.textContent = op.texto;
        if (op.rotulo) b.setAttribute('aria-label', op.rotulo);
      }, 6000);
    });
    return b;
  }

  function mudarStatus(a, novo) {
    db.from('agendamentos').update({ status: novo }).eq('id', a.id).select('id').then(function (r) {
      if (r.error) {
        avisar(r.error.code === '23505'
          ? 'Não dá para desfazer: esse horário já foi marcado por outro paciente.'
          : 'Não foi possível salvar. Tente de novo.', 'erro');
        return;
      }
      if (!r.data.length) { avisar('Você não tem permissão para alterar esta consulta.', 'erro'); return; }
      var frases = { atendido: 'marcada como atendida', faltou: 'marcada como falta', cancelado: 'cancelada. O horário voltou a ficar livre', agendado: 'voltou para agendada' };
      avisar('Consulta de ' + a.paciente_nome + ' ' + frases[novo] + '.', 'info');
      delete novos[a.id];
      focarDepois = a.id;
      carregar();
    });
  }

  function infoDia(dia) {
    var doDia = agendamentos.filter(function (a) { return diaDoInstante(new Date(a.inicio).getTime()) === dia; });
    var ativas = doDia.filter(function (a) { return a.status !== 'cancelado'; });
    var iniDia = new Date(paraUTC(dia)), fimDia = new Date(paraUTC(somarDias(dia, 1)));
    var bloqueado = bloqueiosPeriodo.some(function (b) { return new Date(b.inicio) <= iniDia && new Date(b.fim) >= fimDia; });
    var parciais = bloqueado ? 0 : bloqueiosPeriodo.filter(function (b) { return new Date(b.inicio) < fimDia && new Date(b.fim) > iniDia; }).length;
    var texto = bloqueado ? 'Bloqueado' : plural(ativas.length, 'consulta', 'consultas') +
      (parciais ? ' · ' + plural(parciais, 'bloqueio', 'bloqueios') : '');
    var nova = doDia.some(function (a) { return novos[a.id]; });
    return { doDia: doDia, ativas: ativas.length, bloqueado: bloqueado, parciais: parciais, texto: texto, nova: nova };
  }

  var telaLarga = window.matchMedia('(min-width: 60rem)');
  var expandidos = {};   // dias da semana abertos pelo "Mais"
  telaLarga.addEventListener('change', function () { if (clinica && modo === 'semana') desenhar(); });

  function desenharSemana(seg) {
    el.gradeSemana.textContent = '';
    var limite = telaLarga.matches ? 4 : 2;
    for (var i = 0; i < 7; i++) {
      var dia = somarDias(seg, i);
      var info = infoDia(dia);

      var col = criar('section', 'semana__dia' + (dia === hoje() ? ' semana__dia--hoje' : '') + (info.bloqueado ? ' semana__dia--bloqueado' : ''));
      var cab = criar('button', 'semana__cab');
      cab.type = 'button';
      cab.appendChild(criar('span', 'semana__nome', diaCurto(dia) + (dia === hoje() ? ' · hoje' : '')));
      cab.appendChild(criar('span', 'semana__qtd', info.texto));
      cab.setAttribute('aria-label', 'Abrir ' + diaLongo(dia) + ': ' + (info.bloqueado ? 'dia bloqueado' : info.texto));
      (function (d) {
        cab.addEventListener('click', function () { abrirDia(d); });
        col.addEventListener('click', function (e) { if (!e.target.closest('button')) abrirDia(d); });
      })(dia);
      col.appendChild(cab);

      var ul = criar('ul', 'semana__lista');
      ul.id = 'lista-' + dia;
      var aberto = !!expandidos[dia];
      info.doDia.forEach(function (a, n) {
        if (n >= limite && !aberto) return;
        var st = STATUS[a.status] || STATUS.agendado;
        var li = criar('li', 'semana__item semana__item--' + a.status + (novos[a.id] ? ' semana__item--nova' : ''));
        li.appendChild(criar('span', 'semana__hora', hora(a.inicio)));
        var nomeSemana = criar('span', 'semana__paciente', a.paciente_nome);
        nomeSemana.title = a.paciente_nome;
        li.appendChild(nomeSemana);
        var s = criar('span', 'semana__status', st.simbolo);
        s.setAttribute('aria-hidden', 'true');
        li.appendChild(s);
        li.appendChild(criar('span', 'vh', ', ' + st.texto + (novos[a.id] ? ', nova' : '')));
        ul.appendChild(li);
      });
      col.appendChild(ul);

      var resto = info.doDia.length - limite;
      if (resto > 0) {
        var mais = criar('button', 'semana__mais');
        mais.type = 'button';
        mais.setAttribute('aria-expanded', String(aberto));
        mais.setAttribute('aria-controls', ul.id);
        mais.appendChild(criar('span', null, aberto ? 'Mostrar menos' : 'Mais ' + resto));
        var seta = criar('span', 'semana__seta', aberto ? '▴' : '▾');
        seta.setAttribute('aria-hidden', 'true');
        mais.appendChild(seta);
        if (!aberto) mais.setAttribute('aria-label', 'Mostrar mais ' + plural(resto, 'consulta', 'consultas') + ' de ' + diaLongo(dia));
        (function (d) {
          mais.addEventListener('click', function () {
            expandidos[d] = !expandidos[d];
            desenhar();
            var b = document.querySelector('[aria-controls="lista-' + d + '"]');
            if (b) b.focus();
          });
        })(dia);
        col.appendChild(mais);
      }
      el.gradeSemana.appendChild(col);
    }
  }

  function desenharMes(p) {
    el.gradeMes.textContent = '';
    var cab = criar('div', 'mes__semana');
    cab.setAttribute('aria-hidden', 'true');
    ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].forEach(function (n) { cab.appendChild(criar('span', null, n)); });
    el.gradeMes.appendChild(cab);

    var grade = criar('ol', 'mes__grade');
    grade.setAttribute('aria-label', el.tituloPeriodo.textContent);
    for (var dia = p.de; dia < p.ate; dia = somarDias(dia, 1)) {
      var info = infoDia(dia);
      var foraDoMes = dia < p.mesDe || dia >= p.mesAte;
      var classes = 'mes__dia';
      if (foraDoMes) classes += ' mes__dia--fora';
      if (dia === hoje()) classes += ' mes__dia--hoje';
      if (dia < hoje()) classes += ' mes__dia--passado';
      if (info.bloqueado) classes += ' mes__dia--bloqueado';
      if (info.ativas) classes += ' mes__dia--ocupado';
      if (info.nova) classes += ' mes__dia--nova';

      var li = criar('li');
      var b = criar('button', classes);
      b.type = 'button';
      b.appendChild(criar('span', 'mes__num', String(partes(dia)[2])));
      if (info.bloqueado) b.appendChild(criar('span', 'mes__marca', 'Bloq.'));
      else if (info.ativas) b.appendChild(criar('span', 'mes__qtd', String(info.ativas)));
      if (!info.bloqueado && info.parciais) b.appendChild(criar('span', 'mes__parcial'));
      b.setAttribute('aria-label', (dia === hoje() ? 'Hoje, ' : '') + diaLongo(dia) + ': ' +
        (info.bloqueado ? 'dia bloqueado' : info.texto) + (info.nova ? ', com consulta nova' : ''));
      (function (d) { b.addEventListener('click', function () { abrirDia(d); }); })(dia);
      li.appendChild(b);
      grade.appendChild(li);
    }
    el.gradeMes.appendChild(grade);

    var legenda = criar('p', 'mes__legenda', 'O número em cada dia é a quantidade de consultas. Toque num dia para ver os detalhes.');
    el.gradeMes.appendChild(legenda);
  }

  function ouvirTempoReal() {
    if (canal) db.removeChannel(canal);
    canal = db.channel('agenda-' + clinica.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'agendamentos', filter: 'clinica_id=eq.' + clinica.id },
        function (mudanca) {
          if (mudanca.eventType === 'INSERT' && mudanca.new) {
            var n = mudanca.new;
            novos[n.id] = true;
            var dia = diaDoInstante(new Date(n.inicio).getTime());
            avisar('Novo agendamento: ' + n.paciente_nome + ', ' + diaLongo(dia) + ' às ' + hora(n.inicio) + '.', 'novo',
              { rotulo: 'Ver', fn: function () { irParaConsulta(n.id, dia); } });
          }
          carregar();
        })
      .subscribe();
  }

  el.bloqInteiro.addEventListener('change', function () { el.bloqHoras.hidden = el.bloqInteiro.checked; });

  el.formBloqueio.addEventListener('submit', function (e) {
    e.preventDefault();
    el.erroBloqueio.textContent = '';
    var d1 = el.bloqData.value, d2 = el.bloqAteData.value || d1;
    if (!d1) { el.erroBloqueio.textContent = 'Escolha o dia.'; el.bloqData.focus(); return; }
    if (d2 < d1) { el.erroBloqueio.textContent = 'O "até o dia" precisa ser igual ou depois do primeiro dia.'; el.bloqAteData.focus(); return; }

    var inicio, fim;
    if (el.bloqInteiro.checked) {
      inicio = paraUTC(d1, '00:00');
      fim = paraUTC(somarDias(d2, 1), '00:00');
    } else {
      if (!el.bloqInicio.value || !el.bloqFim.value) { el.erroBloqueio.textContent = 'Preencha os dois horários.'; el.bloqInicio.focus(); return; }
      inicio = paraUTC(d1, el.bloqInicio.value);
      fim = paraUTC(d2, el.bloqFim.value);
      if (fim <= inicio) { el.erroBloqueio.textContent = 'O horário final precisa ser depois do inicial.'; el.bloqFim.focus(); return; }
    }

    el.btnBloquear.setAttribute('aria-busy', 'true');
    db.from('bloqueios').insert({ clinica_id: clinica.id, inicio: inicio, fim: fim, motivo: el.bloqMotivo.value.trim() || null })
      .then(function (r) {
        el.btnBloquear.removeAttribute('aria-busy');
        if (r.error) { el.erroBloqueio.textContent = 'Não foi possível bloquear. Tente de novo.'; return; }
        return db.from('agendamentos').select('id', { count: 'exact', head: true })
          .eq('clinica_id', clinica.id).neq('status', 'cancelado').gte('inicio', inicio).lt('inicio', fim)
          .then(function (c) {
            var msg = 'Horário bloqueado.';
            if (c.count) msg += ' Atenção: ' + c.count + (c.count === 1 ? ' consulta já marcada continua' : ' consultas já marcadas continuam') + ' nesse período. Avise os pacientes ou cancele.';
            avisar(msg, c.count ? 'erro' : 'info');
            el.bloqMotivo.value = '';
            el.bloqAteData.value = '';
            el.bloqInteiro.checked = false;
            el.bloqHoras.hidden = false;
            el.caixaBloquear.open = false;
            carregar();
            carregarBloqueios();
          });
      });
  });

  function carregarBloqueios() {
    db.from('bloqueios').select('id, inicio, fim, motivo').eq('clinica_id', clinica.id)
      .gt('fim', new Date().toISOString()).order('inicio').limit(30)
      .then(function (r) {
        el.listaBloqueios.textContent = '';
        if (r.error) { el.listaBloqueios.appendChild(criar('li', 'vazio', 'Não foi possível carregar os bloqueios.')); return; }
        if (!r.data.length) { el.listaBloqueios.appendChild(criar('li', 'vazio', 'Nenhum bloqueio marcado.')); return; }
        r.data.forEach(function (b) {
          var li = criar('li', 'bloqueio');
          var texto = descreverBloqueio(b);
          var info = criar('div');
          info.appendChild(criar('p', 'bloqueio__quando', texto));
          if (b.motivo) info.appendChild(criar('p', 'consulta__obs', b.motivo));
          li.appendChild(info);
          var rem = botaoDoisToques({
            texto: 'Remover', confirmar: 'Confirmar remoção', classe: 'botao botao--leve botao--perigo',
            rotulo: 'Remover bloqueio: ' + texto,
            aviso: 'Toque de novo em "Confirmar remoção" para remover o bloqueio.',
            acao: function () {
              db.from('bloqueios').delete().eq('id', b.id).then(function (x) {
                if (x.error) { avisar('Não foi possível remover. Tente de novo.', 'erro'); return; }
                avisar('Bloqueio removido. Os horários voltaram a aparecer para os pacientes.', 'info');
                carregarBloqueios();
                carregar();
                el.caixaBloquear.querySelector('summary').focus();
              });
            }
          });
          li.appendChild(rem);
          el.listaBloqueios.appendChild(li);
        });
      });
  }

  function descreverBloqueio(b) {
    var i = new Date(b.inicio).getTime(), f = new Date(b.fim).getTime();
    var d1 = diaDoInstante(i), d2 = diaDoInstante(f - 1);
    var diaInteiro = hora(b.inicio) === '00:00' && hora(b.fim) === '00:00';
    if (diaInteiro) return d1 === d2 ? diaLongo(d1) + ' (dia inteiro)' : 'De ' + diaLongo(d1) + ' a ' + diaLongo(d2);
    if (d1 === diaDoInstante(f)) return diaLongo(d1) + ', das ' + hora(b.inicio) + ' às ' + hora(b.fim);
    return 'De ' + diaLongo(d1) + ' ' + hora(b.inicio) + ' a ' + diaLongo(diaDoInstante(f)) + ' ' + hora(b.fim);
  }

  function chamarGoogle(corpo) {
    return db.functions.invoke('google-agenda', { body: corpo }).then(function (r) {
      if (r.error) throw r.error;
      return r.data || {};
    });
  }

  function mostrarGoogle(agenda, robo) {
    el.secaoGoogle.hidden = false;
    el.googleLigado.hidden = !agenda;
    el.googleDesligado.hidden = !!agenda;
    if (agenda) el.googleAgendaLigada.textContent = agenda;
    if (robo) el.googleRobo.textContent = robo;
  }

  function carregarGoogle() {
    chamarGoogle({ acao: 'estado' })
      .then(function (d) { if (d.ok) mostrarGoogle(d.agenda, d.robo); })
      .catch(function () { el.secaoGoogle.hidden = true; }); // função ainda não publicada: a seção não aparece
  }

  el.btnCopiarRobo.addEventListener('click', function () {
    var texto = el.googleRobo.textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(texto) : Promise.reject())
      .then(function () { el.btnCopiarRobo.textContent = 'Copiado!'; })
      .catch(function () { window.getSelection().selectAllChildren(el.googleRobo); el.btnCopiarRobo.textContent = 'Selecionado: Ctrl+C'; })
      .then(function () { setTimeout(function () { el.btnCopiarRobo.textContent = 'Copiar'; }, 2500); });
  });

  el.formGoogle.addEventListener('submit', function (e) {
    e.preventDefault();
    var email = el.googleEmail.value.trim();
    el.erroGoogle.textContent = '';
    el.googleEmail.removeAttribute('aria-invalid');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      el.erroGoogle.textContent = 'Digite o e-mail da sua conta Google (ex.: seunome@gmail.com).';
      el.googleEmail.setAttribute('aria-invalid', 'true');
      el.googleEmail.focus();
      return;
    }
    el.btnConectarGoogle.disabled = true;
    el.btnConectarGoogle.textContent = 'Conectando…';
    chamarGoogle({ acao: 'conectar', email: email })
      .then(function (d) {
        if (d.ok) {
          mostrarGoogle(d.agenda);
          avisar('Google Agenda conectado.' + (d.enviadas ? ' ' + d.enviadas + (d.enviadas === 1 ? ' consulta enviada.' : ' consultas enviadas.') : ''), 'info');
          el.btnDesconectarGoogle.focus();
          return;
        }
        el.erroGoogle.textContent = d.erro === 'sem_acesso'
          ? 'Ainda não temos acesso a essa agenda. Confira os passos 2 e 3 (o e-mail colado e a permissão "Fazer alterações", não "Ver detalhes") e se o e-mail digitado é o da agenda.'
          : 'Confira o e-mail digitado.';
        el.googleEmail.setAttribute('aria-invalid', 'true');
        el.googleEmail.focus();
      })
      .catch(function () { el.erroGoogle.textContent = 'Não foi possível conectar agora. Tente de novo em instantes.'; })
      .then(function () { el.btnConectarGoogle.disabled = false; el.btnConectarGoogle.textContent = 'Conectar'; });
  });

  el.btnDesconectarGoogle.addEventListener('click', function () {
    if (!window.confirm('Parar de mandar as consultas para o Google Agenda? Os eventos que já estão lá continuam.')) return;
    el.btnDesconectarGoogle.disabled = true;
    chamarGoogle({ acao: 'desconectar' })
      .then(function () { mostrarGoogle(null); avisar('Google Agenda desconectado.', 'info'); el.googleEmail.focus(); })
      .catch(function () { avisar('Não foi possível desconectar agora. Tente de novo.', 'erro'); })
      .then(function () { el.btnDesconectarGoogle.disabled = false; });
  });

  var dash = { dias: 30, exemplo: false, carregado: false };

  function mostrarAba(nome) {
    var noDash = nome === 'dashboard';
    el.telaAgenda.classList.toggle('vendo-dashboard', noDash);
    el.abaAgenda.setAttribute('aria-pressed', String(!noDash));
    el.abaDashboard.setAttribute('aria-pressed', String(noDash));
    if (noDash) carregarDashboard();
  }
  el.abaAgenda.addEventListener('click', function () { mostrarAba('agenda'); el.tituloPeriodo.focus(); });
  el.abaDashboard.addEventListener('click', function () { mostrarAba('dashboard'); });
  [].forEach.call(el.dashPeriodo, function (b) {
    b.addEventListener('click', function () {
      dash.dias = Number(b.getAttribute('data-dias'));
      [].forEach.call(el.dashPeriodo, function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      carregarDashboard();
    });
  });
  el.btnDashExemplo.addEventListener('click', function () { dash.exemplo = true; carregarDashboard(); el.tituloDashboard.focus(); });
  el.btnDashReais.addEventListener('click', function () { dash.exemplo = false; carregarDashboard(); el.tituloDashboard.focus(); });

  function carregarDashboard() {
    el.dashSubtitulo.textContent = 'Agendamentos recebidos nos últimos ' + (dash.dias === 30 ? '30 dias' : '3 meses');
    var agora = Date.now(), ini = agora - dash.dias * 864e5, iniAnterior = agora - 2 * dash.dias * 864e5;
    if (dash.exemplo) { desenharDashboard(dadosDeExemplo(iniAnterior, agora), ini, agora, true); return; }
    el.dashCarregando.hidden = false;
    Promise.all([
      db.from('agendamentos').select('inicio, status, observacao, paciente_telefone, criado_em')
        .eq('clinica_id', clinica.id).gte('criado_em', new Date(iniAnterior).toISOString()).limit(5000),
      db.from('agendamentos').select('paciente_telefone')
        .eq('clinica_id', clinica.id).lt('criado_em', new Date(ini).toISOString()).limit(10000)
    ]).then(function (rs) {
      el.dashCarregando.hidden = true;
      if (rs[0].error || rs[1].error) { avisar('Não foi possível carregar o dashboard. Verifique a internet.', 'erro'); return; }
      var antes = {};
      rs[1].data.forEach(function (a) { antes[a.paciente_telefone] = true; });
      desenharDashboard({ lista: rs[0].data, telefonesAntes: antes }, ini, agora, false);
    });
  }

  var fmtDiaHora = null;
  function diaEHora(ts) {
    if (!fmtDiaHora) fmtDiaHora = new Intl.DateTimeFormat('en-US', { timeZone: fuso(), weekday: 'short', hour: 'numeric', hourCycle: 'h23' });
    var p = fmtDiaHora.formatToParts(new Date(ts)).reduce(function (o, x) { o[x.type] = x.value; return o; }, {});
    return { dia: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), hora: Number(p.hour) };
  }

  function porcento(a, b) { return b ? Math.round(a / b * 100) : 0; }

  function desenharDashboard(d, ini, agora, exemplo) {
    var atual = d.lista.filter(function (a) { return new Date(a.criado_em).getTime() >= ini; });
    var anterior = d.lista.length - atual.length;
    el.dashExemplo.hidden = !exemplo;
    el.dashPouco.hidden = exemplo || atual.length >= 10;

    var canceladas = atual.filter(function (a) { return a.status === 'cancelado'; }).length;
    var passadas = atual.filter(function (a) { return a.status !== 'cancelado' && new Date(a.inicio).getTime() < agora; });
    var faltas = passadas.filter(function (a) { return a.status === 'faltou'; }).length;
    var pacientes = {}, novosPac = 0;
    atual.forEach(function (a) { pacientes[a.paciente_telefone] = true; });
    Object.keys(pacientes).forEach(function (t) { if (!d.telefonesAntes[t]) novosPac++; });

    var variacao = anterior ? Math.round((atual.length - anterior) / anterior * 100) : null;
    el.dashNumeros.textContent = '';
    numero('Agendamentos', String(atual.length),
      variacao === null ? 'sem período anterior para comparar' : (variacao >= 0 ? '↑ ' : '↓ ') + Math.abs(variacao) + '% vs. período anterior',
      variacao === null ? '' : variacao >= 0 ? 'bom' : 'ruim');
    numero('Faltas', porcento(faltas, passadas.length) + '%', faltas + ' de ' + passadas.length + (passadas.length === 1 ? ' consulta que já passou' : ' consultas que já passaram'), '');
    numero('Cancelamentos', porcento(canceladas, atual.length) + '%', canceladas + (canceladas === 1 ? ' cancelada' : ' canceladas'), '');
    numero('Pacientes novos', String(novosPac), 'de ' + Object.keys(pacientes).length + ' pacientes no período', '');

    var grade = {}, max = 0, minH = 24, maxH = -1, temDomingo = false, pico = null;
    atual.forEach(function (a) {
      if (a.status === 'cancelado') return;
      var x = diaEHora(a.inicio), k = x.dia + '-' + x.hora;
      grade[k] = (grade[k] || 0) + 1;
      if (grade[k] > max) { max = grade[k]; pico = x; }
      minH = Math.min(minH, x.hora); maxH = Math.max(maxH, x.hora);
      if (x.dia === 0) temDomingo = true;
    });
    if (maxH < 0) { minH = 8; maxH = 18; }
    minH = Math.min(minH, 8); maxH = Math.max(maxH, 17);
    var dias = [1, 2, 3, 4, 5, 6].concat(temDomingo ? [0] : []);
    var nomes = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    var nomesLongos = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

    var cap = el.dashMapa.querySelector('caption');
    el.dashMapa.textContent = '';
    el.dashMapa.appendChild(cap);
    var cab = document.createElement('tr');
    cab.appendChild(criar('td', '', ''));
    for (var h = minH; h <= maxH; h++) {
      var th = criar('th', 'mapa-calor__hora' + (h % 2 ? ' mapa-calor__hora--impar' : ''), h + 'h');
      th.scope = 'col';
      cab.appendChild(th);
    }
    var thTotal = criar('th', 'mapa-calor__total', 'Total'); thTotal.scope = 'col'; cab.appendChild(thTotal);
    var thead = document.createElement('thead'); thead.appendChild(cab); el.dashMapa.appendChild(thead);
    var tbody = document.createElement('tbody');
    dias.forEach(function (dia) {
      var tr = document.createElement('tr'), total = 0;
      var th = criar('th', 'mapa-calor__dia', nomes[dia]); th.scope = 'row'; tr.appendChild(th);
      for (var h = minH; h <= maxH; h++) {
        var n = grade[dia + '-' + h] || 0;
        total += n;
        var nivel = n === 0 ? 0 : Math.min(5, Math.ceil(n / max * 5));
        var td = document.createElement('td');
        var cel = criar('span', 'celula nv' + nivel + (pico && pico.dia === dia && pico.hora === h ? ' celula--pico' : ''), '');
        cel.setAttribute('data-dica', nomesLongos[dia].charAt(0).toUpperCase() + nomesLongos[dia].slice(1) + ', ' + h + 'h às ' + (h + 1) + 'h');
        cel.setAttribute('data-n', n === 0 ? 'nenhum agendamento' : n + (n === 1 ? ' agendamento' : ' agendamentos'));
        cel.appendChild(criar('span', 'vh', String(n)));
        td.appendChild(cel);
        tr.appendChild(td);
      }
      tr.appendChild(criar('td', 'mapa-calor__total', String(total)));
      tbody.appendChild(tr);
    });
    el.dashMapa.appendChild(tbody);
    el.dashPico.textContent = '';
    if (pico) {
      el.dashPico.appendChild(document.createTextNode('Pico: '));
      el.dashPico.appendChild(criar('strong', '', nomesLongos[pico.dia] + ' às ' + pico.hora + 'h'));
      el.dashPico.appendChild(document.createTextNode(' · ' + max + (max === 1 ? ' agendamento' : ' agendamentos') + ' (contorno escuro no mapa)'));
    } else {
      el.dashPico.textContent = 'Nenhum agendamento no período.';
    }

    var motivos = {}, totalMot = 0;
    atual.forEach(function (a) {
      (a.observacao || '').split(',').forEach(function (m) {
        m = m.trim(); if (!m) return;
        motivos[m] = (motivos[m] || 0) + 1; totalMot++;
      });
    });
    var ordem = Object.keys(motivos).sort(function (a, b) { return motivos[b] - motivos[a]; });
    var maxMot = ordem.length ? motivos[ordem[0]] : 0;
    el.dashMotivos.textContent = '';
    if (!ordem.length) el.dashMotivos.appendChild(criar('li', 'dash-motivo dash-motivo--vazio', 'Nenhum motivo informado no período.'));
    ordem.slice(0, 6).forEach(function (m) {
      var li = criar('li', 'dash-motivo', '');
      li.appendChild(criar('span', 'dash-motivo__nome', m));
      var trilho = criar('span', 'dash-motivo__trilho', '');
      var barra = criar('span', 'dash-motivo__barra', '');
      barra.style.width = Math.max(2, motivos[m] / maxMot * 100) + '%';
      trilho.appendChild(barra);
      li.appendChild(trilho);
      li.appendChild(criar('span', 'dash-motivo__valor', motivos[m] + ' · ' + porcento(motivos[m], totalMot) + '%'));
      el.dashMotivos.appendChild(li);
    });
  }

  (function () {
    var caixa = document.querySelector('.mapa-calor-caixa'), dica = document.getElementById('dash-dica');
    if (!caixa || !dica) return;
    function mostrar(cel) {
      dica.textContent = '';
      dica.appendChild(criar('strong', '', cel.getAttribute('data-n')));
      dica.appendChild(criar('span', '', cel.getAttribute('data-dica')));
      dica.hidden = false;
      var c = caixa.getBoundingClientRect(), r = cel.getBoundingClientRect();
      var x = r.left - c.left + r.width / 2;
      x = Math.max(dica.offsetWidth / 2 + 4, Math.min(c.width - dica.offsetWidth / 2 - 4, x));
      dica.style.left = x + 'px';
      dica.style.top = (r.top - c.top - dica.offsetHeight - 8) + 'px';
    }
    caixa.addEventListener('pointerover', function (e) { var cel = e.target.closest('.celula'); if (cel) mostrar(cel); });
    caixa.addEventListener('pointerleave', function () { dica.hidden = true; });
    caixa.addEventListener('click', function (e) { var cel = e.target.closest('.celula'); if (cel) mostrar(cel); else dica.hidden = true; });
  })();

  function numero(rotulo, valor, detalhe, tom) {
    var li = criar('li', 'dash-numero', '');
    li.appendChild(criar('span', 'dash-numero__rotulo', rotulo));
    li.appendChild(criar('span', 'dash-numero__valor', valor));
    li.appendChild(criar('span', 'dash-numero__detalhe' + (tom ? ' dash-numero__detalhe--' + tom : ''), detalhe));
    el.dashNumeros.appendChild(li);
  }

  function dadosDeExemplo(desde, ate) {
    var semente = 42;
    function rnd() { semente = (semente * 16807) % 2147483647; return (semente - 1) / 2147483646; }
    function sortear(pesos) {
      var total = 0, k; for (k in pesos) total += pesos[k];
      var r = rnd() * total; for (k in pesos) { r -= pesos[k]; if (r <= 0) return k; }
      return k;
    }
    var motivos = { 'Limpeza': 30, 'Avaliação': 25, 'Dor de dente': 17, 'Manutenção do aparelho': 16, 'Clareamento': 12 };
    var pesoHora = { 8: 6, 9: 9, 10: 9, 11: 7, 12: 1, 13: 2, 14: 5, 15: 5, 16: 6, 17: 8, 18: 7 };
    var pesoDia = { 1: 6, 2: 14, 3: 8, 4: 14, 5: 7, 6: 3 };
    var lista = [], telefonesAntes = {};
    for (var i = 0; i < 120; i++) telefonesAntes['1199' + (1000000 + i)] = true;
    var dias = Math.round((ate - desde) / 864e5);
    for (var d = 0; d < dias; d++) {
      var criadoDia = desde + d * 864e5;
      var qtd = Math.round(4 + rnd() * 3);
      for (var j = 0; j < qtd; j++) {
        var diaSem = Number(sortear(pesoDia));
        var h = Number(sortear(pesoHora));
        if (diaSem === 6 && h > 12) h = 8 + Math.floor(rnd() * 4);
        var base = somarDias(diaDoInstante(criadoDia), 1 + Math.floor(rnd() * 12));
        var desloc = (diaSem - diaSemana(base) + 7) % 7;
        var inicio = paraUTC(somarDias(base, desloc), (h < 10 ? '0' : '') + h + (rnd() < .5 ? ':00' : ':30'));
        var passou = new Date(inicio).getTime() < Date.now();
        var r = rnd();
        var status = r < .11 ? 'cancelado' : passou ? (r < .19 ? 'faltou' : 'atendido') : 'agendado';
        var motivo = sortear(motivos);
        if (rnd() < .15) motivo += ', ' + sortear(motivos);
        var tel = rnd() < .45 ? '1199' + (1000000 + Math.floor(rnd() * 120)) : '1198' + (1000000 + Math.floor(rnd() * 900));
        lista.push({ inicio: inicio, status: status, observacao: motivo, paciente_telefone: tel,
          criado_em: new Date(criadoDia + rnd() * 864e5).toISOString() });
      }
    }
    return { lista: lista, telefonesAntes: telefonesAntes };
  }

  db.auth.getSession().then(function (r) {
    var sessao = r.data && r.data.session;
    if (sessao) entrar(sessao);
    else { mostrarTela('login'); }
  });
  db.auth.onAuthStateChange(function (evento) {
    if (evento === 'SIGNED_OUT') mostrarTela('login');
  });
})();
