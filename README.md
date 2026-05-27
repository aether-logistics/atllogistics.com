# ATL Logistics — Admin System Documentation
## Control Guide, File Map & Architecture Reference

---

## 1. Project Overview

ATL Logistics is a client-side logistics management web application.
It runs entirely in the browser with no backend server. Shipment data
is persisted in Firebase Firestore (cloud database). Quote leads,
job applications, and admin credentials are persisted in localStorage.
Authentication is handled via a custom cookie + sessionStorage session
system — no Firebase Auth is used.

---

## 2. Folder Architecture

atl-logistics/
│
├── index.html                  # Public homepage, quote modal & hero tracker
├── pages/
│   ├── tracking.html           # Public shipment tracking page (Firestore)
│   ├── services.html           # Services overview page
│   ├── about.html              # About ATL page
│   ├── contact.html            # Contact page
│   ├── press.html              # Press & news page
│   ├── careers.html            # Job application page → writes atl_applications
│   ├── claim.html              # Claim submission page
│   ├── customs.html            # Customs brokerage page
│   ├── warehousing.html        # Warehousing page
│   ├── sustainability.html     # Sustainability page
│   ├── partners.html           # Partner network page
│   ├── devapi.html             # Developer API docs page
│   ├── privacy.html            # Privacy policy page
│   ├── terms.html              # Terms of service page
│   └── admin/
│       ├── login.html          # Admin login gate
│       ├── dashboard.html      # Admin dashboard (Firestore-protected)
│       └── email-console.html  # Email console page
│
└── js/
    ├── navbar.js               # Mobile drawer, burger menu, dark mode toggle
    ├── router.js               # SPA-style navigation helpers
    ├── verifier.js             # ATLVerifier confirmation modal (standalone)
    └── admin.js                # Core auth + dashboard engine (Firestore CRUD)

---

## 3. Firebase Configuration

All pages that read or write Firestore share the same Firebase project
config, initialised inline via ES module import from the Firebase CDN.

Firebase SDK version: 12.13.0
Project ID:           atl-logistics2
Auth Domain:          atl-logistics2.firebaseapp.com
Storage Bucket:       atl-logistics2.firebasestorage.app
Messaging Sender ID:  653673408819
App ID:               1:653673408819:web:9495ef9da88efa5b117646
Measurement ID:       G-XZSCJ4W6LS
API Key:              AIzaSyBv-tk7ibRb89ItxvhYkESsG28xGjmULu4

Firestore is the sole database. No Firebase Auth, Storage, or
Realtime Database is used. The config object is duplicated in:
  - index.html        (inline script module — quick track + quote)
  - pages/tracking.html (inline script module — public tracker)
  - js/admin.js       (module — full CRUD dashboard engine)

---

## 4. Firestore Collections

Collection: shipments
  Document ID: tracking ID (e.g. ATL12345678)
  Fields:
    id            String    Auto-generated tracking reference
    origin        String    Shipment origin city/country
    destination   String    Shipment destination city/country
    mode          String    air | sea | ground | express
    status        String    See status flow in section 9
    eta           String    Expected delivery date
    weight        Number    Weight in kg (nullable)
    notes         String    Special handling instructions (nullable)
    timeline      Map       Keys = status values, values = date strings
    createdAt     String    ISO 8601 timestamp of creation

Data is NOT stored in localStorage for shipments. All shipment reads
and writes go directly to Firestore. The admin dashboard uses
onSnapshot() for real-time updates without page refresh.

---

## 5. File Reference Map

File                    Role                        Reads                          Writes
index.html              Homepage, quote modal        —                              atl_leads (localStorage)
pages/tracking.html     Public tracker               Firestore: shipments           —
pages/admin/login.html  Login UI shell               —                              —
pages/admin/dashboard   Dashboard UI shell           —                              —
js/admin.js             Auth engine + dashboard      Firestore: shipments           Firestore: shipments
                                                     atl_admin_creds (localStorage) atl_admin_creds (localStorage)
                                                     atl_leads (localStorage)       atl_leads (localStorage)
                                                     atl_applications (localStorage)atl_applications (localStorage)
