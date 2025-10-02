// js/boot.js
document.addEventListener('DOMContentLoaded', () => {
  const bootScreen = document.getElementById('boot-screen');
  const progressBar = document.querySelector('.progress-bar');
  const initScreen = document.getElementById('init-screen');
  const initLog = document.getElementById('init-log');
  const loginScreen = document.getElementById('login-screen');

  function setVisible(el, visible) {
    if (!el) return;
    if (visible) {
      el.style.display = '';
      el.setAttribute('aria-hidden', 'false');
    } else {
      el.style.display = 'none';
      el.setAttribute('aria-hidden', 'true');
    }
  }

  // Анимация полосы загрузки
  function animateProgress(duration = 3200) {
    return new Promise((resolve) => {
      progressBar.style.transition = `width ${duration}ms linear`;
      progressBar.style.width = '0%';

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          progressBar.style.width = '100%';

          const onEnd = () => {
            progressBar.removeEventListener('transitionend', onEnd);
            resolve();
          };
          progressBar.addEventListener('transitionend', onEnd);

          // fallback на случай, если transitionend не сработает
          setTimeout(() => resolve(), duration + 200);
        });
      });
    });
  }

  // Вывод строк инициализации
  function showInitLines(lines) {
    return new Promise((resolve) => {
      let i = 0;
      initLog.style.color = '#00ff7a'; // ярко-зелёный
      initLog.textContent = '';

      function nextLine() {
        if (i < lines.length) {
          initLog.textContent += lines[i] + '\n';
          initLog.scrollTop = initLog.scrollHeight;
          i++;
          setTimeout(nextLine, 500);
        } else {
          setTimeout(resolve, 1000);
        }
      }
      nextLine();
    });
  }

  async function bootSequence() {
    try {
      // показать boot
      setVisible(bootScreen, true);
      setVisible(initScreen, false);
      setVisible(loginScreen, false);

      await animateProgress(3000);

      // показать init
      setVisible(bootScreen, false);
      setVisible(initScreen, true);

      const lines = [
        "Initializing CyberOS v1.0...",
        "Loading kernel modules: [OK]",
        "Checking system integrity: [OK]",
        "Mounting /root/...",
        "Network interface up",
        "Starting core services...",
        "Loading user-space daemons...",
        "Kernel: stable",
        "Boot complete."
      ];

      await showInitLines(lines);

      // показать логин
      setVisible(initScreen, false);
      setVisible(loginScreen, true);

      const userInput = document.getElementById('username');
      if (userInput) userInput.focus();
    } catch (err) {
      console.error("Boot error:", err);
      setVisible(bootScreen, false);
      setVisible(initScreen, false);
      setVisible(loginScreen, true);
    }
  }

  bootSequence();
});
