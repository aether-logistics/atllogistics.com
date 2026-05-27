// ── ATL Admin — Firebase Firestore Integration ──────────────────────────────
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  query,
  getDocs,
  deleteDoc,
  updateDoc,
  orderBy,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js";

// ── Firebase Config ──────────────────────────────────────────────────────────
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
const db  = getFirestore(app);

// ── ATL Admin Auth Engine ────────────────────────────────────────────────────
const ATLAdmin = (() => {
  const ADMIN_KEY  = "atl_admin_session";
  const LEADS_KEY  = "atl_leads";
  const APPS_KEY   = "atl_applications";

  // ── Default credentials ────────────────────────────────────────────────────
  const DEFAULT_CREDS = {
    username: "passyadmin2005@$50billion",
    email:    "passyfourpf@gmail.com",
    password: "ATLworldwidedelivery@2005",
  };

  // ── Brute-force lockout state ──────────────────────────────────────────────
  let _failCount  = parseInt(sessionStorage.getItem("atl_fails") || "0", 10);
  let _lockUntil  = parseInt(sessionStorage.getItem("atl_lock")  || "0", 10);
  const MAX_FAILS = 5;
  const LOCK_MS   = 2 * 60 * 1000;

  // ── Credential helpers ─────────────────────────────────────────────────────
  function getCreds() {
    try {
      return JSON.parse(localStorage.getItem("atl_admin_creds")) || DEFAULT_CREDS;
    } catch { return DEFAULT_CREDS; }
  }

  function saveCreds(obj) {
    try { localStorage.setItem("atl_admin_creds", JSON.stringify(obj)); }
    catch { /* storage unavailable */ }
  }

  // ── Session helpers ────────────────────────────────────────────────────────
  function isLoggedIn() {
    const cookie = document.cookie
      .split(";")
      .find((c) => c.trim().startsWith(ADMIN_KEY + "="));
    return !!cookie || !!sessionStorage.getItem(ADMIN_KEY);
  }

  function setSession() {
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toUTCString();
    document.cookie = `${ADMIN_KEY}=authenticated; expires=${expires}; path=/; SameSite=Strict`;
    sessionStorage.setItem(ADMIN_KEY, "authenticated");
  }

  function clearSession() {
    document.cookie = `${ADMIN_KEY}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
    sessionStorage.removeItem(ADMIN_KEY);
  }

  // ── Lockout helpers ────────────────────────────────────────────────────────
  function isLocked()        { return _lockUntil > Date.now(); }
  function lockSecondsLeft() { return Math.ceil((_lockUntil - Date.now()) / 1000); }

  function recordFail() {
    _failCount++;
    sessionStorage.setItem("atl_fails", _failCount);
    if (_failCount >= MAX_FAILS) {
      _lockUntil = Date.now() + LOCK_MS;
      sessionStorage.setItem("atl_lock", _lockUntil);
    }
  }

  function resetFails() {
    _failCount = 0; _lockUntil = 0;
    sessionStorage.removeItem("atl_fails");
    sessionStorage.removeItem("atl_lock");
  }

  // ── Input sanitisation ─────────────────────────────────────────────────────
  function sanitise(str) {
    return String(str || "").replace(/[<>"'`]/g, "").trim();
  }

  // ── Apple-style shake ──────────────────────────────────────────────────────
  function shakeCard() {
    const card = document.querySelector(".login-card");
    if (!card) return;
    card.classList.remove("shake");
    void card.offsetWidth;
    card.classList.add("shake");
    setTimeout(() => card.classList.remove("shake"), 600);
  }

  // ── Toast notification ─────────────────────────────────────────────────────
  function showToast(msg, type = "success") {
    let toast = document.getElementById("atl-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "atl-toast";
      toast.style.cssText = `
        position:fixed;bottom:28px;right:28px;z-index:9999;
        padding:12px 22px;border-radius:10px;font-size:.93rem;
        font-weight:600;box-shadow:0 4px 24px rgba(0,0,0,.18);
        transition:opacity .4s;opacity:0;pointer-events:none;
      `;
      document.body.appendChild(toast);
    }
    toast.textContent      = msg;
    toast.style.background = type === "error" ? "#e53e3e" : "#22c55e";
    toast.style.color      = "#fff";
    toast.style.opacity    = "1";
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => { toast.style.opacity = "0"; }, 3200);
  }

  // ── Error display helper ───────────────────────────────────────────────────
  function showError(el, msg) {
    if (!el) return;
    el.textContent   = msg;
    el.style.display = "block";
    clearTimeout(el._timer);
    el._timer = setTimeout(() => { el.style.display = "none"; }, 5000);
  }

  function hideError(el) {
    if (el) el.style.display = "none";
  }

  // ── Validate new-credential inputs ─────────────────────────────────────────
  function validateCredentials(username, email, password, confirm) {
    if (username && username.length < 4)
      return "Username must be at least 4 characters.";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return "Please enter a valid email address.";
    if (password && password.length < 8)
      return "New password must be at least 8 characters.";
    if (password && password !== confirm)
      return "Passwords do not match.";
    return null;
  }

  // ════════════════════════════════════════════════════════════════════════════
  // ── LOGIN PAGE ───────────────────────────────────────────────────────────────
  // ════════════════════════════════════════════════════════════════════════════
  function initLoginPage() {
    if (isLoggedIn()) { window.location.href = "dashboard.html"; return; }

    const form      = document.getElementById("admin-login-form");
    const errorMsg  = document.getElementById("login-error");
    const passInput = document.getElementById("admin-password");
    const toggleBtn = document.getElementById("toggle-password");
    const submitBtn = form?.querySelector("button[type='submit']");

    toggleBtn && toggleBtn.addEventListener("click", () => {
      const isHidden = passInput?.type === "password";
      if (passInput)  passInput.type       = isHidden ? "text" : "password";
      if (toggleBtn)  toggleBtn.textContent = isHidden ? "🙈" : "👁️";
    });

    function applyLockUI() {
      if (!isLocked()) return false;
      const secs = lockSecondsLeft();
      shakeCard();
      showError(errorMsg, `🔒 Too many failed attempts. Try again in ${secs}s.`);
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = `Locked (${secs}s)`; }
      const t = setInterval(() => {
        if (!isLocked()) {
          clearInterval(t);
          hideError(errorMsg);
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Sign In"; }
          return;
        }
        const s = lockSecondsLeft();
        showError(errorMsg, `🔒 Too many failed attempts. Try again in ${s}s.`);
        if (submitBtn) submitBtn.textContent = `Locked (${s}s)`;
      }, 1000);
      return true;
    }

    applyLockUI();

    form && form.addEventListener("submit", (e) => {
      e.preventDefault();
      hideError(errorMsg);
      if (applyLockUI()) return;

      const identifier = sanitise(document.getElementById("admin-identifier")?.value);
      const password   = document.getElementById("admin-password")?.value || "";
      const creds      = getCreds();

      if (!identifier || !password) {
        shakeCard();
        showError(errorMsg, "❌ Please fill in all fields.");
        return;
      }

      const identifierMatch = identifier === creds.username || identifier === creds.email;
      const passwordMatch   = password   === creds.password;

      if (identifierMatch && passwordMatch) {
        resetFails();
        setSession();
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Signing in…"; }
        setTimeout(() => { window.location.href = "dashboard.html"; }, 400);
      } else {
        recordFail();
        shakeCard();
        const remaining = MAX_FAILS - _failCount;
        if (isLocked()) {
          applyLockUI();
        } else {
          showError(
            errorMsg,
            remaining > 0
              ? `❌ Invalid credentials. ${remaining} attempt${remaining !== 1 ? "s" : ""} left.`
              : "❌ Invalid credentials. Please try again."
          );
        }
      }
    });

    form && form.querySelectorAll("input").forEach((inp) => {
      inp.addEventListener("input", () => hideError(errorMsg));
    });
  }

  // ════════════════════════════════════════════════════════════════════════════
  // ── DASHBOARD ────────────────────────────────────────────────────────────────
  // ════════════════════════════════════════════════════════════════════════════
  function initDashboard() {
    if (!isLoggedIn()) { window.location.href = "login.html"; return; }
    subscribeShipments();
    loadLeads();
    loadApplications();
    updateMetricsCounts();
    initShipmentForm();
    initSettingsForm();
    initLogout();
    initSearch();
  }

  // ── Leads (localStorage — from homepage quote form) ────────────────────────
  function getLeads() {
    try { return JSON.parse(localStorage.getItem(LEADS_KEY)) || []; }
    catch { return []; }
  }
  function saveLeads(arr) { localStorage.setItem(LEADS_KEY, JSON.stringify(arr)); }

  // ── Applications (localStorage — from careers page) ───────────────────────
  function getApplications() {
    try { return JSON.parse(localStorage.getItem(APPS_KEY)) || []; }
    catch { return []; }
  }
  function saveApplications(arr) { localStorage.setItem(APPS_KEY, JSON.stringify(arr)); }

  // ── Search / filter shipments ──────────────────────────────────────────────
  function initSearch() {
    const input = document.getElementById("shipment-search");
    input && input.addEventListener("input", () => {
      const q = input.value.toLowerCase().trim();
      const rows = document.querySelectorAll("#shipments-tbody tr");
      rows.forEach((row) => {
        row.style.display = row.textContent.toLowerCase().includes(q) ? "" : "none";
      });
    });
  }

  // ── Real-time shipments subscription (Firestore) ───────────────────────────
  let _unsubscribeShipments = null;

  function subscribeShipments() {
    const tbody = document.getElementById("shipments-tbody");
    if (!tbody) return;

    // Show loading state
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;opacity:.6;padding:24px">⏳ Loading shipments from Firestore…</td></tr>`;

    const shipmentsRef = collection(db, "shipments");
    const q = query(shipmentsRef, orderBy("createdAt", "desc"));

    _unsubscribeShipments = onSnapshot(q, (snapshot) => {
      const shipments = [];
      snapshot.forEach((docSnap) => {
        shipments.push({ ...docSnap.data(), id: docSnap.id });
      });
      renderShipmentsTable(shipments);
      updateMetricsCounts(shipments);
    }, (error) => {
      console.error("Firestore subscription error:", error);
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#c0392b;padding:24px">⚠️ Failed to load shipments. Check Firestore connection.</td></tr>`;
    });
  }

  // ── Render shipments table ─────────────────────────────────────────────────
  function renderShipmentsTable(shipments) {
    const tbody = document.getElementById("shipments-tbody");
    if (!tbody) return;

    if (!shipments.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;opacity:.6;padding:24px">No shipments yet. Create one above.</td></tr>`;
      return;
    }

    const modeIcons = { air: "✈️", sea: "🚢", ground: "🚛", express: "⚡" };
    tbody.innerHTML = shipments.map((s) => `
      <tr data-id="${sanitise(s.id)}">
        <td><strong style="font-family:monospace">${sanitise(s.id)}</strong></td>
        <td>${sanitise(s.origin)}</td>
        <td>${sanitise(s.destination)}</td>
        <td>${modeIcons[s.mode] || "📦"} ${sanitise(s.mode) || "—"}</td>
        <td><span class="status-pill status-${sanitise(s.status)}">${sanitise(s.status).replace(/_/g, " ")}</span></td>
        <td>${sanitise(s.eta) || "—"}</td>
        <td>
          <button class="btn-sm btn-edit" onclick="window._atlEditShipment('${sanitise(s.id)}')">Edit</button>
          <button class="btn-sm btn-del"  onclick="window._atlDeleteShipment('${sanitise(s.id)}')">Delete</button>
        </td>
      </tr>
    `).join("");
  }

  // ── Render leads ───────────────────────────────────────────────────────────
  function loadLeads() {
    const container = document.getElementById("leads-container");
    if (!container) return;
    const leads = getLeads();
    if (!leads.length) {
      container.innerHTML = `<p style="opacity:.6;text-align:center;padding:16px">No quote leads yet. They appear when users submit the Quote form on the homepage.</p>`;
      return;
    }
    container.innerHTML = `<div class="leads-grid">` + leads.map((l, i) => `
      <div class="lead-card">
        <div class="lead-name">${sanitise(l.name)}</div>
        <div class="lead-badge">${sanitise(l.mode) || "General"}</div>
        <div class="lead-detail">📧 ${sanitise(l.email)}</div>
        <div class="lead-detail">📞 ${sanitise(l.phone) || "—"}</div>
        <div class="lead-detail">🏢 ${sanitise(l.company) || "—"}</div>
        <div class="lead-detail">📍 ${sanitise(l.origin) || "—"} → ${sanitise(l.destination) || "—"}</div>
        ${l.weight ? `<div class="lead-detail">⚖️ ${sanitise(l.weight)}</div>` : ""}
        ${l.notes  ? `<div class="lead-detail" style="font-style:italic;opacity:.7">💬 ${sanitise(l.notes).substring(0, 80)}${l.notes.length > 80 ? "…" : ""}</div>` : ""}
        <div class="lead-date">${new Date(l.timestamp).toLocaleString()}</div>
        <button class="btn-sm btn-del" style="margin-top:8px" onclick="window._atlDeleteLead(${i})">Delete</button>
      </div>
    `).join("") + `</div>`;
  }

  // ── Render applications ────────────────────────────────────────────────────
  function loadApplications() {
    const container = document.getElementById("applications-container");
    if (!container) return;
    const apps = getApplications();
    if (!apps.length) {
      container.innerHTML = `<p style="opacity:.6;text-align:center;padding:16px">No job applications yet. They appear when candidates apply on the Careers page.</p>`;
      return;
    }
    container.innerHTML = `<div class="leads-grid">` + apps.map((a, i) => `
      <div class="lead-card">
        <div class="lead-name">${sanitise(a.name)}</div>
        <div class="lead-badge">${a.role ? sanitise(a.role).substring(0, 40) + (a.role.length > 40 ? "…" : "") : "Application"}</div>
        <div class="lead-detail">📧 ${sanitise(a.email)}</div>
        <div class="lead-detail">📞 ${sanitise(a.phone) || "—"}</div>
        <div class="lead-detail">📍 ${sanitise(a.location) || "—"}</div>
        ${a.linkedin ? `<div class="lead-detail">🔗 ${sanitise(a.linkedin)}</div>` : ""}
        ${a.cover    ? `<div class="lead-detail" style="font-style:italic;opacity:.7">💬 ${sanitise(a.cover).substring(0, 80)}${a.cover.length > 80 ? "…" : ""}</div>` : ""}
        <div class="lead-date">${new Date(a.timestamp).toLocaleString()}</div>
        <button class="btn-sm btn-del" style="margin-top:8px" onclick="window._atlDeleteApplication(${i})">Delete</button>
      </div>
    `).join("") + `</div>`;
  }

  // ── Shipment form (create → Firestore) ────────────────────────────────────
  function initShipmentForm() {
    const form = document.getElementById("create-shipment-form");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      const origin      = sanitise(document.getElementById("s-origin")?.value);
      const destination = sanitise(document.getElementById("s-dest")?.value);
      const mode        = document.getElementById("s-mode")?.value   || "air";
      const status      = document.getElementById("s-status")?.value || "created";
      const eta         = sanitise(document.getElementById("s-eta")?.value);
      const weight      = sanitise(document.getElementById("s-weight")?.value);
      const notes       = sanitise(document.getElementById("s-notes")?.value);

      if (!origin || !destination) {
        showToast("⚠️ Origin and destination are required.", "error");
        return;
      }

      // Generate tracking ID: ATL + 8 uppercase alphanumeric chars
      const rand = () => Math.random().toString(36).substring(2).toUpperCase();
      const trackingId = "ATL" + (rand() + rand()).substring(0, 8);

      const shipment = {
        id:          trackingId,
        origin,
        destination,
        mode,
        status,
        eta,
        weight:      weight ? parseFloat(weight) : null,
        notes,
        timeline: {
          created:  new Date().toLocaleDateString(),
          [status]: new Date().toLocaleDateString(),
        },
        createdAt: new Date().toISOString(),
      };

      ATLVerifier.show(
        `Create shipment ${trackingId} — ${origin} → ${destination}?`,
        async () => {
          try {
            await setDoc(doc(db, "shipments", trackingId), shipment);
            form.reset();
            showToast(`✅ Shipment ${trackingId} created & saved to Firestore!`);
            // subscribeShipments() auto-updates the table via onSnapshot
          } catch (err) {
            console.error("Firestore write error:", err);
            showToast("❌ Failed to save shipment to Firestore.", "error");
          }
        }
      );
    });
  }

  // ── Edit shipment status (Firestore) ──────────────────────────────────────
  async function editShipment(id) {
    const valid = ["created","collected","in_transit","customs","out_for_delivery","delivered","exception"];
    const newStatus = prompt(
      `Update status for ${id}:\n\nOptions:\n${valid.join(", ")}`,
    );
    if (!newStatus || !newStatus.trim()) return;
    const trimmed = newStatus.trim().toLowerCase();
    if (!valid.includes(trimmed)) {
      showToast(`⚠️ Invalid status: "${trimmed}"`, "error");
      return;
    }

    ATLVerifier.show(`Update ${id} status to "${trimmed}"?`, async () => {
      try {
        const shipRef = doc(db, "shipments", id);
        const snap    = await getDoc(shipRef);
        if (!snap.exists()) { showToast("⚠️ Shipment not found.", "error"); return; }

        const existing = snap.data();
        const updatedTimeline = { ...(existing.timeline || {}), [trimmed]: new Date().toLocaleDateString() };

        await updateDoc(shipRef, {
          status:   trimmed,
          timeline: updatedTimeline,
        });
        showToast(`✅ Status updated to "${trimmed}"!`);
      } catch (err) {
        console.error("Firestore update error:", err);
        showToast("❌ Failed to update status.", "error");
      }
    });
  }

  // ── Delete shipment (Firestore) ────────────────────────────────────────────
  function deleteShipment(id) {
    ATLVerifier.show(`Permanently delete shipment ${id}?`, async () => {
      try {
        await deleteDoc(doc(db, "shipments", id));
        showToast(`🗑️ Shipment ${id} deleted.`);
      } catch (err) {
        console.error("Firestore delete error:", err);
        showToast("❌ Failed to delete shipment.", "error");
      }
    });
  }

  // ── Delete lead (localStorage) ─────────────────────────────────────────────
  function deleteLead(index) {
    ATLVerifier.show("Delete this lead permanently?", () => {
      const leads = getLeads();
      leads.splice(index, 1);
      saveLeads(leads);
      loadLeads();
      updateMetricsCounts();
      showToast("🗑️ Lead deleted.");
    });
  }

  // ── Delete application (localStorage) ─────────────────────────────────────
  function deleteApplication(index) {
    ATLVerifier.show("Delete this application permanently?", () => {
      const apps = getApplications();
      apps.splice(index, 1);
      saveApplications(apps);
      loadApplications();
      updateMetricsCounts();
      showToast("🗑️ Application deleted.");
    });
  }

  // ── Metrics counts (Firestore-driven) ─────────────────────────────────────
  async function updateMetricsCounts(shipmentsArr = null) {
    const leads = getLeads();
    const apps  = getApplications();
    const el    = (id) => document.getElementById(id);

    let shipments = shipmentsArr;
    if (!shipments) {
      try {
        const snap = await getDocs(collection(db, "shipments"));
        shipments = snap.docs.map(d => d.data());
      } catch { shipments = []; }
    }

    if (el("m-total"))     el("m-total").textContent     = shipments.length;
    if (el("m-transit"))   el("m-transit").textContent   = shipments.filter((s) => s.status === "in_transit").length;
    if (el("m-delivered")) el("m-delivered").textContent = shipments.filter((s) => s.status === "delivered").length;
    if (el("m-exception")) el("m-exception").textContent = shipments.filter((s) => s.status === "exception").length;
    if (el("m-leads"))     el("m-leads").textContent     = leads.length;
    if (el("m-apps"))      el("m-apps").textContent      = apps.length;
  }

  // ── Settings form (update credentials) ────────────────────────────────────
  function initSettingsForm() {
    const form            = document.getElementById("settings-form");
    const settingsError   = document.getElementById("settings-error");
    const settingsSuccess = document.getElementById("settings-success");
    if (!form) return;

    const creds     = getCreds();
    const usernameEl = document.getElementById("new-username");
    const emailEl    = document.getElementById("new-email");
    if (usernameEl) usernameEl.placeholder = creds.username;
    if (emailEl)    emailEl.placeholder    = creds.email;

    const newPassEl  = document.getElementById("new-password");
    const confWrap   = document.getElementById("confirm-password-wrap");
    newPassEl && newPassEl.addEventListener("input", () => {
      if (confWrap) confWrap.style.display = newPassEl.value ? "block" : "none";
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      hideError(settingsError);
      if (settingsSuccess) settingsSuccess.style.display = "none";

      const newUsername = sanitise(document.getElementById("new-username")?.value);
      const newEmail    = sanitise(document.getElementById("new-email")?.value);
      const newPassword = document.getElementById("new-password")?.value   || "";
      const confirmPass = document.getElementById("confirm-password")?.value || "";

      if (!newUsername && !newEmail && !newPassword) {
        showError(settingsError, "⚠️ Please fill in at least one field to update.");
        return;
      }

      const err = validateCredentials(newUsername, newEmail, newPassword, confirmPass);
      if (err) { showError(settingsError, `❌ ${err}`); return; }

      ATLVerifier.show("Update admin credentials?", () => {
        const current = getCreds();
        const updated = {
          username: newUsername || current.username,
          email:    newEmail    || current.email,
          password: newPassword || current.password,
        };
        saveCreds(updated);
        form.reset();
        if (confWrap) confWrap.style.display = "none";
        if (settingsSuccess) {
          settingsSuccess.textContent   = "✅ Credentials updated successfully!";
          settingsSuccess.style.display = "block";
          setTimeout(() => { settingsSuccess.style.display = "none"; }, 4000);
        }
        showToast("✅ Credentials updated!");
      });
    });
  }

  // ── Logout ─────────────────────────────────────────────────────────────────
  function initLogout() {
    const btn = document.getElementById("logout-btn");
    btn && btn.addEventListener("click", () => {
      ATLVerifier.show("Sign out of the admin panel?", () => {
        if (_unsubscribeShipments) _unsubscribeShipments();
        clearSession();
        showToast("👋 Signed out.");
        setTimeout(() => { window.location.href = "login.html"; }, 700);
      });
    });
  }

  // ── Export CSV ─────────────────────────────────────────────────────────────
  async function exportShipmentsCSV() {
    try {
      const snap = await getDocs(collection(db, "shipments"));
      const shipments = snap.docs.map(d => d.data());
      if (!shipments.length) { showToast("⚠️ No shipments to export.", "error"); return; }

      const headers = ["ID","Origin","Destination","Mode","Status","ETA","Weight","Created"];
      const rows    = shipments.map((s) =>
        [s.id, s.origin, s.destination, s.mode, s.status, s.eta || "", s.weight || "", s.createdAt || ""]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      );
      const csv  = [headers.join(","), ...rows].join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      a.href     = url;
      a.download = `ATL_Shipments_${new Date().toISOString().slice(0,10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("📥 Shipments exported!");
    } catch (err) {
      console.error("CSV export error:", err);
      showToast("❌ Failed to export shipments.", "error");
    }
  }

  // ── Clear data helpers (Firestore + localStorage) ─────────────────────────
  async function clearAllShipments() {
    ATLVerifier.show("Permanently delete ALL shipments from Firestore?", async () => {
      try {
        const snap = await getDocs(collection(db, "shipments"));
        const deletions = snap.docs.map(d => deleteDoc(doc(db, "shipments", d.id)));
        await Promise.all(deletions);
        showToast("🗑️ All shipments cleared from Firestore.");
      } catch (err) {
        console.error("Firestore clear error:", err);
        showToast("❌ Failed to clear shipments.", "error");
      }
    });
  }

  function clearAllLeads() {
    ATLVerifier.show("Permanently delete all leads?", () => {
      localStorage.removeItem(LEADS_KEY);
      loadLeads();
      updateMetricsCounts();
      showToast("🗑️ All leads cleared.");
    });
  }

  function clearAllApplications() {
    ATLVerifier.show("Permanently delete all applications?", () => {
      localStorage.removeItem(APPS_KEY);
      loadApplications();
      updateMetricsCounts();
      showToast("🗑️ All applications cleared.");
    });
  }

  // ── Public API ─────────────────────────────────────────────────────────────
  return {
    initLoginPage,
    initDashboard,
    editShipment,
    deleteShipment,
    deleteLead,
    deleteApplication,
    exportShipmentsCSV,
    clearAllShipments,
    clearAllLeads,
    clearAllApplications,
    showToast,
    loadShipments: subscribeShipments,
    loadLeads,
    loadApplications,
  };
})();

// ── ATL Verifier (Confirmation Modal) ────────────────────────────────────────
const ATLVerifier = (() => {
  let _resolve = null;

  function _buildModal() {
    if (document.getElementById("atl-verifier-overlay")) return;
    const overlay = document.createElement("div");
    overlay.id    = "atl-verifier-overlay";
    overlay.style.cssText = `
      position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);
      display:flex;align-items:center;justify-content:center;
      opacity:0;transition:opacity .2s;
    `;
    overlay.innerHTML = `
      <div id="atl-verifier-card" style="
        background:#fff;border-radius:14px;padding:32px 28px;max-width:380px;
        width:90%;box-shadow:0 8px 40px rgba(0,0,0,.22);text-align:center;
        transform:scale(.95);transition:transform .2s;
      ">
        <div id="atl-verifier-msg" style="font-size:1rem;font-weight:600;margin-bottom:22px;color:#111;line-height:1.45"></div>
        <div style="display:flex;gap:12px;justify-content:center">
          <button id="atl-verifier-cancel" style="
            flex:1;padding:10px 0;border-radius:8px;border:1.5px solid #ddd;
            background:#f4f4f4;font-weight:600;cursor:pointer;font-size:.93rem;
          ">Cancel</button>
          <button id="atl-verifier-confirm" style="
            flex:1;padding:10px 0;border-radius:8px;border:none;
            background:#111;color:#fff;font-weight:700;cursor:pointer;font-size:.93rem;
          ">Confirm</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    overlay.addEventListener("click", (e) => { if (e.target === overlay) _dismiss(false); });
    document.getElementById("atl-verifier-cancel").addEventListener("click",  () => _dismiss(false));
    document.getElementById("atl-verifier-confirm").addEventListener("click", () => _dismiss(true));
  }

  function _dismiss(confirmed) {
    const overlay = document.getElementById("atl-verifier-overlay");
    const card    = document.getElementById("atl-verifier-card");
    if (overlay) { overlay.style.opacity = "0"; }
    if (card)    { card.style.transform  = "scale(.95)"; }
    setTimeout(() => { if (overlay) overlay.style.display = "none"; }, 220);
    if (_resolve) { _resolve(confirmed); _resolve = null; }
  }

  function show(message, onConfirm) {
    _buildModal();
    const overlay = document.getElementById("atl-verifier-overlay");
    const card    = document.getElementById("atl-verifier-card");
    const msgEl   = document.getElementById("atl-verifier-msg");
    if (msgEl)   msgEl.textContent       = message;
    if (overlay) { overlay.style.display = "flex"; requestAnimationFrame(() => { overlay.style.opacity = "1"; }); }
    if (card)    { requestAnimationFrame(() => { card.style.transform = "scale(1)"; }); }
    _resolve = (confirmed) => { if (confirmed && onConfirm) onConfirm(); };
  }

  return { show };
})();

// ── Expose globals for inline onclick handlers ────────────────────────────────
window._atlEditShipment      = (id)  => ATLAdmin.editShipment(id);
window._atlDeleteShipment    = (id)  => ATLAdmin.deleteShipment(id);
window._atlDeleteLead        = (i)   => ATLAdmin.deleteLead(i);
window._atlDeleteApplication = (i)   => ATLAdmin.deleteApplication(i);
window._atlClearShipments    = ()    => ATLAdmin.clearAllShipments();
window._atlClearLeads        = ()    => ATLAdmin.clearAllLeads();
window._atlClearApplications = ()    => ATLAdmin.clearAllApplications();
window.ATLAdmin              = ATLAdmin;
window.ATLVerifier           = ATLVerifier;

// ── Auto-init on DOMContentLoaded ─────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  const page = window.location.pathname.split("/").pop();
  if (page === "login.html"      || page === "") ATLAdmin.initLoginPage();
  if (page === "dashboard.html"  || page === "admin.html") ATLAdmin.initDashboard();
});
