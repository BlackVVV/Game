// game-logic.js — core state and game mechanics (local, no server)
(function(){
  const DEFAULT_STATE = {
    player: {
      name: 'Operator',
      level: 1,
      compute: 2,
      bandwidth: 2,
      coins: 1.0,
      defense: 1,
      fragments: [],
      items: [],
      authTokens: {}
    },
    originRecords: {
      '195.14.77.07': { origin:'195.14.77.07', location:'DarkGrid Sector 7', authLevel:3, status:'LOCKED' }
    },
    bots: [],
    utilities: [],
    packages: [],
    globalAlert: 0,
    activeBuffs: {}
  };

  const STATIC_BOTS = [
    {"id":"bot-shadowminer","name":"ShadowMiner","firewall":1,"encryption":2,"traceRisk":12,"rewards":{"compute":1,"coins":0.8},"fragment":"AB12","hint":"binary:01001000 01001001","puzzle":"01001000 01001001"},
    {"id":"bot-packetghost","name":"PacketGhost","firewall":2,"encryption":1,"traceRisk":18,"rewards":{"compute":5},"fragment":"9F3X","hint":"base64:VGhpcyBpcyBhIGNvZGU=","puzzle":"VGhpcyBpcyBhIGNvZGU="},
    {"id":"bot-fluxspider","name":"FluxSpider","firewall":3,"encryption":2,"traceRisk":22,"rewards":{"bandwidth":10},"fragment":"K7QZ","hint":"rot1:Uijt jt b tfdsfu nfttbhf","puzzle":"Uijt jt b tfdsfu nfttbhf"},
    {"id":"bot-nullwarden","name":"NullWarden","firewall":4,"encryption":3,"traceRisk":28,"rewards":{"defense":15},"fragment":"M4TR","hint":"morse:.... . .-.. .-.. ---","puzzle":".... . .-.. .-.. ---"},
    {"id":"bot-dataleech","name":"DataLeech","firewall":5,"encryption":4,"traceRisk":35,"rewards":{"coins":5,"compute":5,"bandwidth":5},"fragment":"Z0NE","hint":"braille:⠓⠑⠇⠇⠕","puzzle":"⠓⠑⠇⠇⠕"}
  ];

  const STATIC_UTILS = [
    {"id":"util-forensickit","name":"Forensic Kit","price":1.5,"effect":"+fragChance"},
    {"id":"util-sniffer","name":"Sniffer","price":1.0,"effect":"+probeSuccess"},
    {"id":"util-market-token","name":"Market Token","price":0.8,"effect":"accessShadowBroker"}
  ];

  const STATIC_PACKAGES = [
    {"code":["AB12","9F3X","K7QZ","M4TR","Z0NE"],"name":"Master Key","effect":"final_unlock","cd":0},
    {"code":["AB12","9F3X","M4TR"],"name":"Black Ice","effect":"ignore_firewall<=3","cd":600},
    {"code":["M4TR","Z0NE"],"name":"Phantom Backdoor","effect":"passive_income","cd":1800}
  ];

  class GameLogic {
    constructor(){
      this.state = this._load() || JSON.parse(JSON.stringify(DEFAULT_STATE));
      if(!this.state.bots || this.state.bots.length===0) this.state.bots = JSON.parse(JSON.stringify(STATIC_BOTS));
      if(!this.state.utilities || this.state.utilities.length===0) this.state.utilities = JSON.parse(JSON.stringify(STATIC_UTILS));
      if(!this.state.packages || this.state.packages.length===0) this.state.packages = JSON.parse(JSON.stringify(STATIC_PACKAGES));
      // add runtime fields
      this.state.bots.forEach(b => {
        if(!b.level) b.level = 1;
        if(!b.nextActivity) b.nextActivity = Date.now() + 20000 + Math.random()*40000;
        if(typeof b.isHoneypot === 'undefined') b.isHoneypot = false;
      });
      this.save();
    }

    _load(){
      try{
        const s = localStorage.getItem('cyber_state_v3');
        if(s) return JSON.parse(s);
      }catch(e){}
      return null;
    }

    save(){ localStorage.setItem('cyber_state_v3', JSON.stringify(this.state)); }

    getPlayer(){ return this.state.player; }
    getBots(){ return this.state.bots.slice(); }
    getBotById(id){ return this.state.bots.find(b=>b.id===id); }
    listMarket(){ return this.state.utilities.slice(); }
    listPackages(){ return this.state.packages.slice(); }

    addFragment(code, source){
      const p = this.getPlayer();
      p.fragments.push({code, source, used:false, time:Date.now()});
      this.save();
    }

    listFragments(){ return this.getPlayer().fragments.slice(); }

    hasFragments(codes){
      const p = this.getPlayer();
      for(const c of codes){
        const found = p.fragments.find(f=>f.code===c && !f.used);
        if(!found) return false;
      }
      return true;
    }

    consumeFragments(codes){
      const p = this.getPlayer();
      for(const c of codes){
        const idx = p.fragments.findIndex(f=>f.code===c && !f.used);
        if(idx >= 0) p.fragments[idx].used = true;
      }
      this.save();
    }

    buyItem(id){
      const item = this.state.utilities.find(u=>u.id===id);
      if(!item) return {ok:false,msg:'Товар не найден'};
      const p = this.getPlayer();
      if(p.coins < item.price) return {ok:false,msg:'Недостаточно ₿'};
      p.coins = +(p.coins - item.price).toFixed(2);
      p.items.push(item.id);
      this.save();
      return {ok:true,msg:`Куплено ${item.name}`};
    }

    // Attempt raid supports numeric index or id
    attemptRaid(botIdentifier){
      let bot = null;
      if(/^\d+$/.test(String(botIdentifier))){
        const idx = Math.max(0, parseInt(botIdentifier,10)-1);
        bot = this.getBots()[idx];
      } else {
        bot = this.getBotById(botIdentifier);
      }
      if(!bot) return {ok:false,msg:'Цель не найдена'};
      const p = this.getPlayer();
      // compute bonuses
      const itemBonus = (p.items.includes('util-forensickit')?0.9:0) + (p.items.includes('util-sniffer')?0.5:0);
      // buff Black Ice reduces effective firewall
      let effectiveFirewall = bot.firewall;
      if(this.state.activeBuffs.blackice && this.state.activeBuffs.blackice.until > Date.now()){
        effectiveFirewall = Math.max(0, effectiveFirewall - 3);
      }
      const attackerPower = p.compute * 1.0 + p.bandwidth * 0.8 + itemBonus;
      const defenderPower = effectiveFirewall * 1.5 + bot.encryption * 1.2;
      let prob = 1 / (1 + Math.exp((defenderPower - attackerPower) / 4.0));
      prob *= Math.max(0.18, 1 - this.state.globalAlert * 0.03);
      if(bot.firewall <= 1) prob = Math.max(prob, 0.45);
      // increase chance slightly by level of player
      prob += Math.min(0.08, (p.level - 1) * 0.02);
      // clamp
      prob = Math.max(0.02, Math.min(0.95, prob));
      // random roll
      const roll = Math.random();
      const success = roll < prob;
      if(success){
        const rew = bot.rewards || {};
        p.compute = +(p.compute + (rew.compute||0)).toFixed(2);
        p.bandwidth = +(p.bandwidth + (rew.bandwidth||0)).toFixed(2);
        p.coins = +(p.coins + (rew.coins||0)).toFixed(2);
        if(p.compute + p.bandwidth + p.coins > p.level * 6) p.level += 1;
        // deliver fragment
        this.addFragment(bot.fragment, bot.id);
        // slight chance of rare drop
        if(Math.random() < 0.06) {
          const rare = 'util-market-token';
          if(!p.items.includes(rare)) p.items.push(rare);
        }
        this.save();
        return {ok:true, success:true, bot, reward:rew, fragment:bot.fragment, prob:prob};
      } else {
        // fail: increase alert, possible fragment loss
        this.state.globalAlert = Math.min(100, this.state.globalAlert + Math.ceil(bot.traceRisk/10));
        const loss = +(Math.random() * 0.25 * p.coins).toFixed(2);
        p.coins = Math.max(0, +(p.coins - loss).toFixed(2));
        // chance to lose a fragment
        if(Math.random() < 0.12 && p.fragments.length > 0){
          const idx = Math.floor(Math.random()*p.fragments.length);
          p.fragments.splice(idx,1);
        }
        this.save();
        return {ok:true, success:false, bot, loss, prob:prob};
      }
    }

    // Bot autonomous behavior
    botTick(){
      const now = Date.now();
      this.state.bots.forEach(bot => {
        if(bot.nextActivity && bot.nextActivity <= now){
          // random event: either level up, become honeypot, or counter-attack
          const r = Math.random();
          if(r < 0.25){
            bot.level = (bot.level||1) + 1;
            bot.firewall = Math.min(6, bot.firewall + 1);
            bot.encryption = Math.min(6, bot.encryption + 1);
            // record
            this._logAuto(`Bot ${bot.name} increased defenses (L${bot.firewall}/${bot.encryption}).`);
          } else if(r < 0.45){
            bot.isHoneypot = true;
            this._logAuto(`Bot ${bot.name} activated honeypot.`);
          } else {
            // minor counter-attack
            const p = this.getPlayer();
            const loss = +(Math.random() * 0.15 * p.coins).toFixed(2);
            p.coins = Math.max(0, +(p.coins - loss).toFixed(2));
            this.state.globalAlert = Math.min(100, this.state.globalAlert + 3);
            this._logAuto(`Bot ${bot.name} launched counter-attack: -₿${loss}`);
          }
          // schedule next
          bot.nextActivity = now + 20000 + Math.random()*50000;
        }
      });
      this.save();
    }

    _logAuto(text){
      // save event in state for UI to read
      if(!this.state.autoEvents) this.state.autoEvents = [];
      this.state.autoEvents.push({text, time:Date.now()});
      if(this.state.autoEvents.length > 50) this.state.autoEvents.shift();
    }

    prepareAccess(origin){
      const rec = this.state.originRecords[origin];
      if(!rec) return {ok:false,msg:'Origin не найден'};
      const p = this.getPlayer();
      if(p.level < rec.authLevel) return {ok:false,msg:`Требуется уровень ${rec.authLevel}`};
      const unUsed = p.fragments.filter(f=>!f.used).length;
      if(unUsed < 2) return {ok:false,msg:'Недостаточно фрагментов'};
      if(!p.items.includes('util-forensickit')) return {ok:false,msg:'Требуется Forensic Kit'};
      const token = 'AUTH-' + Math.random().toString(36).substr(2,6).toUpperCase();
      p.authTokens[origin] = {token, expire: Date.now() + 7*60*1000};
      rec.status = 'READY';
      this.save();
      return {ok:true,token};
    }

    openPort(origin, token){
      const rec = this.state.originRecords[origin];
      if(!rec) return {ok:false,msg:'Origin не найден'};
      const p = this.getPlayer();
      const stored = p.authTokens[origin];
      if(!stored || stored.token !== token) return {ok:false,msg:'Неверный токен'};
      if(stored.expire < Date.now()) return {ok:false,msg:'Токен истёк'};
      const chanceFail = Math.min(0.7, 0.15 + (this.state.globalAlert/120));
      if(Math.random() < chanceFail){
        this.state.globalAlert = Math.min(100, this.state.globalAlert + 18);
        const available = p.fragments.filter(f=>!f.used);
        if(available.length){
          const idx = Math.floor(Math.random()*available.length);
          const rem = available[idx];
          const pos = p.fragments.indexOf(rem);
          if(pos >= 0) p.fragments.splice(pos,1);
        }
        this.save();
        return {ok:false,msg:'RemoteGuard сработал. Фрагмент утерян, тревога повышена.'};
      }
      const frag = 'ORIGIN-01';
      this.addFragment(frag, 'origin:'+origin);
      rec.status = 'OPEN';
      delete p.authTokens[origin];
      this.save();
      return {ok:true,frag,msg:`Доступ открыт. Фрагмент ${frag} добавлен.`};
    }

    activatePackage(codesRaw){
      // normalize codes: accept with/without dashes, case-insensitive
      const codes = codesRaw.map(c => String(c).replace(/[^A-Za-z0-9]/g,'').toUpperCase());
      const pkg = this.state.packages.find(p=> p.code.length === codes.length && p.code.every(c=>codes.includes(c)));
      if(!pkg) return {ok:false,msg:'Комбинация не распознана'};
      if(!this.hasFragments(pkg.code)) return {ok:false,msg:'Не хватает фрагментов'};
      this.consumeFragments(pkg.code);
      const p = this.getPlayer();
      if(pkg.effect === 'ignore_firewall<=3'){
        this.state.activeBuffs.blackice = {until: Date.now() + (pkg.cd*1000)};
      } else if(pkg.effect === 'passive_income'){
        this.state.activeBuffs.phantom = {until: Date.now() + (5*60*1000), rate:0.4};
      } else if(pkg.effect === '+compute_instant'){
        p.compute = +(p.compute + 3).toFixed(2);
      } else if(pkg.effect === '+loot_next'){
        this.state.activeBuffs.firestorm = {count:1, until: Date.now() + (60*60*1000)};
      } else if(pkg.effect === 'final_unlock'){
        // final unlock flag
        this.state.activeBuffs.final_unlocked = {time: Date.now()};
      }
      this.save();
      return {ok:true,pkg};
    }

    traceHacker(){
      const p = this.getPlayer();
      const have = p.fragments.map(f=>f.code);
      const critical = ['AB12','9F3X','Z0NE','K7QZ'];
      const ok = critical.every(c=>have.includes(c));
      if(!ok) return {ok:false,msg:'Недостаточно улик для трассировки.'};
      return {ok:true,alias:'ZERO_N0DE',location:'DarkGrid / Sector 7',protection:'Firewall L5 / Encryption L4 / AI Countermeasures'};
    }

    tick(){
      const p = this.getPlayer();
      const ph = this.state.activeBuffs.phantom;
      if(ph && ph.until > Date.now()){
        p.coins = +(p.coins + ph.rate).toFixed(2);
      } else if(ph && ph.until <= Date.now()){
        delete this.state.activeBuffs.phantom;
      }
      // expire buffs
      if(this.state.activeBuffs.blackice && this.state.activeBuffs.blackice.until <= Date.now()) delete this.state.activeBuffs.blackice;
      if(this.state.activeBuffs.firestorm && this.state.activeBuffs.firestorm.until <= Date.now()) delete this.state.activeBuffs.firestorm;
      // bot autonomous behavior
      this.botTick();
      this.save();
    }

    // IRL card submit mapping
    submitIRL(code){
      const k = String(code||'').trim().toUpperCase();
      // mapping
      const map = {
        'IRL-NEON-42': {fragment:'9F3X',msg:'IRL:NEON-42 accepted — fragment 9F3X added.'},
        'IRL-BOB-01': {fragment:'AB12',msg:'IRL:BOB-01 accepted — fragment AB12 added.'}
      };
      if(map[k]){
        this.addFragment(map[k].fragment,'IRL:'+k);
        return {ok:true,msg:map[k].msg};
      }
      return {ok:false,msg:'IRL код не распознан.'};
    }
  }

  window.GameLogic = GameLogic;
})();
