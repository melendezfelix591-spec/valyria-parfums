/* Valyria Parfums · tienda */
(function () {
  'use strict';

  // ===== Configuración =====
  // Número de WhatsApp con código de país, sin "+" ni espacios. Ej: '584121234567'
  // Si se deja vacío, WhatsApp abrirá el mensaje para que el cliente elija el contacto.
  // Se cambia desde el panel (/admin → Ajustes)
  const WHATSAPP_NUMBER = (window.STORE_SETTINGS && window.STORE_SETTINGS.whatsapp) || '584244217186';
  const STORE = 'Valyria Parfums';
  // Versión de archivos: cambiarla en cada publicación obliga al iPhone a bajar fotos nuevas
  const ASSET_V = '20261108k';
  const asset = u => `${u}?v=${ASSET_V}`;

  const PRODUCTS = window.PRODUCTS || [];
  const byId = Object.fromEntries(PRODUCTS.map(p => [p.id, p]));
  // Perfumes disponibles con su foto recortada (sin fondo, con caja): son los que salen en la portada y en el test
  const CUT_POOL = PRODUCTS.filter(p => p.status === 'disponible' && p.cut);
  const GENDER = { H: 'Caballero', M: 'Dama', U: 'Unisex' };
  const KIND = { set: 'Set', body: 'Body mist / spray', perfume: 'Perfume' };
  const STATUS_RANK = { 'disponible': 0, 'por-llegar': 1, 'agotado': 2 };

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const money = n => '$' + n;
  const title = p => `${p.brand} ${p.name}${p.size ? ' ' + p.size : ''}`;

  const waUrl = text => {
    const t = encodeURIComponent(text);
    return WHATSAPP_NUMBER ? `https://wa.me/${WHATSAPP_NUMBER}?text=${t}` : `https://wa.me/?text=${t}`;
  };

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } }
  };

  // ===== Visitas (se ven en el panel: /admin → Visitas) =====
  // No se guarda nada personal: un código al azar para este navegador y otro para esta visita.
  const track = (() => {
    const rid = () => (Math.random().toString(36).slice(2, 10) + Date.now().toString(36)).replace(/[^a-z0-9]/g, '');
    const GAP = 30 * 60 * 1000; // después de 30 min sin actividad cuenta como otra visita
    let vid = store.get('vp_vid', '');
    if (!/^[a-z0-9]{8,32}$/.test(vid)) { vid = rid(); store.set('vp_vid', vid); }
    let ses = store.get('vp_ses', null);
    let ref = '', utm = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { /* sin referencia */ }
    try { utm = new URLSearchParams(location.search).get('utm_source') || ''; } catch (e) { /* sin parámetros */ }
    const hm = location.hash.match(/^#p=(.+)$/);
    const land = hm ? decodeURIComponent(hm[1]) : '';
    function post(data) {
      const body = JSON.stringify(data);
      try { if (navigator.sendBeacon && navigator.sendBeacon('/api/visita', body)) return; } catch (e) { /* se intenta con fetch */ }
      try { fetch('/api/visita', { method: 'POST', body, keepalive: true }).catch(() => {}); } catch (e) { /* sin conexión */ }
    }
    return function track(t, data) {
      const now = Date.now();
      const expired = !ses || !ses.id || now - ses.t > GAP;
      if (expired) ses = { id: rid(), t: now };
      else if (t === 'start') t = 'ping'; // recargó la página: sigue siendo la misma visita
      ses.t = now; store.set('vp_ses', ses);
      post(Object.assign({ t, vid, sid: ses.id, ref, utm, land }, data || {}));
    };
  })();

  // ===== Estado =====
  const state = { q: '', gender: 'all', brand: '', status: '', sort: 'featured', pay: store.get('valyria_pay', 'div') };
  let cart = store.get('valyria_cart', []).filter(l => byId[l.id] && byId[l.id].status === 'disponible');

  // ===== Plantillas =====
  function priceHTML(p) {
    const main = state.pay === 'bcv'
      ? `${money(p.bcv)}<small>Bs</small>`
      : `${money(p.div)}<small>Divisas</small>`;
    const sub = state.pay === 'bcv'
      ? `Divisas: ${money(p.div)}`
      : `En Bs: ${money(p.bcv)}`;
    return `<div class="prices"><span class="price__main">${main}</span><span class="price__sub">${sub}</span></div>`;
  }

  function badgeHTML(p) {
    if (p.status === 'agotado') return '<span class="badge badge--sold">Agotado</span>';
    if (p.status === 'por-llegar') return '<span class="badge badge--soon">Por llegar</span>';
    return '';
  }

  const ICON_BAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>';

  function buttonHTML(p) {
    if (p.status === 'disponible') return `<button class="card__btn" data-add="${p.id}" aria-label="Agregar ${esc(title(p))} al carrito">${ICON_BAG}Agregar</button>`;
    if (p.status === 'por-llegar') return `<a class="card__btn card__btn--soon" href="${esc(waUrl(msgReserve(p)))}" target="_blank" rel="noopener">Apartar</a>`;
    return `<a class="card__btn card__btn--sold" href="${esc(waUrl(msgNotify(p)))}" target="_blank" rel="noopener">Avísame</a>`;
  }

  function cardHTML(p, i = 0) {
    const meta = [p.size, p.kind !== 'perfume' ? KIND[p.kind] : null].filter(Boolean).join(' · ');
    return `<article class="card${p.status === 'agotado' ? ' is-sold' : ''}" style="animation-delay:${Math.min(i, 12) * 30}ms">
      <button class="card__media" data-open="${p.id}" aria-label="Ver ${esc(title(p))}">
        ${badgeHTML(p)}<span class="tag">${GENDER[p.gender]}</span>
        <img src="${asset(p.img)}" alt="${esc(title(p))}" loading="lazy" decoding="async" width="900" height="703">
      </button>
      <div class="card__body">
        <span class="card__brand">${esc(p.brand)}</span>
        <button class="card__name" data-open="${p.id}">${esc(p.name)}</button>
        <span class="card__meta">${esc(meta || GENDER[p.gender])}</span>
        <div class="card__foot">${priceHTML(p)}${buttonHTML(p)}</div>
      </div>
    </article>`;
  }

  // ===== Mensajes de WhatsApp =====
  function msgReserve(p) {
    return `Hola ${STORE}, quiero apartar *${title(p)}* que está por llegar.\nPrecio: REF ${money(p.div)} en divisas / REF ${money(p.bcv)} en Bs.`;
  }
  function msgNotify(p) {
    return `Hola ${STORE}, me interesa *${title(p)}* (aparece agotado). ¿Me avisan cuando vuelva a estar disponible?`;
  }
  function msgBuyOne(p, qty) {
    return `Hola ${STORE}, quiero comprar:\n• ${qty} x *${title(p)}*\nPrecio: REF ${money(p.div)} en divisas / REF ${money(p.bcv)} en Bs (c/u).`;
  }

  // ===== Catálogo =====
  const grid = $('#grid');

  function matches(p) {
    const g = state.gender;
    if (g === 'H' || g === 'M' || g === 'U') { if (p.gender !== g) return false; }
    else if (g === 'arabe') { if (!p.arabe) return false; }
    else if (g === 'extras') { if (p.kind === 'perfume') return false; }
    if (state.brand && p.brand !== state.brand) return false;
    if (state.status && p.status !== state.status) return false;
    if (state.q) {
      const hay = norm(`${p.full} ${p.brand} ${GENDER[p.gender]} ${p.arabe ? 'arabe arabes' : ''} ${KIND[p.kind]}`);
      if (!norm(state.q).split(/\s+/).filter(Boolean).every(w => hay.includes(w))) return false;
    }
    return true;
  }

  function sorted(list) {
    const price = p => state.pay === 'bcv' ? p.bcv : p.div;
    const byStatus = (a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status];
    const cmp = {
      'featured': (a, b) => byStatus(a, b) || a.order - b.order,
      'price-asc': (a, b) => byStatus(a, b) || price(a) - price(b) || a.order - b.order,
      'price-desc': (a, b) => byStatus(a, b) || price(b) - price(a) || a.order - b.order,
      'az': (a, b) => a.full.localeCompare(b.full, 'es')
    }[state.sort];
    return list.slice().sort(cmp);
  }

  function renderGrid() {
    const list = sorted(PRODUCTS.filter(matches));
    grid.innerHTML = list.map(cardHTML).join('');
    $('#empty').hidden = list.length > 0;
  }

  function renderSoon() {
    const soon = PRODUCTS.filter(p => p.status === 'por-llegar');
    $('#soonRail').innerHTML = soon.map(cardHTML).join('');
  }

  function renderAllPrices() {
    renderGrid(); renderSoon();
    if (quiz.step >= QUESTIONS.length) renderQuiz(false); // el resultado del test también cambia de precio
  }

  function setGender(g) {
    state.gender = g;
    $$('.chip[data-gender]').forEach(c => c.classList.toggle('is-active', c.dataset.gender === g));
  }

  function resetFilters() {
    state.q = ''; state.brand = ''; state.status = ''; state.sort = 'featured';
    $('#q').value = ''; $('#brand').value = ''; $('#sort').value = 'featured';
    setGender('all');
  }

  // ===== Portada =====
  function renderHome() {
    const brands = [...new Set(PRODUCTS.map(p => p.brand))].sort((a, b) => a.localeCompare(b, 'es'));
    $('#brand').insertAdjacentHTML('beforeend', brands.map(b => `<option>${esc(b)}</option>`).join(''));
    const loop = brands.map(b => `<span>${esc(b)}</span>`).join('');
    $('#brandsTrack').innerHTML = loop + loop.replace(/<span>/g, '<span aria-hidden="true">');

    // Portada: los perfumes disponibles, recortados con su caja, van apareciendo al azar, uno cada 4 segundos
    if (CUT_POOL.length) { heroShow(CUT_POOL); return renderCats(); }

    // Si no hay ninguno disponible con recorte: frascos fijos sin fondo (assets/img/hero). El orden = de atrás hacia adelante.
    const heroItems = [
      { id: 'lattafa-angham-100ml', img: 'hero-angham.webp', pos: 'back-left', w: 476, h: 900 },
      { id: 'valentino-born-in-roma-uomo-edt-100ml', img: 'hero-valentino.webp', pos: 'back-right', w: 523, h: 900 },
      { id: 'afnan-9pm-elixir-100ml', img: 'hero-9pm-elixir.webp', pos: 'center', w: 379, h: 900 },
      { id: 'ariana-grande-cloud-edp-100ml', img: 'hero-cloud.webp', pos: 'front-right', w: 859, h: 900 }
    ].filter(h => byId[h.id]);
    $('#heroArt').innerHTML = '<div class="hero__ring" aria-hidden="true"></div><div class="hero__floor" aria-hidden="true"></div>' +
      heroItems.map(h => `<button class="hero__item hero__item--${h.pos}" style="aspect-ratio:${h.w}/${h.h}" data-open="${h.id}" aria-label="Ver ${esc(title(byId[h.id]))}">
        <img src="${asset('assets/img/hero/' + h.img)}" alt="${esc(title(byId[h.id]))}" width="${h.w}" height="${h.h}">
      </button>`).join('');
    renderCats();
  }

  function renderCats() {
    const cats = [
      { key: 'H', label: 'Para él', img: 'afnan-9pm-elixir-100ml' },
      { key: 'M', label: 'Para ella', img: 'ariana-grande-cloud-edp-100ml' },
      { key: 'U', label: 'Unisex', img: 'lattafa-khamrah-100ml' },
      { key: 'arabe', label: 'Árabes', img: 'lattafa-angham-100ml' },
      { key: 'extras', label: 'Sets & body', img: 'lattafa-nebras-set-4-piezas' }
    ];
    const count = key => PRODUCTS.filter(p => key === 'arabe' ? p.arabe : key === 'extras' ? p.kind !== 'perfume' : p.gender === key).length;
    $('#cats').innerHTML = cats.map(c => {
      const p = byId[c.img] || PRODUCTS[0];
      return `<a class="cat" href="#catalogo" data-filter-link="${c.key}">
        <span class="cat__img"><img src="${asset(p.img)}" alt="" loading="lazy" width="900" height="703"></span>
        <span class="cat__label"><strong>${c.label}</strong><span>${count(c.key)} productos</span></span>
      </a>`;
    }).join('');
  }


  // ===== Fotos que cambian solas (portada y test) =====
  // Un perfume al azar cada 4 segundos, sin repetir hasta pasar por todos. Al tocarlo se abre el perfume.
  // Las 2 fotos siguientes se bajan de antemano, así el cambio es puntual. Si con internet lento la siguiente
  // todavía no llegó, se muestra apenas llegue y desde ahí corren otros 4 segundos (nunca cambia antes de tiempo).
  // En el teléfono se puede deslizar. Solo se detiene con la pestaña oculta o con un perfume abierto.
  // Devuelve stop() para detenerlo.
  function slideshow(stage, imgs, pool, srcOf) {
    const SLIDE_MS = 4000;
    const shuffle = list => { const a = list.slice(); for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
    // Fila de perfumes: vueltas mezcladas una tras otra (sin repetir el mismo en el cambio de vuelta)
    const seq = shuffle(pool);
    const ensure = n => {
      while (seq.length <= n) {
        const more = shuffle(pool);
        if (more.length > 1 && more[0] === seq[seq.length - 1]) more.push(more.shift());
        seq.push(...more);
      }
    };
    const cache = new Map();
    const preload = p => {
      const src = srcOf(p);
      if (!cache.has(src)) { const im = new Image(); im.decoding = 'async'; im.src = src; cache.set(src, im); }
      return cache.get(src);
    };
    const ready = im => im.complete && im.naturalWidth > 0;
    let i = 0, front = 1, token = 0, timer = 0, wait = 0, stopped = false, started = false;
    const auto = pool.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches;

    function put(p) {
      const t = ++token, next = imgs[1 - front];
      const swap = () => {
        if (t !== token || stopped) return;
        next.onload = next.onerror = null;
        imgs[front].classList.remove('is-on'); imgs[front].alt = '';
        next.classList.add('is-on'); next.alt = title(p);
        front = 1 - front;
        stage.dataset.open = p.id;
        stage.setAttribute('aria-label', 'Ver ' + title(p));
        if (!started) { started = true; schedule(); } // el reloj arranca cuando se ve el primero
      };
      next.onload = swap;
      next.onerror = () => { if (t === token && !started) { started = true; schedule(); } };
      next.src = srcOf(p);
      if (ready(next)) swap();
      ensure(i + 2);
      preload(seq[i + 1]); preload(seq[i + 2]); // deja bajadas las 2 siguientes
    }
    function show(n) {
      i = Math.max(0, n);
      ensure(i);
      put(seq[i]);
    }
    function advance() {
      ensure(i + 1);
      const im = preload(seq[i + 1]), w = ++wait;
      if (ready(im)) { show(i + 1); return schedule(); }
      // todavía bajando: cambia apenas llegue y desde ahí cuentan otros 4 s; si falla, se salta ese perfume
      im.addEventListener('load', () => { if (w === wait && !stopped) { show(i + 1); schedule(); } }, { once: true });
      im.addEventListener('error', () => { if (w === wait && !stopped) { seq.splice(i + 1, 1); schedule(); } }, { once: true });
    }
    function schedule() {
      clearTimeout(timer);
      if (!auto || stopped) return;
      timer = setTimeout(() => {
        if (stopped) return;
        if (document.hidden || !modal.hidden) return schedule(); // pestaña oculta o perfume abierto: se espera
        advance();
      }, SLIDE_MS);
    }
    let x0 = null;
    stage.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', e => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40 && pool.length > 1) { wait++; show(i + (dx < 0 ? 1 : -1)); schedule(); }
    }, { passive: true });
    show(0);
    return { stop() { stopped = true; clearTimeout(timer); token++; wait++; } };
  }

  // Portada: perfume del momento, recortado con su caja sobre el fondo oscuro (sin nombre ni precio)
  function heroShow(pool) {
    const art = $('#heroArt');
    art.innerHTML = `<div class="hero__ring" aria-hidden="true"></div><div class="hero__floor" aria-hidden="true"></div>
      <button class="hero__stage" type="button">
        <img class="hero__cut" alt="" width="700" height="700" fetchpriority="high"><img class="hero__cut" alt="" width="700" height="700">
      </button>`;
    slideshow($('.hero__stage', art), $$('.hero__cut', art), pool, p => asset(p.cut));
  }

  // ===== Modal de producto =====
  const modal = $('#modal');
  let current = null, mqty = 1, lastFocus = null;

  function openModal(id) {
    const p = byId[id]; if (!p) return;
    current = p; mqty = 1; lastFocus = document.activeElement;
    track('product', { p: id });
    $('#mImg').src = asset(p.img); $('#mImg').alt = title(p);
    $('.modal__media').classList.toggle('is-sold', p.status === 'agotado');
    const b = $('#mBadge');
    b.hidden = p.status === 'disponible';
    b.className = 'badge ' + (p.status === 'agotado' ? 'badge--sold' : 'badge--soon');
    b.textContent = p.status === 'agotado' ? 'Agotado' : 'Por llegar';
    $('#mBrand').textContent = p.brand;
    $('#mTitle').textContent = p.name;
    $('#mMeta').textContent = [GENDER[p.gender], p.size, KIND[p.kind], p.arabe ? 'Perfumería árabe' : 'Diseñador'].filter(Boolean).join(' · ');
    $('#mPrices').innerHTML = `<span class="price__main">${money(p.div)}<small>Divisas</small></span>
      <span class="price__sub">Zelle, Binance o efectivo en divisas</span>
      <span class="price__alt">${money(p.bcv)}<small>En Bs</small></span>
      <span class="price__sub">En bolívares a la tasa BCV del día</span>`;
    $('#mQty').textContent = '1';
    const note = $('#mNote'), wa = $('#mWa');
    $('#mQtyRow').hidden = p.status !== 'disponible';
    if (p.status === 'disponible') {
      note.textContent = 'Disponible para entrega. Agrégalo al carrito o pídelo directo por WhatsApp.';
      wa.textContent = 'Comprar ahora por WhatsApp';
      wa.href = waUrl(msgBuyOne(p, 1));
    } else if (p.status === 'por-llegar') {
      note.textContent = 'Este perfume viene en camino. Escríbenos para apartarlo y te avisamos apenas llegue.';
      wa.textContent = 'Apartar por WhatsApp';
      wa.href = waUrl(msgReserve(p));
    } else {
      note.textContent = 'Por ahora está agotado. Déjanos tu mensaje y te avisamos cuando vuelva.';
      wa.textContent = 'Avísame cuando llegue';
      wa.href = waUrl(msgNotify(p));
    }
    modal.hidden = false; document.body.classList.add('lock');
    $('.modal__close').focus();
  }
  function closeModal() {
    modal.hidden = true; current = null;
    if (drawer.hidden) document.body.classList.remove('lock');
    if (lastFocus) lastFocus.focus();
  }

  // ===== Carrito =====
  const drawer = $('#drawer');
  const saveCart = () => store.set('valyria_cart', cart);
  const cartQty = () => cart.reduce((n, l) => n + l.qty, 0);
  const totals = () => cart.reduce((t, l) => { const p = byId[l.id]; t.div += p.div * l.qty; t.bcv += p.bcv * l.qty; return t; }, { div: 0, bcv: 0 });

  function addToCart(id, qty = 1) {
    const p = byId[id]; if (!p || p.status !== 'disponible') return;
    const l = cart.find(x => x.id === id);
    if (l) l.qty = Math.min(l.qty + qty, 20); else cart.push({ id, qty });
    saveCart(); renderCart();
    track('cart', { p: id, n: qty });
    const c = $('#cartCount'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
    toast(`<b>${esc(p.brand)} ${esc(p.name)}</b> se agregó al carrito`);
  }

  function renderCart() {
    const n = cartQty();
    const c = $('#cartCount'); c.textContent = n; c.hidden = n === 0;
    const items = $('#cartItems');
    $('#cartFoot').hidden = cart.length === 0;
    if (!cart.length) {
      items.innerHTML = `<div class="drawer__empty"><p>Tu carrito está vacío.</p><a class="btn btn--outline" href="#catalogo" data-close-drawer data-filter-link="all">Ver catálogo</a></div>`;
      return;
    }
    items.innerHTML = cart.map(l => {
      const p = byId[l.id];
      return `<div class="line">
        <img src="${asset(p.img)}" alt="" width="76" height="60">
        <div>
          <div class="line__brand">${esc(p.brand)}</div>
          <div class="line__name">${esc(p.name)}${p.size ? ' <small>' + esc(p.size) + '</small>' : ''}</div>
          <div class="line__price">${money(p.div)} divisas · ${money(p.bcv)} en Bs</div>
        </div>
        <div class="line__side">
          <div class="qty"><button data-cq="${p.id}" data-d="-1" aria-label="Menos">−</button><span>${l.qty}</span><button data-cq="${p.id}" data-d="1" aria-label="Más">+</button></div>
          <button class="line__rm" data-rm="${p.id}">Quitar</button>
        </div>
      </div>`;
    }).join('');
    const t = totals();
    $$('[data-tot]').forEach(el => { el.textContent = 'REF ' + money(t[el.dataset.tot]); });
    updateCheckout();
  }

  function openDrawer() { drawer.hidden = false; document.body.classList.add('lock'); $('.drawer__head .icon-btn').focus(); }
  function closeDrawer() { drawer.hidden = true; if (modal.hidden) document.body.classList.remove('lock'); }

  // Métodos de pago: Bs usa el precio BCV; el resto, el precio en divisas
  const METHODS = {
    zelle: { label: 'Zelle', mode: 'div' },
    binance: { label: 'Binance', mode: 'div' },
    efectivo: { label: 'efectivo en divisas', mode: 'div' },
    bs: { label: 'Bs (tasa BCV)', mode: 'bcv' }
  };
  function checkoutUrl() {
    const key = ($('input[name="pay"]:checked') || {}).value || 'zelle';
    const method = METHODS[key] || METHODS.zelle;
    const mode = method.mode;
    const t = totals();
    const lines = cart.map(l => {
      const p = byId[l.id];
      return `• ${l.qty} x *${title(p)}* — REF ${money(p[mode])} c/u`;
    });
    const name = $('#cName').value.trim(), city = $('#cCity').value.trim();
    const msg = [
      `Hola ${STORE}, quiero hacer este pedido:`, '', ...lines, '',
      `*Total: REF ${money(t[mode])}*`,
      `Método de pago: ${method.label}`,
      name ? `Nombre: ${name}` : '',
      city ? `Entrega: ${city}` : ''
    ].filter((s, i, a) => s !== '' || (a[i - 1] !== '' && i > 0)).join('\n').trim();
    return waUrl(msg);
  }
  function updateCheckout() { const a = $('#checkout'); if (a) a.href = cart.length ? checkoutUrl() : '#'; }

  // ===== Toast =====
  let toastTimer;
  function toast(html) {
    const t = $('#toast'); t.innerHTML = html; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
  }

  // ===== Eventos =====
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-open],[data-add],[data-filter-link],[data-close-modal],[data-close-drawer],[data-close-mobile],[data-cq],[data-rm],[data-rail]');
    if (!t) return;
    if (t.dataset.open) { e.preventDefault(); openModal(t.dataset.open); return; }
    if (t.dataset.add) { addToCart(t.dataset.add); return; }
    if (t.dataset.cq) {
      const l = cart.find(x => x.id === t.dataset.cq);
      if (l) { l.qty += +t.dataset.d; if (l.qty < 1) cart = cart.filter(x => x !== l); else l.qty = Math.min(l.qty, 20); }
      saveCart(); renderCart(); return;
    }
    if (t.dataset.rm) { cart = cart.filter(x => x.id !== t.dataset.rm); saveCart(); renderCart(); return; }
    if (t.dataset.rail) {
      const r = document.getElementById(t.dataset.rail);
      r.scrollBy({ left: +t.dataset.dir * r.clientWidth * 0.9, behavior: 'smooth' });
      return;
    }
    if (t.hasAttribute('data-filter-link')) {
      const f = t.dataset.filterLink;
      resetFilters();
      if (f && f !== 'all') setGender(f);
      renderGrid();
    }
    if (t.hasAttribute('data-close-modal')) closeModal();
    if (t.hasAttribute('data-close-drawer')) closeDrawer();
    if (t.hasAttribute('data-close-mobile')) closeMobile();
  });

  $$('.chip[data-gender]').forEach(c => c.addEventListener('click', () => { setGender(c.dataset.gender); renderGrid(); }));
  let qTimer;
  $('#q').addEventListener('input', e => { clearTimeout(qTimer); qTimer = setTimeout(() => { state.q = e.target.value.trim(); renderGrid(); }, 120); });
  $('#brand').addEventListener('change', e => { state.brand = e.target.value; renderGrid(); });
  $('#sort').addEventListener('change', e => { state.sort = e.target.value; renderGrid(); });
  $('#resetFilters').addEventListener('click', () => { resetFilters(); renderGrid(); });

  function setPay(v) {
    state.pay = v; store.set('valyria_pay', v);
    $$('.paytoggle button').forEach(b => b.classList.toggle('is-active', b.dataset.pay === v));
    const checked = ($('input[name="pay"]:checked') || {}).value;
    const want = v === 'bcv' ? 'bs' : (checked && checked !== 'bs' ? checked : 'zelle');
    const r = $(`input[name="pay"][value="${want}"]`); if (r) r.checked = true;
    updateCheckout();
  }
  $$('.paytoggle button').forEach(b => b.addEventListener('click', () => { setPay(b.dataset.pay); renderAllPrices(); }));

  $$('[data-mqty]').forEach(b => b.addEventListener('click', () => {
    mqty = Math.max(1, Math.min(20, mqty + +b.dataset.mqty));
    $('#mQty').textContent = mqty;
    if (current) $('#mWa').href = waUrl(msgBuyOne(current, mqty));
  }));
  $('#mAdd').addEventListener('click', () => { if (current) { addToCart(current.id, mqty); closeModal(); } });

  $('#cartBtn').addEventListener('click', openDrawer);
  $('#cName').addEventListener('input', updateCheckout);
  $('#cCity').addEventListener('input', updateCheckout);
  $$('input[name="pay"]').forEach(r => r.addEventListener('change', updateCheckout));
  $('#searchBtn').addEventListener('click', () => {
    $('#catalogo').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => $('#q').focus({ preventScroll: true }), 450);
  });

  const mobile = $('#mobileNav');
  function closeMobile() { mobile.hidden = true; $('#menuBtn').setAttribute('aria-expanded', 'false'); document.body.classList.remove('lock'); }
  $('#menuBtn').addEventListener('click', () => { mobile.hidden = false; $('#menuBtn').setAttribute('aria-expanded', 'true'); document.body.classList.add('lock'); });
  mobile.addEventListener('click', e => { if (e.target === mobile) closeMobile(); });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!modal.hidden) closeModal(); else if (!drawer.hidden) closeDrawer(); else if (!mobile.hidden) closeMobile();
  });

  const header = $('#header');
  const waFloat = $('.wa-float');
  const onScroll = () => {
    header.classList.toggle('is-stuck', scrollY > 10);
    waFloat.classList.toggle('is-visible', scrollY > 320); // en teléfono aparece al bajar
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Anuncios rotativos
  const ann = $$('#announce span'); let ai = 0;
  if (ann.length) { ann[0].classList.add('is-on'); setInterval(() => { ann[ai].classList.remove('is-on'); ai = (ai + 1) % ann.length; ann[ai].classList.add('is-on'); }, 4000); }

  // Enlaces generales de WhatsApp
  const hello = waUrl(`Hola ${STORE}, quiero información sobre sus perfumes.`);
  $$('[data-wa-link]').forEach(a => { a.href = hello; a.target = '_blank'; a.rel = 'noopener'; });
  $('#waHeader').href = hello;

  // Redes sociales: se configuran en el panel (/admin → Ajustes); si están vacías no se muestran
  const cfg = window.STORE_SETTINGS || {};
  const social = {
    instagram: cfg.instagram ? `https://www.instagram.com/${cfg.instagram}/` : '',
    tiktok: cfg.tiktok ? `https://www.tiktok.com/@${cfg.tiktok}` : ''
  };
  $$('[data-social]').forEach(a => {
    const url = social[a.dataset.social];
    if (url) { a.href = url; a.hidden = false; }
  });
  $$('[data-social-row]').forEach(r => { r.hidden = !(social.instagram || social.tiktok); });

  if (window.CATALOG_DATE) $$('[data-catalog-date]').forEach(el => { el.textContent = window.CATALOG_DATE; });
  $('#year').textContent = new Date().getFullYear();

  // ===== Test: Mi perfume ideal =====
  // Compara los gustos de la persona con el perfil de aroma de cada perfume (familias y notas, se cargan
  // en el panel) y recomienda los que más se parecen. El presupuesto se respeta.
  const PROFILES = window.PROFILES || {};
  const quizEl = $('#quiz');
  const FAMS = ['dulce', 'fresco', 'frutal', 'floral', 'amaderado', 'especiado'];
  const FAMILY = { dulce: 'Dulce', fresco: 'Fresco', frutal: 'Frutal', floral: 'Floral', amaderado: 'Amaderado', especiado: 'Especiado' };
  const FAM_OPTS = [
    { v: 'dulce', t: 'Dulce', s: 'Vainilla, caramelo, chocolate' },
    { v: 'fresco', t: 'Fresco', s: 'Cítricos, marino, limpio' },
    { v: 'frutal', t: 'Frutal', s: 'Frutas jugosas y tropicales' },
    { v: 'floral', t: 'Floral', s: 'Rosas, jazmín, flores blancas' },
    { v: 'amaderado', t: 'Amaderado', s: 'Maderas, cuero, elegante' },
    { v: 'especiado', t: 'Especiado', s: 'Canela, pimienta, estilo árabe' }
  ];
  // Perfumes conocidos y su perfil de aroma: si a la persona le gustó uno, sabemos mejor qué busca
  const REFS = {
    sauvage: { t: 'Sauvage', s: 'Dior', v: { fresco: 1, especiado: .6, amaderado: .45 } },
    aventus: { t: 'Aventus', s: 'Creed', v: { frutal: 1, amaderado: .8, fresco: .45 } },
    million: { t: '1 Million', s: 'Paco Rabanne', v: { dulce: 1, especiado: .8, frutal: .3 } },
    invictus: { t: 'Invictus', s: 'Paco Rabanne', v: { fresco: 1, amaderado: .45, frutal: .3 } },
    ultramale: { t: 'Ultra Male', s: 'Jean Paul Gaultier', v: { dulce: 1, frutal: .55, fresco: .35, especiado: .3 } },
    bleu: { t: 'Bleu de Chanel', s: 'Chanel', v: { fresco: 1, amaderado: .9, especiado: .35 } },
    eros: { t: 'Eros', s: 'Versace', v: { dulce: 1, fresco: .8, frutal: .3 } },
    acqua: { t: 'Acqua di Giò', s: 'Armani', v: { fresco: 1, floral: .25, amaderado: .25 } },
    goodgirl: { t: 'Good Girl', s: 'Carolina Herrera', v: { dulce: 1, floral: .8, especiado: .2 } },
    lavie: { t: 'La Vie est Belle', s: 'Lancôme', v: { dulce: 1, floral: .6, frutal: .4 } },
    cloud: { t: 'Cloud', s: 'Ariana Grande', v: { dulce: 1, frutal: .45, fresco: .2 } },
    opium: { t: 'Black Opium', s: 'YSL', v: { dulce: 1, floral: .5, especiado: .25 } },
    lightblue: { t: 'Light Blue', s: 'Dolce & Gabbana', v: { fresco: 1, frutal: .7, floral: .3 } },
    coco: { t: 'Coco Mademoiselle', s: 'Chanel', v: { floral: 1, fresco: .5, amaderado: .5 } },
    fantasy: { t: 'Fantasy', s: 'Britney Spears', v: { dulce: 1, frutal: .9 } },
    br540: { t: 'Baccarat Rouge 540', s: 'Maison Francis Kurkdjian', v: { amaderado: .85, dulce: .75, floral: .5, especiado: .3 } }
  };
  const REF_SETS = {
    H: ['sauvage', 'aventus', 'million', 'invictus', 'ultramale', 'bleu', 'eros', 'acqua'],
    M: ['goodgirl', 'lavie', 'cloud', 'opium', 'lightblue', 'coco', 'fantasy', 'br540'],
    any: ['sauvage', 'aventus', 'million', 'bleu', 'goodgirl', 'lavie', 'cloud', 'br540']
  };
  const QUESTIONS = [
    { key: 'gender', q: '¿Para quién es el perfume?', opts: [
      { v: 'H', t: 'Para él', s: 'Perfumes de caballero' },
      { v: 'M', t: 'Para ella', s: 'Perfumes de dama' },
      { v: 'any', t: 'Para todos', s: 'Caballero, dama o unisex' }] },
    { key: 'likes', q: '¿Qué aromas te gustan?', note: 'Elige uno o dos', multi: 2, opts: FAM_OPTS },
    { key: 'dislikes', q: '¿Hay algún aroma que NO te guste?', note: 'Elige hasta dos. Si te gustan todos, sigue.', multi: 2, optional: true, opts: FAM_OPTS },
    { key: 'ref', q: '¿Alguno de estos perfumes te ha gustado?', note: 'Si conoces alguno, nos ayuda a entender tu gusto',
      opts: a => (REF_SETS[a.gender] || REF_SETS.any).map(k => ({ v: k, t: REFS[k].t, s: REFS[k].s }))
        .concat({ v: 'none', t: 'Ninguno', s: 'No los conozco' }) },
    { key: 'when', q: '¿Cuándo lo vas a usar más?', opts: [
      { v: 'dia', t: 'De día', s: 'Trabajo, clases, día a día' },
      { v: 'noche', t: 'De noche', s: 'Salidas, citas, fiestas' },
      { v: 'ambos', t: 'Para todo', s: 'Uno que me sirva siempre' }] },
    { key: 'int', q: '¿Qué tan intenso lo quieres?', opts: [
      { v: 1, t: 'Suave', s: 'Discreto, se siente de cerca' },
      { v: 2, t: 'Equilibrado', s: 'Se nota sin cansar' },
      { v: 3, t: 'Intenso', s: 'Dura mucho y deja estela' }] },
    { key: 'budget', q: '¿Cuál es tu presupuesto?', note: 'Precio en divisas. Te recomendamos solo perfumes dentro de tu presupuesto.', opts: [
      { v: 'low', t: 'Hasta $35', s: 'Buenos y económicos' },
      { v: 'mid', t: '$35 a $50', s: 'Los más pedidos' },
      { v: 'high', t: 'Más de $50', s: 'Quiero algo especial' },
      { v: 'any', t: 'Sin límite', s: 'Quiero lo mejor para mí' }] }
  ];
  const STEPS = ['Para quién', 'Aromas', 'Lo que no', 'Referencia', 'Momento', 'Intensidad', 'Presupuesto'];
  const optsOf = Q => (typeof Q.opts === 'function' ? Q.opts(quiz.a) : Q.opts);
  const quiz = { step: -1, a: {}, bar: 0 };

  // --- Perfil de aroma de cada perfume: familias del panel + lo que dicen sus notas ---
  const NOTE_FAM = [
    [/vainill|caramel|prali|chocolat|cacao|miel|malvavisc|azucar|tonka|crema|leche|pistach|almendr|cupcake|datil|cafe|bourbon|ambar/, 'dulce'],
    [/limon|bergamot|toronj|menta|marin|acuatic|agua|sal |te verde|verde|citric|lavanda|salvia|jengibre|algodon|ambroxan|loto/, 'fresco'],
    [/manzan|pina|pera|frambues|frutos|lichi|durazn|melon|sandia|mango|cerez|ciruel|grosell|guayab|kiwi|fruta|mandarin|coco|ruibarbo|naranj/, 'frutal'],
    [/rosa|jazmin|flor|peonia|iris|violeta|gardenia|tuberos|azahar|orquide/, 'floral'],
    [/cedro|sandalo|vetiver|mader|pachul|abedul|musgo|cuero|incienso|oud|gamuza|ambar/, 'amaderado'],
    [/canela|pimient|cardamom|nuez moscada|especia|tabaco|clavo|azafran/, 'especiado']
  ];
  const unit = v => { const m = Math.hypot(...FAMS.map(f => v[f] || 0)) || 1; return Object.fromEntries(FAMS.map(f => [f, (v[f] || 0) / m])); };
  const cos = (a, b) => FAMS.reduce((s, f) => s + a[f] * b[f], 0);
  const vecCache = {};
  function vecOf(id) {
    if (vecCache[id]) return vecCache[id];
    const pr = PROFILES[id], v = {}, extra = {};
    pr.f.forEach((f, i) => { v[f] = (v[f] || 0) + ([1, .65, .45][i] || .35); });
    norm(pr.n || '').split(/,| y /).forEach(note => {
      NOTE_FAM.forEach(([re, f]) => { if (re.test(note)) extra[f] = Math.min(.4, (extra[f] || 0) + .2); });
    });
    FAMS.forEach(f => { v[f] = (v[f] || 0) + (extra[f] || 0); });
    return (vecCache[id] = unit(v));
  }
  function userVec(a) {
    const v = {};
    (a.likes || []).forEach((f, i) => { v[f] = (v[f] || 0) + (i ? .8 : 1); });
    let u = unit(v);
    const ref = REFS[a.ref];
    if (ref) { const r = unit(ref.v); u = unit(Object.fromEntries(FAMS.map(f => [f, u[f] + .9 * r[f]]))); }
    return u;
  }

  const BUDGET = { low: [0, 38], mid: [32, 53], high: [45, Infinity], any: [0, Infinity] };
  const QUIZ_MAX = 17.5;
  function quizScore(p, a, u) {
    const pr = PROFILES[p.id], v = vecOf(p.id);
    const aroma = cos(u, v);                                             // 0 a 1: lo que más pesa
    let s = aroma * 10;
    (a.dislikes || []).forEach(f => { s -= 7 * v[f]; });                 // lo que no le gusta resta mucho
    s += a.when === 'ambos' ? (pr.o === 'ambos' ? 2.5 : 1) : (pr.o === a.when ? 2.5 : pr.o === 'ambos' ? 1.8 : -1.5);
    const d = Math.abs((pr.i || 2) - a.int);
    s += d === 0 ? 2.5 : d === 1 ? 1 : -2;
    s += a.gender === 'any' || p.gender === a.gender ? 1.5 : 1;          // unisex suma un poco menos
    s += p.status === 'disponible' ? 1 : 0;                              // primero lo que se entrega ya
    return { s, aroma };
  }
  function quizResults(a) {
    const u = userVec(a);
    const [lo, hi] = BUDGET[a.budget] || BUDGET.any;
    const base = PRODUCTS.filter(p => PROFILES[p.id] && p.status !== 'agotado' && (a.gender === 'any' || p.gender === a.gender || p.gender === 'U'));
    const fits = p => p.div >= lo && p.div <= hi;
    // Solo dentro del presupuesto; si casi no hay nada, se muestran los más cercanos
    const pool = base.filter(fits).length >= 3 ? base.filter(fits) : base;
    return pool
      .map(p => { const r = quizScore(p, a, u); return { p, s: r.s - (fits(p) ? 0 : 3), aroma: r.aroma, fits: fits(p) }; })
      .sort((x, y) => y.s - x.s || STATUS_RANK[x.p.status] - STATUS_RANK[y.p.status] || x.p.order - y.p.order);
  }

  // Arte del test: perfumes disponibles recortados sin fondo, que van cambiando (si no hay, frascos fijos)
  const quizArt = CUT_POOL.length
    ? `<div class="quiz__art quiz__art--show"><button class="quiz__stage" type="button">
        <img class="quiz__cut" alt="" width="700" height="700" loading="lazy"><img class="quiz__cut" alt="" width="700" height="700" loading="lazy">
      </button></div>`
    : `<div class="quiz__art" aria-hidden="true">${['hero-angham.webp|476', 'hero-9pm-elixir.webp|379', 'hero-cloud.webp|859']
      .map(s => { const [f, w] = s.split('|'); return `<img src="${asset('assets/img/hero/' + f)}" alt="" width="${w}" height="900" loading="lazy">`; }).join('')}</div>`;

  function quizStartHTML() {
    return `<div class="quiz__panel quiz__start">
      ${quizArt}
      <div class="quiz__intro">
        <h3>Encuentra tu fragancia en 1 minuto</h3>
        <p>Te hacemos ${QUESTIONS.length} preguntas rápidas y comparamos tus gustos con el aroma de cada perfume que tenemos.</p>
        <ul class="quiz__chips">${STEPS.map((t, i) => `<li><b>${i + 1}</b>${t}</li>`).join('')}</ul>
        <button class="btn btn--gold" data-quiz="start">Empezar el test</button>
      </div>
    </div>`;
  }

  const nextLabel = (Q, list) => (Q.optional && !list.length ? 'Me gustan todos →' : 'Siguiente →');

  function quizQuestionHTML(n) {
    const Q = QUESTIONS[n], opts = optsOf(Q);
    const cur = quiz.a[Q.key];
    const list = Q.multi ? (cur || []) : [];
    const on = v => (Q.multi ? list.includes(v) : cur === v);
    const liked = v => Q.key === 'dislikes' && (quiz.a.likes || []).includes(v);
    return `<div class="quiz__panel quiz__q">
      <div class="quiz__top">
        <button class="quiz__back" data-quiz="back">← ${n === 0 ? 'Volver' : 'Atrás'}</button>
        <span class="quiz__count">Pregunta ${n + 1} de ${QUESTIONS.length}</span>
      </div>
      <div class="quiz__bar"><span style="width:${quiz.bar}%"></span></div>
      <h3 tabindex="-1">${Q.q}</h3>
      ${Q.note ? `<p class="quiz__note">${Q.note}</p>` : ''}
      <div class="quiz__opts quiz__opts--${opts.length}${opts.length > 6 ? ' quiz__opts--many' : ''}">
        ${opts.map((o, i) => `<button class="quiz__opt${on(o.v) ? ' is-selected' : ''}" data-quiz-i="${i}" aria-pressed="${on(o.v)}"${liked(o.v) ? ' disabled' : ''}>
          <strong>${o.t}</strong><span>${liked(o.v) ? 'Te gusta' : o.s}</span></button>`).join('')}
      </div>
      ${Q.multi ? `<div class="quiz__foot"><button class="btn btn--gold" data-quiz="next"${!Q.optional && !list.length ? ' disabled' : ''}>${nextLabel(Q, list)}</button></div>` : ''}
    </div>`;
  }

  function msgQuiz(p) {
    const base = `Hola ${STORE}, hice el test "Mi perfume ideal" y me recomendó *${title(p)}*.`;
    return p.status === 'por-llegar'
      ? `${base} Quiero apartarlo, sé que está por llegar.\nPrecio: REF ${money(p.div)} en divisas / REF ${money(p.bcv)} en Bs.`
      : `${base} Lo quiero comprar.\nPrecio: REF ${money(p.div)} en divisas / REF ${money(p.bcv)} en Bs.`;
  }

  function quizResultHTML() {
    const a = quiz.a;
    const list = quizResults(a);
    if (!list.length) return quizStartHTML();
    const { p, s, aroma, fits } = list[0];
    const pr = PROFILES[p.id];
    const pct = Math.min(99, Math.max(40, Math.round(100 * s / QUIZ_MAX)));
    const ref = REFS[a.ref];
    const why = [
      `Aroma ${pr.f.slice(0, 2).map(f => FAMILY[f].toLowerCase()).join(' y ')}`,
      ref && cos(unit(ref.v), vecOf(p.id)) >= .85 ? `Estilo parecido a ${ref.t}` : null,
      { dia: 'Ideal de día', noche: 'Ideal de noche', ambos: 'Para todo momento' }[pr.o],
      ['Suave', 'Equilibrado', 'Intenso'][(pr.i || 2) - 1],
      p.gender === 'U' ? 'Unisex' : null,
      a.budget !== 'any' && fits ? 'Dentro de tu presupuesto' : null
    ].filter(Boolean);
    const notes = [
      aroma < .6 ? 'Ahora mismo no tenemos uno exacto a lo que buscas; este es el más parecido.' : '',
      !fits ? 'Casi no tenemos opciones en ese presupuesto; este es el más cercano.' : ''
    ].filter(Boolean).join(' ');
    const ctas = p.status === 'disponible'
      ? `<button class="btn btn--gold" data-add="${p.id}">Agregar al carrito</button>
         <a class="btn btn--wa" href="${esc(waUrl(msgQuiz(p)))}" target="_blank" rel="noopener">Pedir por WhatsApp</a>`
      : `<a class="btn btn--wa" href="${esc(waUrl(msgQuiz(p)))}" target="_blank" rel="noopener">Apartar por WhatsApp</a>
         <button class="btn btn--ghost" data-open="${p.id}">Ver detalles</button>`;
    const alts = list.slice(1, 4).map(x => x.p);
    return `<div class="quiz__panel quiz__result">
      <div class="quiz__top">
        <span class="quiz__count">Tu resultado</span>
        <button class="quiz__back" data-quiz="restart">↺ Repetir test</button>
      </div>
      <div class="quiz__match">
        <button class="quiz__media" data-open="${p.id}" aria-label="Ver ${esc(title(p))}">
          ${badgeHTML(p)}<img src="${asset(p.img)}" alt="${esc(title(p))}" width="900" height="703">
        </button>
        <div class="quiz__info">
          <p class="quiz__pct"><span>${pct}%</span> compatible contigo</p>
          <p class="eyebrow">Tu perfume ideal</p>
          <span class="card__brand">${esc(p.brand)}</span>
          <h3 tabindex="-1">${esc(p.name)}</h3>
          ${notes ? `<p class="quiz__note">${notes}</p>` : ''}
          <p class="quiz__notes"><strong>Notas:</strong> ${esc(pr.n)}</p>
          <ul class="quiz__why">${why.map(w => `<li>${w}</li>`).join('')}</ul>
          ${p.status === 'por-llegar' ? '<p class="quiz__soon">Viene en camino: apártalo y te avisamos apenas llegue.</p>' : ''}
          ${priceHTML(p)}
          <div class="quiz__ctas">${ctas}</div>
        </div>
      </div>
      ${alts.length ? `<h4 class="quiz__alts-title">También te pueden gustar</h4>
      <div class="quiz__alts">${alts.map(cardHTML).join('')}</div>` : ''}
    </div>`;
  }

  function renderQuiz(focus) {
    const n = quiz.step;
    if (quiz.show) { quiz.show.stop(); quiz.show = null; }
    quizEl.innerHTML = n < 0 ? quizStartHTML() : n < QUESTIONS.length ? quizQuestionHTML(n) : quizResultHTML();
    const stage = $('.quiz__stage', quizEl);
    if (stage) quiz.show = slideshow(stage, $$('.quiz__cut', quizEl), CUT_POOL, p => asset(p.cut));
    quizEl.classList.toggle('is-result', n >= QUESTIONS.length);
    const bar = $('.quiz__bar span', quizEl);
    if (bar) {
      quiz.bar = Math.round(100 * n / QUESTIONS.length);
      requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = quiz.bar + '%'; }));
    }
    if (!focus) return;
    // En teléfono el test cambia de alto: lo subimos para que la pregunta quede a la vista
    const top = quizEl.getBoundingClientRect().top;
    if (top < header.offsetHeight || top > innerHeight * 0.5) quizEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const h = $('h3[tabindex]', quizEl);
    if (h) h.focus({ preventScroll: true });
  }

  function quizNext() {
    clearTimeout(quiz.t);
    const Q = QUESTIONS[quiz.step];
    // si ahora le gusta un aroma que antes marcó como "no me gusta", se quita de ahí
    if (Q && Q.key === 'likes') quiz.a.dislikes = (quiz.a.dislikes || []).filter(f => !quiz.a.likes.includes(f));
    quiz.step++; renderQuiz(true);
    if (quiz.step === QUESTIONS.length) { const top = quizResults(quiz.a)[0]; track('quiz', { p: top ? top.p.id : '' }); }
  }

  quizEl.addEventListener('click', e => {
    const opt = e.target.closest('[data-quiz-i]');
    if (opt) {
      const Q = QUESTIONS[quiz.step], opts = optsOf(Q), o = opts[+opt.dataset.quizI];
      clearTimeout(quiz.t);
      if (Q.multi) {
        const list = (quiz.a[Q.key] || []).slice();
        const k = list.indexOf(o.v);
        if (k >= 0) list.splice(k, 1); else { if (list.length >= Q.multi) list.shift(); list.push(o.v); }
        quiz.a[Q.key] = list;
        $$('.quiz__opt', quizEl).forEach((b, i) => { const sel = list.includes(opts[i].v); b.classList.toggle('is-selected', sel); b.setAttribute('aria-pressed', sel); });
        const next = $('[data-quiz="next"]', quizEl);
        next.disabled = !Q.optional && !list.length; next.textContent = nextLabel(Q, list);
        if (list.length === Q.multi) quiz.t = setTimeout(quizNext, 450); // ya eligió dos: pasa sola
        return;
      }
      quiz.a[Q.key] = o.v;
      $$('.quiz__opt', quizEl).forEach(b => { b.classList.toggle('is-selected', b === opt); b.setAttribute('aria-pressed', b === opt); });
      quiz.t = setTimeout(quizNext, 220);
      return;
    }
    const act = (e.target.closest('[data-quiz]') || {}).dataset;
    if (!act) return;
    if (act.quiz === 'start') { quiz.step = 0; renderQuiz(true); }
    if (act.quiz === 'next') quizNext();
    if (act.quiz === 'back') { clearTimeout(quiz.t); quiz.step--; renderQuiz(true); }
    if (act.quiz === 'restart') { quiz.a = {}; quiz.step = 0; renderQuiz(true); }
  });

  // ===== Inicio =====
  setPay(state.pay);
  renderQuiz(false);
  renderHome();
  renderAllPrices();
  renderCart();

  // Enlace directo a un producto: /#p=lattafa-khamrah-100ml
  const openFromHash = () => {
    const m = location.hash.match(/^#p=(.+)$/);
    if (m && byId[decodeURIComponent(m[1])]) openModal(decodeURIComponent(m[1]));
  };
  openFromHash();
  addEventListener('hashchange', openFromHash);

  // ===== Visitas: qué hizo la persona =====
  // WhatsApp (pedido, comprar, apartar…) y redes sociales
  document.addEventListener('click', e => {
    const social = e.target.closest('[data-social]');
    if (social) { track('social', { i: social.dataset.social }); return; }
    const a = e.target.closest('a[href*="wa.me/"]');
    if (!a) return;
    if (a.id === 'checkout') {
      if (!cart.length) return;
      const method = METHODS[($('input[name="pay"]:checked') || {}).value] || METHODS.zelle;
      track('whatsapp', { i: 'pedido', p: cart.map(l => l.id).join(','), n: totals()[method.mode] });
    } else if (a.id === 'mWa' && current) {
      const i = current.status === 'disponible' ? 'comprar' : current.status === 'por-llegar' ? 'apartar' : 'avisar';
      track('whatsapp', { i, p: current.id, n: i === 'comprar' ? current.div * mqty : undefined });
    } else if (a.closest('#quiz')) {
      const m = $('.quiz__media[data-open]', quizEl);
      track('whatsapp', { i: 'test', p: m ? m.dataset.open : '' });
    } else if (a.closest('.card')) {
      const o = $('[data-open]', a.closest('.card'));
      track('whatsapp', { i: a.classList.contains('card__btn--soon') ? 'apartar' : 'avisar', p: o ? o.dataset.open : '' });
    } else {
      track('whatsapp', { i: 'contacto' });
    }
  }, true);

  // Búsquedas (cuando deja de escribir); n = cuántos perfumes encontró
  let sTimer, lastSearch = '';
  $('#q').addEventListener('input', e => {
    clearTimeout(sTimer);
    sTimer = setTimeout(() => {
      const q = e.target.value.trim(), words = norm(q).split(/\s+/).filter(Boolean);
      if (q.length < 3 || words.join(' ') === lastSearch) return;
      lastSearch = words.join(' ');
      const hits = PRODUCTS.filter(p => { const hay = norm(`${p.full} ${p.brand}`); return words.every(w => hay.includes(w)); }).length;
      track('search', { i: q, n: hits });
    }, 1500);
  });

  // Sigue en la página: un aviso por minuto mientras la está usando (para "ahora mismo" en el panel)
  let lastAct = Date.now();
  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(ev => addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true }));
  setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - lastAct < 120000) track('ping'); }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { lastAct = Date.now(); track('start'); } });
  track('start');
})();
