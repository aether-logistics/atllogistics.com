// ══════════════════════════════════════════════════════════════════════════════
// ATL TRACKING ENGINE — tracking.js
// Firebase Firestore-powered · Cross-device real-time · No localStorage fallback
// ══════════════════════════════════════════════════════════════════════════════

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js";

// ── Firebase Config ────────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyBv-tk7ibRb89ItxvhYkESsG28xGjmULu4",
  authDomain: "atl-logistics2.firebaseapp.com",
  projectId: "atl-logistics2",
  storageBucket: "atl-logistics2.firebasestorage.app",
  messagingSenderId: "653673408819",
  appId: "1:653673408819:web:9495ef9da88efa5b117646",
  measurementId: "G-XZSCJ4W6LS"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// ── Constants ──────────────────────────────────────────────────────────────
const MODE_ICONS = {
  air: '✈️',
  sea: '🚢',
  ground: '🚛',
  express: '⚡',
  '': '📦'
};

const MODE_LABELS = {
  air: 'ATL Air Freight',
  sea: 'ATL Ocean Freight',
  ground: 'ATL Ground Logistics',
  express: 'ATL Express Courier'
};

const TIMELINE_STEPS = [
  { key: 'created', label: 'Shipment Created', icon: '📦' },
  { key: 'collected', label: 'Collected by ATL', icon: '🔄' },
  { key: 'in_transit', label: 'In Transit', icon: '✈️' },
  { key: 'customs', label: 'Customs Processing', icon: '📋' },
  { key: 'out_for_delivery', label: 'Out for Delivery', icon: '🚚' },
  { key: 'delivered', label: 'Delivered', icon: '✅' },
];

const STATUS_ORDER = [
  'created',
  'collected',
  'in_transit',
  'customs',
  'out_for_delivery',
  'delivered'
];

// ── Show spinner while querying Firestore ──────────────────────────────────
function showSearching(resultBox) {
  resultBox.innerHTML = `
    <div class="track-searching">
      <div class="spinner"></div>
      <p>Querying the ATL global tracking grid…</p>
    </div>
  `;
}

// ── Render a found shipment ────────────────────────────────────────────────
function renderShipment(resultBox, shipment, trackingId) {
  const statusIdx = STATUS_ORDER.indexOf(shipment.status);
  const modeIcon = MODE_ICONS[shipment.mode || ''] || '📦';
  const modeLabel = MODE_LABELS[shipment.mode] || 'ATL Standard Carrier';
  
  // ── Build timeline HTML ──────────────────────────────────────────────────
  let timelineHTML = TIMELINE_STEPS.map((step, i) => {
    const isDone = i < statusIdx || (shipment.status === 'delivered' && i <= statusIdx);
    const isActive = i === statusIdx && shipment.status !== 'exception';
    const date = shipment.timeline?.[step.key] || '';
    const isLast = i === TIMELINE_STEPS.length - 1;
    
    return `
      <div class="timeline-step ${isDone ? 'done' : ''} ${isActive ? 'active' : ''}">
        <div class="step-dot"></div>
        ${!isLast ? `<div class="step-line ${isDone ? '' : ''}"></div>` : ''}
        <div class="step-info">
          <div class="step-title">${step.icon} ${step.label}</div>
          <div class="step-date">${date || (isDone || isActive ? 'Completed' : 'Pending')}</div>
        </div>
      </div>
    `;
  }).join('');
  
  // ── Append exception step if needed ────────────────────────────────────
  if (shipment.status === 'exception') {
    timelineHTML += `
      <div class="timeline-step active">
        <div class="step-dot" style="background:#c0392b;border-color:#c0392b"></div>
        <div class="step-info">
          <div class="step-title" style="color:#c0392b">⚠️ Exception / Route Delay</div>
          <div class="step-date"  style="color:#c0392b">Action required — please contact ATL support</div>
        </div>
      </div>
    `;
  }
  
  resultBox.innerHTML = `
    <div class="track-result">
      <div class="track-header">
        <div>
          <span class="track-label">ATL Tracking Reference</span>
          <div class="track-id">${trackingId}</div>
        </div>
        <span class="track-status-badge status-${shipment.status}">
          ${shipment.status.replace(/_/g, ' ')}
        </span>
      </div>

      <div class="track-mode-badge">${modeIcon} ${modeLabel}</div>

      <div class="track-meta">
        <div class="track-meta-item">
          <span>Origin</span>
          <strong>${shipment.origin      || '—'}</strong>
        </div>
        <div class="track-meta-item">
          <span>Destination</span>
          <strong>${shipment.destination || '—'}</strong>
        </div>
        <div class="track-meta-item">
          <span>ETA</span>
          <strong>${shipment.eta         || '—'}</strong>
        </div>
        <div class="track-meta-item">
          <span>Weight</span>
          <strong>${shipment.weight ? shipment.weight + ' kg' : '—'}</strong>
        </div>
      </div>

      <div class="timeline">${timelineHTML}</div>

      ${shipment.notes
        ? `<div class="track-notes">📝 ATL Hub Update: ${shipment.notes}</div>`
        : ''}
    </div>
  `;
}

