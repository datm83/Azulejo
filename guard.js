/* Anti-clickjacking: o GitHub Pages não permite enviar X-Frame-Options nem
   CSP frame-ancestors, por isso o jogo recusa ser mostrado dentro de iframes. */
if (window.top !== window.self) {
  document.documentElement.style.display = 'none';
  try { window.top.location.replace(window.self.location.href); } catch (e) {}
}
