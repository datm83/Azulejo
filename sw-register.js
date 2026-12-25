if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // Chegou uma versão nova enquanto a página abria: recarrega uma vez, para não ficar com ficheiros de duas versões.
  const tinha = !!navigator.serviceWorker.controller; let feito = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (tinha && !feito && performance.now() < 15000) { feito = true; location.reload(); }
  });
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
