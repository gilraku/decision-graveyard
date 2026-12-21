(() => {
  const modal = document.getElementById('modal');
  const confirmDlg = document.getElementById('confirm');
  const toast = document.getElementById('toast');
  let toastTimer;

  const showToast = (message) => {
    if (!message) return;
    document.getElementById('toast-text').textContent = message;
    if (!toast.matches(':popover-open')) toast.showPopover();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.hidePopover(), 4000);
  };

  showToast(toast.dataset.flash);

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-modal]')) modal.close();
  });

  modal.addEventListener('close', () => {
    document.getElementById('modal-body').replaceChildren();
  });

  if (modal.hasAttribute('data-server-open')) {
    modal.removeAttribute('open');
    modal.showModal();
    const url = new URL(location.href);
    url.searchParams.delete('edit');
    history.replaceState(null, '', url);
  }

  document.body.addEventListener('htmx:confirm', (e) => {
    const question = e.detail.ctx?.confirm;
    if (!question) return;
    e.preventDefault();
    document.getElementById('confirm-text').textContent = question;
    confirmDlg.returnValue = '';
    confirmDlg.addEventListener(
      'close',
      () => {
        if (confirmDlg.returnValue === 'ok') e.detail.issueRequest();
        else e.detail.dropRequest();
      },
      { once: true },
    );
    confirmDlg.showModal();
  });

  const syncNav = () => {
    const view = new URLSearchParams(location.search).get('view') || 'graveyard';
    for (const a of document.querySelectorAll('#site-nav a')) {
      const active = new URL(a.href).searchParams.get('view') === view;
      a.classList.toggle('is-active', active);
      if (active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
  };

  document.addEventListener('htmx:after:history:update', syncNav);
  document.body.addEventListener('closeModal', () => modal.close());
  document.body.addEventListener('toast', (e) => showToast(e.detail.value));

  document.addEventListener('htmx:after:swap', (e) => {
    const target = e.detail.ctx?.target;
    if (target?.id === 'main-content') {
      syncNav();
      window.scrollTo(0, 0);
    }
    if (target?.id === 'modal-body' && !modal.open) {
      modal.showModal();
    }
  });

  document.addEventListener('htmx:response:error', (e) => {
    const status = e.detail.ctx?.response?.status;
    if (status === 422) return;
    showToast(
      status === 404
        ? 'Nisan tidak ditemukan. Mungkin sudah dihapus.'
        : 'Terjadi gangguan. Muat ulang halaman, lalu coba lagi.',
    );
  });

  document.addEventListener('htmx:error', () => {
    showToast('Tidak bisa terhubung ke server. Periksa koneksi, lalu coba lagi.');
  });
})();
