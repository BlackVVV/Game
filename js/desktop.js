// js/desktop.js
document.addEventListener('DOMContentLoaded', () => {
  // double-click opens app
  document.querySelectorAll('.icon').forEach(icon => {
    let last = 0;
    icon.addEventListener('click', (e) => {
      const now = Date.now();
      if (now - last < 300) { // double click
        const app = icon.dataset.app;
        openApp(app);
      }
      last = now;
    });
  });
});

function openApp(app) {
  if (app === 'terminal') {
    new TerminalWindow({ title: 'Terminal' });
  } else if (app === 'scanner') {
    openScanner();
  } else if (app === 'shop') {
    openShop();
  }
}

function openScanner(){
  const parent = document.getElementById('windows');
  const win = document.createElement('div');
  win.className = 'window';
  win.style.left = '120px';
  win.style.top = '120px';
  win.innerHTML = `
    <div class="window-header">
      <div class="window-title">Network Scanner</div>
      <div class="window-controls">
        <button class="win-btn btn-close">✕</button>
      </div>
    </div>
    <div class="window-body">
      <div class="init-log" style="height:100%;white-space:pre-wrap">Scanner initialized.
Scanning network...
No targets found (prototype).</div>
    </div>
  `;
  parent.appendChild(win);
  win.querySelector('.btn-close').addEventListener('click', ()=> win.remove());
  win.addEventListener('mousedown', ()=> parent.appendChild(win));
}

function openShop(){
  const parent = document.getElementById('windows');
  const win = document.createElement('div');
  win.className = 'window';
  win.style.left = '160px';
  win.style.top = '160px';
  win.innerHTML = `
    <div class="window-header">
      <div class="window-title">Black Market</div>
      <div class="window-controls">
        <button class="win-btn btn-close">✕</button>
      </div>
    </div>
    <div class="window-body">
      <div style="line-height:1.6">
        <div>Market prototype</div>
        <div>- exploit_kit — 0.12 C</div>
        <div>- backdoor — 0.30 C</div>
      </div>
    </div>
  `;
  parent.appendChild(win);
  win.querySelector('.btn-close').addEventListener('click', ()=> win.remove());
  win.addEventListener('mousedown', ()=> parent.appendChild(win));
}
