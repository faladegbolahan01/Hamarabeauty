"use strict";
/* ============================================================
   HAMARA BEAUTY — BOOKING-ADMIN.JS
   Client-side admin dashboard — reads from localStorage
============================================================ */

const ADMIN_PASSWORD = "hamara2024"; // ← CHANGE THIS
const BOOKINGS_KEY   = "hamaraBookings";
const BLOCKED_KEY    = "hamaraBlockedDates";
const SESSION_KEY    = "hamaraAdminSession";

/* ---- auth ---- */
function isLoggedIn() { return sessionStorage.getItem(SESSION_KEY) === "yes"; }

function login() {
  const val = document.getElementById("adminPass").value;
  const err = document.getElementById("loginError");
  if (val === ADMIN_PASSWORD) {
    sessionStorage.setItem(SESSION_KEY, "yes");
    document.getElementById("loginGate").style.display = "none";
    document.getElementById("dashboard").style.display = "block";
    document.getElementById("logoutBtn").style.display = "inline-flex";
    renderAll();
  } else {
    err.textContent = "Incorrect password. Try again.";
    err.hidden = false;
  }
}

function logout() {
  sessionStorage.removeItem(SESSION_KEY);
  location.reload();
}

/* ---- storage ---- */
function getBookings() {
  try { return JSON.parse(localStorage.getItem(BOOKINGS_KEY) || "[]"); } catch { return []; }
}
function saveBookings(list) { localStorage.setItem(BOOKINGS_KEY, JSON.stringify(list)); }
function getBlocked() {
  try { return JSON.parse(localStorage.getItem(BLOCKED_KEY) || "[]"); } catch { return []; }
}
function saveBlocked(list) { localStorage.setItem(BLOCKED_KEY, JSON.stringify(list)); }

/* ---- stats ---- */
function renderStats() {
  const bookings = getBookings();
  const todayStr = new Date().toISOString().slice(0, 10);
  document.getElementById("statTotal").textContent     = bookings.length;
  document.getElementById("statToday").textContent     = bookings.filter(b => b.date === todayStr).length;
  document.getElementById("statConfirmed").textContent = bookings.filter(b => b.status === "confirmed").length;
  document.getElementById("statCancelled").textContent = bookings.filter(b => b.status === "cancelled").length;
}

/* ---- bookings list ---- */
function renderBookings() {
  const dateF   = document.getElementById("filterDate").value;
  const statusF = document.getElementById("filterStatus").value;
  const searchF = document.getElementById("filterSearch").value.toLowerCase().trim();

  let list = getBookings().filter(b => {
    const matchDate   = !dateF   || b.date === dateF;
    const matchStatus = !statusF || b.status === statusF;
    const matchSearch = !searchF ||
      (b.name      || "").toLowerCase().includes(searchF) ||
      (b.reference || "").toLowerCase().includes(searchF) ||
      (b.phone     || "").toLowerCase().includes(searchF) ||
      (b.email     || "").toLowerCase().includes(searchF);
    return matchDate && matchStatus && matchSearch;
  });

  list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const el = document.getElementById("bookingsList");
  if (!list.length) {
    el.innerHTML = '<p class="empty-msg">No bookings match your filters.</p>';
    return;
  }

  el.innerHTML = list.map(b => {
    const waMsg = encodeURIComponent(
      `Hi ${b.name}! This is Hamara Beauty confirming your appointment.\n` +
      `Service: ${b.service}\nDate: ${b.date} at ${b.time}\n` +
      `Location: ${b.location}${b.address ? " — " + b.address : ""}\n` +
      `Reference: ${b.reference}`
    );
    const isCancelled = b.status === "cancelled";
    return `
    <div class="booking-card ${isCancelled ? "cancelled" : "confirmed"}">
      <div class="bc-head">
        <div>
          <strong>${b.reference || b.id}</strong>
          <span class="status-pill ${isCancelled ? "cancelled" : "confirmed"}">
            ${isCancelled ? "Cancelled" : "Confirmed"}
          </span>
        </div>
        <small>${b.createdAt ? new Date(b.createdAt).toLocaleString("en-NG") : ""}</small>
      </div>
      <div class="bc-body">
        <div>
          <p class="bc-label">Customer</p>
          <p><strong>${b.name || "—"}</strong></p>
          <p>${b.phone || ""}</p>
          <p>${b.email || ""}</p>
        </div>
        <div>
          <p class="bc-label">Appointment</p>
          <p><strong>${b.service || "—"}</strong></p>
          <p>${b.date || ""} at ${b.time || ""}</p>
          <p>${b.location || ""}${b.address ? " — " + b.address : ""}</p>
        </div>
        <div>
          <p class="bc-label">Notes</p>
          <p>${b.notes || "—"}</p>
        </div>
        <div class="bc-actions">
          <a class="bc-btn wa" href="https://wa.me/${b.phone ? b.phone.replace(/\D/g,"") : "2348060115395"}?text=${waMsg}" target="_blank">
            <i class="fab fa-whatsapp"></i> WhatsApp
          </a>
          ${!isCancelled
            ? `<button class="bc-btn cancel" onclick="cancelBooking('${b.id}')"><i class="fa fa-ban"></i> Cancel</button>`
            : `<button class="bc-btn restore" onclick="restoreBooking('${b.id}')"><i class="fa fa-rotate-left"></i> Restore</button>`
          }
          <button class="bc-btn delete" onclick="deleteBooking('${b.id}')"><i class="fa fa-trash"></i></button>
        </div>
      </div>
    </div>`;
  }).join("");
}

