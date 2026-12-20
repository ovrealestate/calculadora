"use strict";
// Única fuente de fórmulas. Multiplicadores como fracciones exactas.
const RULES = Object.freeze({
  oro: Object.freeze({ numerator: 29n, denominator: 10n, cashDiscount: 30, extraDiscount: 5 }),
  plata: Object.freeze({ numerator: 255n, denominator: 1n, cashDiscount: 15, cardDiscount: 15 }),
  argollas: Object.freeze({ numerator: 32n, denominator: 10n, cashDiscount: 25, cardDiscount: 20 })
});
// Conversión decimal exacta: el denominador siempre es una potencia de 10.
// Se conservan todos los decimales, incluso por debajo del centavo.
function exactDecimal(n, d) {
  const whole = n / d;
  if (d === 1n) return whole.toString();
  const decimals = (n % d).toString().padStart(d.toString().length - 1, '0').replace(/0+$/, '');
  return whole.toString() + (decimals ? '.' + decimals : '');
}
function calculate(raw, material) {
  const value = String(raw).trim().replace(',', '.');
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) throw new Error('Ingresa una clave válida, por ejemplo 125.50.');
  const [whole, fraction = ''] = value.split('.');
  if (value.length > 30) throw new Error('La clave es demasiado larga (máximo 30 caracteres).');
  const numerator = BigInt((whole || '0') + fraction);
  const denominator = 10n ** BigInt(fraction.length);
  const rule = RULES[material];
  if (!rule) throw new Error('Selecciona un material.');
  const baseN = numerator * rule.numerator;
  const baseD = denominator * rule.denominator;
  if (baseN > 999999999n * baseD) throw new Error('El precio excede el máximo de $999,999,999. Revisa la clave.');
  const firstN = baseN * BigInt(100 - rule.cashDiscount);
  const firstD = baseD * 100n;
  // Solo ORO: el segundo descuento se calcula sobre el precio con el 30% aplicado.
  const secondN = material === 'oro' ? firstN * BigInt(100 - rule.extraDiscount) : baseN * BigInt(100 - rule.cardDiscount);
  const secondD = material === 'oro' ? firstD * 100n : baseD * 100n;
  return { base: exactDecimal(baseN, baseD), cash: exactDecimal(firstN, firstD), card: exactDecimal(secondN, secondD) };
}
// Redondeo únicamente de presentación, al peso más cercano.
// La mitad o más sube; los descuentos se calculan con el valor exacto previo.
function roundForDisplay(value) {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) + (fraction && fraction[0] >= '5' ? 1n : 0n);
}

// Carrito: cada línea usa el mismo precio entero que se muestra en la calculadora.
const PRICE_KEYS = ['base', 'cash', 'card'];
const MATERIAL_LABELS = Object.freeze({ oro:'Oro', plata:'Plata', argollas:'Argollas' });
function priceOptions(kind) {
  const rule = RULES[kind];
  if (!rule) throw new Error('Selecciona un material.');
  return kind === 'oro'
    ? [{ key:'base', label:'Precio de lista' }, { key:'cash', label:'−30%' }, { key:'card', label:'−30% + −5% adicional' }]
    : [{ key:'base', label:'Precio de lista' }, { key:'cash', label:'Efectivo −' + rule.cashDiscount + '%' }, { key:'card', label:'Tarjeta −' + rule.cardDiscount + '%' }];
}
function normalizeItem(item) {
  const name = String(item.name ?? '').trim();
  const code = String(item.code ?? '').trim();
  const kind = String(item.kind ?? '');
  const option = String(item.option ?? '');
  if (!name || name.length > 100) throw new Error('Escribe un nombre de producto (máximo 100 caracteres).');
  if (!PRICE_KEYS.includes(option)) throw new Error('Selecciona el precio que deseas aplicar.');
  calculate(code, kind);
  const id = String(item.id ?? '');
  if (!id) throw new Error('El producto no tiene identificador.');
  return { id, name, code, kind, option };
}
function itemPrice(item) {
  return roundForDisplay(calculate(item.code, item.kind)[item.option]);
}
function cartTotal(items) {
  return items.reduce((sum, item) => sum + itemPrice(item), 0n);
}
function money(value) { return '$' + value.toLocaleString('es-MX'); }
function quoteText(items) {
  const lines = items.map(item => item.name + ' — ' + money(itemPrice(item)));
  return ['Cotización', '', ...lines, '', 'Total: ' + money(cartTotal(items)) + ' MXN'].join('\n');
}

