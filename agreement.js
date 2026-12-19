'use strict';
(() => {
  // Existing installations only. Leave initial registration behind consent.
  const workers = navigator.serviceWorker;
  if (workers?.controller) {
    let untouched = true;
    for (const type of ['pointerdown','keydown','input','click','scroll','paste']) {
      window.addEventListener(type, () => { untouched = false; }, {capture:true,once:true});
    }
    workers.addEventListener('controllerchange', () => {
      // Never replace an active session, shared link, campaign or editor.
      if (workers.controller && untouched && !location.search && !location.hash &&
          /\/(index\.html)?$/.test(location.pathname) &&
          document.querySelector('.cp-landing [data-flow="cp-issues"]') &&
          !document.querySelector('dialog[open]')) location.reload();
    }, {once:true});
    let last = 0;
    const check = () => {
      if (document.hidden || !navigator.onLine || Date.now()-last < 60000) return;
      last = Date.now();
      workers.getRegistration().then(reg => reg?.update()).catch(() => {});
    };
    window.addEventListener('online', check);
    document.addEventListener('visibilitychange', check);
    setInterval(check, 15*60*1000);
  }
  const entry = document.getElementById('opening-agreement');
  const version = document.documentElement.dataset.webAgreement;
  // The existing privacy menu clears this key. Old informational notices have a different value.
  const storageKey = 'civicpost-notice-v1';

  function openApp(moveFocus) {
    const template = document.getElementById('civicpost-app');
    const shell = template.content;
    const scripts = Array.from(shell.querySelectorAll('script[src]'), placeholder => {
      const script = document.createElement('script');
      script.async = false;
      script.src = placeholder.getAttribute('src');
      placeholder.remove();
      return script;
    });
    if (moveFocus) {
      scripts[scripts.length - 1].addEventListener('load', () => {
        if (document.activeElement === document.body) document.getElementById('panel')?.focus();
      });
    }
    entry.replaceWith(shell);
    template.remove();
    for (const script of scripts) document.head.appendChild(script);
  }

  let remembered = false;
  try { remembered = localStorage.getItem(storageKey) === version; } catch {}
  if (remembered) {
    openApp(false);
    return;
  }

  const accept = document.getElementById('agreement-accept');
  const decline = document.getElementById('agreement-decline');
  const choice = document.getElementById('agreement-choice');
  const declined = document.getElementById('agreement-declined');
  accept.disabled = decline.disabled = false;
  accept.addEventListener('click', () => {
    try { localStorage.setItem(storageKey, version); } catch {}
    openApp(true);
  });
  decline.addEventListener('click', () => {
    choice.hidden = true;
    declined.hidden = false;
    declined.querySelector('p').focus();
  });
  document.getElementById('agreement-review').addEventListener('click', () => {
    declined.hidden = true;
    choice.hidden = false;
    accept.focus();
  });
})();