function cancelBooking(id) {
  const list = getBookings().map(b => b.id === id ? { ...b, status: "cancelled" } : b);
  saveBookings(list);
  renderAll();
}
function restoreBooking(id) {
  const list = getBookings().map(b => b.id === id ? { ...b, status: "confirmed" } : b);
  saveBookings(list);
  renderAll();
}
function deleteBooking(id) {
  if (!confirm("Delete this booking permanently?")) return;
  saveBookings(getBookings().filter(b => b.id !== id));
  renderAll();
}

/* ---- blocked dates ---- */
function renderBlocked() {
  const list = getBlocked();
  const el   = document.getElementById("blockedList");
  if (!list.length) { el.innerHTML = '<p class="empty-msg">No dates blocked.</p>'; return; }
  el.innerHTML = list.map(b =>
    `<div class="blocked-item">
      <span><strong>${b.date}</strong>${b.reason ? " — " + b.reason : ""}</span>
      <button class="bc-btn delete sm" onclick="unblockDate('${b.date}')"><i class="fa fa-trash"></i> Unblock</button>
    </div>`
  ).join("");
}

function unblockDate(date) {
  saveBlocked(getBlocked().filter(b => b.date !== date));
  renderBlocked();
}

/* ---- CSV export ---- */
function exportCSV() {
  const rows = [["Reference","Name","Phone","Email","Service","Date","Time","Location","Address","Notes","Status","Created"]];
  getBookings().forEach(b => rows.push([
    b.reference||b.id, b.name, b.phone, b.email,
    b.service, b.date, b.time, b.location, b.address,
    b.notes, b.status, b.createdAt
  ]));
  const csv  = rows.map(r => r.map(v => `"${(v||"").toString().replace(/"/g,'""')}"`).join(",")).join("\n");
  const link = document.createElement("a");
  link.href  = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
  link.download = "hamara-bookings-" + new Date().toISOString().slice(0,10) + ".csv";
  link.click();
}

/* ---- block date ---- */
function blockDate() {
  const date   = document.getElementById("blockDate").value;
  const reason = document.getElementById("blockReason").value.trim();
  if (!date) { alert("Please select a date."); return; }
  const list = getBlocked();
  if (list.some(b => b.date === date)) { alert("That date is already blocked."); return; }
  list.push({ date, reason });
  saveBlocked(list);
  document.getElementById("blockDate").value   = "";
  document.getElementById("blockReason").value = "";
  renderBlocked();
}

function renderAll() { renderStats(); renderBookings(); renderBlocked(); }

/* ---- event listeners ---- */
document.getElementById("loginBtn").addEventListener("click", login);
document.getElementById("adminPass").addEventListener("keydown", e => { if (e.key === "Enter") login(); });
document.getElementById("logoutBtn").addEventListener("click", logout);
document.getElementById("refreshBtn").addEventListener("click", renderAll);
document.getElementById("exportBtn").addEventListener("click", exportCSV);
document.getElementById("blockBtn").addEventListener("click", blockDate);
document.getElementById("filterDate").addEventListener("change", renderBookings);
document.getElementById("filterStatus").addEventListener("change", renderBookings);
document.getElementById("filterSearch").addEventListener("input", renderBookings);

/* ---- init ---- */
if (isLoggedIn()) {
  document.getElementById("loginGate").style.display  = "none";
  document.getElementById("dashboard").style.display  = "block";
  document.getElementById("logoutBtn").style.display  = "inline-flex";
  renderAll();
}
