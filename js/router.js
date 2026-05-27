// ── ATL Client-Side Router ────────────────────────────────────────────────
(function () {

  /* Intercept all internal <a> clicks for SPA-style transitions */
  document.addEventListener('click', function (e) {
    const link = e.target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('http')) return;

    /* Admin guard — redirect admin paths through auth check */
    if (href.includes('admin/') && !sessionStorage.getItem('atl-admin-auth')) {
      e.preventDefault();
      window.location.href = resolveHref('admin/login.html');
      return;
    }

    /* Quote panel intercept */
    if (href.includes('contact.html') && link.classList.contains('quote-trigger')) {
      e.preventDefault();
      openQuotePanel();
      return;
    }

    /* Warehouse booking intercept */
    if (link.dataset.action === 'warehouse-book') {
      e.preventDefault();
      openWarehouseForm();
      return;
    }
  });

  function resolveHref(path) {
    const inPages = window.location.pathname.includes('/pages/');
    return inPages ? path : 'pages/' + path;
  }

  /* ── Quote Panel ── */
  window.openQuotePanel = function () {
    let panel = document.getElementById('atl-quote-panel');
    if (!panel) {
      panel = buildQuotePanel();
      document.body.appendChild(panel);
    }
    panel.classList.add('active');
    document.body.style.overflow = 'hidden';
  };

  window.closeQuotePanel = function () {
    const p = document.getElementById('atl-quote-panel');
    if (p) { p.classList.remove('active'); document.body.style.overflow = ''; }
  };

  function buildQuotePanel() {
    const el = document.createElement('div');
    el.id = 'atl-quote-panel';
    el.innerHTML = `
      <div class="qp-overlay" onclick="closeQuotePanel()"></div>
      <div class="qp-box">
        <div class="qp-header">
          <span class="qp-title">🚀 Request a Shipment Quote</span>
          <button class="qp-close" onclick="closeQuotePanel()">✕</button>
        </div>
        <form class="qp-form" onsubmit="submitQuote(event)">
          <div class="qp-row">
            <div class="qp-field"><label>Full Name</label><input type="text" name="name" required placeholder="Jane Smith"/></div>
            <div class="qp-field"><label>Company</label><input type="text" name="company" placeholder="Acme Corp"/></div>
          </div>
          <div class="qp-row">
            <div class="qp-field"><label>Email</label><input type="email" name="email" required placeholder="jane@company.com"/></div>
            <div class="qp-field"><label>Phone</label><input type="tel" name="phone" placeholder="+1 555 000 0000"/></div>
          </div>
          <div class="qp-row">
            <div class="qp-field"><label>Origin Country</label><input type="text" name="origin" required placeholder="United Kingdom"/></div>
            <div class="qp-field"><label>Destination Country</label><input type="text" name="destination" required placeholder="Japan"/></div>
          </div>
          <div class="qp-row">
            <div class="qp-field"><label>Service Type</label>
              <select name="service">
                <option>Air Freight</option><option>Ocean Freight</option>
                <option>Ground Logistics</option><option>Express Courier</option>
                <option>Warehousing</option><option>Customs Brokerage</option>
              </select>
            </div>
            <div class="qp-field"><label>Cargo Weight (kg)</label><input type="number" name="weight" placeholder="250"/></div>
          </div>
          <div class="qp-field"><label>Cargo Description</label><textarea name="description" rows="3" placeholder="Describe your shipment…"></textarea></div>
          <button type="submit" class="qp-submit">📦 Submit Quote Request</button>
        </form>
      </div>`;

    const style = document.createElement('style');
    style.textContent = `
      #atl-quote-panel{position:fixed;inset:0;z-index:9500;display:flex;align-items:center;justify-content:center;opacity:0;visibility:hidden;transition:all .3s cubic-bezier(.4,0,.2,1)}
      #atl-quote-panel.active{opacity:1;visibility:visible}
      .qp-overlay{position:absolute;inset:0;background:rgba(0,0,0,.6);backdrop-filter:blur(6px)}
      .qp-box{position:relative;z-index:1;background:var(--glass);backdrop-filter:blur(24px);border:1px solid var(--glass-border);border-radius:var(--radius);padding:36px;max-width:620px;width:90%;max-height:90dvh;overflow-y:auto;box-shadow:var(--shadow-lg)}
      .qp-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:24px}
      .qp-title{font-size:1.1rem;font-weight:800;color:var(--navy)}
      .qp-close{background:rgba(223,113,72,.1);border:none;width:36px;height:36px;border-radius:50%;color:var(--accent);cursor:pointer;font-size:1rem;display:flex;align-items:center;justify-content:center;transition:all .2s}
      .qp-close:hover{background:var(--accent);color:#fff}
      .qp-form{display:flex;flex-direction:column;gap:14px}
      .qp-row{display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .qp-field{display:flex;flex-direction:column;gap:6px}
      .qp-field label{font-size:.78rem;font-weight:700;color:var(--navy);text-transform:uppercase;letter-spacing:.05em}
      .qp-field input,.qp-field select,.qp-field textarea{padding:11px 16px;border-radius:10px;border:1.5px solid var(--glass-border);background:rgba(255,255,255,.7);font-size:.9rem;color:var(--navy);font-family:var(--font);outline:none;transition:all .2s;resize:vertical}
      .qp-field input:focus,.qp-field select:focus,.qp-field textarea:focus{border-color:var(--accent);box-shadow:0 0 0 3px rgba(223,113,72,.15)}
      .qp-submit{background:var(--accent);color:#fff;border:none;padding:14px;border-radius:50px;font-weight:700;font-size:1rem;cursor:pointer;box-shadow:0 6px 20px rgba(223,113,72,.4);transition:all .3s;font-family:var(--font)}
      .qp-submit:hover{transform:translateY(-2px);box-shadow:0 10px 28px rgba(223,113,72,.5)}
      @media(max-width:540px){.qp-row{grid-template-columns:1fr}}
    `;
    document.head.appendChild(style);
    return el;
  }

  window.submitQuote = function (e) {
    e.preventDefault();
    const form = e.target;
    const data = Object.fromEntries(new FormData(form));
    /* Wire to admin backend */
    const pending = JSON.parse(localStorage.getItem('atl-pending-quotes') || '[]');
    pending.push({ ...data, id: 'ATL-Q-' + Date.now(), submittedAt: new Date().toISOString(), status: 'pending' });
    localStorage.setItem('atl-pending-quotes', JSON.stringify(pending));
    form.innerHTML = `<div style="text-align:center;padding:32px"><div style="font-size:3rem;margin-bottom:16px">✅</div><h3 style="color:var(--navy);font-size:1.2rem;margin-bottom:8px">Quote Request Submitted!</h3><p style="color:var(--slate)">Our team will contact you within 2 business hours. Your reference: <strong>${pending[pending.length-1].id}</strong></p></div>`;
    setTimeout(closeQuotePanel, 4000);
  };

  /* ── Warehouse Form ── */
  window.openWarehouseForm = function () {
    let panel = document.getElementById('atl-warehouse-panel');
    if (!panel) { panel = buildWarehousePanel(); document.body.appendChild(panel); }
    panel.classList.add('active');
    document.body.style.overflow = 'hidden';
  };

  window.closeWarehouseForm = function () {
    const p = document.getElementById('atl-warehouse-panel');
    if (p) { p.classList.remove('active'); document.body.style.overflow = ''; }
  };

  function buildWarehousePanel() {
    const el = document.createElement('div');
    el.id = 'atl-warehouse-panel';
    el.innerHTML = `
      <div class="wp-overlay" onclick="closeWarehouseForm()"></div>
      <div class="wp-box">
        <div class="wp-header">
          <span class="wp-title">🏭 Warehousing Application</span>
          <button class="wp-close" onclick="closeWarehouseForm()">✕</button>
        </div>
        <form class="wp-form" onsubmit="submitWarehouse(event)">
          <div class="wp-row">
            <div class="wp-field"><label>Company Name</label><input type="text" name="company" required placeholder="Acme Imports Ltd"/></div>
            <div class="wp-field"><label>Contact Name</label><input type="text" name="contact" required placeholder="Jane Smith"/></div>
          </div>
          <div class="wp-row">
            <div class="wp-field"><label>Email</label><input type="email" name="email" required placeholder="ops@company.com"/></div>
            <div class="wp-field"><label>Phone</label><input type="tel" name="phone" placeholder="+44 20 0000 0000"/></div>
          </div>
          <div class="wp-row">
            <div class="wp-field"><label>Storage Type Required</label>
              <select name="storage_type">
                <option>Ambient (General)</option><option>Chilled (2–8°C)</option>
                <option>Frozen (-18°C)</option><option>Bonded Warehouse</option><option>Hazmat Certified</option>
              </select>
            </div>
            <div class="wp-field"><label>Estimated Pallet Count</label><input type="number" name="pallets" placeholder="500"/></div>
          </div>
          <div class="wp-row">
            <div class="wp-field"><label>Preferred Location</label>
              <select name="location">
                <option>London, UK</option><option>Dubai, UAE</option><option>Singapore</option>
                <option>Amsterdam, NL</option><option>New York, US</option><option>Lagos, NG</option>
              </select>
            </div>
            <div class="wp-field"><label>Start Date</label><input type="date" name="start_date"/></div>
          </div>
          <div class="wp-field"><label>Cargo Description</label><textarea name="description" rows="3" placeholder="Nature of goods, special requirements, compliance needs…"></textarea></div>
          <div class="wp-field wp-check"><label><input type="checkbox" name="fulfillment"/> Include Pick, Pack & Fulfillment Services</label></div>
          <div class="wp-field wp-check"><label><label><input type="checkbox" name="customs_bond"/> Requires Customs Bonded Storage</label></div>
          <button type="submit" class="wp-submit">🏭 Submit Warehouse Application</button>
        </form>
      </div>`;

    const style = document.createElement('style');
    style.textContent = `
      #atl-warehouse-panel{position:fixed;inset:0;z-index:9500;display:flex;align-items:center;justify-content:center;opacity:0;visibility:hidden;transition:all .3s cubic-bezier(.4,0,.2,1)}
      #atl-warehouse-panel.active{opacity:1;visibility:visible}
      .wp-overlay{position:absolute;inset:0;background:rgba(0,0,0,.6);backdrop-filter:blur(6px)}
      .wp-box{position:relative;z-index:1;background:var(--glass);backdrop-filter:blur(24px);border:1px solid var(--glass-border);border-radius:var(--radius);padding:36px;max-width:640px;width:90%;max-height:90dvh;overflow-y:auto;box-shadow:var(--shadow-lg)}
      .wp-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:24px}
      .wp-title{font-size:1.1rem;font-weight:800;color:var(--navy)}
      .wp-close{background:rgba(223,113,72,.1);border:none;width:36px;height:36px;border-radius:50%;color:var(--accent);cursor:pointer;font-size:1rem;display:flex;align-items:center;justify-content:center;transition:all .2s}
      .wp-close:hover{background:var(--accent);color:#fff}
      .wp-form{display:flex;flex-direction:column;gap:14px}
      .wp-row{display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .wp-field{display:flex;flex-direction:column;gap:6px}
      .wp-field label{font-size:.78rem;font-weight:700;color:var(--navy);text-transform:uppercase;letter-spacing:.05em}
      .wp-field input,.wp-field select,.wp-field textarea{padding:11px 16px;border-radius:10px;border:1.5px solid var(--glass-border);background:rgba(255,255,255,.7);font-size:.9rem;color:var(--navy);font-family:var(--font);outline:none;transition:all .2s;resize:vertical}
      .wp-field input:focus,.wp-field select:focus,.wp-field textarea:focus{border-color:var(--accent);box-shadow:0 0 0 3px rgba(223,113,72,.15)}
      .wp-check label{display:flex;align-items:center;gap:10px;font-size:.88rem;color:var(--slate);cursor:pointer;text-transform:none;letter-spacing:0}
      .wp-check input[type=checkbox]{width:18px;height:18px;accent-color:var(--accent)}
      .wp-submit{background:var(--green);color:#fff;border:none;padding:14px;border-radius:50px;font-weight:700;font-size:1rem;cursor:pointer;box-shadow:0 6px 20px rgba(74,111,86,.4);transition:all .3s;font-family:var(--font)}
      .wp-submit:hover{transform:translateY(-2px)}
      @media(max-width:540px){.wp-row{grid-template-columns:1fr}}
    `;
    document.head.appendChild(style);
    return el;
  }

  window.submitWarehouse = function (e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    const apps = JSON.parse(localStorage.getItem('atl-warehouse-apps') || '[]');
    const ref = 'ATL-W-' + Date.now();
    apps.push({ ...data, id: ref, submittedAt: new Date().toISOString(), status: 'pending' });
    localStorage.setItem('atl-warehouse-apps', JSON.stringify(apps));
    e.target.innerHTML = `<div style="text-align:center;padding:32px"><div style="font-size:3rem;margin-bottom:16px">✅</div><h3 style="color:var(--navy);font-size:1.2rem;margin-bottom:8px">Warehouse Application Received!</h3><p style="color:var(--slate)">A dedicated storage specialist will contact you within 4 business hours. Reference: <strong>${ref}</strong></p></div>`;
    setTimeout(closeWarehouseForm, 4000);
  };

})();