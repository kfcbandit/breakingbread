/* ==========================================================================
   breakingBread — order builder
   Renders the menu into an accordion, keeps a cart, and hands the finished
   order to WhatsApp as pre-written text. No backend, nothing is charged here.
   ========================================================================== */

(function () {
  'use strict';

  const $  = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  const STORE_KEY = 'bb-order-v1';

  const el = {
    builder:   $('#builder'),
    cart:      $('#cart'),
    cartEmpty: $('#cartEmpty'),
    cartCount: $('#cartCount'),
    cartTotal: $('#cartTotal'),
    bar:       $('#bar'),
    barCount:  $('#barCount'),
    barTotal:  $('#barTotal'),
    barBtn:    $('#barBtn'),
    summary:   $('#summary'),
    form:      $('#orderForm'),
    name:      $('#custName'),
    phone:     $('#custPhone'),
    date:        $('#pickupDate'),
    dateNote:    $('#dateNote'),
    dateMsg:     $('#dateMsg'),
    dateTrigger: $('#dateTrigger'),
    dateValue:   $('#dateValue'),
    phoneMsg:    $('#phoneMsg'),
    cal:         $('#cal'),
    calMonth:    $('#calMonth'),
    calDows:     $('#calDows'),
    calGrid:     $('#calGrid'),
    calPrev:     $('#calPrev'),
    calNext:     $('#calNext'),
    calFoot:     $('#calFoot'),
    note:      $('#note'),
    sheet:     $('#sheet'),
    sheetRef:  $('#sheetRef'),
    copyBox:   $('#copyBox'),
    copyBtn:   $('#copyBtn'),
    waAgain:   $('#waAgain'),
    sheetClose:$('#sheetClose')
  };

  if (!el.builder) return;

  let cart = [];
  let lineId = 0;

  /* ======================================================================
     1. Build the accordion
     ====================================================================== */

  const escape = s => String(s).replace(/[&<>"]/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function baseRow(cat, base, i) {
    const note = base.note ? `<span class="note">${escape(base.note)}</span>` : '';
    return `
      <label class="opt">
        <input type="radio" name="base-${cat.id}" value="${base.id}" ${i === 0 ? 'checked' : ''}>
        <span>
          <span class="base-name">${escape(base.name)}${note}</span>
          <span class="price">${BB.money(base.price)}</span>
        </span>
      </label>`;
  }

  function addonChip(cat, addon) {
    const extra = addon.surcharge ? ` <b>+${BB.money(addon.surcharge)}</b>` : '';
    return `
      <label class="opt">
        <input type="checkbox" name="addon-${cat.id}" value="${addon.id}">
        <span>${escape(addon.name)}${extra}</span>
      </label>`;
  }

  function cardHTML(cat, i) {
    const from = BB.money(BB.fromPrice(cat));
    // Kept deliberately short — the collapsed list has to stay scannable on a phone.
    const pick = !cat.addons.length
      ? (cat.bases.length === 1 ? '' : `${cat.bases.length} flours`)
      : cat.addonMax === 1
        ? `pick 1 of ${cat.addons.length}`
        : `up to ${cat.addonMax} of ${cat.addons.length}`;
    const photos = (cat.photos || []).map(p =>
      `<img src="${p.src}" alt="${escape(p.alt)}" loading="lazy">`).join('');
    return `
      <section class="build" id="cat-${cat.id}" data-cat="${cat.id}">
        <button type="button" class="build__toggle" aria-expanded="false" aria-controls="panel-${cat.id}">
          <span class="build__thumb" data-initial="${escape(cat.name.charAt(0))}">
            <img src="${cat.image}" alt="" data-fallback loading="lazy">
          </span>
          <span class="build__label">
            <span class="build__name">${escape(cat.name)}</span>
            <span class="build__meta">${BB.hasPriceRange(cat) ? 'from ' : ''}<strong>${from}</strong>${pick && ` · ${pick}`}</span>
          </span>
          <span class="build__chev" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
          </span>
        </button>

        <div class="build__panel" id="panel-${cat.id}">
          <div>
            <div class="build__inner">
              <p class="build__intro">${escape(cat.tagline)} ${escape(cat.blurb)}</p>
              ${photos && `<div class="build__photos">${photos}</div>`}

              <div class="field-group">
                <span class="field-label">${cat.bases.length === 1 ? 'Your base' : 'Choose your base'}</span>
                <div class="opts opts--bases">
                  ${cat.bases.map((b, bi) => baseRow(cat, b, bi)).join('')}
                </div>
              </div>

              <div class="field-group" data-addon-group>
                <span class="field-label">
                  ${escape(cat.addonLabel || '')}
                  <span class="count" data-count>0 / ${cat.addonMax || 0}</span>
                </span>
                <p class="field-hint" data-addon-hint>${escape(cat.addonHint || '')}</p>
                <div class="opts">
                  ${cat.addons.map(a => addonChip(cat, a)).join('')}
                </div>
              </div>

              <p class="build__error" data-error role="alert"></p>

              <div class="build__foot">
                <div class="qty">
                  <button type="button" data-step="-1" aria-label="Decrease quantity">−</button>
                  <output data-qty aria-live="polite">1</output>
                  <button type="button" data-step="1" aria-label="Increase quantity">+</button>
                </div>
                <button type="button" class="btn build__add" data-add>
                  <span>Add to order</span>
                  <span class="amt" data-amt>${from}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>`;
  }

  el.builder.innerHTML = BB_MENU.map(cardHTML).join('');

  /* ======================================================================
     2. Per-card state
     ====================================================================== */

  const cards = $$('.build', el.builder).map(node => {
    const cat = BB.category(node.dataset.cat);
    const state = {
      node, cat,
      qty: 1,
      addonGroup: $('[data-addon-group]', node),
      countEl:    $('[data-count]', node),
      hintEl:     $('[data-addon-hint]', node),
      qtyEl:      $('[data-qty]', node),
      amtEl:      $('[data-amt]', node),
      errEl:      $('[data-error]', node),
      minusBtn:   $('[data-step="-1"]', node),
      addBtn:     $('[data-add]', node)
    };

    const selectedBase   = () => cat.bases.find(b => b.id === $(`input[name="base-${cat.id}"]:checked`, node).value);
    const checkedAddons  = () => $$(`input[name="addon-${cat.id}"]:checked`, node)
                                  .map(i => cat.addons.find(a => a.id === i.value));

    state.selectedBase  = selectedBase;
    state.checkedAddons = checkedAddons;

    function unitPrice() {
      const surcharge = checkedAddons().reduce((sum, a) => sum + (a.surcharge || 0), 0);
      return selectedBase().price + surcharge;
    }
    state.unitPrice = unitPrice;

    /* A base can take no add-ins at all, or only some of them, and can
       override the category's limits and hint. */
    const allowedIds = base =>
      base.addons === false ? [] : (base.addonOnly || cat.addons.map(a => a.id));
    const maxFor = base => base.addonMax != null ? base.addonMax : (cat.addonMax || 0);
    const minFor = base => base.addonMin != null ? base.addonMin : (cat.addonMin || 0);

    state.minFor = minFor;

    /* Reflect base/add-on rules back into the UI ------------------------- */
    function sync() {
      const base = selectedBase();
      const ids = allowedIds(base);
      const max = maxFor(base);
      const inputs = $$(`input[name="addon-${cat.id}"]`, node);

      // Hide add-ins this base doesn't offer rather than showing them greyed —
      // a disabled "Whole Wheat" under a Whole Wheat base just reads as broken.
      inputs.forEach(input => {
        const offered = ids.includes(input.value);
        input.closest('.opt').hidden = !offered;
        if (!offered) input.checked = false;
      });

      const picked = checkedAddons().length;   // recount, some may just have gone

      inputs.forEach(input => {
        input.disabled = !ids.includes(input.value) || (picked >= max && !input.checked);
      });

      state.addonGroup.style.display = ids.length ? '' : 'none';
      state.hintEl.textContent = base.addonHint || cat.addonHint || '';
      state.countEl.textContent = `${picked} / ${max}`;
      state.countEl.classList.toggle('is-full', picked >= max);

      // Quantity floor — the petite croissant has a 2-loaf minimum.
      const min = base.minQty || 1;
      if (state.qty < min) state.qty = min;
      state.qtyEl.textContent = state.qty;
      state.minusBtn.disabled = state.qty <= min;

      state.amtEl.textContent = BB.money(unitPrice() * state.qty);
      state.errEl.classList.remove('is-on');
    }
    state.sync = sync;

    node.addEventListener('change', e => {
      if (e.target.matches('input')) sync();
    });

    $$('[data-step]', node).forEach(btn => {
      btn.addEventListener('click', () => {
        const min = (selectedBase().minQty || 1);
        state.qty = Math.min(30, Math.max(min, state.qty + Number(btn.dataset.step)));
        sync();
      });
    });

    /* Accordion toggle --------------------------------------------------- */
    const toggle = $('.build__toggle', node);
    toggle.addEventListener('click', () => openCard(node, !node.classList.contains('is-open')));

    /* Add to order ------------------------------------------------------- */
    state.addBtn.addEventListener('click', () => {
      const base = selectedBase();
      const addons = base.addons === false ? [] : checkedAddons();
      const min = state.minFor(base);

      if (addons.length < min) {
        state.errEl.textContent = min === 1
          ? 'Please choose one option before adding this loaf.'
          : `Please choose at least ${min} options before adding this loaf.`;
        state.errEl.classList.add('is-on');
        return;
      }

      cart.push({
        id: ++lineId,
        catName: cat.name,
        baseName: base.name,
        addons: addons.map(a => ({ name: a.name, surcharge: a.surcharge || 0 })),
        unit: unitPrice(),
        qty: state.qty
      });

      renderCart();
      save();
      pulse();

      // Reset the card so the next loaf starts clean.
      $$(`input[name="addon-${cat.id}"]`, node).forEach(i => { i.checked = false; });
      state.qty = base.minQty || 1;
      sync();
      openCard(node, false);
    });

    sync();
    return state;
  });

  function openCard(node, open) {
    // One at a time keeps the page short on a phone.
    $$('.build', el.builder).forEach(other => {
      const isTarget = other === node;
      other.classList.toggle('is-open', isTarget && open);
      $('.build__toggle', other).setAttribute('aria-expanded', String(isTarget && open));
    });
  }

  /* ======================================================================
     3. Cart
     ====================================================================== */

  const lineTotal = item => item.unit * item.qty;
  const cartTotal = () => cart.reduce((sum, i) => sum + lineTotal(i), 0);
  const cartCount = () => cart.reduce((sum, i) => sum + i.qty, 0);

  function describe(item) {
    const bits = [item.baseName];
    if (item.addons.length) {
      bits.push(item.addons.map(a => a.name + (a.surcharge ? ` (+${BB.money(a.surcharge)})` : '')).join(', '));
    }
    return bits.filter(Boolean).join(' · ');
  }

  function renderCart() {
    el.cart.innerHTML = cart.map(item => `
      <li>
        <span class="cart__name">${item.qty}× ${escape(item.catName)}</span>
        <span class="cart__price">${BB.money(lineTotal(item))}</span>
        <button type="button" class="cart__del" data-del="${item.id}" aria-label="Remove ${escape(item.catName)}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
        <span class="cart__desc">${escape(describe(item))}</span>
      </li>`).join('');

    const count = cartCount();
    el.cartEmpty.style.display = cart.length ? 'none' : '';
    el.cartCount.textContent = count;
    el.cartTotal.textContent = BB.money(cartTotal());
    el.barCount.textContent = `${count} ${count === 1 ? 'loaf' : 'loaves'}`;
    el.barTotal.textContent = BB.money(cartTotal());
    el.bar.classList.toggle('is-up', cart.length > 0);
  }

  el.cart.addEventListener('click', e => {
    const btn = e.target.closest('[data-del]');
    if (!btn) return;
    cart = cart.filter(i => i.id !== Number(btn.dataset.del));
    renderCart();
    save();
  });

  function pulse() {
    el.cartCount.classList.remove('is-bumping');
    void el.cartCount.offsetWidth; // restart the animation
    el.cartCount.classList.add('is-bumping');
  }

  /* ======================================================================
     4. Pick-up date
     ====================================================================== */

  const DAY = 86400000;
  const fmtInput = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const fmtNice  = d => d.toLocaleDateString('en-SG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const parseInput = v => { const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d); };

  const today = new Date(); today.setHours(0, 0, 0, 0);

  const CLOSED = BB_CONFIG.closedDays || [];
  const BREAKS = (BB_CONFIG.blackouts || [])
    .map(b => ({ from: parseInput(b.from), to: parseInput(b.to) }))
    .filter(b => b.to >= today);                       // finished breaks drop out
  const inBreak = d => BREAKS.some(b => d >= b.from && d <= b.to);
  const unavailable = d => CLOSED.includes(d.getDay()) || inBreak(d);

  // "14 to 25 Dec", or "28 Dec to 3 Jan" across a month end.
  const fmtShort = d => d.toLocaleDateString('en-SG', { day: 'numeric', month: 'short' });
  const breakNotes = BREAKS.map(b => `Orders are not available from ${
    b.from.getMonth() === b.to.getMonth() ? b.from.getDate() : fmtShort(b.from)
  } to ${fmtShort(b.to)}.`);

  const earliest = new Date(today);
  earliest.setTime(earliest.getTime() + BB_CONFIG.leadTimeDays * DAY);
  while (unavailable(earliest)) {
    earliest.setDate(earliest.getDate() + 1);
  }

  // Bookable window. Without a cap the month arrows run forever.
  const latest = new Date(earliest);
  latest.setMonth(latest.getMonth() + 6);

  el.dateNote.textContent = `Earliest pick-up is ${fmtNice(earliest)} — we need ${BB_CONFIG.leadTimeDays} days' notice.`;
  breakNotes.forEach(text => {
    const p = document.createElement('span');
    p.className = 'field__note field__note--alert';
    p.textContent = text;
    el.dateNote.after(p);
  });
  const MONTHS = ['January','February','March','April','May','June',
                  'July','August','September','October','November','December'];
  // Monday-first: weekends sit together, which is when most pick-ups happen.
  const DOWS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const mondayIndex = d => (d.getDay() + 6) % 7;

  let viewY, viewM;                 // month on screen
  let picked = null;                // chosen Date, or null

  const sameDay = (a, b) => a && b && a.getFullYear() === b.getFullYear()
                         && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  function dayState(d) {
    if (d < earliest) return 'early';
    if (d > latest) return 'late';
    if (unavailable(d)) return 'closed';
    return 'open';
  }

  el.calDows.innerHTML = DOWS.map(d => `<span>${d}</span>`).join('');

  function renderCal() {
    const first = new Date(viewY, viewM, 1);
    const pad = mondayIndex(first);
    const daysInMonth = new Date(viewY, viewM + 1, 0).getDate();

    el.calMonth.textContent = `${MONTHS[viewM]} ${viewY}`;

    // Disable an arrow when every day beyond it is out of range.
    const lastOfPrev = new Date(viewY, viewM, 0);
    const firstOfNext = new Date(viewY, viewM + 1, 1);
    el.calPrev.disabled = lastOfPrev < earliest;
    el.calNext.disabled = firstOfNext > latest;

    let html = '';
    for (let i = 0; i < pad; i++) html += '<span class="cal__day cal__day--pad"></span>';

    for (let n = 1; n <= daysInMonth; n++) {
      const d = new Date(viewY, viewM, n);
      const state = dayState(d);
      const cls = ['cal__day'];
      if (state === 'closed') cls.push('cal__day--closed');
      if (sameDay(d, today)) cls.push('cal__day--today');
      if (sameDay(d, picked)) cls.push('cal__day--sel');

      html += `<button type="button" class="${cls.join(' ')}" data-date="${fmtInput(d)}"`
            + `${state === 'open' ? '' : ' disabled'}`
            + ` aria-label="${fmtNice(d)}${state === 'closed' ? ', unavailable' : ''}"`
            + `${sameDay(d, picked) ? ' aria-current="date"' : ''}>${n}</button>`;
    }

    el.calGrid.innerHTML = html;
  }

  function openCal(open) {
    el.cal.hidden = !open;
    el.dateTrigger.setAttribute('aria-expanded', String(open));
    if (open) {
      const base = picked || earliest;
      viewY = base.getFullYear();
      viewM = base.getMonth();
      renderCal();
      el.calFoot.textContent = [
        ...breakNotes,
        CLOSED.length || BREAKS.length
          ? 'Struck-through days are unavailable for pick-up.'
          : `We need ${BB_CONFIG.leadTimeDays} days' notice.`
      ].join(' ');
    }
  }

  function setDate(d) {
    picked = d;
    el.date.value = d ? fmtInput(d) : '';
    el.dateValue.textContent = d ? fmtNice(d) : 'Choose a date';
    el.dateValue.classList.toggle('is-empty', !d);
    $('#f-date').classList.remove('is-error');
  }

  el.dateTrigger.addEventListener('click', () => openCal(el.cal.hidden));

  el.calPrev.addEventListener('click', () => {
    if (--viewM < 0) { viewM = 11; viewY--; }
    renderCal();
  });
  el.calNext.addEventListener('click', () => {
    if (++viewM > 11) { viewM = 0; viewY++; }
    renderCal();
  });

  el.calGrid.addEventListener('click', e => {
    const btn = e.target.closest('.cal__day');
    if (!btn || btn.disabled || !btn.dataset.date) return;
    setDate(parseInput(btn.dataset.date));
    openCal(false);
    el.dateTrigger.focus({ preventScroll: true });
  });

  // Close on outside tap or Escape, so it never traps you.
  document.addEventListener('click', e => {
    if (el.cal.hidden) return;
    if (!e.target.closest('#f-date')) openCal(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !el.cal.hidden) {
      openCal(false);
      el.dateTrigger.focus({ preventScroll: true });
    }
  });

  /* ======================================================================
     4b. Phone — Singapore only, 8 digits behind a fixed +65
     ====================================================================== */

  const SG_PREFIXES = ['6', '8', '9'];
  const phoneDigits = () => el.phone.value.replace(/\D/g, '').slice(0, 8);

  function phoneProblem() {
    const d = phoneDigits();
    if (!d) return 'Please enter your contact number.';
    if (d.length < 8) return `Singapore numbers are 8 digits — that's ${d.length}.`;
    if (!SG_PREFIXES.includes(d[0])) return 'A Singapore number starts with 6, 8 or 9.';
    return null;
  }

  /** "91234567" -> "+65 9123 4567" for the message and the spreadsheet. */
  const phoneFull = () => {
    const d = phoneDigits();
    return `+65 ${d.slice(0, 4)} ${d.slice(4)}`.trim();
  };

  // Typing/pasting: keep digits only, drop a pasted 65/+65, group as 9123 4567.
  el.phone.addEventListener('input', () => {
    let d = el.phone.value.replace(/\D/g, '');
    if (d.length > 8 && d.startsWith('65')) d = d.slice(2);
    d = d.slice(0, 8);
    el.phone.value = d.length > 4 ? `${d.slice(0, 4)} ${d.slice(4)}` : d;
  });

  /* ======================================================================
     5. Validation + send
     ====================================================================== */

  const formMsg = document.createElement('p');
  formMsg.className = 'field__msg';
  formMsg.style.cssText = 'display:none; margin-bottom:.5rem; text-align:center';
  el.form.insertBefore(formMsg, $('#sendBtn'));

  const setField = (id, bad) => $(id).classList.toggle('is-error', bad);

  function validate() {
    let ok = true;

    if (!cart.length) {
      formMsg.textContent = 'Add at least one loaf before sending.';
      formMsg.style.display = 'block';
      el.builder.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return false;
    }
    formMsg.style.display = 'none';

    const nameBad = el.name.value.trim().length < 2;
    setField('#f-name', nameBad);
    ok = ok && !nameBad;

    const phoneErr = phoneProblem();
    if (phoneErr) el.phoneMsg.textContent = phoneErr;
    setField('#f-phone', !!phoneErr);
    ok = ok && !phoneErr;

    let dateBad = !el.date.value;
    if (!dateBad) {
      const picked = parseInput(el.date.value);
      if (picked < earliest) {
        dateBad = true;
        el.dateMsg.textContent = `We need ${BB_CONFIG.leadTimeDays} days' notice — please pick ${fmtNice(earliest)} or later.`;
      } else if (unavailable(picked)) {
        dateBad = true;
        el.dateMsg.textContent = inBreak(picked)
          ? 'Orders are not available on that date — please choose another.'
          : "We're closed for pick-ups that day — please choose another.";
      }
    } else {
      el.dateMsg.textContent = 'Please choose a pick-up date.';
    }
    setField('#f-date', dateBad);
    ok = ok && !dateBad;

    if (!ok) {
      const firstBad = $('.field.is-error');
      if (firstBad) {
        firstBad.scrollIntoView({ behavior: 'smooth', block: 'center' });
        // The date field's input is hidden, so focus its trigger button instead.
        const focusable = $('input:not([type="hidden"]), textarea, button', firstBad);
        if (focusable) focusable.focus({ preventScroll: true });
      }
    }
    return ok;
  }

  ['input', 'change'].forEach(evt => {
    el.form.addEventListener(evt, e => {
      const field = e.target.closest('.field');
      if (field) field.classList.remove('is-error');
    });
  });

  /* A short, human-quotable reference. The same string goes into the WhatsApp
     message and the spreadsheet row, so a chat can always be matched to a row. */
  function makeOrderId() {
    const d = new Date();
    const stamp = String(d.getFullYear() % 100).padStart(2, '0')
                + String(d.getMonth() + 1).padStart(2, '0')
                + String(d.getDate()).padStart(2, '0');
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `BB-${stamp}-${rand}`;
  }

  function buildMessage(orderId) {
    const lines = [
      '*NEW ORDER — breakingBread*',
      `Ref: ${orderId}`,
      '',
      `*Name:* ${el.name.value.trim()}`,
      `*Contact:* ${phoneFull()}`,
      `*Pick-up:* ${fmtNice(parseInput(el.date.value))}`,
      '',
      '*Order*'
    ];

    cart.forEach(item => {
      lines.push(`${item.qty}× ${item.catName} — ${BB.money(lineTotal(item))}`);
      lines.push(`   ${describe(item)}`);
    });

    lines.push('', `*Total: ${BB.money(cartTotal())}*`);

    const note = el.note.value.trim();
    if (note) lines.push('', `*Note:* ${note}`);

    lines.push('', 'Sent from the breakingBread website');
    return lines.join('\n');
  }

  /* Log to the Google Sheet before handing off to WhatsApp.
     Deliberately fire-and-forget: if the customer never presses send in
     WhatsApp, the order is already recorded, and if the sheet is unreachable
     the WhatsApp message is still the backup. Neither can block the other. */
  function logToSheet(orderId) {
    const endpoint = (BB_CONFIG.sheetUrl || '').trim();
    if (!endpoint) return;

    const payload = {
      orderId,
      placedAt: new Date().toISOString(),
      name: el.name.value.trim(),
      phone: phoneFull(),
      pickupDate: el.date.value,                              // 2026-08-10
      pickupLabel: fmtNice(parseInput(el.date.value)),        // Mon, 10 Aug 2026
      note: el.note.value.trim(),
      loaves: cartCount(),
      total: cartTotal(),
      summary: cart.map(i => `${i.qty}× ${i.catName} (${describe(i)})`).join('  |  '),
      items: cart.map(i => ({
        category: i.catName,
        base: i.baseName,
        fillings: i.addons.map(a => a.name + (a.surcharge ? ` (+${BB.money(a.surcharge)})` : '')).join(', '),
        qty: i.qty,
        unit: i.unit,
        lineTotal: lineTotal(i)
      }))
    };

    const body = JSON.stringify(payload);

    // text/plain keeps this a "simple request" — Apps Script web apps cannot
    // answer a CORS preflight, so anything else would be blocked.
    try {
      const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
      const beaconed = navigator.sendBeacon && navigator.sendBeacon(endpoint, blob);
      if (!beaconed) {
        fetch(endpoint, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body,
          keepalive: true
        }).catch(() => {});
      }
    } catch { /* nothing we can do from here; WhatsApp carries the order */ }
  }

  el.form.addEventListener('submit', e => {
    e.preventDefault();
    if (!validate()) return;

    const orderId = makeOrderId();
    logToSheet(orderId);

    const text = buildMessage(orderId);
    const url = `https://wa.me/${BB_CONFIG.whatsapp}?text=${encodeURIComponent(text)}`;

    window.open(url, '_blank', 'noopener');

    el.sheetRef.textContent = orderId;
    el.copyBox.textContent = text;
    el.waAgain.href = url;
    showSheet(true);
  });

  /* Sticky bar (phones). Away from the order it scrolls you there to review;
     once the order is on screen it sends, exactly like the form's own button —
     otherwise a tap while already looking at the order did nothing at all. */
  const barLabel = $('span', el.barBtn);
  const atSummary = () => el.summary.getBoundingClientRect().top < window.innerHeight * 0.6;

  const syncBar = () => {
    barLabel.textContent = atSummary() ? 'Send on WhatsApp' : 'Review & send';
  };
  window.addEventListener('scroll', syncBar, { passive: true });
  window.addEventListener('resize', syncBar);
  // Opening or closing a loaf moves the order without any scrolling.
  if ('ResizeObserver' in window) new ResizeObserver(syncBar).observe(el.builder);
  syncBar();

  el.barBtn.addEventListener('click', () => {
    if (!atSummary()) {
      el.summary.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (el.form.requestSubmit) el.form.requestSubmit();
    else el.form.dispatchEvent(new Event('submit', { cancelable: true }));
  });

  /* ======================================================================
     6. Confirmation sheet
     ====================================================================== */

  function showSheet(on) {
    if (on) {
      el.sheet.hidden = false;
      requestAnimationFrame(() => el.sheet.classList.add('is-on'));
      el.sheetClose.focus({ preventScroll: true });
      document.body.style.overflow = 'hidden';
    } else {
      el.sheet.classList.remove('is-on');
      document.body.style.overflow = '';
      setTimeout(() => { el.sheet.hidden = true; }, 400);
    }
  }

  /* Once the order is away, start the next visit clean — but only after the
     sheet is dismissed, so "Open WhatsApp again" still works until then. */
  function closeSheet() {
    showSheet(false);
    cart = [];
    lineId = 0;
    el.note.value = '';
    renderCart();
    save();
  }

  el.sheetClose.addEventListener('click', closeSheet);
  el.sheet.addEventListener('click', e => { if (e.target === el.sheet) closeSheet(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !el.sheet.hidden) closeSheet();
  });

  el.copyBtn.addEventListener('click', async () => {
    const label = $('span', el.copyBtn);
    try {
      await navigator.clipboard.writeText(el.copyBox.textContent);
      label.textContent = 'Copied ✓';
    } catch {
      // Clipboard API needs HTTPS — fall back to selecting the text.
      const range = document.createRange();
      range.selectNodeContents(el.copyBox);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      label.textContent = 'Selected — press ⌘/Ctrl+C';
    }
    setTimeout(() => { label.textContent = 'Copy order text'; }, 2600);
  });

  /* ======================================================================
     7. Persistence + deep links
     ====================================================================== */

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        cart,
        name: el.name.value,
        phone: el.phone.value
      }));
    } catch { /* private browsing — carry on without it */ }
  }

  // A saved order can outlive a menu change. Drop any loaf, base or filling
  // that's no longer sold, so it can't be sent through as a valid order.
  function onMenu(item) {
    const cat = BB_MENU.find(c => c.name === item.catName);
    return !!cat
      && cat.bases.some(b => b.name === item.baseName)
      && (item.addons || []).every(a => cat.addons.some(x => x.name === a.name));
  }

  function restore() {
    let data;
    try { data = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch { return; }
    if (!data) return;

    if (Array.isArray(data.cart)) {
      cart = data.cart.filter(i => i && typeof i.unit === 'number' && typeof i.qty === 'number' && onMenu(i));
      lineId = cart.reduce((max, i) => Math.max(max, i.id || 0), 0);
    }
    if (data.name) el.name.value = data.name;
    if (data.phone) {
      // Re-normalise: an older save may hold a "+65 …" or unspaced form.
      el.phone.value = data.phone;
      el.phone.dispatchEvent(new Event('input'));
    }
  }

  [el.name, el.phone].forEach(input => input.addEventListener('change', save));

  restore();
  renderCart();

  // Re-run the shared image + reveal passes over the injected cards.
  if (window.BBSite) {
    window.BBSite.wireImages(el.builder);
    window.BBSite.observeReveals(el.builder);
  }

  // Landing from a menu card on the home page: open that loaf straight away.
  const hash = location.hash.replace('#', '');
  if (hash.startsWith('cat-')) {
    const target = document.getElementById(hash);
    if (target) {
      openCard(target, true);
      setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    }
  }
})();
