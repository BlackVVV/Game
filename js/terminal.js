// terminal.js — lightweight CLI with history and registration
(function(){
  class Terminal {
    constructor(outputEl, inputEl, opts = {}){
      this.outputEl = outputEl;
      this.inputEl = inputEl;
      this.history = [];
      this.histPos = -1;
      this.commands = {};
      this.maxLines = opts.maxLines || 1200;
      this._bind();
    }

    _bind(){
      this.inputEl.addEventListener('keydown', (e)=>{
        if(e.key === 'Enter'){
          const raw = this.inputEl.value.trim();
          this.inputEl.value = '';
          if(raw === '') return;
          this.printPrompt(raw);
          this._addHistory(raw);
          this.execute(raw);
        } else if(e.key === 'ArrowUp'){
          if(this.history.length === 0) return;
          this.histPos = Math.min(this.history.length - 1, Math.max(0, this.histPos + 1));
          this.inputEl.value = this.history[this.histPos] || '';
          e.preventDefault();
        } else if(e.key === 'ArrowDown'){
          if(this.history.length === 0) return;
          this.histPos = Math.max(-1, this.histPos - 1);
          this.inputEl.value = this.histPos === -1 ? '' : this.history[this.histPos];
          e.preventDefault();
        }
      });
    }

    _addHistory(line){
      this.history.unshift(line);
      if(this.history.length > 400) this.history.length = 400;
      this.histPos = -1;
    }

    register(name, fn, help){
      this.commands[name] = {fn, help: help || ''};
    }

    execute(raw){
      const parts = raw.split(' ').filter(Boolean);
      const cmd = parts[0];
      const args = parts.slice(1);
      if(this.commands[cmd]){
        try{
          this.commands[cmd].fn(cmd, args, raw);
        }catch(err){
          this.printSystem('[ERROR] Ошибка: ' + (err && err.message ? err.message : err));
        }
      } else {
        this.printSystem('Неизвестная команда: ' + cmd + '. Введите help.');
      }
    }

    printPrompt(text){
      const line = document.createElement('div');
      line.className = 'term-line';
      line.textContent = '> ' + text;
      this._append(line);
    }

    print(text, cls){
      const line = document.createElement('div');
      line.className = 'term-line';
      if(cls) line.classList.add(cls);
      line.textContent = text;
      this._append(line);
    }

    printSystem(text){
      const line = document.createElement('div');
      line.className = 'term-line sys';
      line.textContent = text;
      this._append(line);
    }

    _append(el){
      this.outputEl.appendChild(el);
      while(this.outputEl.children.length > this.maxLines){
        this.outputEl.removeChild(this.outputEl.firstChild);
      }
      this.outputEl.scrollTop = this.outputEl.scrollHeight;
    }

    clear(){
      this.outputEl.innerHTML = '';
    }

    help(){
      const keys = Object.keys(this.commands).sort();
      this.printSystem('Доступные команды:');
      keys.forEach(k=>{
        this.print(`${k} — ${this.commands[k].help || ''}`);
      });
    }
  }

  window.Terminal = Terminal;
})();
