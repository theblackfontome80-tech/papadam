/* =========================================================
   PAPADAM — Panier
   « Ajouter » sur un plat le met dans le panier (un panier par resto,
   gardé sur le téléphone). Le panier s'envoie au resto sur WhatsApp
   avec la liste, les quantités et le total.
   ========================================================= */
(() => {
  'use strict';
  const orderDlg = document.querySelector('[data-order-dialog]');
  if (!orderDlg) return;

  const $ = (s, c = document) => c.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Number(n).toFixed(3).replace('.', ',');
  const parsePrice = (s) => { const v = parseFloat(String(s || '').replace(/[^\d,.]/g, '').replace(',', '.')); return Number.isFinite(v) ? v : 0; };

  const site = (location.pathname.match(/^\/(sahloul|khezama)(\/|$)/) || [])[1] || 'papadam';
  const KEY = `papadam-cart-${site}`;
  const waLink = $('[data-wa]', orderDlg);
  const WA = waLink?.dataset.wa || '';
  const RESTO = waLink?.dataset.waName || '';
  const TEL = $('.order-opt--main', orderDlg)?.getAttribute('href') || '';
  const PLACE = [...orderDlg.querySelectorAll('.order-opt')].find((a) => /maps|goo\.gl/.test(a.href))?.href || '';

  /* ---------- Données ---------- */
  let items = [];
  let note = '';
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && Array.isArray(saved.items)) {
      items = saved.items.filter((i) => i && i.name && i.qty > 0).map((i) => ({ name: String(i.name).slice(0, 80), price: +i.price || 0, qty: Math.min(99, i.qty | 0) }));
      note = String(saved.note || '').slice(0, 300);
    }
  } catch (e) { /* panier vide */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ items, note })); } catch (e) { /* navigation privée */ } };
  const count = () => items.reduce((n, i) => n + i.qty, 0);
  const total = () => items.reduce((n, i) => n + i.qty * i.price, 0);

  function add(name, price) {
    const it = items.find((i) => i.name === name);
    if (it) it.qty = Math.min(99, it.qty + 1); else items.push({ name, price, qty: 1 });
    save(); update();
  }
  function setQty(name, qty) {
    const it = items.find((i) => i.name === name);
    if (!it) return;
    if (qty <= 0) items = items.filter((i) => i !== it); else it.qty = Math.min(99, qty);
    save(); update();
  }

  /* ---------- Message WhatsApp ---------- */
  function message() {
    const lines = items.map((i) => `• ${i.qty} × ${i.name} — ${fmt(i.qty * i.price)} DT`);
    return [
      `Bonjour Papadam ${RESTO}, je voudrais commander à emporter :`,
      '',
      ...lines,
      '',
      `Total : ${fmt(total())} DT`,
      ...(note.trim() ? ['', `Remarque : ${note.trim()}`] : []),
    ].join('\n');
  }

  /* ---------- Interface ---------- */
  const bag = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-bag"/></svg>';
  document.body.insertAdjacentHTML('beforeend', `
  <button class="cart-fab" type="button" data-cart-open hidden aria-label="Voir le panier">
    <span class="cart-fab__icon">${bag}<b data-cart-count>0</b></span>
    <span class="cart-fab__txt"><span>Mon panier</span><strong data-cart-total>0 DT</strong></span>
  </button>
  <div class="cart-toast" role="status" aria-live="polite" data-cart-toast></div>
  <dialog class="order cart" data-cart aria-labelledby="cart-title">
    <div class="order__panel">
      <button class="order__close" type="button" data-cart-close aria-label="Fermer"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-close"/></svg></button>
      <p class="kicker">À emporter · ${esc(RESTO)}</p>
      <h2 class="order__title" id="cart-title">Votre <em>panier</em></h2>
      <div data-cart-body></div>
    </div>
  </dialog>`);

  const fab = $('[data-cart-open]');
  const dlg = $('[data-cart]');
  const body = $('[data-cart-body]', dlg);
  const toastEl = $('[data-cart-toast]');

  function renderCart() {
    if (!items.length) {
      body.innerHTML = `<div class="cart__empty"><p>Votre panier est vide.</p>
        <a class="btn btn--ink" href="#menu" data-cart-close>Voir le menu</a></div>`;
      return;
    }
    body.innerHTML = `
      <ul class="cart__list">${items.map((i) => `
        <li class="cart__row">
          <div class="cart__info"><strong>${esc(i.name)}</strong><span>${fmt(i.price)} DT</span></div>
          <div class="cart__qty" role="group" aria-label="Quantité de ${esc(i.name)}">
            <button type="button" data-qty="-1" data-name="${esc(i.name)}" aria-label="Enlever un ${esc(i.name)}">${i.qty === 1 ? '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-close"/></svg>' : '−'}</button>
            <output>${i.qty}</output>
            <button type="button" data-qty="1" data-name="${esc(i.name)}" aria-label="Ajouter un ${esc(i.name)}">+</button>
          </div>
          <p class="cart__line">${fmt(i.qty * i.price)} DT</p>
        </li>`).join('')}
      </ul>
      <p class="cart__total"><span>Total <small>(${count()} article${count() > 1 ? 's' : ''})</small></span><strong>${fmt(total())} DT</strong></p>
      <label class="cart__note"><span>Une remarque ? <small>(facultatif)</small></span>
        <textarea rows="2" maxlength="300" placeholder="Ex. : sans oignons, sauce à part, je passe vers 20 h…" data-cart-note>${esc(note)}</textarea></label>
      <div class="cart__actions">
        ${WA ? `<a class="order-opt order-opt--wa cart__send" data-cart-send href="#" target="_blank" rel="noopener">
          <span class="order-opt__icon"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-whatsapp"/></svg></span>
          <span class="order-opt__txt"><strong>Envoyer ma commande sur WhatsApp</strong><span>Le message est déjà écrit, il suffit d'appuyer sur Envoyer</span></span>
          <svg class="order-opt__go" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-arrow"/></svg></a>` : ''}
        ${TEL ? `<a class="order-opt" href="${esc(TEL)}">
          <span class="order-opt__icon"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-phone"/></svg></span>
          <span class="order-opt__txt"><strong>Ou appeler le restaurant</strong><span>${esc(TEL.replace('tel:', ''))}</span></span>
          <svg class="order-opt__go" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-arrow"/></svg></a>` : ''}
      </div>
      <p class="order__fine cart__fine">Prix indicatifs. Le restaurant vous confirme la commande et l'heure sur WhatsApp. <button type="button" class="cart__clear" data-cart-clear>Vider le panier</button></p>`;
    refreshSend();
  }
  function refreshSend() {
    const a = $('[data-cart-send]', dlg);
    if (a) a.href = `https://wa.me/${WA}?text=${encodeURIComponent(message())}`;
  }

  function update() {
    const n = count();
    fab.hidden = n === 0;
    $('[data-cart-count]', fab).textContent = n;
    $('[data-cart-total]', fab).textContent = `${fmt(total())} DT`;
    // Bouton « Commander » de la barre mobile : devient « Panier (n) »
    document.querySelectorAll('.mobile-bar__btn--main').forEach((b) => { b.textContent = n ? `Panier (${n})` : 'Commander'; });
    if (dlg.open) renderCart();
  }

  let toastTimer;
  function toast(text, withBtn = true) {
    toastEl.innerHTML = esc(text) + (withBtn ? ' <button type="button" data-cart-open>Voir le panier</button>' : '');
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2600);
  }

  function openCart() {
    renderCart();
    if (orderDlg.open) orderDlg.close();
    if (typeof dlg.showModal === 'function') { dlg.showModal(); document.body.classList.add('dialog-open'); }
  }

  /* ---------- Événements ---------- */
  document.addEventListener('click', (e) => {
    // « Ajouter » sur un plat
    const addBtn = e.target.closest('[data-add]');
    if (addBtn) {
      e.preventDefault();
      const p = Number(addBtn.dataset.promo);
      const promo = Number.isInteger(p) && p >= 1 && p <= 50 ? p : 0;
      const name = addBtn.dataset.item && (promo ? `${addBtn.dataset.item} (promo −${promo} %)` : addBtn.dataset.item);
      if (!name) return;
      add(name, parsePrice(addBtn.dataset.price));
      addBtn.classList.add('is-added');
      setTimeout(() => addBtn.classList.remove('is-added'), 1200);
      fab.classList.remove('is-bump'); void fab.offsetWidth; fab.classList.add('is-bump');
      toast(`${name} ajouté au panier ✓`);
      return;
    }
    if (e.target.closest('[data-cart-open]')) { e.preventDefault(); toastEl.classList.remove('is-on'); openCart(); return; }
    // « Commander » (en-tête, barre mobile…) : panier plein → on l'ouvre ; panier vide → on va au menu.
    // Seul « Toutes les options de commande » (data-order-all) ouvre encore la fenêtre WhatsApp / appel.
    const order = e.target.closest('[data-order]');
    if (order && (count() > 0 || !order.hasAttribute('data-order-all'))) {
      e.preventDefault(); e.stopImmediatePropagation();
      const burger = document.querySelector('[data-burger]');
      if (document.body.classList.contains('menu-open') && burger) burger.click(); // referme le menu mobile
      if (count() > 0) { openCart(); return; }
      const menu = document.getElementById('menu');
      if (menu) menu.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => toast('Choisissez vos plats puis « Ajouter »', false), 400);
    }
  }, true);

  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-cart-close]')) { dlg.close(); return; }
    const q = e.target.closest('[data-qty]');
    if (q) {
      const it = items.find((i) => i.name === q.dataset.name);
      if (it) setQty(it.name, it.qty + Number(q.dataset.qty));
      return;
    }
    if (e.target.closest('[data-cart-clear]') && confirm('Vider le panier ?')) { items = []; note = ''; save(); update(); }
  });
  dlg.addEventListener('input', (e) => {
    if (e.target.matches('[data-cart-note]')) { note = e.target.value.slice(0, 300); save(); refreshSend(); }
  });
  dlg.addEventListener('close', () => document.body.classList.remove('dialog-open'));

  update();
})();