js/navbar.js            Burger menu, dark mode       atl_theme (localStorage)       atl_theme (localStorage)
js/verifier.js          Confirmation modal           —                              —

---

## 6. localStorage Key Reference

Key                     Type            Owner           Description
atl_admin_session       Cookie +        admin.js        Active session flag (7-day cookie + sessionStorage)
                        sessionStorage
atl_admin_creds         JSON object     admin.js        Custom credentials (falls back to DEFAULT_CREDS)
atl_leads               JSON array      index.html      Quote form submissions from homepage modal
                                        → admin.js
atl_applications        JSON array      careers page    Job applications from careers page
                                        → admin.js
atl_recent_tracks       JSON array      tracking.html   Last 5 tracking IDs searched (public tracker)
atl_theme               String          navbar.js       light | dark — persists theme preference
atl_cookie_consent      Cookie          index.html      Cookie banner acceptance flag
atl_fails               Integer string  admin.js        Brute-force login fail counter
atl_lock                Timestamp       admin.js        Lockout expiry timestamp

NOTE: atl_shipments is NOT used. All shipment data lives in Firestore.

---

## 7. ATLAdmin — Module API

Auth
  initLoginPage()       Boots login form, toggle, lockout, submit handler
  initDashboard()       Guards dashboard, loads all panels, inits all forms
  isLoggedIn()          Returns true if cookie or sessionStorage session exists
  setSession()          Writes 7-day cookie + sessionStorage flag
  clearSession()        Deletes cookie + sessionStorage flag

Shipments (Firestore)
  subscribeShipments()  Opens onSnapshot() listener → auto-updates table live
  initShipmentForm()    Handles #create-shipment-form submit → setDoc() to Firestore
  editShipment(id)      Prompts for new status, validates, confirms, updateDoc()
  deleteShipment(id)    Confirms then deleteDoc() from Firestore
  exportShipmentsCSV()  getDocs() all shipments → downloads as .csv file

Leads & Applications (localStorage)
  loadLeads()           Renders lead cards into #leads-container
  loadApplications()    Renders application cards into #applications-container
  deleteLead(index)     Removes lead by array index after confirmation
  deleteApplication(i)  Removes application by array index after confirmation

Utilities
  updateMetricsCounts() Updates all #m-* metric counters (reads Firestore + localStorage)
  showToast(msg, type)  Shows floating toast — type: "success" or "error"
  sanitise(str)         Strips < > " ' ` to prevent XSS injection

---

## 8. ATLVerifier — Confirmation Modal

Standalone IIFE module. Builds a modal on first call, reuses thereafter.
Defined in js/verifier.js and also embedded inline in js/admin.js.

Usage:
  ATLVerifier.show("Your confirmation message?", () => {
    // Runs only when user clicks Confirm
    doSomething();
  });

- Clicking Cancel or the backdrop dismisses without action.
- Animate-in:  opacity 0 to 1, card scale 0.95 to 1.
- Animate-out: reversed, 220ms delay.

---

## 9. Login Page — Required HTML IDs

ID                    Element                   Purpose
admin-login-form      form                      Main login form
admin-identifier      input                     Username or email field
admin-password        input type="password"     Password field
toggle-password       button                    Show/hide password toggle
login-error           div                       Error message display area
login-card            .login-card               Card element that shakes on failure

---

## 10. Dashboard — Required HTML IDs

Metrics
  m-total       m-transit       m-delivered
  m-exception   m-leads         m-apps

Shipments
  create-shipment-form    shipments-tbody     shipment-search
  s-origin    s-dest    s-mode    s-status    s-eta    s-weight    s-notes

Leads & Applications
  leads-container         applications-container

Settings
  settings-form           new-username        new-email
  new-password            confirm-password    confirm-password-wrap
  settings-error          settings-success

