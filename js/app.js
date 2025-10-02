// app.js — UI wiring, commands and UX (drag, windows, animations)
(function(){
  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));

  // elements
  const bootFill = $('#boot-fill');
  const bootMsg = $('#boot-msg');
  const desktop = $('#desktop');
  const puzzleModal = $('#puzzle-modal');
  const puzzleAnswer = $('#puzzle-answer');
  const puzzleSubmit = $('#puzzle-submit');
  const puzzleMsg = $('#puzzle-msg');
  const glitch = $('#glitch-overlay');

  const playerNameEl = $('#player-name');
  const playerLevelEl = $('#player-level');
  const resCompute = $('#res-compute');
  const resBandwidth = $('#res-bandwidth');
  const resCoins = $('#res-coins');
  const resDefense = $('#res-defense');

  const termWin = $('#terminal-window');
  const termOut = $('#terminal-output');
  const termIn = $('#terminal-input');

  const msgWin = $('#messenger-window');
  const msgOut = $('#messenger');
  const msgIn = $('#msg-input');

  const caseWin = $('#case-window');
  const caseEl = $('#casefile');
  const pkgInput = $('#package-input');
  const pkgBtn = $('#package-btn');

  const marketWin = $('#market-window');
  const marketEl = $('#market');

  const sysLogPanel = $('#system-log-panel');
  const sysLog = $('#system-log');
  const closeLogBtn = $('#close-log');
  const btnPrint = $('#btn-print-cards');

  // game + terminal
  const game = new GameLogic();
  const term = new Terminal(termOut, termIn, {maxLines:800});

  // Boot animation
  function animateBoot(){
    const steps = ['Инициализация ядра...','Подключаем модули...','Загружаем ботов...','Инициализация Messenger...','Готово'];
    let i=0; let val=0;
    const t = setInterval(()=>{
      val += Math.random()*18;
      if(val>100) val=100;
      bootFill.style.width = val+'%';
      bootMsg.textContent = steps[Math.min(i, steps.length-1)];
      i++;
      if(val >= 100){
        clearInterval(t);
        setTimeout(()=> {
          document.getElementById('boot-screen').classList.add('hidden');
          desktop.classList.remove('hidden');
          openPuzzle();
        }, 600);
      }
    }, 220);
  }

  // Puzzle modal logic
  function openPuzzle(){
    puzzleModal.classList.remove('hidden');
    puzzleAnswer.value = '';
    puzzleMsg.textContent = '';
    puzzleAnswer.focus();
  }

  function checkPuzzleAnswer(input){
    const s = (input||'').trim().toLowerCase().replace(/\s+/g,' ');
    const variants = [
      'this is a secret message',
      'thisisasecretmessage',
      'thisisasecret',
      'hi'
    ];
    return variants.includes(s);
  }

  puzzleSubmit.addEventListener('click', ()=>{
    const ans = puzzleAnswer.value;
    if(checkPuzzleAnswer(ans)){
      puzzleModal.classList.add('hidden');
      postSystem('Terminal unlocked. Welcome, operator.');
      startSession();
    } else {
      puzzleMsg.textContent = 'Неверно — попробуйте ещё. Подсказка: сдвиг назад на 1';
    }
  });

  // messaging helpers
  function postMessage(text, from='Kaine'){
    const el = document.createElement('div');
    el.className = 'msg';
    el.innerHTML = `<div class="title">${from}</div><div class="body">${text}</div>`;
    msgOut.appendChild(el);
    msgOut.scrollTop = msgOut.scrollHeight;
  }
  function postSystem(text){
    const el = document.createElement('div');
    el.className = 'msg';
    el.innerHTML = `<div class="title">SYSTEM</div><div class="body">${text}</div>`;
    el.style.borderLeft = '3px solid rgba(255,200,120,0.06)';
    msgOut.appendChild(el);
    msgOut.scrollTop = msgOut.scrollHeight;
  }

  // system log
  function sysLogAdd(text){
    const e = document.createElement('div');
    e.className = 'entry';
    e.textContent = text;
    sysLog.appendChild(e);
    sysLog.scrollTop = sysLog.scrollHeight;
  }

  // render helpers
  function renderStatus(){
    const p = game.getPlayer();
    playerNameEl.textContent = p.name || 'Operator';
    playerLevelEl.textContent = p.level || 1;
    resCompute.textContent = Math.round(p.compute*10)/10;
    resBandwidth.textContent = Math.round(p.bandwidth*10)/10;
    resCoins.textContent = (Math.round(p.coins*100)/100).toFixed(2);
    resDefense.textContent = p.defense;
  }

  function renderCase(){
    caseEl.innerHTML = '';
    const fr = game.listFragments();
    if(fr.length === 0){
      caseEl.textContent = 'Case File пуст.';
      return;
    }
    fr.forEach(f=>{
      const row = document.createElement('div');
      row.className = 'frag';
      row.innerHTML = `<div><strong>${f.code}</strong> <span style="opacity:.6">${f.source}</span></div><div style="opacity:.7">${f.used ? 'USED' : 'UNUSED'}</div>`;
      caseEl.appendChild(row);
    });
  }

  function renderMarket(){
    marketEl.innerHTML = '';
    game.listMarket().forEach(it=>{
      const row = document.createElement('div');
      row.className = 'item';
      row.innerHTML = `<div><strong>${it.name}</strong><div style="opacity:.6;font-size:12px">${it.effect}</div></div><div><button data-buy="${it.id}">Buy ₿${it.price}</button></div>`;
      marketEl.appendChild(row);
    });
    marketEl.querySelectorAll('button[data-buy]').forEach(b=>{
      b.addEventListener('click', ()=>{
        const id = b.getAttribute('data-buy');
        const r = game.buyItem(id);
        if(r.ok){ postSystem(r.msg); sysLogAdd(`Куплено: ${id}`); renderStatus(); renderMarket(); }
        else postSystem(r.msg);
      });
    });
  }

  // command registration
  function registerCommands(){
    term.register('help', ()=>term.help(), 'показать справку');
    term.register('clear', ()=>term.clear(), 'очистить');
    term.register('status', ()=> {
      const p = game.getPlayer();
      term.printSystem(`Имя: ${p.name}  Уровень: ${p.level}`);
      term.printSystem(`Ресурсы: ⚡ ${p.compute.toFixed(1)}  🌐 ${p.bandwidth.toFixed(1)}  ₿ ${p.coins.toFixed(2)}  🛡 ${p.defense}`);
      term.printSystem(`Fragments: ${game.listFragments().filter(f=>!f.used).length}`);
    }, 'показать статус');

    term.register('scan_network', ()=> {
      term.printSystem('Сканирование сети...');
      const bots = game.getBots();
      bots.forEach((b, i)=>{
        term.print(`${i+1}. ${b.id} — ${b.name} | Firewall L${b.firewall} | Enc L${b.encryption} | Trace ${b.traceRisk}%`);
      });
      postSystem('Scan complete. Цели загружены.');
    }, 'сканировать сеть');

    term.register('probe', (cmd, args)=> {
      if(!args[0]) { term.printSystem('usage: probe <botIdOrIndex>'); return; }
      const target = args[0];
      let bot = null;
      if(/^\d+$/.test(target)) bot = game.getBots()[Math.max(0,parseInt(target,10)-1)];
      else bot = game.getBotById(target);
      if(!bot) { term.printSystem('Цель не найдена'); return; }
      term.printSystem(`${bot.name} — Firewall L${bot.firewall}, Encryption L${bot.encryption}, hint: ${bot.hint}`);
    }, 'probe <id> — разведка');

    term.register('hack', (cmd,args)=>{
      if(!args[0]) { term.printSystem('usage: hack <botIndexOrId>'); return; }
      const target = args[0];
      const res = game.attemptRaid(target);
      if(!res.ok){ term.printSystem(res.msg); return; }
      if(res.success){
        term.printSystem(`Успех! Фрагмент: ${res.fragment}. Ресурсы +${res.reward.compute||0} / +${res.reward.coins||0}`);
        postSystem(`Взлом ${res.bot.name} — УСПЕХ. Фрагмент ${res.fragment} добавлен.`);
        sysLogAdd(`Фрагмент ${res.fragment} получен с ${res.bot.name}`);
        renderStatus(); renderCase();
      } else {
        term.printSystem(`Провал. Trace↑. Потеря ₿${res.loss}`);
        postSystem(`Взлом ${res.bot.name} — ОТКАЗ. Trace увеличен.`);
        sysLogAdd(`Провал рейда ${res.bot.name}`);
        renderStatus();
      }
    }, 'hack <id> — попытка взлома');

    term.register('raid', (cmd,args)=>{
      term.execute('hack ' + (args.join(' ')));
    }, 'raid (alias for hack)');

    term.register('submit_irl', (cmd,args)=>{
      if(!args[0]){ term.printSystem('usage: submit_irl <code>'); return; }
      const code = args[0];
      const r = game.submitIRL(code);
      if(r.ok){ term.printSystem(r.msg); postSystem(r.msg); renderCase(); renderStatus(); }
      else term.printSystem(r.msg);
    }, 'submit_irl <code> — зарегистрировать IRL-код');

    term.register('inventory', ()=> {
      const p = game.getPlayer();
      term.printSystem(`Items: ${p.items.length ? p.items.join(', ') : '—'}`);
      term.printSystem(`Fragments: ${p.fragments.length ? p.fragments.map(f=>f.code).join(', ') : '—'}`);
    }, 'показать инвентарь');

    term.register('package_code', (cmd,args)=>{
      if(args.length === 0){ term.printSystem('usage: package_code <frag1> <frag2> ...'); return; }
      const codes = args;
      const r = game.activatePackage(codes);
      if(r.ok){ term.printSystem(`Пакет ${r.pkg.name} активирован.`); postSystem(`PACKAGE: ${r.pkg.name} activated.`); renderCase(); renderStatus(); }
      else term.printSystem('Ошибка: ' + r.msg);
    }, 'package_code <frag...> — собрать пакет');

    term.register('package', (cmd,args)=>{
      term.execute('package_code ' + args.join(' '));
    }, 'package alias');

    term.register('prepare_access', (cmd,args)=>{
      const origin = args[0];
      if(!origin){ term.printSystem('usage: prepare_access <origin>'); return; }
      const r = game.prepareAccess(origin);
      if(r.ok){ term.printSystem(`Prepared. Token: ${r.token} (7m)`); postSystem(`Temporary token issued: ${r.token}`); renderStatus(); }
      else term.printSystem('Failed: ' + r.msg);
    }, 'prepare_access <origin> — подготовка доступа');

    term.register('open_port', (cmd,args)=>{
      const origin = args[0];
      const token = args[1];
      if(!origin || !token){ term.printSystem('usage: open_port <origin> <token>'); return; }
      const r = game.openPort(origin, token);
      if(r.ok){ term.printSystem('OPEN_PORT OK: ' + r.msg); postSystem(r.msg); renderCase(); }
      else { term.printSystem('OPEN_PORT failed: ' + r.msg); postSystem(r.msg); showGlitch(); }
    }, 'open_port <origin> <token> — открыть порт');

    term.register('trace_hacker', ()=>{
      const r = game.traceHacker();
      if(!r.ok){ term.printSystem('Trace failed: ' + r.msg); postSystem(r.msg); }
      else { term.printSystem(`[TRACE SUCCESSFUL] ${r.alias} @ ${r.location} (${r.protection})`); postSystem(`[TRACE SUCCESSFUL] Hacker: ${r.alias}`); }
    }, 'trace_hacker — вычислить хакера');

    term.register('hack_hacker', (cmd,args)=>{
      const alias = args[0];
      if(!alias){ term.printSystem('usage: hack_hacker <alias>'); return; }
      if(alias !== 'ZERO_N0DE'){ term.printSystem('Alias не найден'); return; }
      performFinalAssault();
    }, 'hack_hacker <alias> — финальный штурм');

    term.register('market', (cmd,args)=>{
      if(!args[0] || args[0] === 'list'){ term.printSystem('Market items:'); game.listMarket().forEach(i=>term.printSystem(`${i.id} - ${i.name} ₿${i.price} (${i.effect})`)); term.printSystem('buy: market buy <id>'); return; }
      if(args[0] === 'buy'){ const id = args[1]; if(!id){ term.printSystem('usage: market buy <id>'); return; } const r = game.buyItem(id); if(r.ok) term.printSystem(r.msg); else term.printSystem('Ошибка: ' + r.msg); renderStatus(); renderMarket(); return; }
      term.printSystem('market subcommand unknown');
    }, 'market list / market buy <id>');

    term.register('show_origin', ()=>{
      Object.values(game.state.originRecords).forEach(r=> term.printSystem(`${r.origin} — ${r.location} | status: ${r.status} | authLevel: ${r.authLevel}`));
    }, 'show_origin — показать origin');

    term.register('print_cards', ()=>{
      renderPrintableCards();
      term.printSystem('Print view prepared. Use PRINT dock button or open print view.');
    }, 'render printable cards for printing');
  }

  // final assault flow (3 phases)
  function performFinalAssault(){
    term.printSystem('Начинаем штурм ZERO_N0DE...');
    const p = game.getPlayer();
    const buffs = game.state.activeBuffs;
    let ok1=false, ok2=false, ok3=false;

    // Phase 1
    if(buffs.blackice && buffs.blackice.until > Date.now()){ ok1=true; term.printSystem('Black Ice active — Firewall bypassed.'); }
    else if(p.compute >= 8){ p.compute -= 8; ok1=true; term.printSystem('Compute used to break Firewall (-8).'); }
    else term.printSystem('Phase1 FAIL: недостаточно compute или Black Ice.');

    // Phase 2
    if(game.state.activeBuffs.firestorm && game.state.activeBuffs.firestorm.count>0){ ok2=true; game.state.activeBuffs.firestorm.count--; term.printSystem('Firestorm used — Encryption broken.'); }
    else if(p.bandwidth >= 6){ p.bandwidth -= 6; ok2=true; term.printSystem('Bandwidth used to bypass encryption (-6).'); }
    else term.printSystem('Phase2 FAIL: insufficient bandwidth or Firestorm.');

    // Phase 3
    if(game.state.activeBuffs.final_unlocked){ ok3=true; term.printSystem('Final unlock present — core destruction allowed.'); }
    else {
      const hasOrigin = game.listFragments().some(f=>f.code==='ORIGIN-01' && !f.used);
      if(hasOrigin){ game.consumeFragments(['ORIGIN-01']); ok3=true; term.printSystem('ORIGIN-01 consumed — core destruction complete.'); }
      else term.printSystem('Phase3 FAIL: requires final unlock or ORIGIN-01.');
    }

    game.save(); renderStatus(); renderCase();

    if(ok1 && ok2 && ok3){
      term.printSystem('[VICTORY] ZERO_N0DE neutralized. Vault restored.');
      postSystem('[VICTORY] ZERO_N0DE neutralized. Vault restored.');
      sysLogAdd('ZERO_N0DE neutralized — operation complete.');
    } else {
      term.printSystem('[DEFEAT] Атака провалена. Контрмеры активированы.');
      postSystem('[DEFEAT] Атака провалена. Контрмеры активированы.');
      game.state.globalAlert = Math.min(100, game.state.globalAlert + 25);
      showGlitch();
      game.save();
    }
  }

  // show brief glitch overlay
  function showGlitch(){
    glitch.classList.remove('hidden');
    setTimeout(()=> glitch.classList.add('hidden'), 900);
  }

  // wiring UI: dock icons open windows
  function openWindow(el){
    if(!el) return;
    el.classList.remove('hidden');
    el.style.left = Math.min(Math.max(8, el.offsetLeft || 50), window.innerWidth - el.offsetWidth - 20) + 'px';
    el.style.top = Math.min(Math.max(56, el.offsetTop || 80), window.innerHeight - el.offsetHeight - 20) + 'px';
    el.classList.add('fade-in');
    makeDraggable(el);
  }

  $$('.dock-icon').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const target = btn.getAttribute('data-open');
      if(target){
        const win = $('#' + target);
        if(win) openWindow(win);
        return;
      }
      if(btn.id === 'show-log') {
        sysLogPanel.style.display = sysLogPanel.style.display === 'flex' ? 'none' : 'flex';
        return;
      }
      if(btn.id === 'btn-print-cards'){
        renderPrintableCards();
        window.print();
      }
    });
  });

  // show system log
  $('#show-log')?.addEventListener('click', ()=>{ sysLogPanel.style.display = 'flex'; sysLogPanel.style.opacity = 1; });
  $('#close-log')?.addEventListener('click', ()=>{ sysLogPanel.style.display = 'none'; });

  // window controls
  $$('.window .btn-close').forEach(b=>{
    b.addEventListener('click', (ev)=>{
      const win = ev.target.closest('.window');
      win.classList.add('hidden');
    });
  });
  $$('.window .btn-min').forEach(b=>{
    b.addEventListener('click', (ev)=>{
      const win = ev.target.closest('.window');
      win.classList.toggle('minimized');
      if(win.classList.contains('minimized')) win.style.height = '40px';
      else win.style.height = '420px';
    });
  });

  // draggable with bounds
  function makeDraggable(win){
    if(win.__draggable) return;
    win.__draggable = true;
    const header = win.querySelector('.win-header');
    header.style.cursor = 'move';
    let drag = null;
    header.addEventListener('mousedown', (e)=>{
      drag = {sx: e.clientX, sy: e.clientY, ox: win.offsetLeft, oy: win.offsetTop};
      win.style.transition = 'none';
      win.style.zIndex = 60;
      document.body.style.userSelect = 'none';
    });
    window.addEventListener('mousemove', (e)=>{
      if(!drag) return;
      const dx = e.clientX - drag.sx;
      const dy = e.clientY - drag.sy;
      let nx = drag.ox + dx;
      let ny = drag.oy + dy;
      // clamp inside viewport
      const maxX = window.innerWidth - win.offsetWidth - 12;
      const maxY = window.innerHeight - win.offsetHeight - 12;
      nx = Math.max(8, Math.min(maxX, nx));
      ny = Math.max(56, Math.min(maxY, ny));
      win.style.left = nx + 'px';
      win.style.top = ny + 'px';
    });
    window.addEventListener('mouseup', ()=>{
      if(drag){
        win.style.transition = '';
        win.style.zIndex = 40;
      }
      drag = null;
      document.body.style.userSelect = '';
    });
  }

  // message input
  msgIn.addEventListener('keydown', (e)=>{
    if(e.key === 'Enter'){
      const raw = msgIn.value.trim();
      msgIn.value = '';
      if(!raw) return;
      const parts = raw.split(' ').filter(Boolean);
      if(parts[0].toLowerCase() === 'answer'){
        const ans = parts.slice(1).join(' ');
        if(checkPuzzleAnswer(ans)){
          puzzleModal.classList.add('hidden');
          postSystem('Terminal unlocked via messenger input.');
          startSession();
        } else postMessage('Неверный ответ на паззл', 'Kaine');
        return;
      }
      if(parts[0].toLowerCase() === 'submit_irl'){
        const code = parts[1] || '';
        term.execute('submit_irl ' + code);
        postMessage(`IRL-код ${code} отправлен.`, 'You');
        return;
      }
      postMessage(raw, 'You');
    }
  });

  // quickbar buttons
  $('#btn-scan').addEventListener('click', ()=> term.execute('scan_network'));
  $('#btn-help').addEventListener('click', ()=> term.execute('help'));
  $('#btn-status').addEventListener('click', ()=> term.execute('status'));
  $('#btn-clear').addEventListener('click', ()=> term.execute('clear'));

  // package UI
  pkgBtn.addEventListener('click', ()=>{
    const raw = pkgInput.value.trim();
    if(!raw) return;
    const parts = raw.split(/\s+/);
    term.execute('package_code ' + parts.join(' '));
    pkgInput.value = '';
  });

  // start session after puzzle success
  function startSession(){
    openWindow(termWin);
    openWindow(msgWin);
    openWindow(caseWin);
    renderStatus(); renderCase(); renderMarket(); sysLogAdd('ALERT: Security breach detected. Vault missing: vault.tar.enc');
    setTimeout(()=> postSystem('Kaine online. Запустите scan_network.'), 600);
  }

  // passive tick and events
  setInterval(()=>{ game.tick(); renderStatus(); renderCase(); processAutoEvents(); }, 20*1000);
  setInterval(()=>{
    // random rival attack
    if(Math.random() < 0.15){
      const p = game.getPlayer();
      const loss = +(Math.random() * 0.2 * p.coins).toFixed(2);
      p.coins = Math.max(0, +(p.coins - loss).toFixed(2));
      game.state.globalAlert = Math.min(100, game.state.globalAlert + 5);
      game.save(); renderStatus(); sysLogAdd(`Auto-attack: -₿${loss.toFixed(2)}`); postSystem(`Auto-event: rival bot attacked. Lost ₿${loss.toFixed(2)}`);
    }
  }, 45*1000);

  // auto events pump to UI
  function processAutoEvents(){
    const ev = game.state.autoEvents || [];
    while(ev.length){
      const e = ev.shift();
      sysLogAdd('[AUTO] ' + e.text);
      postSystem(e.text);
    }
    game.state.autoEvents = [];
    game.save();
  }

  // printable cards render (from current bot list)
  function renderPrintableCards(){
    const root = $('#print-cards');
    root.innerHTML = '';
    root.classList.remove('hidden');
    const bots = game.getBots();
    const sheet = document.createElement('div');
    sheet.className = 'card-sheet';
    bots.forEach(b=>{
      const c = document.createElement('div');
      c.className = 'card';
      c.innerHTML = `<h3>${b.name}</h3>
        <div>${b.description || '—'}</div>
        <pre>Puzzle (${b.hint||'—'}):\n${b.puzzle || b.hint || ''}</pre>
        <div style="opacity:.7;margin-top:8px">Fragment: <strong>${b.fragment||'—'}</strong></div>`;
      sheet.appendChild(c);
    });
    root.appendChild(sheet);
  }

  // process print button
  btnPrint.addEventListener('click', ()=>{
    renderPrintableCards();
    window.print();
  });

  // processAutoEvents initially
  processAutoEvents();

  // register commands & boot
  registerCommands();
  animateBoot();

  // expose for debug
  window._game = game;
  window._term = term;
})();
