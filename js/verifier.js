// ── ATL Action Verifier Modal ─────────────────────────────────────────────────
// Pure UI utility — no data storage, no Firebase needed.
// Works as both a classic <script> and when imported as a module.
// Exposes: window.ATLVerify(message, confirmText?, cancelText?) → Promise<boolean>
// ─────────────────────────────────────────────────────────────────────────────

(function() {
  'use strict';
  
  let _resolve = null;
  
  // ── Core promise-based verify function ────────────────────────────────────
  function ATLVerify(message, confirmText, cancelText) {
    confirmText = confirmText || '✅ Confirm';
    cancelText = cancelText || 'Cancel';
    
    return new Promise(function(resolve) {
      _resolve = resolve;
      
      const modal = document.getElementById('verifier-modal');
      const msg = document.getElementById('verifier-message');
      const conf = document.getElementById('verifier-confirm');
      const canc = document.getElementById('verifier-cancel');
      
      // If modal markup doesn't exist on this page, auto-confirm
      if (!modal) {
        resolve(true);
        return;
      }
      
      if (msg) msg.textContent = message;
      if (conf) conf.textContent = confirmText;
      if (canc) canc.textContent = cancelText;
      
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
    });
  }
  
  // ── Dismiss helper ─────────────────────────────────────────────────────────
  function _dismiss(result) {
    const modal = document.getElementById('verifier-modal');
    if (modal) modal.classList.remove('active');
    document.body.style.overflow = '';
    if (_resolve) {
      _resolve(result);
      _resolve = null;
    }
  }
  
  // ── Wire up buttons once DOM is ready ─────────────────────────────────────
  function _bindButtons() {
    const modal = document.getElementById('verifier-modal');
    const conf = document.getElementById('verifier-confirm');
    const canc = document.getElementById('verifier-cancel');
    
    if (!modal) return; // page has no verifier modal — nothing to bind
    
    // Confirm button
    conf && conf.addEventListener('click', function() {
      _dismiss(true);
    });
    
    // Cancel button
    canc && canc.addEventListener('click', function() {
      _dismiss(false);
    });
    
    // Click outside the inner box to cancel
    modal.addEventListener('click', function(e) {
      if (e.target === modal) _dismiss(false);
    });
    
    // Escape key to cancel
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') {
        const m = document.getElementById('verifier-modal');
        if (m && m.classList.contains('active')) _dismiss(false);
      }
    });
  }
  
  // ── Also expose as ATLVerifier.show() to match admin.js internal API ──────
  // admin.js uses ATLVerifier.show(message, callback) — this shim bridges both
  const ATLVerifier = {
    show: function(message, onConfirm, confirmText, cancelText) {
      ATLVerify(message, confirmText, cancelText).then(function(confirmed) {
        if (confirmed && typeof onConfirm === 'function') onConfirm();
      });
    }
  };
  
  // ── Expose to window (works from both classic scripts and ES modules) ──────
  window.ATLVerify = ATLVerify;
  window.ATLVerifier = ATLVerifier;
  
  // ── Bind on DOMContentLoaded or immediately if DOM already ready ──────────
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', _bindButtons);
  } else {
    _bindButtons();
  }
  
})();