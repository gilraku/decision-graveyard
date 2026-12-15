(() => {
  const modal = document.getElementById('modal');
  const confirmDlg = document.getElementById('confirm');
  const toastEl = document.getElementById('toast');
  const toastTextEl = document.getElementById('toast-text');
  const announcer = document.getElementById('announcer');
  const canPopover = Object.hasOwn(HTMLElement.prototype, 'popover');

  const announce = (message) => {
    if (!message) return;
    if (typeof document.ariaNotify === 'function') {
      document.ariaNotify(message);
      return;
    }
    announcer.textContent = '';
    requestAnimationFrame(() => { announcer.textContent = message; });
  };

  let toastTimer;
  let pendingToast = null;
  let modalClosing = false;
  let lastFocusBeforeToast = null;

  const hideToast = () => {
    clearTimeout(toastTimer);
    if (canPopover) {
      if (toastEl.matches(':popover-open')) toastEl.hidePopover();
    } else {
      toastEl.classList.remove('is-visible');
    }
  };

  const scheduleToastHide = () => {
    clearTimeout(toastTimer);
    if (toastEl.matches(':focus-within, :hover')) return;
    toastTimer = setTimeout(() => {
      if (!toastEl.matches(':focus-within, :hover')) hideToast();
    }, 4000);
  };

  const showToast = (message) => {
    if (!message) return;
    if (modalClosing) {
      pendingToast = message;
      return;
    }
    clearTimeout(toastTimer);
    toastTextEl.textContent = message;
    announce(message);
    if (canPopover) {
      if (!toastEl.matches(':popover-open')) toastEl.showPopover();
    } else {
      toastEl.classList.add('is-visible');
    }
    scheduleToastHide();
  };

  toastEl.addEventListener('focusin', (e) => {
    clearTimeout(toastTimer);
    if (!lastFocusBeforeToast && e.relatedTarget instanceof HTMLElement && !toastEl.contains(e.relatedTarget)) {
      lastFocusBeforeToast = e.relatedTarget;
    }
  });
  toastEl.addEventListener('pointerenter', () => clearTimeout(toastTimer));
  toastEl.addEventListener('focusout', () => {
    if (!toastEl.matches(':focus-within')) scheduleToastHide();
  });
  toastEl.addEventListener('pointerleave', scheduleToastHide);

  toastEl.addEventListener('toggle', (e) => {
    if (e.newState !== 'closed') return;
    clearTimeout(toastTimer);
    if (document.activeElement === document.body || !document.activeElement) {
      (lastFocusBeforeToast?.isConnected ? lastFocusBeforeToast : document.getElementById('main-content'))?.focus();
    }
    lastFocusBeforeToast = null;
  });

  if (!canPopover) {
    toastEl.querySelector('.toast__close')?.addEventListener('click', hideToast);
  }
  showToast(announcer.dataset.flash);

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, d) => {
      const r = d.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const d of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      d.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, d); });
      d.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, d)) d.close(); });
    }
  }

  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('button[commandfor][command="request-close"], button[commandfor][command="close"]');
      const target = btn && document.getElementById(btn.getAttribute('commandfor'));
      if (target instanceof HTMLDialogElement && target.open) target.close();
    });
  }

  const openModal = () => {
    modalClosing = false;
    if (!modal.open) modal.showModal();
  };
  const closeModal = () => {
    if (!modal.open) return;
    modalClosing = true;
    modal.close();
  };

  if (modal.hasAttribute('data-server-open')) {
    modal.removeAttribute('open');
    openModal();
    const url = new URL(location.href);
    url.searchParams.delete('edit');
    history.replaceState(null, '', url);
  }

  modal.addEventListener('close', () => {
    modalClosing = false;
    document.getElementById('modal-body').replaceChildren();
    if (pendingToast) {
      const msg = pendingToast;
      pendingToast = null;
      setTimeout(() => showToast(msg), 150);
    }
  });

  const askConfirm = (text) => new Promise((resolve) => {
    document.getElementById('confirm-text').textContent = text;
    confirmDlg.returnValue = '';
    confirmDlg.addEventListener('close', () => {
      const ok = confirmDlg.returnValue === 'ok';
      confirmDlg.returnValue = '';
      resolve(ok);
    }, { once: true });
    confirmDlg.showModal();
  });

  document.body.addEventListener('htmx:confirm', (e) => {
    const question = e.detail.ctx?.confirm;
    if (!question) return;
    e.preventDefault();
    askConfirm(question).then((ok) => (ok ? e.detail.issueRequest() : e.detail.dropRequest()));
  });

  const syncAria = (el) => {
    if (!el.matches?.('input, select, textarea')) return;
    if (el.matches(':user-invalid')) el.setAttribute('aria-invalid', 'true');
    else if (!el.closest('.field')?.querySelector('.field__error')) el.setAttribute('aria-invalid', 'false');
  };
  const initValidation = (root = document) => root.querySelectorAll('input, select, textarea').forEach(syncAria);
  initValidation();

  const clearFieldError = (target) => {
    const field = target.closest?.('.field');
    if (!field) return;
    const err = field.querySelector('.field__error');
    if (err && target.validity?.valid) {
      err.remove();
      field.querySelectorAll('input, select, textarea').forEach((ctrl) => {
        ctrl.removeAttribute('aria-describedby');
        syncAria(ctrl);
      });
    } else {
      syncAria(target);
    }
  };

  document.addEventListener('blur', (e) => syncAria(e.target), true);
  document.addEventListener('input', (e) => clearFieldError(e.target));
  document.addEventListener('change', (e) => {
    clearFieldError(e.target);
    if (e.target?.id === 'sort-select' && !window.htmx) {
      const view = e.target.dataset.view || 'graveyard';
      location.assign(`index.php?view=${encodeURIComponent(view)}&sort=${encodeURIComponent(e.target.value)}`);
    }
  });
  document.addEventListener('invalid', (e) => syncAria(e.target), true);
  document.addEventListener('reset', (e) => {
    if (e.target instanceof HTMLFormElement) setTimeout(() => initValidation(e.target));
  }, true);

  document.addEventListener('htmx:before:request', (e) => {
    e.detail.ctx?.sourceElement?.closest?.('form')?.setAttribute('aria-busy', 'true');
  });
  document.addEventListener('htmx:finally:request', (e) => {
    e.detail.ctx?.sourceElement?.closest?.('form')?.removeAttribute('aria-busy');
  });

  document.addEventListener('htmx:before:swap', (e) => {
    const { target, sourceElement } = e.detail.ctx || {};
    if (!target?.classList?.contains('card') || !target.contains(document.activeElement)) return;
    const sibling = target.nextElementSibling?.classList.contains('card')
      ? target.nextElementSibling
      : target.previousElementSibling?.classList.contains('card')
        ? target.previousElementSibling
        : null;
    const focusTarget = sibling?.querySelector('button, a[href]') || document.getElementById('yard-title');
    sourceElement?.addEventListener('htmx:finally:swap', () => {
      if (document.activeElement === document.body || !document.activeElement) {
        (focusTarget?.isConnected ? focusTarget : document.getElementById('yard-title'))?.focus();
      }
    }, { once: true });
  });

  const syncNav = () => {
    const view = new URLSearchParams(location.search).get('view') || 'graveyard';
    for (const a of document.querySelectorAll('#site-nav a')) {
      const active = (new URL(a.href).searchParams.get('view') || 'graveyard') === view;
      a.classList.toggle('is-active', active);
      if (active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
  };

  document.addEventListener('htmx:after:history:update', syncNav);
  document.body.addEventListener('closeModal', closeModal);
  document.body.addEventListener('toast', (e) => showToast(e.detail.value));

  document.addEventListener('htmx:after:swap', (e) => {
    const ctx = e.detail.ctx;
    if (ctx?.target?.id === 'main-content') {
      syncNav();
      initValidation(ctx.target);
      if (ctx.request?.headers?.['HX-Boosted'] === 'true' && window.scrollY > 0) {
        window.scrollTo(0, 0);
      }
    }
    if (ctx?.target?.id === 'modal-body') {
      initValidation(modal);
      openModal();
      modal.querySelector('[autofocus]')?.focus();
    }
    if (ctx?.hx?.retarget) {
      const form = document.querySelector(ctx.hx.retarget);
      if (form) initValidation(form);
      document.querySelector(`${ctx.hx.retarget} [aria-invalid="true"]`)?.focus();
    }
    const buryForm = document.getElementById('bury-form');
    if (buryForm) initValidation(buryForm);

    if (ctx?.sourceElement?.id === 'sort-select') {
      const optLabel = ctx.sourceElement.selectedOptions?.[0]?.textContent?.trim();
      const countText = document.getElementById('count-badge')?.textContent?.trim();
      if (optLabel) announce(`Diurutkan berdasarkan ${optLabel}${countText ? `, ${countText}` : ''}.`);
    }

    for (const card of document.querySelectorAll('.card.is-new')) {
      if (card.getAnimations?.().length === 0) card.classList.remove('is-new');
    }
  });

  document.body.addEventListener('animationend', (e) => {
    if (e.target.classList?.contains('is-new')) e.target.classList.remove('is-new');
  });

  document.addEventListener('htmx:response:error', (e) => {
    const status = e.detail.ctx?.response?.status;
    if (status === 422) return;
    const msg = status === 419
      ? 'Sesi kedaluwarsa. Muat ulang halaman, lalu coba lagi.'
      : status === 404
        ? 'Nisan tidak ditemukan. Mungkin sudah dihapus.'
        : status >= 500
          ? 'Terjadi gangguan pada server. Coba beberapa saat lagi.'
          : 'Server menolak permintaan. Muat ulang halaman, lalu coba lagi.';
    showToast(msg);
  });
  document.addEventListener('htmx:error', () => {
    showToast('Tidak bisa terhubung ke server. Periksa koneksi, lalu coba lagi.');
  });
})();
