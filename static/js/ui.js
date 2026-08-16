/**
 * ui.js — UI utilities for Air Canvas AI
 * Toast notifications, sidebar mobile toggle, misc helpers.
 */

'use strict';

// ── Toast System ──────────────────────────────────────────────
const AirCanvasUI = {
  /**
   * Show a Bootstrap toast notification.
   * @param {string} message
   * @param {'success'|'danger'|'warning'|'info'} type
   * @param {number} duration ms
   */
  showToast(message, type = 'info', duration = 4000) {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const icons = {
      success: 'bi-check-circle-fill text-success',
      danger: 'bi-exclamation-circle-fill text-danger',
      warning: 'bi-exclamation-triangle-fill text-warning',
      info: 'bi-info-circle-fill text-info',
    };
    const titles = {
      success: 'Success',
      danger: 'Error',
      warning: 'Warning',
      info: 'Info',
    };

    const id = `toast-${Date.now()}`;
    const html = `
      <div class="toast ac-toast" id="${id}" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="toast-header">
          <span class="toast-icon me-2"><i class="bi ${icons[type] || icons.info}"></i></span>
          <strong class="me-auto">${titles[type] || 'Info'}</strong>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast" aria-label="Close"></button>
        </div>
        <div class="toast-body">${message}</div>
      </div>`;

    container.insertAdjacentHTML('beforeend', html);
    const el = document.getElementById(id);
    const toast = new bootstrap.Toast(el, { delay: duration, autohide: true });
    toast.show();

    el.addEventListener('hidden.bs.toast', () => el.remove());
  },

  /**
   * Confirm dialog using Bootstrap modal.
   */
  confirm(message, onConfirm, onCancel) {
    // Simple browser confirm fallback (we use modals in templates instead)
    if (window.confirm(message)) {
      onConfirm?.();
    } else {
      onCancel?.();
    }
  },
};

// ── Expose globally ───────────────────────────────────────────
window.AirCanvasUI = AirCanvasUI;

// ── Navbar active state ───────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Highlight active nav link based on current path
  const path = window.location.pathname;
  document.querySelectorAll('.nav-link').forEach(link => {
    if (link.getAttribute('href') && path.startsWith(link.getAttribute('href')) &&
        link.getAttribute('href') !== '/') {
      link.classList.add('active');
    }
  });

  // Mobile sidebar toggle for canvas page
  const sidebarToggle = document.getElementById('btnSidebarToggle');
  const sidebar = document.getElementById('canvasSidebar');
  if (sidebarToggle && sidebar) {
    if (window.innerWidth < 768) {
      sidebarToggle.addEventListener('click', () => {
        sidebar.classList.toggle('mobile-open');
      });
      // Close sidebar when clicking canvas main area on mobile
      document.getElementById('canvasMain')?.addEventListener('click', (e) => {
        if (sidebar.classList.contains('mobile-open')) {
          sidebar.classList.remove('mobile-open');
        }
      });
    }
  }

  // Auto-dismiss existing django-messages toasts (already shown on page load)
  // handled in base.html
});

// ── Image load error fallback ─────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('img[data-fallback]').forEach(img => {
    img.addEventListener('error', function () {
      this.src = this.dataset.fallback;
    });
  });
});
