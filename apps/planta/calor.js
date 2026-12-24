(function () {
    const CFG = window.CALOR_CFG || { nome: '', mapa: {} };
  const PERIODOS = [[7, '7 dias'], [30, '30 dias'], [90, '90 dias']];
  let P = null, ligado = false, dias = 30, real = null, estadoReal = 'carregando', fake = null, OP0 = null;
  const fict = true;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = x => (x * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  const css = document.createElement('style');
  css.textContent = `
    .tools button.fict.on { background: #F5C518; color: #111827; border-color: #D4A800; }
    .calorLeg { position: absolute; left: 12px; top: 56px; z-index: 5; background: rgba(255,255,255,.96); border: 1px solid #E5E7EB; border-radius: 10px;
                padding: 8px 10px; font-size: 12px; width: 250px; max-width: calc(100% - 24px); box-shadow: 0 2px 8px rgba(0,0,0,.1); }
    .calorLeg[hidden] { display: none; }
    .calorLeg b.t { display: block; font-size: 11px; font-weight: 900; color: #111827; text-transform: uppercase; letter-spacing: .5px; }
    .calorLeg .gr { height: 10px; border-radius: 5px; margin: 6px 0 2px; background: linear-gradient(90deg, hsl(120 70% 42%), hsl(60 90% 50%), hsl(0 75% 48%)); }
    .calorLeg .ex { display: flex; justify-content: space-between; color: #4B5563; font-weight: 700; }
    .calorLeg .per { display: flex; gap: 4px; margin-top: 6px; }
    .calorLeg .per button { border: 1px solid #E5E7EB; background: #fff; color: #111827; font: inherit; font-size: 11px; font-weight: 800; padding: 3px 8px; border-radius: 6px; cursor: pointer; }
    .calorLeg .per button.on { background: #111827; color: #F5C518; border-color: #111827; }
    .calorLeg .msg { color: #4B5563; margin-top: 6px; line-height: 1.35; }
    .calorLeg .ff { display: inline-block; margin-top: 6px; background: #FEF3C7; color: #92400E; border: 1px dashed #D97706; border-radius: 6px; padding: 2px 6px; font-weight: 800; font-size: 11px; }
    .calorLeg .top { margin-top: 6px; border-top: 1px solid #F1F5F9; padding-top: 4px; }
    .calorLeg .top div { display: flex; justify-content: space-between; gap: 8px; padding: 1px 0; }
    .calorLeg .top span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .lbl .cv { display: none; margin-left: 5px; border-radius: 999px; padding: 0 6px; color: #fff; font-weight: 900; font-size: 11px; text-shadow: 0 1px 1px rgba(0,0,0,.35); }
    .calor-on .lbl .cv.tem { display: inline-block; }
    .calor-on .lbl.so-ponto .cv.tem { display: block; margin: 2px 0 0; }
    @media (max-width: 820px) { .calorLeg { top: auto; bottom: 12px; width: 220px; } }`;
  document.head.appendChild(css);

  function gerarFicticio() {
    let sem = 0; for (const c of CFG.nome) sem = (sem * 31 + c.charCodeAt(0)) | 0;
    const rnd = () => { sem = sem + 0x6D2B79F5 | 0; let t = Math.imul(sem ^ sem >>> 15, 1 | sem); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const pois = l => { let k = 0, p = 1; const L = Math.exp(-l); do { k++; p *= rnd(); } while (p > L); return k - 1; };
    const cods = CFG.codigos || ['D01', 'D33', 'D16', 'D20', 'D23'];
    const ids = Object.keys(CFG.mapa), nivel = {};
    ids.forEach((s, i) => { nivel[s] = (0.3 + rnd() * 1.4) * (i === Math.floor(rnd() * ids.length) ? 2.2 : 1); });   // um setor "quente"
    const out = [], hoje = new Date();
    for (let k = 0; k < 90; k++) {
      const d = new Date(hoje); d.setDate(hoje.getDate() - k);
      if (d.getDay() === 0) continue;
      ids.forEach(s => ['Dia', 'Noite'].forEach((t, ti) => {
        if (d.getDay() === 6 && ti) return;
        const p = Math.round((60 + rnd() * 110) * (d.getDay() === 6 ? .4 : 1));
        const r = pois(p * .022 * nivel[s] * (ti ? 1.2 : 1)), q = {};
        for (let i = 0; i < r; i++) { const c = cods[Math.floor(Math.pow(rnd(), 1.6) * cods.length)]; q[c] = (q[c] || 0) + 1; }
        out.push({ d: iso(d), s, t, n: Math.max(1, Math.round(p / 25)), p, r, rc: Math.round(r * (.2 + rnd() * .2)), q });
      }));
    }
    const NOMES = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elaine', 'Fábio', 'Gabriela', 'Hugo', 'Isabela', 'João', 'Karina', 'Lucas', 'Mariana', 'Paulo', 'Rafaela', 'Sérgio'];
    const SOBRE = ['Almeida', 'Barbosa', 'Cardoso', 'Dias', 'Ferraz', 'Gomes', 'Lima', 'Moreira', 'Nunes', 'Rocha', 'Teixeira'];
    const ops = [];
    ids.forEach(s => ['Dia', 'Noite'].forEach(t => {
      const x = rnd(), r = x < .55 ? 0 : x < .8 ? 1 : x < .92 ? 2 : 3, n30 = Math.round(15 + rnd() * 45);
      ops.push({ s, o: NOMES[Math.floor(rnd() * NOMES.length)] + ' ' + SOBRE[Math.floor(rnd() * SOBRE.length)], t, n7: r === 3 ? 0 : Math.round(n30 / 4), n30, n90: n30 * 3, r });
    }));
    return { ok: true, dias: out, ops };
  }
  const fonte = () => fict ? (fake || (fake = gerarFicticio())) : real;

  function pintar() {
    const so = P.setorObj, dados = fonte();
    const desde = new Date(); desde.setDate(desde.getDate() - dias + 1); const ds = iso(desde);
    const tot = {};
    (dados?.dias || []).forEach(g => {
      const id = CFG.mapa[g.s]; if (!id || !so[id] || String(g.d) < ds) return;
      const t = tot[id] || (tot[id] = { p: 0, r: 0, rc: 0 });
      t.p += +g.p || 0; t.r += +g.r || 0; t.rc += +g.rc || 0;
    });
    const vals = Object.entries(tot).filter(([, t]) => t.p > 0).map(([id, t]) => [id, t.rc / t.p, t]);
    const min = vals.length ? Math.min(...vals.map(v => v[1])) : 0, max = vals.length ? Math.max(...vals.map(v => v[1])) : 0;
    Object.entries(so).forEach(([id, o]) => {
      const m = o.padMat; if (!m.userData.cor0) m.userData.cor0 = m.color.clone();
      const v = vals.find(x => x[0] === id), cv = rotulo(o);
      if (v) {
        const k = max > min ? (v[1] - min) / (max - min) : .5, h = 120 * (1 - k);
        m.color.setHSL(h / 360, .75, .47); m.opacity = OP0 ? P.OP.base : m.opacity;
        cv.textContent = pct(v[1]); cv.style.background = `hsl(${h} 70% 40%)`; cv.classList.add('tem');
        cv.title = `Refugo ${pct(v[1])} · ${v[2].r} peças ruins em ${dias} dias`;
      } else { m.color.set(0xE5E7EB); cv.classList.remove('tem'); }
      m.opacity = P.OP.base;
    });
    const nomeS = id => so[id]?.s?.nome || id;
    const topo = vals.sort((a, b) => b[1] - a[1]).slice(0, 3);
    leg.innerHTML = `<b class="t">Mapa de calor · Inspeção · refugo</b>
      ${vals.length ? `<div class="gr"></div><div class="ex"><span>${pct(min)} menor</span><span>maior ${pct(max)}</span></div>
        <div class="top">${topo.map(([id, r]) => `<div><span>${esc(nomeS(id))}</span><b>${pct(r)}</b></div>`).join('')}</div>`
      : `<div class="msg">${!fict && estadoReal === 'carregando' ? 'Carregando a Inspeção…' : !fict && estadoReal === 'erro' ? 'Sem conexão com a Inspeção agora.'
          : `Ainda não há lançamentos da Inspeção ${esc(CFG.nome)} no período. Ligue os dados fictícios para ver o exemplo.`}</div>`}
      <div class="per">${PERIODOS.map(([d, t]) => `<button type="button" data-d="${d}" class="${d === dias ? 'on' : ''}">${t}</button>`).join('')}</div>
      ${fict ? '<span class="ff">DADOS FICTÍCIOS · não são reais</span>' : ''}`;
    P.pedir();
  }
  function rotulo(o) {
    let cv = o.el.querySelector('.cv');
    if (!cv) { cv = document.createElement('b'); cv.className = 'cv'; o.el.appendChild(cv); }
    return cv;
  }
  function desligar() {
    Object.values(P.setorObj).forEach(o => { const m = o.padMat; if (m.userData.cor0) m.color.copy(m.userData.cor0); });
    if (OP0) { Object.assign(P.OP, OP0); OP0 = null; }
    Object.values(P.setorObj).forEach(o => { o.padMat.opacity = o.el.classList.contains('sel') ? P.OP.sel : P.OP.base; });
    document.body.classList.remove('calor-on'); leg.hidden = true; P.pedir();
  }
  function ligar() {
    if (!OP0) { OP0 = { ...P.OP }; Object.assign(P.OP, { base: .78, hover: .88, sel: .95 }); }
    document.body.classList.add('calor-on'); leg.hidden = false; pintar();
  }

  let leg, bCalor, bFict;
  function montar() {
    const tools = document.querySelector('.tools'), view = document.getElementById('view');
    bCalor = document.createElement('button'); bCalor.type = 'button'; bCalor.textContent = 'Mapa de calor';
    bFict = document.createElement('button'); bFict.type = 'button'; bFict.className = 'fict';
    tools.append(bCalor);
    leg = document.createElement('div'); leg.className = 'calorLeg'; leg.hidden = true; view.appendChild(leg);
    bCalor.onclick = () => { ligado = bCalor.classList.toggle('on'); ligado ? ligar() : desligar(); };
    leg.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (b) { dias = +b.dataset.d; pintar(); } });
    ['pointerdown', 'pointerup', 'wheel', 'touchstart'].forEach(ev => leg.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
    if (fict && P.boFict) P.boFict(fonte());
    bCalor.click();
  }
  let tent = 0;
  (function espera() { if (window.__planta && document.querySelector('.tools')) { P = window.__planta; montar(); } else if (tent++ < 200) setTimeout(espera, 50); })();
})();
