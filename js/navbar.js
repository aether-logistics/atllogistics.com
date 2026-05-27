// ── ATL Navbar / Drawer / Theme / Reveal / Stats ─────────────────────────

(function () {
  /* ── Theme ── */
  const root = document.documentElement;
  const saved = localStorage.getItem('atl-theme') || 'light';
  root.setAttribute('data-theme', saved);

  function applyTheme(dark) {
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    localStorage.setItem('atl-theme', dark ? 'dark' : 'light');
    document.querySelectorAll('input[id^="theme-toggle"]').forEach(t => t.checked = dark);
  }

  document.querySelectorAll('input[id^="theme-toggle"]').forEach(toggle => {
    toggle.checked = saved === 'dark';
    toggle.addEventListener('change', () => applyTheme(toggle.checked));
  });

  /* ── Burger / Drawer ── */
  const burger  = document.getElementById('atl-burger');
  const drawer  = document.getElementById('atl-drawer');
  const overlay = document.getElementById('atl-drawer-overlay');
  const closeBtn= document.getElementById('atl-drawer-close');

  function openDrawer()  { drawer?.classList.add('open');    overlay?.classList.add('visible');    document.body.style.overflow = 'hidden'; }
  function closeDrawer() { drawer?.classList.remove('open'); overlay?.classList.remove('visible'); document.body.style.overflow = ''; }

  burger?.addEventListener('click', openDrawer);
  closeBtn?.addEventListener('click', closeDrawer);
  overlay?.addEventListener('click', closeDrawer);

  /* close drawer on drawer-link click — but only if it's a real navigation link */
  document.querySelectorAll('.drawer-link').forEach(a => {
    a.addEventListener('click', function (e) {
      const href = a.getAttribute('href');
      const isAnchorOnly = href && href.startsWith('#');
      const isPanelTrigger = a.classList.contains('drawer-cta') || a.classList.contains('drawer-admin');

      // Panel triggers (quote, admin) are handled separately by wireDrawerButtons — skip here
      if (isPanelTrigger) return;

      // For real page navigation links (privacy policy, terms, etc.), close the drawer
      // but do NOT preventDefault — let the browser follow the href normally
      if (href && !isAnchorOnly) {
        closeDrawer();
        return; // browser handles navigation
      }

      // For anchor-only or no-href links, just close the drawer
      closeDrawer();
    });
  });

  /* ── Active nav link ── */
  const path = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a, .drawer-nav a').forEach(a => {
    if (a.getAttribute('href') && a.getAttribute('href').endsWith(path)) a.classList.add('active');
  });

  /* ── Scroll-reveal (IntersectionObserver) ── */
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('revealed'); io.unobserve(e.target); }
    });
  }, { threshold: 0.12 });

  document.querySelectorAll(
    '.reveal, .stat-item, .service-card, .feature-item, .process-step, .testimonial-card, .feature-card, .pf-step, .history-item, .value-card, .leader-card, .news-card, .job-card, .benefit-card'
  ).forEach(el => io.observe(el));

  /* ── Glow cards mouse-track ── */
  document.querySelectorAll('.glow-card, .service-card').forEach(card => {
    card.addEventListener('mousemove', e => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
      card.style.setProperty('--my', ((e.clientY - r.top)  / r.height * 100) + '%');
      card.classList.add('glowing');
    });
    card.addEventListener('mouseleave', () => card.classList.remove('glowing'));
  });

  /* ── Animated stat counters ── */
  const statIO = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el   = e.target;
      const end  = parseFloat(el.dataset.count);
      const suf  = el.dataset.suffix || '';
      const dec  = String(end).includes('.') ? 1 : 0;
      let start  = 0, step = end / 60;
      const tick = () => {
        start = Math.min(start + step, end);
        el.textContent = (dec ? start.toFixed(1) : Math.floor(start)) + suf;
        if (start < end) requestAnimationFrame(tick);
      };
      tick();
      statIO.unobserve(el);
    });
  }, { threshold: 0.5 });

  document.querySelectorAll('.stat-number[data-count]').forEach(el => statIO.observe(el));

  /* ── Path helper: resolves correct relative path prefix ── */
  const isInPages = window.location.pathname.includes('/pages/');
  const base = isInPages ? '' : 'pages/';

  /* ── Admin navigation shortcut ── */
  window.goAdmin = function () {
    window.location.href = base + 'admin/login.html';
  };

  /* ── openQuotePanel global fallback ── */
  /* Each page defines its own openQuotePanel(). This is a safety fallback
     in case navbar.js loads before the page script defines it.            */
  if (typeof window.openQuotePanel !== 'function') {
    window.openQuotePanel = function () {
      const m = document.getElementById('quote-modal');
      if (!m) return;
      m.classList.add('active');
      document.body.style.overflow = 'hidden';
      const wrap = document.getElementById('quote-form-wrap');
      const succ = document.getElementById('quote-success');
      if (wrap) wrap.style.display = '';
      if (succ) succ.classList.remove('visible');
    };
  }

  /* ── Wire up drawer CTA buttons after DOM is ready ── */
  function wireDrawerButtons() {
    /* "Get a Free Quote" button inside drawer */
    const drawerCta = document.querySelector('.drawer-cta');
    if (drawerCta) {
      drawerCta.addEventListener('click', function () {
        closeDrawer();
        /* slight delay so drawer closes smoothly before modal opens */
        setTimeout(() => window.openQuotePanel && window.openQuotePanel(), 300);
      });
    }

    /* "Admin Control Center" button inside drawer */
    const drawerAdmin = document.querySelector('.drawer-admin');
    if (drawerAdmin) {
      drawerAdmin.addEventListener('click', function () {
        closeDrawer();
        setTimeout(() => window.goAdmin(), 300);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wireDrawerButtons);
  } else {
    wireDrawerButtons();
  }

})();