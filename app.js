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
if (typeof module !== 'undefined') module.exports = { calculate, RULES, exactDecimal };
if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  const format = value => {
    const [whole, fraction = ''] = value.split('.');
    return '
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
  $('clave').addEventListener('input', render);
  document.querySelectorAll('[name="material"]').forEach(el => el.addEventListener('change', render));
  $('reset').addEventListener('click', () => { $('clave').value = ''; render(); $('clave').focus(); });
  document.querySelectorAll('[data-key]').forEach(button => button.addEventListener('click', () => {
    const key = button.dataset.key;
    const input = $('clave');
    if (key === '.' && /[.,]/.test(input.value)) return;
    if (input.value.length >= 30) return;
    input.value = key === '.' && !input.value ? '0.' : input.value + key;
    render();
    input.scrollLeft = input.scrollWidth;
  }));
  $('backspace').addEventListener('click', () => { $('clave').value = $('clave').value.slice(0, -1); render(); });
  $('equals').addEventListener('click', () => { render(); $('clave').blur(); });
  $('clave').addEventListener('keydown', event => {
    if (event.key === 'Enter') { render(); $('clave').blur(); }
    if (event.key === 'Escape') { $('clave').value = ''; render(); }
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
 + BigInt(whole).toLocaleString('es-MX') + '.' + fraction.padEnd(2, '0');
  };
  const material = () => document.querySelector('[name="material"]:checked').value;
  function render() {
    const kind = material(), rule = RULES[kind];
    $('material-name').textContent = kind.toUpperCase();
    const hasDiscounts = rule.cashDiscount > 0 || rule.cardDiscount > 0;
    $('discounts').hidden = !hasDiscounts;
    $('silver-note').hidden = hasDiscounts;
    $('base-label').textContent = hasDiscounts ? 'Precio de lista' : 'Precio final';
    $('cash-discount').textContent = '−' + rule.cashDiscount + '%';
    $('card-discount').textContent = '−' + rule.cardDiscount + '%';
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
  $('clave').addEventListener('input', render);
  document.querySelectorAll('[name="material"]').forEach(el => el.addEventListener('change', render));
  $('reset').addEventListener('click', () => { $('clave').value = ''; render(); $('clave').focus(); });
  document.querySelectorAll('[data-key]').forEach(button => button.addEventListener('click', () => {
    const key = button.dataset.key;
    const input = $('clave');
    if (key === '.' && /[.,]/.test(input.value)) return;
    if (input.value.length >= 30) return;
    input.value = key === '.' && !input.value ? '0.' : input.value + key;
    render();
    input.scrollLeft = input.scrollWidth;
  }));
  $('backspace').addEventListener('click', () => { $('clave').value = $('clave').value.slice(0, -1); render(); });
  $('equals').addEventListener('click', () => { render(); $('clave').blur(); });
  $('clave').addEventListener('keydown', event => {
    if (event.key === 'Enter') { render(); $('clave').blur(); }
    if (event.key === 'Escape') { $('clave').value = ''; render(); }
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
