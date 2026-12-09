/* ==========================================================================
   breakingBread — shared site behaviour
   Header, mobile nav, scroll reveal, marquee, image fallbacks, menu render.
   ========================================================================== */

(function () {
  'use strict';

  const $  = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* --- Header: swap to the light, blurred palette once past the hero ------ */

  const header = $('#header');
  if (header && !header.classList.contains('header--solid')) {
    const onScroll = () => header.classList.toggle('is-stuck', window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* --- Mobile nav -------------------------------------------------------- */

  const burger = $('#burger');
  const nav = $('#nav');

  if (burger && nav) {
    let lockedY = 0;

    const setNav = open => {
      if (open === document.body.classList.contains('nav-open')) return;

      if (open) {
        // Pin the page where it is. CSS alone can't hold this on iOS.
        lockedY = window.scrollY;
        document.body.style.top = -lockedY + 'px';
        document.body.classList.add('nav-open');
      } else {
        document.body.classList.remove('nav-open');
        document.body.style.top = '';

        // Jump straight back — html has scroll-behavior: smooth, which would
        // otherwise animate the restore and look like the page lurching.
        const root = document.documentElement;
        const prev = root.style.scrollBehavior;
        root.style.scrollBehavior = 'auto';
        window.scrollTo(0, lockedY);
        root.style.scrollBehavior = prev;
      }

      burger.setAttribute('aria-expanded', String(open));
    };

    burger.addEventListener('click', () =>
      setNav(!document.body.classList.contains('nav-open'))
    );

    // Any tap inside the overlay closes it — a link, or the empty space
    // around one. Never leave someone stuck with no way out but a refresh.
    nav.addEventListener('click', () => setNav(false));

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') setNav(false);
    });
  }

  /* --- Scroll reveal ----------------------------------------------------- */

  function observeReveals(root = document) {
    const items = $$('.reveal:not(.is-in)', root);
    if (!items.length) return;

    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach(el => el.classList.add('is-in'));
      return;
    }

    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        obs.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });

    items.forEach(el => io.observe(el));
  }

  /* --- Image fallbacks ---------------------------------------------------
     Placeholder art is drawn in CSS on the wrapper. A photo only reveals
     itself once it has actually loaded, so a missing file degrades quietly. */

  function wireImages(root = document) {
    $$('img[data-fallback]', root).forEach(img => {
      const done = () => {
        img.classList.add('is-loaded');
        const holder = img.closest('.card__media, .build__thumb');
        if (holder) holder.classList.add('has-img');
      };
      const fail = () => { img.style.display = 'none'; };

      if (img.complete) {
        img.naturalWidth > 0 ? done() : fail();
      } else {
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', fail, { once: true });
      }
    });
  }

  /* --- Marquee: duplicate the group so the loop is seamless -------------- */

  const marquee = $('#marquee');
  if (marquee) {
    const group = marquee.firstElementChild;
    if (group) marquee.appendChild(group.cloneNode(true));
  }

  /* --- Menu cards (home page) -------------------------------------------- */

  const grid = $('#menuGrid');
  if (grid && typeof BB_MENU !== 'undefined') {
    grid.innerHTML = BB_MENU.map((cat, i) => {
      // A loaf with no add-ins lists its flours instead.
      const choices = cat.addons.length ? cat.addons : cat.bases;
      const shown = choices.slice(0, 4);
      const extra = choices.length - shown.length;

      const tags = shown
        .map(a => `<span class="tag">${a.name}</span>`)
        .join('') + (extra > 0 ? `<span class="tag tag--more">+${extra} more</span>` : '');

      return `
        <a class="card reveal${cat.featured ? ' card--featured' : ''}"
           href="order.html#cat-${cat.id}" style="--d:${i * 70}ms">
          ${cat.featured ? '<span class="card__flag">Signature</span>' : ''}
          <div class="card__media" data-initial="${cat.name.charAt(0)}">
            <img src="${cat.image}" alt="${/sourdough$/i.test(cat.name) ? cat.name : cat.name + ' sourdough'}" data-fallback loading="lazy">
          </div>
          <div class="card__body">
            <div class="card__head">
              <h3 class="card__title">${cat.name}</h3>
              <div class="card__price">${BB.hasPriceRange(cat) ? '<small>from</small>' : ''}${BB.money(BB.fromPrice(cat))}</div>
            </div>
            <p class="card__text">${cat.tagline}</p>
            <div class="tags">${tags}</div>
            <span class="card__go">
              Build this loaf
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6"/>
              </svg>
            </span>
          </div>
        </a>`;
    }).join('');

    /* The signature loaf is last. If it would sit in a part-empty final row,
       stretch it across the gap and lay it out sideways, whatever the column
       count — adding or removing a loaf never leaves a hole. */
    const fitFeatured = () => {
      const last = grid.lastElementChild;
      if (!last || !last.classList.contains('card--featured')) return;
      const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      const span = cols - ((grid.children.length - 1) % cols);
      last.style.gridColumn = span > 1 ? `span ${span}` : '';
      last.classList.toggle('card--wide', span > 1);
    };
    fitFeatured();
    window.addEventListener('resize', fitFeatured);
  }

  /* --- Config-driven bits: contact links, IG handle, lead time, year ------ */

  if (typeof BB_CONFIG !== 'undefined') {
    const waLink = `https://wa.me/${BB_CONFIG.whatsapp}`;
    const igLink = `https://instagram.com/${BB_CONFIG.instagram}`;

    $$('[data-ig]').forEach(el => { el.textContent = BB_CONFIG.instagram; });
    $$('[data-ig-link]').forEach(el => { el.href = igLink; });
    $$('[data-wa-link]').forEach(el => { el.href = waLink; });

    const lead = $('#leadDays');
    if (lead) lead.textContent = BB_CONFIG.leadTimeDays;

    const contact = $('#footerContact');
    if (contact) {
      const rows = [
        `<li><a href="${igLink}" target="_blank" rel="noopener">Instagram @${BB_CONFIG.instagram}</a></li>`,
        `<li><a href="${waLink}" target="_blank" rel="noopener">WhatsApp us</a></li>`
      ];
      if (BB_CONFIG.email) {
        rows.push(`<li><a href="mailto:${BB_CONFIG.email}">${BB_CONFIG.email}</a></li>`);
      }
      contact.innerHTML = rows.join('');
    }
  }

  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();

  /* --- Kick off ---------------------------------------------------------- */

  wireImages();
  observeReveals();

  // order.js injects cards after this file runs; let it re-run these passes.
  window.BBSite = { observeReveals, wireImages };
})();
