
(function () {
  'use strict';

  var FUSO = 'America/Sao_Paulo'; // fuso das clínicas (padrão da tabela clinicas)
  var DIAS_A_MOSTRAR = 14;

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    nomeClinica: $('nome-clinica'), etapas: $('etapas'), aviso: $('aviso'),
    etapaHorario: $('etapa-horario'), etapaDados: $('etapa-dados'), etapaPronto: $('etapa-pronto'),
    carregando: $('carregando'), grupoDias: $('grupo-dias'), dias: $('dias'),
    grupoHoras: $('grupo-horas'), legendaHoras: $('legenda-horas'), horas: $('horas'),
    erroHora: $('erro-hora'), btnContinuar: $('btn-continuar'), acaoContinuar: $('acao-continuar'),
    resumoDia: $('resumo-dia'), resumoHora: $('resumo-hora'), btnTrocar: $('btn-trocar'),
    form: $('form-dados'), nome: $('nome'), telefone: $('telefone'), motivos: $('motivos'), erroMotivo: $('erro-motivo'),
    aceite: $('aceite'), erroNome: $('erro-nome'), erroTelefone: $('erro-telefone'),
    erroAceite: $('erro-aceite'), btnAgendar: $('btn-agendar'),
    prontoClinica: $('pronto-clinica'), prontoDia: $('pronto-dia'), prontoHora: $('pronto-hora'),
    prontoNome: $('pronto-nome'), btnNovo: $('btn-novo'),
    acaoResumo: $('acao-resumo'), btnVoltarEtapa: $('btn-voltar-etapa'), calendarios: $('calendarios'), calGoogle: $('cal-google'), calOutlook: $('cal-outlook'), calApple: $('cal-apple'), calDicaApp: $('cal-dica-app')
  };

  var slug = 'clinica-sorriso';
  var clinica = null;          // { nome, duracao_min }
  var horariosPorDia = {};     // { '2026-12-10': ['2026-12-10T11:00:00+00:00', ...] }
  var diaEscolhido = null;     // '2026-12-10'
  var escolha = null;          // { dia, horario }
  var etapaAtual = 'horario';
  var enviando = false;
  var db = null;
  var ultimo = null;           // último agendamento feito: { id, horario }

  function fmt(opcoes) { return new Intl.DateTimeFormat('pt-BR', Object.assign({ timeZone: FUSO }, opcoes)); }
  var fmtSemana = fmt({ weekday: 'short' });
  var fmtMes = fmt({ month: 'short' });
  var fmtDiaNum = fmt({ day: 'numeric' });
  var fmtLongo = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
  var fmtHora = fmt({ hour: '2-digit', minute: '2-digit' });

  function hojeNaClinica() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' })
      .format(new Date());
  }
  function somarDias(iso, n) {
    var p = iso.split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n, 12)).toISOString().slice(0, 10);
  }
  function dataDe(iso) { var p = iso.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2], 12)); }
  function semPonto(t) { return t.replace('.', ''); }
  function textoDiaLongo(iso) {
    var hoje = hojeNaClinica();
    var prefixo = iso === hoje ? 'Hoje, ' : iso === somarDias(hoje, 1) ? 'Amanhã, ' : '';
    return prefixo + fmtLongo.format(dataDe(iso));
  }
  function textoHora(horario) { return fmtHora.format(new Date(horario)); }
  function horaNumero(horario) { return parseInt(textoHora(horario), 10); }

  function avisar(texto, tipo) {
    el.aviso.textContent = '';
    el.aviso.className = 'aviso';
    if (!texto) return;
    setTimeout(function () {
      el.aviso.className = 'aviso aviso--' + (tipo || 'info');
      el.aviso.textContent = texto;
    }, 60);
  }

  var secoes = { horario: el.etapaHorario, dados: el.etapaDados, pronto: el.etapaPronto };
  var ordem = ['horario', 'dados', 'pronto'];

  function mostrar(etapa, opcoes) {
    opcoes = opcoes || {};
    etapaAtual = etapa;
    Object.keys(secoes).forEach(function (nome) { secoes[nome].hidden = nome !== etapa; });

    var pos = ordem.indexOf(etapa);
    Array.prototype.forEach.call(el.etapas.children, function (li, i) {
      li.classList.toggle('feita', i < pos);
      if (i === pos) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });

    if (opcoes.historico === 'empurrar') history.pushState({ etapa: etapa }, '');
    if (opcoes.historico === 'trocar') history.replaceState({ etapa: etapa }, '');

    window.scrollTo(0, 0);
    var titulo = secoes[etapa].querySelector('h2');
    if (titulo && opcoes.focar !== false) titulo.focus();
  }

  window.addEventListener('popstate', function (e) {
    var destino = (e.state && e.state.etapa) || 'horario';
    if (etapaAtual === 'pronto') { novoAgendamento(); return; }
    if (destino === 'dados' && !escolha) destino = 'horario';
    mostrar(destino);
  });

  function erroDeCarga(texto) {
    el.carregando.textContent = '';
    var p = document.createElement('span');
    p.textContent = texto + ' ';
    el.carregando.appendChild(p);
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'botao botao--secundario';
    b.textContent = 'Tentar de novo';
    b.addEventListener('click', iniciar);
    el.carregando.appendChild(b);
    el.carregando.hidden = false;
  }

  function buscarDia(dia) {
    return db.rpc('horarios_livres', { p_slug: slug, p_dia: dia }).then(function (r) {
      if (r.error) throw r.error;
      horariosPorDia[dia] = (r.data || []).map(function (l) { return l.horario; });
    });
  }

  function iniciar() {
    avisar('');
    el.carregando.textContent = 'Carregando horários disponíveis…';
    el.carregando.hidden = false;
    el.grupoDias.hidden = el.grupoHoras.hidden = el.acaoContinuar.hidden = true;

    if (!slug) {
      el.nomeClinica.textContent = 'Link incompleto';
      el.carregando.textContent = 'Este link não indica o consultório. Leia de novo o QR Code da recepção.';
      return;
    }
    if (!window.supabase || !window.CONFIG) {
      erroDeCarga('Não foi possível carregar a página. Verifique sua internet.');
      return;
    }
    db = db || window.supabase.createClient(window.CONFIG.SUPABASE_URL, window.CONFIG.SUPABASE_KEY, {
      auth: { persistSession: false }
    });

    db.rpc('clinica_publica', { p_slug: slug })
      .then(function (r) {
        if (r.error) throw r.error;
        if (!r.data || !r.data.length) {
          el.nomeClinica.textContent = 'Consultório não encontrado';
          el.carregando.textContent = 'Confira o link ou leia de novo o QR Code da recepção.';
          return null;
        }
        clinica = r.data[0];
        el.nomeClinica.textContent = clinica.nome;
        document.title = 'Agendar consulta · ' + clinica.nome;
        return carregarDias();
      })
      .catch(function () {
        erroDeCarga('Não foi possível carregar os horários. Verifique sua internet.');
      });
  }

  function carregarDias() {
    var hoje = hojeNaClinica();
    var dias = [];
    for (var i = 0; i < DIAS_A_MOSTRAR; i++) dias.push(somarDias(hoje, i));
    horariosPorDia = {};
    return Promise.all(dias.map(buscarDia)).then(function () {
      el.carregando.hidden = true;
      desenharDias(dias);
    });
  }

  function desenharDias(dias) {
    el.dias.textContent = '';
    var primeiroLivre = null;

    dias.forEach(function (dia, i) {
      var qtd = (horariosPorDia[dia] || []).length;
      if (qtd && !primeiroLivre) primeiroLivre = dia;
      var data = dataDe(dia);

      var caixa = document.createElement('div');
      caixa.className = 'dia';

      var input = document.createElement('input');
      input.type = 'radio';
      input.name = 'dia';
      input.id = 'dia-' + i;
      input.value = dia;
      input.disabled = qtd === 0;
      input.addEventListener('change', function () { escolherDia(dia, true); });

      var label = document.createElement('label');
      label.htmlFor = input.id;
      label.appendChild(span('dia__semana', i === 0 ? 'Hoje' : semPonto(fmtSemana.format(data)), true));
      label.appendChild(span('dia__num', fmtDiaNum.format(data), true));
      label.appendChild(span('dia__mes', semPonto(fmtMes.format(data)), true));
      label.appendChild(span('vh', textoDiaLongo(dia) + (qtd ? ', ' + qtd + (qtd === 1 ? ' horário livre' : ' horários livres') : ', sem horários')));

      caixa.appendChild(input);
      caixa.appendChild(label);
      el.dias.appendChild(caixa);
    });

    if (!primeiroLivre) {
      el.grupoDias.hidden = false;
      avisar('Não há horários livres nos próximos ' + DIAS_A_MOSTRAR + ' dias. Fale com o consultório.', 'info');
      return;
    }

    el.grupoDias.hidden = false;
    el.grupoHoras.hidden = false;
    el.acaoContinuar.hidden = false;

    var dia = diaEscolhido && (horariosPorDia[diaEscolhido] || []).length ? diaEscolhido : primeiroLivre;
    var radio = el.dias.querySelector('input[value="' + dia + '"]');
    radio.checked = true;
    escolherDia(dia, false);
    radio.parentNode.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function span(classe, texto, escondidoDoLeitor) {
    var s = document.createElement('span');
    s.className = classe;
    s.textContent = texto;
    if (escondidoDoLeitor) s.setAttribute('aria-hidden', 'true');
    return s;
  }

  function escolherDia(dia, pelaPessoa) {
    diaEscolhido = dia;
    el.erroHora.textContent = '';
    el.legendaHoras.textContent = 'Horário · ' + textoDiaLongo(dia);
    el.horas.textContent = '';

    var periodos = [
      { nome: 'Manhã', de: 0, ate: 12 },
      { nome: 'Tarde', de: 12, ate: 18 },
      { nome: 'Noite', de: 18, ate: 24 }
    ];
    var lista = horariosPorDia[dia] || [];

    periodos.forEach(function (periodo) {
      var doPeriodo = lista.filter(function (h) { var n = horaNumero(h); return n >= periodo.de && n < periodo.ate; });
      if (!doPeriodo.length) return;

      var bloco = document.createElement('div');
      bloco.className = 'periodo';
      var titulo = document.createElement('h3');
      titulo.textContent = periodo.nome;
      bloco.appendChild(titulo);

      var ul = document.createElement('ul');
      ul.className = 'horas';
      ul.setAttribute('aria-label', periodo.nome);
      doPeriodo.forEach(function (horario, i) {
        var li = document.createElement('li');
        li.className = 'hora';
        var input = document.createElement('input');
        input.type = 'radio';
        input.name = 'hora';
        input.id = 'hora-' + periodo.nome + '-' + i;
        input.value = horario;
        if (escolha && escolha.horario === horario) input.checked = true;
        input.addEventListener('change', function () { el.erroHora.textContent = ''; atualizarResumo(); });
        var label = document.createElement('label');
        label.htmlFor = input.id;
        label.textContent = textoHora(horario);
        li.appendChild(input);
        li.appendChild(label);
        ul.appendChild(li);
      });
      bloco.appendChild(ul);
      el.horas.appendChild(bloco);
    });

    atualizarResumo();
    if (pelaPessoa) avisar(''); // limpa avisos antigos quando a pessoa troca de dia
  }

  function atualizarResumo() {
    var marcado = el.horas.querySelector('input[name="hora"]:checked');
    el.acaoResumo.textContent = '';
    if (!marcado) {
      el.btnContinuar.setAttribute('aria-disabled', 'true');
      el.acaoResumo.textContent = 'Selecione um horário acima';
      return;
    }
    el.btnContinuar.removeAttribute('aria-disabled');
    var forte = document.createElement('strong');
    forte.textContent = textoDiaLongo(diaEscolhido) + ' às ' + textoHora(marcado.value);
    el.acaoResumo.appendChild(forte);
  }

  el.btnContinuar.addEventListener('click', function () {
    var marcado = el.horas.querySelector('input[name="hora"]:checked');
    if (!marcado) {
      el.erroHora.textContent = 'Escolha um horário para continuar.';
      var primeiro = el.horas.querySelector('input[name="hora"]');
      if (primeiro) primeiro.focus();
      return;
    }
    escolha = { dia: diaEscolhido, horario: marcado.value };
    el.resumoDia.textContent = textoDiaLongo(escolha.dia);
    el.resumoHora.textContent = 'às ' + textoHora(escolha.horario);
    avisar('');
    mostrar('dados', { historico: 'empurrar' });
  });

  el.btnTrocar.addEventListener('click', function () { history.back(); });
  el.btnVoltarEtapa.addEventListener('click', function () { history.back(); });

  function soDigitos(t) {
    var d = (t || '').replace(/\D/g, '');
    if (d.length > 11 && d.indexOf('55') === 0) d = d.slice(2); // tira o +55 do Brasil
    if (d.length === 12 && d.charAt(0) === '0') d = d.slice(1); // tira o 0 da operadora
    return d;
  }
  function formatarTelefone(d) {
    if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
    if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return null;
  }

  var regras = {
    nome: function () {
      var v = el.nome.value.trim();
      if (!v) return 'Digite seu nome.';
      var palavras = v.split(/\s+/).filter(function (p) { return (p.match(/[A-Za-zÀ-ÿ]/g) || []).length >= 2; });
      if (palavras.length < 2) return 'Digite nome e sobrenome. Exemplo: Maria Silva.';
      return '';
    },
    telefone: function () {
      var d = soDigitos(el.telefone.value);
      if (!d) return 'Digite seu WhatsApp com DDD.';
      if (d.length !== 10 && d.length !== 11) return 'Confira o número: são 10 ou 11 dígitos com o DDD.';
      return '';
    },
    motivo: function () { return el.motivos.querySelector('input:checked') ? '' : 'Escolha pelo menos um motivo da consulta.'; },
    aceite: function () { return el.aceite.checked ? '' : 'Marque a autorização para continuar.'; }
  };
  var campos = {
    nome: { input: el.nome, erro: el.erroNome },
    telefone: { input: el.telefone, erro: el.erroTelefone },
    motivo: { input: el.motivos, erro: el.erroMotivo, foco: el.motivos.querySelector('input') },
    aceite: { input: el.aceite, erro: el.erroAceite }
  };

  function validar(nome) {
    var msg = regras[nome]();
    campos[nome].erro.textContent = msg;
    if (msg) campos[nome].input.setAttribute('aria-invalid', 'true');
    else campos[nome].input.removeAttribute('aria-invalid');
    return !msg;
  }

  Object.keys(campos).forEach(function (nome) {
    var evento = nome === 'aceite' || nome === 'motivo' ? 'change' : 'input';
    campos[nome].input.addEventListener(evento, function () {
      if (campos[nome].input.getAttribute('aria-invalid') === 'true') validar(nome);
    });
  });

  el.telefone.addEventListener('input', function (e) {
    if (e.inputType && e.inputType.indexOf('delete') === 0) return;
    var f = formatarTelefone(soDigitos(el.telefone.value));
    if (f && f !== el.telefone.value) el.telefone.value = f;
  });
  el.telefone.addEventListener('blur', function () {
    var f = formatarTelefone(soDigitos(el.telefone.value));
    if (f) el.telefone.value = f;
  });

  function ocupado(sim) {
    enviando = sim;
    if (sim) el.btnAgendar.setAttribute('aria-busy', 'true'); else el.btnAgendar.removeAttribute('aria-busy');
    el.btnAgendar.textContent = sim ? 'Agendando…' : 'Confirmar agendamento';
  }

  el.form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (enviando) return;

    var invalidos = ['nome', 'telefone', 'motivo', 'aceite'].filter(function (n) { return !validar(n); });
    if (invalidos.length) {
      var c = campos[invalidos[0]];
      (c.foco || c.input).focus();
      return;
    }

    ocupado(true);
    avisar('');
    var nome = el.nome.value.trim();

    db.rpc('agendar', {
      p_slug: slug,
      p_horario: escolha.horario,
      p_nome: nome,
      p_telefone: soDigitos(el.telefone.value),
      p_obs: [].map.call(el.form.querySelectorAll('input[name="motivo"]:checked'), function (c) { return c.value; }).join(', ') || null
    }).then(function (r) {
      ocupado(false);
      if (r.error) return tratarErro(r.error);

      el.prontoClinica.textContent = clinica.nome;
      el.prontoDia.textContent = textoDiaLongo(escolha.dia);
      el.prontoHora.textContent = textoHora(escolha.horario);
      el.prontoNome.textContent = nome;
      ultimo = { id: r.data, horario: escolha.horario };
      prepararCalendarios();
      mostrar('pronto', { historico: 'trocar' });
    }).catch(function () {
      ocupado(false);
      avisar('Sem conexão. Verifique sua internet e toque em "Confirmar agendamento" de novo.', 'erro');
    });
  });

  function tratarErro(erro) {
    var msg = (erro && erro.message) || '';
    if (erro.code === '23505' || /indispon/i.test(msg)) {
      escolha = null;
      mostrar('horario', { historico: 'trocar' });
      el.carregando.textContent = 'Atualizando horários…';
      el.carregando.hidden = false;
      el.grupoDias.hidden = el.grupoHoras.hidden = el.acaoContinuar.hidden = true;
      carregarDias().then(function () {
        avisar('Esse horário acabou de ser reservado por outra pessoa. Escolha outro, por favor.', 'erro');
      }).catch(function () { erroDeCarga('Não foi possível atualizar os horários.'); });
      return;
    }
    if (/inv[aá]lid/i.test(msg)) {
      avisar('Confira seu nome e seu WhatsApp e tente de novo.', 'erro');
      return;
    }
    avisar('Não conseguimos concluir o agendamento agora. Tente de novo em instantes.', 'erro');
  }

  function dataCal(ms) { return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
  var ehApple = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
  var dentroDeApp = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|Messenger|TikTok|musical_ly|Line\//i.test(navigator.userAgent);
  var ehAndroid = /Android/i.test(navigator.userAgent);

  function sairDoApp(url, pacote) {
    var semEsquema = url.replace(/^https:\/\//, '');
    return 'intent://' + semEsquema + '#Intent;scheme=https;' + (pacote ? 'package=' + pacote + ';' : '') +
      'S.browser_fallback_url=' + encodeURIComponent(url) + ';end';
  }

  function prepararCalendarios() {
    var inicio = new Date(ultimo.horario).getTime();
    var fim = inicio + (clinica.duracao_min || 30) * 60000;
    var titulo = 'Consulta · ' + clinica.nome;
    var detalhes = 'Chegue 10 minutos antes. Para cancelar ou remarcar, fale com o consultório.';

    el.calGoogle.href = 'https://calendar.google.com/calendar/render?action=TEMPLATE' +
      '&text=' + encodeURIComponent(titulo) +
      '&dates=' + dataCal(inicio) + '/' + dataCal(fim) +
      '&details=' + encodeURIComponent(detalhes) + '&ctz=America/Sao_Paulo';

    el.calOutlook.href = 'https://outlook.office.com/calendar/0/deeplink/compose?path=%2Fcalendar%2Faction%2Fcompose&rru=addevent' +
      '&subject=' + encodeURIComponent(titulo) +
      '&startdt=' + encodeURIComponent(new Date(inicio).toISOString()) +
      '&enddt=' + encodeURIComponent(new Date(fim).toISOString()) +
      '&body=' + encodeURIComponent(detalhes);

    el.calApple.href = '/api/convite?inicio=' + encodeURIComponent(new Date(inicio).toISOString()) +
      '&min=' + Math.round((fim - inicio) / 60000) + '&c=' + encodeURIComponent(clinica.nome);

    if (dentroDeApp && ehAndroid) {
      el.calGoogle.href = sairDoApp(el.calGoogle.href);
      el.calOutlook.href = sairDoApp(el.calOutlook.href);
    }

    [el.calGoogle, el.calOutlook].forEach(function (a) {
      if (dentroDeApp) { a.removeAttribute('target'); a.removeAttribute('rel'); }
      else { a.target = '_blank'; a.rel = 'noopener'; }
    });
    el.calDicaApp.hidden = !dentroDeApp;

    el.calApple.hidden = ehAndroid;
    el.calApple.textContent = ehApple ? 'Calendário do iPhone' : 'Outro calendário (arquivo)';

    if (ehApple) el.calendarios.insertBefore(el.calApple, el.calGoogle);
    else el.calendarios.insertBefore(el.calGoogle, el.calOutlook);
  }

  function novoAgendamento() {
    el.form.reset();
    Object.keys(campos).forEach(function (n) {
      campos[n].erro.textContent = '';
      campos[n].input.removeAttribute('aria-invalid');
    });
    escolha = null;
    ultimo = null;
    mostrar('horario', { historico: 'trocar' });
    iniciar();
  }
  el.btnNovo.addEventListener('click', novoAgendamento);

  history.replaceState({ etapa: 'horario' }, '');
  iniciar();
})();