// ── Render "not found" state ───────────────────────────────────────────────
function renderNotFound(resultBox, trackingId) {
  resultBox.innerHTML = `
    <div class="track-not-found">
      <div class="not-found-icon">🔍</div>
      <h3>ATL Reference ID Not Found</h3>
      <p>
        No active logistics file found for <strong>${trackingId}</strong>.<br/>
        Please verify your tracking number and try again, or
        <a href="contact.html" style="color:var(--accent)">contact our support team</a>.
      </p>
    </div>
  `;
}

// ── Render connection error state ──────────────────────────────────────────
function renderError(resultBox) {
  resultBox.innerHTML = `
    <div class="track-not-found">
      <div class="not-found-icon">⚠️</div>
      <h3>Connection Error</h3>
      <p>
        Unable to reach the ATL global tracking grid.<br/>
        Please check your internet connection and try again.
      </p>
    </div>
  `;
}

// ── Save & render recent searches ─────────────────────────────────────────
function saveRecent(id) {
  try {
    let recent = JSON.parse(localStorage.getItem('atl_recent_tracks') || '[]');
    recent = [id, ...recent.filter(r => r !== id)].slice(0, 5);
    localStorage.setItem('atl_recent_tracks', JSON.stringify(recent));
  } catch (e) { /* storage unavailable */ }
}

function renderRecent() {
  try {
    const recent = JSON.parse(localStorage.getItem('atl_recent_tracks') || '[]');
    const container = document.getElementById('recent-searches');
    if (!container || !recent.length) return;
    
    container.innerHTML =
      '<div class="recent-label">Recent searches:</div>' +
      recent.map(r =>
        `<span class="recent-chip" data-id="${r}">${r}</span>`
      ).join('');
    
    container.querySelectorAll('.recent-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const input = document.getElementById('tracking-input');
        if (input) input.value = chip.dataset.id;
        trackShipment(chip.dataset.id);
      });
    });
  } catch (e) { /* storage unavailable */ }
}

// ── Core Firestore lookup ──────────────────────────────────────────────────
async function trackShipment(rawId) {
  const resultBox = document.getElementById('tracking-result');
  if (!resultBox) return;
  
  const trackingId = (rawId || '').trim().toUpperCase();
  if (!trackingId) {
    resultBox.innerHTML = `
      <div class="track-not-found">
        <div class="not-found-icon">📦</div>
        <h3>No Tracking Number Entered</h3>
        <p>Please enter your ATL tracking ID above and try again.</p>
      </div>
    `;
    return;
  }
  
  showSearching(resultBox);
  
  try {
    const shipSnap = await getDoc(doc(db, 'shipments', trackingId));
    
    if (shipSnap.exists()) {
      const shipment = shipSnap.data();
      renderShipment(resultBox, shipment, trackingId);
      saveRecent(trackingId);
      renderRecent();
    } else {
      renderNotFound(resultBox, trackingId);
    }
    
  } catch (err) {
    console.error('ATL Firestore tracking error:', err);
    renderError(resultBox);
  }
}

// ── Public API ─────────────────────────────────────────────────────────────
// Exposed on window so inline onclick handlers and other scripts can call it
window.ATLTracker = {
  track: trackShipment,
  renderRecent: renderRecent,
  saveRecent: saveRecent,
};

// ── Auto-init on tracking page ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('tracking-form');
  const input = document.getElementById('tracking-input');
  if (!form) return;
  
  // ── Wire up form submit ────────────────────────────────────────────────
  form.addEventListener('submit', e => {
    e.preventDefault();
    trackShipment(input?.value);
  });
  
  // ── Pre-fill and auto-track from URL ?id= param ────────────────────────
  const params = new URLSearchParams(window.location.search);
  const pid = params.get('id');
  if (pid) {
    if (input) input.value = pid;
    trackShipment(pid);
  }
  
  // ── Render saved recent searches ──────────────────────────────────────
  renderRecent();
});