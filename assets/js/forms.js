/* Foco — motor de formulários (máscaras, validação, confirmação e envio) */
(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const dg = s => (s || '').replace(/\D+/g, '');
  // Versão de demonstração (GitHub Pages): sem backend, o envio é simulado.
  const DEMO = document.documentElement.dataset.demo === '1';

  /* ---------- validadores (mesmas regras do servidor) ---------- */
  const cpfOk = v => { v = dg(v); if (v.length !== 11 || /^(\d)\1{10}$/.test(v)) return false;
    for (let t = 9; t < 11; t++) { let s = 0; for (let i = 0; i < t; i++) s += +v[i] * (t + 1 - i); if (((10 * s) % 11) % 10 !== +v[t]) return false; } return true; };
  const cnpjOk = v => { v = dg(v); if (v.length !== 14 || /^(\d)\1{13}$/.test(v)) return false;
    const c = (b, w) => { let s = 0; w.forEach((x, i) => s += +b[i] * x); const r = s % 11; return r < 2 ? 0 : 11 - r; };
    const d1 = c(v.slice(0, 12), [5,4,3,2,9,8,7,6,5,4,3,2]); const d2 = c(v.slice(0, 12) + d1, [6,5,4,3,2,9,8,7,6,5,4,3,2]);
    return +v[12] === d1 && +v[13] === d2; };
  const phoneOk = v => { let d = dg(v); if (d.startsWith('55') && d.length >= 12) d = d.slice(2); return d.length === 10 || d.length === 11; };
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

  /* ---------- máscaras ---------- */
  const masks = {
    cpf: v => dg(v).slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2'),
    cnpj: v => dg(v).slice(0, 14).replace(/(\d{2})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1/$2').replace(/(\d{4})(\d{1,2})$/, '$1-$2'),
    phone: v => { v = dg(v).slice(0, 11); if (v.length <= 10) return v.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d{1,4})$/, '$1-$2'); return v.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d{1,4})$/, '$1-$2'); },
    age: v => dg(v).slice(0, 3),
    proto: v => v.toUpperCase().replace(/[^A-Z0-9\-\/\.]/g, '').slice(0, 40),
  };

  /* ---------- cidades (IBGE) com cache ---------- */
  let cities = null, citiesP = null;
  const loadCities = () => citiesP || (citiesP = fetch('https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome')
    .then(r => r.json()).then(j => { cities = j.map(m => ({ n: m.nome, uf: m.microrregiao?.mesorregiao?.UF?.sigla || m['regiao-imediata']?.['regiao-intermediaria']?.UF?.sigla || '' })); return cities; }).catch(() => (cities = [])));
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  document.querySelectorAll('form[data-form]').forEach(form => {
    const type = form.dataset.form;
    const alertBox = $('.form-alert', form);
    const stamp = $('[name=_t]', form); if (stamp) stamp.value = Date.now();
    let files = [];

    const personType = () => ($('input[name=person_type]:checked', form) || {}).value || 'PF';

    /* alterna PF/PJ */
    const applyType = () => {
      const t = personType();
      $$('[data-show]', form).forEach(g => {
        const on = g.dataset.show.split('|').includes(t);
        g.hidden = !on; $$('input,select,textarea', g).forEach(i => i.disabled = !on);
      });
      $$('[data-doc]', form).forEach(i => { i.value = ''; i.closest('.fld')?.classList.remove('err', 'ok'); });
    };
    $$('input[name=person_type]', form).forEach(r => r.addEventListener('change', applyType));
    applyType();

    /* máscaras + validação em tempo real */
    const maskOf = i => i.dataset.mask === 'doc' ? (personType() === 'PJ' ? 'cnpj' : 'cpf') : i.dataset.mask;
    $$('[data-mask]', form).forEach(i => i.addEventListener('input', () => { const m = masks[maskOf(i)]; if (m) { const p = i.selectionStart; i.value = m(i.value); } }));
    form.addEventListener('focusout', e => { if (e.target.matches('input,select,textarea') && e.target.value) check(e.target); });
    form.addEventListener('input', e => { const f = e.target.closest('.fld'); if (f?.classList.contains('err')) check(e.target); });

    /* contador */
    $$('textarea[maxlength]', form).forEach(t => { const c = t.closest('.fld').querySelector('.count'); if (!c) return;
      const up = () => c.textContent = `${t.value.length}/${t.maxLength}`; t.addEventListener('input', up); up(); });

    /* regras de cada campo */
    function rule(i) {
      const v = i.value.trim(), req = i.hasAttribute('data-req'), m = i.dataset.mask ? maskOf(i) : '';
      if (!v) return req ? (i.dataset.reqmsg || 'Campo obrigatório') : '';
      if (i.type === 'email' && !emailOk(v)) return 'E-mail inválido, utilize um formato como nome@exemplo.com';
      if (m === 'cpf' && !cpfOk(v)) return 'Digite um CPF válido';
      if (m === 'cnpj' && !cnpjOk(v)) return 'Digite um CNPJ válido';
      if (m === 'phone' && !phoneOk(v)) return 'Informe um telefone/WhatsApp válido com DDD';
      if (m === 'age' && (+v < 0 || +v > 120)) return 'Idade inválida';
      if (i.dataset.min && v.length < +i.dataset.min) return `Descreva com mais detalhes (mín. ${i.dataset.min} caracteres)`;
      if (i.dataset.city !== undefined && !/\s-\s[A-Z]{2}$/.test(v)) return 'Selecione uma cidade da lista';
      return '';
    }
    function setErr(i, msg) {
      const f = i.closest('.fld'); if (!f) return;
      f.classList.toggle('err', !!msg); f.classList.toggle('ok', !msg && !!i.value.trim() && i.tagName === 'INPUT');
      const p = $('.msg', f); if (p) p.textContent = msg || '';
      i.setAttribute('aria-invalid', msg ? 'true' : 'false');
    }
    function check(i) { const m = rule(i); setErr(i, m); return !m; }
    const fields = () => $$('input:not([type=hidden]):not([type=radio]):not([type=file]):not(.hp),select,textarea', form).filter(i => !i.disabled && !i.closest('[hidden]'));

    /* autocomplete de cidade */
    const city = $('[data-city]', form);
    if (city) {
      const box = document.createElement('div'); box.className = 'ac'; city.closest('.fld').appendChild(box);
      let hl = -1;
      const render = async () => {
        const q = norm(city.value.replace(/\s-\s[A-Z]{2}$/, '').trim());
        if (q.length < 2) { box.classList.remove('open'); return; }
        const list = (await loadCities()).filter(c => norm(c.n).startsWith(q)).slice(0, 8);
        box.innerHTML = list.length ? list.map(c => `<button type="button" data-v="${c.n} - ${c.uf}">${c.n} <span style="color:var(--muted)">- ${c.uf}</span></button>`).join('') : '<div class="none">Nenhuma cidade encontrada</div>';
        box.classList.add('open'); hl = -1;
      };
      city.addEventListener('input', render); city.addEventListener('focus', () => { loadCities(); });
      box.addEventListener('mousedown', e => { const b = e.target.closest('button'); if (b) { city.value = b.dataset.v; box.classList.remove('open'); check(city); } });
      city.addEventListener('keydown', e => { const bs = $$('button', box); if (!bs.length) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hl = (hl + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length; bs.forEach((b, k) => b.classList.toggle('hl', k === hl)); }
        if (e.key === 'Enter' && hl >= 0) { e.preventDefault(); city.value = bs[hl].dataset.v; box.classList.remove('open'); check(city); } });
      city.addEventListener('blur', () => setTimeout(() => box.classList.remove('open'), 150));
    }

    /* anexos */
    const drop = $('.drop', form);
    if (drop) {
      const inp = $('input[type=file]', form), list = $('.files', form);
      const draw = () => { list.innerHTML = files.map((f, k) => `<div class="f"><i data-lucide="paperclip" class="w-4 h-4"></i><span>${f.name.replace(/</g, '&lt;')}</span><small style="color:var(--muted)">${(f.size / 1048576).toFixed(1)} MB</small><button type="button" data-rm="${k}" aria-label="Remover">✕</button></div>`).join(''); window.lucide && lucide.createIcons(); };
      const add = fl => { for (const f of fl) {
        if (files.length >= 3) { flash('Envie no máximo 3 arquivos.'); break; }
        if (f.size > 5 * 1048576) { flash('Cada arquivo deve ter no máximo 5 MB.'); continue; }
        if (!/\.(pdf|jpe?g|png)$/i.test(f.name)) { flash('Formatos aceitos: PDF, JPG ou PNG.'); continue; }
        files.push(f); } draw(); };
      drop.addEventListener('click', () => inp.click());
      inp.addEventListener('change', () => { add(inp.files); inp.value = ''; });
      ['dragover', 'dragenter'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
      ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); if (ev === 'drop') add(e.dataTransfer.files); }));
      list.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { files.splice(+b.dataset.rm, 1); draw(); } });
    }

    function flash(msg) { alertBox.textContent = msg; alertBox.classList.add('show'); clearTimeout(flash.t); flash.t = setTimeout(() => alertBox.classList.remove('show'), 5000); }

    /* envio: valida → confirma → envia */
    const modal = $('#confirmModal');
    form.addEventListener('submit', e => {
      e.preventDefault();
      alertBox.classList.remove('show');
      let first = null;
      fields().forEach(i => { if (!check(i) && !first) first = i; });
      if (first) { alertBox.textContent = 'Por favor, verifique se preencheu todos os campos obrigatórios (*) corretamente antes de enviar.'; alertBox.classList.add('show'); first.focus(); first.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      const rows = [];
      if ($('input[name=person_type]', form)) rows.push(['Tipo', personType() === 'PJ' ? 'Empresarial (CNPJ)' : 'Pessoa Física (CPF)']);
      fields().forEach(i => rows.push([i.dataset.label || i.name, i.value.trim() || 'Não informado']));
      if (files.length) rows.push(['Anexos', files.map(f => f.name).join(', ')]);
      $('.review', modal).innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${String(v).replace(/</g, '&lt;')}</dd></div>`).join('');
      modal.classList.add('open'); document.body.style.overflow = 'hidden';
      modal._go = () => send(); $('[data-confirm]', modal).focus();
    });

    async function send() {
      const btn = $('[data-confirm]', modal); btn.disabled = true; const old = btn.innerHTML; btn.innerHTML = '<span class="spin"></span> Enviando…';
      try {
        let res;
        if (DEMO) {
          await new Promise(r => setTimeout(r, 900));
          res = { json: async () => ({ ok: true, protocol: 'DEMO-' + Math.random().toString(36).slice(2, 8).toUpperCase() }) };
        } else if (files.length) {
          const fd = new FormData(form);
          files.forEach(f => fd.append('files[]', f));
          fd.delete('files'); files.forEach(f => fd.append('files[]', f));
          res = await fetch(`/api/submit.php?type=${type}`, { method: 'POST', body: fd });
        } else {
          const data = {}; new FormData(form).forEach((v, k) => { data[k] = v; });
          res = await fetch(`/api/submit.php?type=${type}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        }
        const j = await res.json().catch(() => ({ ok: false, message: 'Resposta inválida do servidor.' }));
        closeModal();
        if (j.ok) {
          const s = $('.success'); $('[data-protocol]', s).textContent = j.protocol;
          if (DEMO && !$('.demo-note', s)) s.insertAdjacentHTML('beforeend', '<p class="demo-note" style="margin-top:18px;padding:12px 16px;border-radius:14px;background:#FFF6EA;border:1px solid #F6DDB9;color:#6b5446;font-size:.85rem;font-weight:600">Versão de demonstração: nenhum dado foi enviado ou armazenado.</p>');
          form.closest('.card-form').querySelector('.form-body').hidden = true;
          s.classList.add('show'); s.scrollIntoView({ block: 'center', behavior: 'smooth' });
          window.gtag && gtag('event', 'form_submit', { form: type });
        } else {
          if (j.errors) Object.entries(j.errors).forEach(([k, m]) => { const i = form.querySelector(`[name="${k}"]`); if (i) setErr(i, m); });
          flash(j.message || 'Ocorreu um erro ao enviar a solicitação.');
        }
      } catch (err) { closeModal(); flash('Falha na conexão ao enviar. Tente novamente mais tarde.'); }
      btn.disabled = false; btn.innerHTML = old; window.lucide && lucide.createIcons();
    }
  });

  /* modal */
  const modal = $('#confirmModal');
  function closeModal() { modal?.classList.remove('open'); document.body.style.overflow = ''; }
  if (modal) {
    $('[data-confirm]', modal).addEventListener('click', () => modal._go && modal._go());
    $$('[data-close]', modal).forEach(b => b.addEventListener('click', closeModal));
    modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
    addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
  }

  /* copiar protocolo */
  document.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (!b) return;
    navigator.clipboard?.writeText($('[data-protocol]').textContent); b.innerHTML = 'Copiado ✓'; setTimeout(() => b.innerHTML = 'Copiar', 1800); });
})();
