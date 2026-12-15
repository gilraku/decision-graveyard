(() => {
  const modal = document.getElementById('modal');
  const confirmDlg = document.getElementById('confirm');
  const toastEl = document.getElementById('toast');
  const toastTextEl = document.getElementById('toast-text');
  const announcer = document.getElementById('announcer');
  const canPopover = Object.hasOwn(HTMLElement.prototype, 'popover');

  let supportsDisplayTransition;
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
      return false;
    }
    const probe = document.createElement('div');
    probe.style.setProperty('transition', 'display 1s allow-discrete', 'important');
    probe.style.display = 'block';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
  }

  async function waitAnimations(el, timeoutMs = 1000) {
    const anims = el.getAnimations?.({ subtree: true }) || [];
    if (!anims.length) return;
    await Promise.race([
      Promise.allSettled(anims.map((a) => a.finished)),
      new Promise((r) => setTimeout(r, timeoutMs)),
    ]);
  }

  async function closeTopLayer(el) {
    if (!el) return;
    const isDialog = el instanceof HTMLDialogElement;
    if (isDialog && !el.open) return;
    if (!isDialog && canPopover && !el.matches(':popover-open')) return;
    if (!isDialog && !canPopover && !el.classList.contains('is-visible')) return;

    if (!supportsTopLayerExit()) {
      el.setAttribute('data-closing', '');
      await waitAnimations(el);
      if (!el.hasAttribute('data-closing')) return;
      el.removeAttribute('data-closing');
    }

    if (isDialog) {
      if (el.open) el.close();
    } else if (canPopover) {
      if (el.matches(':popover-open')) el.hidePopover();
    } else {
      el.classList.remove('is-visible');
    }
  }

  function announce(message) {
    if (!message) return;
    if (typeof document.ariaNotify === 'function') {
      document.ariaNotify(message);
      return;
    }
    announcer.textContent = '';
    requestAnimationFrame(() => { announcer.textContent = message; });
  }

  let toastTimer;
  let pendingToast = null;
  let modalClosing = false;
  let lastFocusBeforeToast = null;

  function scheduleToastHide() {
    clearTimeout(toastTimer);
    if (toastEl.matches(':focus-within, :hover')) return;
    toastTimer = setTimeout(() => {
      if (toastEl.matches(':focus-within, :hover')) return;
      closeTopLayer(toastEl);
    }, 4000);
  }

  function showToast(message) {
    if (!message) return;
    if (modalClosing) {
      pendingToast = message;
      return;
    }
    clearTimeout(toastTimer);
    toastEl.removeAttribute('data-closing');
    toastTextEl.textContent = message;
    announce(message);

    if (canPopover) {
      if (!toastEl.matches(':popover-open')) toastEl.showPopover();
    } else {
      toastEl.classList.add('is-visible');
    }
    scheduleToastHide();
  }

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
    if (e.newState === 'closed') {
      clearTimeout(toastTimer);
      toastEl.removeAttribute('data-closing');
      if (document.activeElement === document.body || !document.activeElement) {
        (lastFocusBeforeToast?.isConnected ? lastFocusBeforeToast : document.getElementById('main-content'))?.focus();
      }
      lastFocusBeforeToast = null;
    }
  });

  if (!canPopover) {
    toastEl.querySelector('.toast__close')?.addEventListener('click', () => {
      clearTimeout(toastTimer);
      closeTopLayer(toastEl);
    });
  }

  showToast(announcer.dataset.flash);

  for (const d of [modal, confirmDlg]) {
    d.addEventListener('cancel', (e) => {
      if (supportsTopLayerExit()) return;
      e.preventDefault();
      closeTopLayer(d);
    });
  }

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, d) => {
      const r = d.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const d of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      d.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, d); });
      d.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, d)) closeTopLayer(d);
      });
    }
  }

  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('button[commandfor][command="request-close"], button[commandfor][command="close"]');
      if (!btn) return;
      const target = document.getElementById(btn.getAttribute('commandfor'));
      if (target instanceof HTMLDialogElement && target.open) closeTopLayer(target);
    });
  }

  const openModal = () => {
    modalClosing = false;
    modal.removeAttribute('data-closing');
    if (!modal.open) modal.showModal();
  };
  const closeModal = () => {
    if (!modal.open) return;
    modalClosing = true;
    closeTopLayer(modal);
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

  function askConfirm(text) {
    return new Promise((resolve) => {
      document.getElementById('confirm-text').textContent = text;
      confirmDlg.returnValue = '';
      confirmDlg.removeAttribute('data-closing');
      confirmDlg.addEventListener('close', () => {
        const ok = confirmDlg.returnValue === 'ok';
        confirmDlg.returnValue = '';
        resolve(ok);
      }, { once: true });
      confirmDlg.showModal();
    });
  }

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

  const initValidation = (root = document) => {
    root.querySelectorAll('input, select, textarea').forEach(syncAria);
  };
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
  document.addEventListener('change', (e) => clearFieldError(e.target));
  document.addEventListener('invalid', (e) => syncAria(e.target), true);
  document.addEventListener('reset', (e) => {
    if (!(e.target instanceof HTMLFormElement)) return;
    setTimeout(() => initValidation(e.target));
  }, true);

  document.addEventListener('submit', (e) => {
    if (e.target instanceof HTMLFormElement && e.target.classList.contains('htmx-request')) {
      e.preventDefault();
    }
  }, true);

  document.addEventListener('htmx:before:request', (e) => {
    const form = e.detail.ctx?.sourceElement?.closest?.('form');
    if (form) form.setAttribute('aria-busy', 'true');
  });
  document.addEventListener('htmx:finally:request', (e) => {
    const form = e.detail.ctx?.sourceElement?.closest?.('form');
    if (form) form.removeAttribute('aria-busy');
  });

  document.addEventListener('htmx:before:swap', (e) => {
    const ctx = e.detail.ctx;
    const target = ctx?.target;
    if (target?.classList?.contains('card') && target.contains(document.activeElement)) {
      const sibling = target.nextElementSibling?.classList.contains('card')
        ? target.nextElementSibling
        : target.previousElementSibling?.classList.contains('card')
          ? target.previousElementSibling
          : null;
      const focusTarget = sibling
        ? sibling.querySelector('button, a[href]')
        : document.getElementById('yard-title');
      ctx?.sourceElement?.addEventListener('htmx:finally:swap', () => {
        if (document.activeElement === document.body || !document.activeElement) {
          (focusTarget?.isConnected ? focusTarget : document.getElementById('yard-title'))?.focus();
        }
      }, { once: true });
    }
  });

  document.body.addEventListener('closeModal', closeModal);
  document.body.addEventListener('toast', (e) => showToast(e.detail.value));

  document.addEventListener('htmx:after:swap', (e) => {
    const ctx = e.detail.ctx;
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
      const sel = ctx.sourceElement;
      const optLabel = sel.selectedOptions?.[0]?.textContent?.trim();
      const countText = document.getElementById('count-badge')?.textContent?.trim();
      if (optLabel) {
        announce(`Diurutkan berdasarkan ${optLabel}${countText ? `, ${countText}` : ''}.`);
      }
    }

    for (const card of document.querySelectorAll('.card.is-new')) {
      if (card.getAnimations?.().length === 0) card.classList.remove('is-new');
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target?.id === 'sort-select' && !window.htmx) {
      const view = e.target.dataset.view || 'graveyard';
      location.assign(`index.php?view=${encodeURIComponent(view)}&sort=${encodeURIComponent(e.target.value)}`);
    }
  });

  document.body.addEventListener('animationend', (e) => {
    if (e.target.classList?.contains('is-new')) e.target.classList.remove('is-new');
  });

  document.addEventListener('htmx:response:error', (e) => {
    const status = e.detail.ctx?.response?.status;
    if (status === 422) return;
    if (status === 419) {
      showToast('Sesi kedaluwarsa. Muat ulang halaman, lalu coba lagi.');
    } else if (status === 404) {
      showToast('Nisan tidak ditemukan. Mungkin sudah dihapus.');
    } else if (status >= 500) {
      showToast('Terjadi gangguan pada server. Coba beberapa saat lagi.');
    } else {
      showToast('Server menolak permintaan. Muat ulang halaman, lalu coba lagi.');
    }
  });
  document.addEventListener('htmx:error', () => {
    showToast('Tidak bisa terhubung ke server. Periksa koneksi, lalu coba lagi.');
  });
})();