Controls
  logout-btn              tab-btn elements    tab-content elements

---

## 11. Shipment Status Flow

created → collected → in_transit → customs → out_for_delivery → delivered
                                                               ↘ exception

Valid status values:
  created · collected · in_transit · customs · out_for_delivery · delivered · exception

---

## 12. Shipment Data Shape (Firestore Document)

{
  id:          "ATL12345678",       // Auto-generated: ATL + 8 uppercase alphanumeric chars
  origin:      "Lagos, Nigeria",
  destination: "London, UK",
  mode:        "air",               // air | sea | ground | express
  status:      "in_transit",        // see status flow above
  eta:         "2026-06-01",
  weight:      12,                  // number in kg, nullable
  notes:       "Fragile contents",  // nullable
  timeline: {
    created:    "5/23/2026",
    in_transit: "5/23/2026",
    // each status key is added when that status is set
  },
  createdAt:   "2026-05-23T10:00:00.000Z",
}

Document ID in Firestore equals the tracking ID (e.g. ATL12345678).
Looked up via: doc(db, "shipments", trackingId)

---

## 13. Tracking ID Format

Generated in admin.js during shipment creation:
  const rand = () => Math.random().toString(36).substring(2).toUpperCase();
  const trackingId = "ATL" + (rand() + rand()).substring(0, 8);

Result format: ATL + 8 uppercase alphanumeric characters
Example: ATL4K9XMZ2R

Public users enter this ID on pages/tracking.html or the homepage
quick-track widget. The tracker redirects to:
  pages/tracking.html?id=ATL4K9XMZ2R

---

## 14. Default Admin Credentials

These are the hardcoded fallback credentials in admin.js.
Update them via the Settings tab in the dashboard after first login.

Username: passyadmin2026@$1billion
Email:     passyfourpf@gmail.com
Password:worldwidedelivery@2026ATL

Credentials are stored in localStorage under atl_admin_creds after
the first update. Until then the DEFAULT_CREDS object in admin.js is used.

---

## 15. Security Notes

- Shipment data lives in Firestore — visible to anyone with the project config.
  Set Firestore Security Rules to restrict writes to authenticated sessions
  or lock down by IP/origin for production use.
- Admin credentials are stored in localStorage — suitable for demo/prototype.
- Brute-force lockout: 5 failed attempts triggers a 2-minute lock,
  tracked in sessionStorage.
- All user-supplied strings pass through sanitise() before DOM insertion.
- Session cookie uses SameSite=Strict to limit CSRF exposure.
- For production: replace localStorage auth with Firebase Auth or a
  real backend with hashed passwords and server-side session management.

---

## 16. Quick-Start Checklist

- [ ] Confirm Firebase project atl-logistics2 is active in Firebase Console
- [ ] Confirm Firestore is enabled and shipments collection exists
- [ ] Set Firestore Security Rules (read: public, write: restricted)
- [ ] Link js/admin.js as type="module" before </body> in dashboard.html
- [ ] Link js/navbar.js before </body> in all public pages
- [ ] Ensure all required HTML IDs exist (see sections 9 and 10)
- [ ] Add .shake CSS keyframe animation to admin styles
- [ ] Add .status-pill and .status-{name} CSS classes
- [ ] Add .leads-grid and .lead-card CSS classes
- [ ] Add .btn-sm, .btn-edit, .btn-del CSS classes
- [ ] Test login lockout by entering wrong credentials 5 times
- [ ] Test credential update via Settings tab in dashboard
- [ ] Test shipment creation — verify document appears in Firestore Console
- [ ] Test public tracking page with a valid ATL tracking ID
- [ ] Test CSV export button calls ATLAdmin.exportShipmentsCSV()
- [ ] Test onSnapshot live updates: create shipment, confirm table updates instantly

---

ATL Logistics Admin System · Firebase Firestore · Client-side · Built for SPCK Editor
