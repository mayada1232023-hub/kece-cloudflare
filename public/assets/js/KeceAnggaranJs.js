/*
FILE        : KeceAnggaranJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 20-12-2026
JAM REV     : 08:50 WIB
DESKRIPSI   : Konversi frontend KeceAnggaran ke Cloudflare Workers: requestKeceAnggaran memakai kecePanggil (api.js) ke /api/<aksi>; kartu prioritas, target keluarga, anti-duplikasi, dan flow REV-2.0 GAS (PASS) dipertahankan; id_kel dari ?id=; navigasi Dashboard ke halaman statis.
STATUS      : Konversi transport frontend; routing Router.gs sudah ada; menunggu deploy Apps Script dan pengujian.
*/
async function requestKeceAnggaran(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
const state = {
  idKel: "",
  sumberOtomatis: 0,
  totAnggaran: 0,
  sisaSumber: 0,
  masterPOK: [],
  masterPOS: [],
  masterBln: [],
  masterTarget: [],
  selectedTarget: "",
  rencanaAnggaranTarget: 0,
  isAnggaranCheckPassed: false,
  isAnggaranCheckPending: false,
  previousValues: {}
};
const INITIAL_RECOMMENDATIONS = {
  'MAKANAN DAN MINUMAN': 0.35,
  'TEMPAT TINGGAL': 0.20,
  'PENDIDIKAN': 0.09,
  'KEWAJIBAN': 0.13,
  'TRANSPORTASI': 0.04,
  'KESEHATAN': 0.04,
  'KOMUNIKASI': 0.02,
  'TABUNGAN': 0.05,
  'SOSIAL': 0.03,
  'PERLENGKAPAN RUMAH TANGGA': 0.02,
  'REFRESHING / HIBURAN': 0.03
};
// ============================================================
// INISIALISASI
// ============================================================
document.addEventListener('DOMContentLoaded', function() { initKeceAnggaran(); });
function initKeceAnggaran() {
  state.idKel = String(new URLSearchParams(window.location.search).get("id") || "").trim();
  const elIdKel = document.getElementById("id_kel");
  if (elIdKel) { elIdKel.value = state.idKel; }
  if (!state.idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  loadAnggaranContext();
}
async function loadAnggaranContext() {
  let response;
  try {
    response = await requestKeceAnggaran({action:"getAnggaranContext",idKel:state.idKel});
  } catch (error) { onServerFailure(error); return; }
  onContextSuccess(response);
}
function onContextSuccess(response) {
  if (!response || !response.success) {
    alert("Gagal memuat data: " + (response && response.message ? response.message : "Error tidak diketahui.")); return;
  }
  var data = response.data || {};
  // Sumber otomatis = perkiraan_hasil_01 + perkiraan_hasil_02.
  var dataRT = data.dataRT || {};
  var p1 = Number(dataRT.perkiraan_hasil_01 || 0);
  var p2 = Number(dataRT.perkiraan_hasil_02 || 0); state.sumberOtomatis = p1 + p2;
  var displaySumber = document.getElementById("sumberOtomatisDisplay");
  if (displaySumber) { displaySumber.innerText = formatRupiah(state.sumberOtomatis); }
  state.masterBln = data.masterBln || [];
  state.masterPOK = data.masterPOK || [];
  state.masterPOS = data.masterPOS || [];
  /*
   * Data target diharapkan ikut dikirim oleh
   * getAnggaranContext() dari backend.
   *
   * Nama properti yang diterima:
   * masterTarget, masterTargetKeluarga,
   * targetKeluarga, atau dataTarget.
   */
  state.masterTarget = data.masterTarget || data.masterTargetKeluarga || data.targetKeluarga || data.dataTarget || [];
  state.masterPOK.sort(function(a, b) { return Number(a.urutan || 0) - Number(b.urutan || 0); });
  renderBlnDropdown(); renderPriorityCards();
}
function renderBlnDropdown() {
  var selectElem = document.getElementById("blnAnggaranSelect");
  if (!selectElem) return;
  selectElem.innerHTML = "";
  var defaultOpt = document.createElement("option");
  defaultOpt.value = "";
  defaultOpt.innerText = state.masterBln.length ? "-- Pilih Bulan Anggaran --" : "Data bulan tidak tersedia";
  selectElem.appendChild(defaultOpt);
  state.masterBln.forEach(function(item) {
    var opt = document.createElement("option");
    opt.value = item.label || "";
    opt.innerText = item.label || "";
    selectElem.appendChild(opt);
  });
  selectElem.onchange = handleBlnAnggaranChange;
}
// ============================================================
// CEK DUPLIKASI ANGGARAN
// ============================================================
async function handleBlnAnggaranChange() {
  const selectElem = document.getElementById("blnAnggaranSelect");
  const blnAnggaran = selectElem ? selectElem.value : "";
  state.isAnggaranCheckPassed = false;
  if (!blnAnggaran) return;
  if (state.isAnggaranCheckPending) return;
  if (!state.idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  state.isAnggaranCheckPending = true;
  selectElem.disabled = true;
  try {
    const exists = await requestKeceAnggaran({action:"isKeceAnggaranExists",idKel:state.idKel,blnAnggaran:blnAnggaran});
    state.isAnggaranCheckPending = false;
    selectElem.disabled = false;
    if (exists === true) { alert("Anggaran untuk bulan tersebut sudah dibuat."); state.isAnggaranCheckPassed = false; }
    else if (exists === false) { state.isAnggaranCheckPassed = true; }
    else { alert("Hasil pengecekan duplikasi anggaran tidak valid."); }
  } catch (error) {
    state.isAnggaranCheckPending = false;
    state.isAnggaranCheckPassed = false;
    selectElem.disabled = false;
    onServerFailure(error);
  }
}
function renderPriorityCards() {
  var container = document.getElementById("budgetGridContainer");
  if (!container) return;
  /*
   * Semua kartu, termasuk poin 12, dirender ulang
   * di sini agar tidak hilang akibat innerHTML.
   */
  container.innerHTML = "";
  state.previousValues = {};
  // POIN 1-11: pola render REV-1.8 dipertahankan.
  state.masterPOK.forEach(function(pok, index) {
    var numStr = String(index + 1).padStart(2, "0");
    var matchingPosList = state.masterPOS.filter(function(pos) { return String(pos.parent_kode || "").trim() === String(pok.kode || "").trim(); });
    var posLabels = matchingPosList.map(function(pos) { return pos.label || ""; }).join(" • ");
    var pokLabelNormalized = String(pok.label || "").trim().toUpperCase();
    var pct = INITIAL_RECOMMENDATIONS[pokLabelNormalized] || 0;
    var initialValue = Math.round(state.sumberOtomatis * pct);
    state.previousValues[pok.kode] = initialValue;
    var cardHtml =
      '<article class="budget-card">' +
        '<div class="card-head">' +
          '<div class="priority-number">' + numStr + '</div>' +
          '<div class="priority-info">' +
            '<h6 class="priority-name">' + escapeHtml(pok.label) + '</h6>' +
            '<div class="priority-pos">' + escapeHtml(posLabels || "-") + '</div>' +
          '</div>' +
        '</div>' +
        '<label class="input-label">Nilai Anggaran</label>' +
        '<input type="text" ' +
          'class="money-input budget-input" ' +
          'data-pok-kode="' + escapeHtml(pok.kode) + '" ' +
          'value="' + formatRupiah(initialValue) + '" ' +
          'onfocus="handleInputFocus(this)" ' +
          'onblur="handleInputBlur(this)" ' +
          'oninput="handleInputRealtime(this)" />' +
      '</article>';
    container.insertAdjacentHTML("beforeend", cardHtml);
  });
  // POIN 12: Anggaran Untuk Target Keluarga.
  renderTargetKeluargaCard();
  calculateAndUpdateTotals();
}
function renderTargetKeluargaCard() {
  var container = document.getElementById("budgetGridContainer");
  if (!container) return;
  var cardHtml =
    '<article class="budget-card" id="anggaranTargetCard">' +
      '<div class="card-head">' +
        '<div class="priority-number">12</div>' +
        '<div class="priority-info">' +
          '<h3 class="priority-name">Anggaran Untuk Impian Keluarga</h3>' +
          '<div class="priority-pos">Pilih satu impian yang didahulukan</div>' +
        '</div>' +
      '</div>' +
      '<label class="input-label" for="targetKeluargaSelect">Pilih Impian Keluarga</label>' +
      '<select class="month-select" ' +
        'id="targetKeluargaSelect" ' +
        'name="targetKeluargaSelect" ' +
        'onchange="handleTargetSelectionChange()">' +
      '</select>' +
      '<label class="input-label" for="rencanaAnggaranTarget">Nilai Anggaran Impian Keluarga (Rp)</label>' +
      '<input type="number" ' +
        'class="money-input budget-input" ' +
        'id="rencanaAnggaranTarget" ' +
        'name="rencanaAnggaranTarget" ' +
        'min="0" step="1" value="0" ' +
        'placeholder="Pilih impianmu terlebih dahulu" ' +
        'oninput="handleTargetBudgetInput(this)" ' +
        'onblur="handleTargetBudgetBlur(this)" />' +
    '</article>';
  container.insertAdjacentHTML("beforeend", cardHtml);
  populateTargetKeluargaDropdown();
}
function getTargetKode(item) { return String(item.id_target || "").trim(); }
function getTargetLabel(item) { return String(item.nama_target || "").trim(); }
function handleTargetSelectionChange() {
  var selectElem = document.getElementById("targetKeluargaSelect");
  var inputElem = document.getElementById("rencanaAnggaranTarget");
  state.selectedTarget = selectElem ? selectElem.value : "";
  var targetTerpilih = state.masterTarget.find(function(item) { return getTargetKode(item) === state.selectedTarget; });
  if (targetTerpilih) {
    var nilaiPerHari = Number(targetTerpilih.nilai_per_hari);
    if (!Number.isFinite(nilaiPerHari)) { nilaiPerHari = 0; }
    state.rencanaAnggaranTarget = 0;
    if (inputElem) { inputElem.value = ""; inputElem.placeholder = "Sisihkan minimal per hari: " + formatRupiah(nilaiPerHari); }
  } else {
    state.rencanaAnggaranTarget = 0;
    if (inputElem) { inputElem.value = "0"; inputElem.placeholder = "Pilih target terlebih dahulu"; }
  }
  calculateAndUpdateTotals();
}
function populateTargetKeluargaDropdown() {
  var selectElem = document.getElementById("targetKeluargaSelect");
  if (!selectElem) return;
  selectElem.innerHTML = "";
  var defaultOpt = document.createElement("option");
  defaultOpt.value = "";
  defaultOpt.innerText = state.masterTarget.length ? "-- Pilih Target Keluarga --" : "Data impian keluarga tidak tersedia";
  selectElem.appendChild(defaultOpt);
  state.masterTarget.forEach(function(item) {
    var kode = getTargetKode(item);
    var label = getTargetLabel(item);
    if (!kode || !label) return;
    var opt = document.createElement("option");
    opt.value = kode;
    opt.innerText = label;
    selectElem.appendChild(opt);
  });
  selectElem.value = state.selectedTarget;
  console.log("[Target Anggaran] jumlah opsi:", selectElem.options.length);
  console.log("[Target Anggaran] nilai dropdown:", selectElem.value);
  console.log("[Target Anggaran] masterTarget:", state.masterTarget);
}
function handleTargetBudgetInput(inputElem) {
  var value = Number(inputElem.value);
  if (!Number.isFinite(value) || value < 0) { value = 0; }
  state.rencanaAnggaranTarget = value;
  calculateAndUpdateTotals();
}
function handleTargetBudgetBlur(inputElem) {
  var newValue = Number(inputElem.value || 0);
  if (!Number.isFinite(newValue) || newValue < 0) { newValue = 0; }
  var totalTanpaTarget = calculatePriorityTotal();
  var simTotal = totalTanpaTarget + newValue;
  var alertElem = document.getElementById("budgetAlert");
  if (simTotal > state.sumberOtomatis) {
    if (alertElem) { alertElem.style.display = "block"; alertElem.innerText = "Total anggaran berlebih, kurangi anggaran yang lain."; }
    inputElem.value = String(state.rencanaAnggaranTarget);
    return;
  }
  state.rencanaAnggaranTarget = newValue;
  inputElem.value = String(newValue);
  calculateAndUpdateTotals();
}
function handleInputFocus(inputElem) {
  var pokKode = inputElem.getAttribute("data-pok-kode");
  inputElem.value = state.previousValues[pokKode] || 0;
}
function handleInputRealtime(inputElem) {
  var rawNum = parseNumber(inputElem.value);
  inputElem.value = rawNum;
}
function handleInputBlur(inputElem) {
  const pokKode = inputElem.getAttribute("data-pok-kode");
  const newNum = parseNumber(inputElem.value);
  state.previousValues[pokKode] = newNum;
  inputElem.value = formatRupiah(newNum);
  calculateAndUpdateTotals();
  const alertElem = document.getElementById("budgetAlert");
  if (state.totAnggaran > state.sumberOtomatis) { alert("Anggaranmu melebihi budget, kurangi budget anggaran yang lain."); }
}
function calculatePriorityTotal() {
  var total = 0;
  Object.keys(state.previousValues).forEach(function(key) { total += Number(state.previousValues[key] || 0); });
  return total;
}
function calculateAndUpdateTotals() {
  var totalPrioritas = calculatePriorityTotal();
  var totalTarget = Number(state.rencanaAnggaranTarget || 0);
  state.totAnggaran = totalPrioritas + totalTarget;
  state.sisaSumber = state.sumberOtomatis - state.totAnggaran;
  var displayTot = document.getElementById("totAnggaranDisplay");
  var displaySisa = document.getElementById("sisaSumberDisplay");
  var alertElem = document.getElementById("budgetAlert");
  var statusElem = document.getElementById("statusAnggaranDisplay");
  if (displayTot) { displayTot.innerText = formatRupiah(state.totAnggaran); }
  if (displaySisa) { displaySisa.innerText = formatRupiah(state.sisaSumber); }
  if (state.totAnggaran > state.sumberOtomatis) {
    if (alertElem) { alertElem.style.display = "block"; alertElem.innerText = "Total anggaran melebihi pendapatan, kurangi anggaran yang lain."; }
    if (statusElem) { statusElem.innerText = "MELEBIHI SUMBER"; }
  } else {
    if (alertElem) { alertElem.style.display = "none"; }
    if (statusElem) { statusElem.innerText = state.sisaSumber >= 0 ? "WAJAR" : "MINUS"; }
  }
}
async function saveAnggaran() {
  var alertElem = document.getElementById("budgetAlert");
  calculateAndUpdateTotals();
  if (state.totAnggaran > state.sumberOtomatis) {
    if (alertElem) { alertElem.style.display = "block"; alertElem.innerText = "Total anggaran melebihi pendapatan, kurangi anggaran yang lain."; }
    return;
  }
  var selectBln = document.getElementById("blnAnggaranSelect");
  var blnSelected = selectBln ? selectBln.value : "";
  if (!blnSelected) { alert("Silakan pilih Bulan Anggaran terlebih dahulu."); return; }
  if (state.isAnggaranCheckPending) { alert("Pengecekan duplikasi anggaran belum selesai."); return; }
  if (!state.isAnggaranCheckPassed) { alert("Data anggaran bulan ini sudah ada"); return; }
  /*
   * Jika anggaran target diisi, target harus dipilih.
   * Pemilihan target tetap opsional bila nilainya 0.
   */
  if (state.rencanaAnggaranTarget > 0 && !state.selectedTarget) { alert("Silakan pilih Target Keluarga terlebih dahulu."); return; }
  var itemsPayload = [];
  Object.keys(state.previousValues).forEach(function(pokKode) {
    var posMatch = state.masterPOS.find(function(pos) { return String(pos.parent_kode || "").trim() === String(pokKode || "").trim(); });
    itemsPayload.push({
      pok_prioritas: pokKode,
      pos_anggaran: posMatch ? posMatch.kode : "",
      rencana_biaya: Number(state.previousValues[pokKode] || 0)
    });
  });
  var targetTerpilih = state.masterTarget.find(function(item) { return getTargetKode(item) === state.selectedTarget; });
  /*
   * Field target dikirim sebagai data tambahan terpisah.
   * Backend perlu memastikan field ini diproses dan disimpan.
   */
  var payload = {
    id_kel: state.idKel,
    bln_anggaran: blnSelected,
    sumber_otomatis: state.sumberOtomatis,
    tot_anggaran: state.totAnggaran,
    items: itemsPayload,
    id_target: state.selectedTarget || "",
    nama_target: targetTerpilih ? getTargetLabel(targetTerpilih) : "",
    rencana_anggaran_target: Number(state.rencanaAnggaranTarget || 0)
  };
  var btnSave = document.getElementById("btnSimpanAnggaran");
  if (btnSave) { btnSave.disabled = true; btnSave.innerText = "...Sedang proses menyimpan..."; }
  let response;
  try {
    response = await requestKeceAnggaran({action:"saveAnggaranBatch",payload:payload});
  } catch (error) { onSaveFailure(error); return; }
  onSaveSuccess(response);
}
// ============================================================
// SAVE RESPONSE
// ============================================================
function onSaveSuccess(response) {
  const btnSave = document.getElementById("btnSimpanAnggaran");
  if (response && response.success) {
    alert("Proses simpan berhasil");
    if (btnSave) { btnSave.style.display = "none"; }
  } else {
    if (btnSave) { btnSave.disabled = false; btnSave.textContent = "Simpan"; }
    alert("Gagal menyimpan: " + (response && (response.message || response.error) ? (response.message || response.error) : "Terjadi kesalahan."));
  }
}
function onSaveFailure(error) {
  const btnSave = document.getElementById("btnSimpanAnggaran");
  if (btnSave) { btnSave.disabled = false; btnSave.textContent = "Simpan"; }
  onServerFailure(error);
}
function onServerFailure(error) {
  alert("Terjadi kesalahan sistem: " + (error ? (error.message || error.toString()) : "Koneksi terputus."));
}
function formatRupiah(num) {
  var val = Number(num || 0); return "Rp " + val.toLocaleString("id-ID");
}
function parseNumber(str) {
  if (typeof str === "number") { return isNaN(str) ? 0 : str; }
  var cleaned = String(str || "").replace(/[^0-9]/g, "");
  return cleaned === "" ? 0 : parseInt(cleaned, 10);
}
function escapeHtml(str) {
  if (!str) return "";
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
// ============================================================
// NAVIGASI KEMBALI KE DASHBOARD USER
// ============================================================
function returnToDashboard() {
  if (!state.idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = "/pages/KeceDashboardUser.html?id=" + encodeURIComponent(state.idKel);
}