if (typeof module !== 'undefined') module.exports = { calculate, RULES, exactDecimal, roundForDisplay, priceOptions, normalizeItem, itemPrice, cartTotal, quoteText };
if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  const format = value => '$' + roundForDisplay(value).toLocaleString('es-MX');
  const material = () => document.querySelector('[name="material"]:checked').value;
  function render() {
    const kind = material(), rule = RULES[kind];
    $('material-name').textContent = kind.toUpperCase();
    const isGold = kind === 'oro';
    const hasDiscounts = rule.cashDiscount > 0 || (isGold ? rule.extraDiscount : rule.cardDiscount) > 0;
    $('cash-label').textContent = isGold ? 'Descuento ' : 'Efectivo ';
    $('card-label').textContent = isGold ? '+ ' : 'Tarjeta ';
    $('discounts').hidden = !hasDiscounts;
    $('silver-note').hidden = hasDiscounts;
    $('base-label').textContent = hasDiscounts ? 'Precio de lista' : 'Precio final';
    $('cash-discount').textContent = '−' + rule.cashDiscount + '%';
    $('card-discount').textContent = '−' + (isGold ? rule.extraDiscount : rule.cardDiscount) + '%';
    $('error').hidden = true;
    $('clave').removeAttribute('aria-invalid');
    for (const id of ['base','cash','card']) $(id).textContent = '—';
    if (!$('clave').value.trim()) return;
    try {
      const result = calculate($('clave').value, kind);
      for (const id of ['base','cash','card']) {
        $(id).textContent = format(result[id]);
        $(id).style.fontSize = Math.min(27, 155 / $(id).textContent.length) + 'px';
      }
    } catch (error) {
      $('error').textContent = error.message;
      $('error').hidden = false;
      $('clave').setAttribute('aria-invalid', 'true');
    }
  }
  // Carrito local: se conserva en este dispositivo hasta iniciar una nueva venta.
  const STORAGE_KEY = 'calculadora-precios-carrito-v1';
  let cart = [], storageAvailable = true, undoItem = null, editingId = null, editorReturn = 'calculator', resetReturn = 'calculator';
  let preferredOption = '';
  const cartDialog = $('cart-dialog'), itemDialog = $('item-dialog'), resetDialog = $('reset-dialog');
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) {
      const seen = new Set();
      cart = saved.flatMap(raw => { try { const item = normalizeItem(raw); if (seen.has(item.id)) return []; seen.add(item.id); return [item]; } catch (_) { return []; } });
    }
  } catch (_) { storageAvailable = false; }
  function persistCart() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cart)); storageAvailable = true; }
    catch (_) { storageAvailable = false; }
  }
  function el(tag, className, text) {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (text !== undefined) item.textContent = text;
    return item;
  }
  function action(label, className, fn, ariaLabel) {
    const button = el('button', className, label);
    button.type = 'button';
    if (ariaLabel) button.setAttribute('aria-label', ariaLabel);
    button.addEventListener('click', fn);
    return button;
  }
  function showModal(dialog) { if (!dialog.open) dialog.showModal(); }
  function closeModal(dialog) { if (dialog.open) dialog.close(); }
  function clearKey(focus = false) {
    $('clave').value = '';
    preferredOption = '';
    render();
    if (focus) $('clave').focus();
  }
  function renderCart() {
    const count = cart.length, total = money(cartTotal(cart));
    const countText = count + (count === 1 ? ' producto' : ' productos');
    $('cart-count').textContent = countText;
    $('cart-short-total').textContent = total;
    $('summary-count').textContent = countText;
    $('summary-total').textContent = total;
    $('cart-empty').hidden = count > 0;
    $('cart-storage').hidden = storageAvailable;
    $('share-quote').disabled = count === 0;
    $('copy-quote').disabled = count === 0;
    $('cart-new-sale').disabled = count === 0;
    $('cart-undo').hidden = !undoItem;
    $('cart-pending').hidden = !$('clave').value.trim();
    const list = $('cart-items');
    list.replaceChildren();
    cart.forEach((item, i) => {
      const row = el('li', 'cart-item');
      const info = el('div', 'item-info');
      const title = el('strong', 'item-name', item.name);
      const meta = el('div', 'item-meta', 'Clave: ' + item.code + ' · ' + MATERIAL_LABELS[item.kind]);
      const discount = priceOptions(item.kind).find(o => o.key === item.option).label;
      const option = el('span', 'item-option', discount);
      info.append(title, meta, option);
      const amount = el('strong', 'item-price', money(itemPrice(item)));
      const controls = el('div', 'item-actions');
      controls.append(
        action('Editar', 'quiet-button', () => openItem(item, 'cart'), 'Editar ' + item.name),
        action('Eliminar', 'danger-button', () => {
          undoItem = { item, index:i };
          cart = cart.filter(x => x.id !== item.id);
          persistCart(); renderCart();
        }, 'Eliminar ' + item.name)
      );
      row.append(info, amount, controls);
      list.append(row);
    });
  }
  function openCart() {
    $('clave').blur();
    $('share-status').textContent = '';
    renderCart();
    showModal(cartDialog);
  }
  function readEditor() {
    const selected = itemDialog.querySelector('[name="item-price"]:checked');
    return { name:$('item-name').value.trim(), code:$('item-code').value.trim(), kind:$('item-material').value, option:selected ? selected.value : '' };
  }
  function populateOptions(selection) {
    const kind = $('item-material').value, code = $('item-code').value.trim();
    const options = $('item-options');
    options.replaceChildren();
    $('item-error').textContent = '';
    try {
      const prices = calculate(code, kind);
      for (const option of priceOptions(kind)) {
        const label = el('label', 'price-choice');
        const input = el('input');
        input.type = 'radio'; input.name = 'item-price'; input.value = option.key;
        input.checked = selection === option.key;
        input.addEventListener('change', validateEditor);
        const desc = el('span', 'choice-label', option.label);
        const amount = el('strong', 'choice-amount', format(prices[option.key]));
        label.append(input, desc, amount);
        options.append(label);
      }
    } catch (error) {
      $('item-error').textContent = error.message;
    }
    validateEditor();
  }
  function validateEditor() {
    let valid = true;
    const draft = readEditor();
    try { normalizeItem({ ...draft, id:'draft' }); } catch (_) { valid = false; }
    $('item-save').disabled = !valid;
  }
  function openItem(existing = null, from = 'calculator') {
    const code = existing ? existing.code : $('clave').value.trim();
    const kind = existing ? existing.kind : material();
    try { calculate(code, kind); }
    catch (error) {
      if (from === 'cart') { $('share-status').textContent = 'Revisa la clave antes de agregar el producto.'; return; }
      $('error').textContent = code ? error.message : 'Ingresa la clave del producto antes de agregarlo.';
      $('error').hidden = false;
      return;
    }
    editingId = existing ? existing.id : null;
    editorReturn = from;
    $('item-title').textContent = existing ? 'Editar producto' : 'Agregar producto';
    $('item-save').textContent = existing ? 'Guardar cambios' : 'Agregar al carrito';
    $('item-name').value = existing ? existing.name : '';
    $('item-code').value = code;
    $('item-material').value = kind;
    populateOptions(existing ? existing.option : (kind === 'oro' ? 'card' : preferredOption));
    if (from === 'cart') closeModal(cartDialog);
    showModal(itemDialog);
    $('item-name').focus();
  }
  function makeId() {
    return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  }
  $('item-form').addEventListener('submit', event => {
    event.preventDefault();
    try {
      const item = normalizeItem({ ...readEditor(), id:editingId || makeId() });
      if (editingId) cart = cart.map(x => x.id === editingId ? item : x);
      else { cart.push(item); clearKey(); }
      persistCart();
      renderCart();
      closeModal(itemDialog);
    } catch (error) { $('item-error').textContent = error.message; }
  });
  $('item-name').addEventListener('input', validateEditor);
  $('item-code').addEventListener('input', () => populateOptions(''));
  $('item-material').addEventListener('change', () => populateOptions(''));
  $('item-cancel').addEventListener('click', () => closeModal(itemDialog));
  itemDialog.addEventListener('close', () => {
    editingId = null;
    if (editorReturn === 'cart') openCart();
    editorReturn = 'calculator';
  });
  $('add-product').addEventListener('click', () => openItem());
  $('cart-shortcut').addEventListener('click', openCart);
  $('cart-back').addEventListener('click', () => closeModal(cartDialog));
  $('continue-shopping').addEventListener('click', () => closeModal(cartDialog));
  $('cart-add-pending').addEventListener('click', () => openItem(null, 'cart'));
  $('cart-undo').addEventListener('click', () => {
    if (!undoItem) return;
    cart.splice(Math.min(undoItem.index, cart.length), 0, undoItem.item);
    undoItem = null; persistCart(); renderCart();
  });
  $('share-quote').addEventListener('click', () => {
    if (!cart.length) return;
    // WhatsApp abre un borrador. Nunca se incluyen las claves ni se envía automáticamente.
    const url = 'https://wa.me/?text=' + encodeURIComponent(quoteText(cart));
    window.open(url, '_blank', 'noopener,noreferrer');
  });
  $('copy-quote').addEventListener('click', async () => {
    if (!cart.length) return;
    try {
      await navigator.clipboard.writeText(quoteText(cart));
      $('share-status').textContent = 'Cotización copiada.';
    } catch (_) {
      $('share-status').textContent = 'No se pudo copiar. Usa el botón de WhatsApp.';
    }
  });
  function requestReset(from = 'calculator') {
    if (!cart.length) { undoItem = null; clearKey(true); renderCart(); if (from === 'cart') closeModal(cartDialog); return; }
    resetReturn = from;
    if (from === 'cart') closeModal(cartDialog);
    showModal(resetDialog);
  }
  $('reset-cancel').addEventListener('click', () => closeModal(resetDialog));
  $('reset-key-only').addEventListener('click', () => { clearKey(); closeModal(resetDialog); });
  $('reset-confirm').addEventListener('click', () => {
    cart = []; undoItem = null; persistCart(); clearKey(); renderCart();
    resetReturn = 'calculator'; closeModal(resetDialog);
  });
  resetDialog.addEventListener('close', () => {
    if (resetReturn === 'cart') openCart();
    resetReturn = 'calculator';
  });
  $('cart-new-sale').addEventListener('click', () => requestReset('cart'));

  $('clave').addEventListener('input', () => { preferredOption = ''; render(); });
  document.querySelectorAll('[name="material"]').forEach(el => el.addEventListener('change', () => { preferredOption = ''; render(); }));
  $('reset').addEventListener('click', () => requestReset());
  document.querySelectorAll('[data-key]').forEach(button => button.addEventListener('click', () => {
    const key = button.dataset.key;
    const input = $('clave');
    if (key === '.' && /[.,]/.test(input.value)) return;
    if (input.value.length >= 30) return;
    input.value = key === '.' && !input.value ? '0.' : input.value + key;
    preferredOption = '';
    render();
    input.scrollLeft = input.scrollWidth;
  }));
  $('backspace').addEventListener('click', () => { $('clave').value = $('clave').value.slice(0, -1); preferredOption = ''; render(); });
  $('equals').addEventListener('click', openCart);
  $('clave').addEventListener('keydown', event => {
    if (event.key === 'Enter') { openCart(); }
    if (event.key === 'Escape') { clearKey(); }
  });
  // Fit the complete calculator to the actual visible viewport, including browser bars.
  const panel = document.querySelector('.calculator');
  function fitScreen() {
    panel.style.transform = 'none';
    const main = document.querySelector('main');
    const style = getComputedStyle(main);
    const width = main.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const height = main.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const scale = Math.min(1, width / panel.offsetWidth, height / panel.offsetHeight);
    panel.style.transform = `scale(${scale})`;
  }
  $('help-open').addEventListener('click', () => $('help').showModal());
  $('help-close').addEventListener('click', () => $('help').close());
  window.addEventListener('resize', fitScreen);
  window.visualViewport?.addEventListener('resize', fitScreen);
  new ResizeObserver(fitScreen).observe(document.querySelector('main'));
  render();
  renderCart();
  fitScreen();
  let installPrompt;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); installPrompt = event; $('install').hidden = false;
  });
  $('install').addEventListener('click', async () => {
    if (!installPrompt) return;
    await installPrompt.prompt(); installPrompt = null; $('install').hidden = true;
  });
  window.addEventListener('appinstalled', () => { $('install').hidden = true; installPrompt = null; });
  let refreshing = false;
  const hadController = !!navigator.serviceWorker?.controller;
  navigator.serviceWorker?.addEventListener('controllerchange', () => {
    if (hadController && !refreshing) { refreshing = true; location.reload(); }
  });
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(registration => { registration.update().catch(() => {}); return navigator.serviceWorker.ready; }).then(() => {
      $('offline-status').textContent = '✓ Lista para usar sin conexión';
    }).catch(() => { $('offline-status').textContent = 'No se pudo preparar el modo sin conexión. Recarga con internet.'; });
  } else {
    $('offline-status').textContent = 'Para instalar y usar sin conexión, abre la versión HTTPS o localhost.';
  }
}
