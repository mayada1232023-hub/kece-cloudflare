/*
FILE        : KeceDataRTJs.js
REVISI      : REV Cloudflare 1.2
TANGGAL REV : 25-12-2026
JAM REV     : 10:13 WIB
DESKRIPSI   : Revisi fungsi data custom
STATUS      : Pengujian.
*/
async function requestKeceDataRT(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
let currentIdKel = "";
let isDataRTCheckPassed = false;
let isDataRTCheckPending = false;
document.addEventListener('DOMContentLoaded', function() {
  currentIdKel = String(new URLSearchParams(window.location.search).get("id") || "").trim();
  const elIdKel = document.getElementById("id_kel");
  if (elIdKel) elIdKel.value = currentIdKel;
  loadMasterDropdowns();
  const sumberHasil01 = document.getElementById('sumber_hasil_01');
  if (sumberHasil01) sumberHasil01.addEventListener('change', handleSumberHasil01Change);
  const sumberHasil02 = document.getElementById('sumber_hasil_02');
  if (sumberHasil02) sumberHasil02.addEventListener('change', onSumberHasil02Change);
});
// ============================================================
// LOAD MASTER DROPDOWN
// ============================================================
function loadMasterDropdowns() {
  const mappings = [
    { kategori: 'SUMBER_HASIL_01', elemId: 'sumber_hasil_01' },
    { kategori: 'PERIODE_HASIL', elemId: 'periode_hasil_01' },
    { kategori: 'SUMBER_HASIL_02', elemId: 'sumber_hasil_02' },
    { kategori: 'PERIODE_HASIL', elemId: 'periode_hasil_02' }
  ];
  mappings.forEach(async item => {
    try {
      const options = await requestKeceDataRT({action:'getDropdown',kategori:item.kategori});
      populateSelectOptions(item.elemId, options);
    } catch (err) { handleError(err); }
  });
}
// ============================================================
// POPULATE DROPDOWN — NILAI MENGGUNAKAN LABEL
// ============================================================
function populateSelectOptions(elemId, options) {
  const selectElem = document.getElementById(elemId);
  if (!selectElem || !Array.isArray(options)) return;
  const placeholder = selectElem.options[0] ? selectElem.options[0].outerHTML : '';
  selectElem.innerHTML = placeholder;
  const labelOf = o => String(o && o.label !== undefined ? o.label : (Array.isArray(o) ? (o[1] \|\| o[0]) : o)); options.slice().sort((a, b) => labelOf(a).localeCompare(labelOf(b), 'id', { numeric: true, sensitivity: 'base' })).forEach(opt => {
    const optionElem = document.createElement('option');
    const label = opt && opt.label !== undefined ? opt.label : (Array.isArray(opt) ? (opt[1] || opt[0]) : opt);
    optionElem.value = label; optionElem.dataset.kode = String(opt && opt.kode !== undefined ? opt.kode : (Array.isArray(opt) ? opt[0] : opt)).trim();
    optionElem.textContent = label;
    selectElem.appendChild(optionElem);
  });
}
// ============================================================
// HELPER: CEK LAINNYA
// ============================================================
function isLainnyaValue(value) {
  const val = String(value || '').trim().toLowerCase();
  return val === 'lainnya' || val === 'lainnya_';
}
function getSelectKode(select) { const o = select && select.selectedOptions[0]; return o ? (o.dataset.kode || o.value) : ''; }
// ============================================================
// SUMBER_HASIL_01 — LAINNYA
// ============================================================
function onSumberHasil01Change() {
  const select = document.getElementById('sumber_hasil_01');
  const container = document.getElementById('container_sumber_hasil_01_lain');
  const inputCustom = document.getElementById('sumber_hasil_01_custom');
  if (!select || !container || !inputCustom) return;
  if (isLainnyaValue(getSelectKode(select))) { 
    container.style.display = 'block';
    inputCustom.setAttribute('required', 'required');
    inputCustom.focus();
  } else {
    container.style.display = 'none';
    inputCustom.removeAttribute('required');
    inputCustom.value = '';
  }
}
function lockFormDataRT() {
  const form = document.querySelector('form');
  if (form) { form.querySelectorAll('input, select, textarea').forEach(function(el) { el.disabled = true; }); }
  const btnSimpan = document.querySelector('button[onclick="saveKeceDataRT()"]');
  if (btnSimpan) btnSimpan.style.display = 'none';
  const btnDashboard = document.querySelector('button[onclick="returnToDashboard()"]');
  if (btnDashboard) { btnDashboard.disabled = false; btnDashboard.style.display = ''; }
}
// ============================================================
// CEK DUPLIKASI DATA RT
// ============================================================
async function handleSumberHasil01Change() {
  onSumberHasil01Change();
  const select = document.getElementById('sumber_hasil_01');
  if (!select || !select.value) { isDataRTCheckPassed = false; return; }
  if (isDataRTCheckPending) return;
  const elIdKel = document.getElementById('id_kel');
  const idKel = currentIdKel || (elIdKel ? elIdKel.value.trim() : "");
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  isDataRTCheckPassed = false;
  isDataRTCheckPending = true;
  select.disabled = true;
  try {
    const exists = await requestKeceDataRT({action:'isKeceDataRTExists',idKel:idKel});
    isDataRTCheckPending = false;
    select.disabled = false;
    if (exists === true) { alert("Data keluarga ini sudah diisi, klik Dasboard"); lockFormDataRT(); }
    else if (exists === false) { isDataRTCheckPassed = true; }
    else { alert("Hasil pengecekan data RT tidak valid."); }
  } catch (err) {
    isDataRTCheckPending = false;
    select.disabled = false;
    isDataRTCheckPassed = false;
    alert("Pengecekan data RT gagal: " + (err.message || err));
  }
}
// ============================================================
// SUMBER_HASIL_02 — LAINNYA
// ============================================================
function onSumberHasil02Change() {
  const select = document.getElementById('sumber_hasil_02');
  const container = document.getElementById('container_sumber_hasil_02_lain');
  const inputCustom = document.getElementById('sumber_hasil_02_custom');
  if (!select || !container || !inputCustom) return;
  if (isLainnyaValue(getSelectKode(select))) { 
    container.style.display = 'block';
    inputCustom.setAttribute('required', 'required');
    inputCustom.focus();
  } else {
    container.style.display = 'none';
    inputCustom.removeAttribute('required');
    inputCustom.value = '';
  }
}
// ============================================================
// SAVE DATA RT
// ============================================================
async function saveKeceDataRT() {
  const form = document.querySelector('form');
  if (form && !form.reportValidity()) { alert("Lengkapi isian yang wajib diisi."); return; }
  const elIdKel = document.getElementById('id_kel');
  const idKel = elIdKel ? elIdKel.value : "";
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  if (!isDataRTCheckPassed || isDataRTCheckPending) { alert("Pengecekan data RT belum selesai."); return; }
  // ----------------------------------------------------------
  // PARSE NOMINAL
  // ----------------------------------------------------------
  const parseAmount = (val) => {
    if (!val) return 0;
    const num = parseInt(val.toString().replace(/\D/g, ''), 10);
    return isNaN(num) ? 0 : num;
  };
  // ----------------------------------------------------------
  // SUMBER_HASIL_01
  // ----------------------------------------------------------
  const selectedSumberHasil01 = document.getElementById('sumber_hasil_01').value.trim();
  const customSumberHasil01Input = document.getElementById('sumber_hasil_01_custom');
  const customSumberHasil01 = customSumberHasil01Input ? customSumberHasil01Input.value.trim() : '';
  const isSumberHasil01Lainnya = isLainnyaValue(getSelectKode(document.getElementById('sumber_hasil_01')));
  // ----------------------------------------------------------
  // SUMBER_HASIL_02
  // ----------------------------------------------------------
  const selectedSumberHasil02 = document.getElementById('sumber_hasil_02').value.trim();
  const customSumberHasil02Input = document.getElementById('sumber_hasil_02_custom');
  const customSumberHasil02 = customSumberHasil02Input ? customSumberHasil02Input.value.trim() : '';
  const isSumberHasil02Lainnya = isLainnyaValue(getSelectKode(document.getElementById('sumber_hasil_02')));
  // ----------------------------------------------------------
  // VALIDASI
  // ----------------------------------------------------------
  if (isSumberHasil01Lainnya && !customSumberHasil01) { alert("Ketik Pemasukan utama barumu."); if (customSumberHasil01Input) customSumberHasil01Input.focus(); return; }
  if (isSumberHasil02Lainnya && !customSumberHasil02) { alert("Ketik Pemasukan tambahan barumu."); if (customSumberHasil02Input) customSumberHasil02Input.focus(); return; }
  // ----------------------------------------------------------
  // PAYLOAD
  // ----------------------------------------------------------
  const formData = {
    id_kel: idKel,
    // PEMASUKAN UTAMA
    sumber_hasil_01: isSumberHasil01Lainnya ? getSelectKode(document.getElementById('sumber_hasil_01')) : selectedSumberHasil01,
    sumber_hasil_01_custom: isSumberHasil01Lainnya ? customSumberHasil01 : "",
    periode_hasil_01: document.getElementById('periode_hasil_01').value,
    perkiraan_hasil_01: parseAmount(document.getElementById('perkiraan_hasil_01').value),
    // PEMASUKAN TAMBAHAN
    sumber_hasil_02: isSumberHasil02Lainnya ? getSelectKode(document.getElementById('sumber_hasil_02')) : selectedSumberHasil02,
    sumber_hasil_02_custom: isSumberHasil02Lainnya ? customSumberHasil02 : "",
    perkiraan_hasil_02: parseAmount(document.getElementById('perkiraan_hasil_02').value),
    periode_hasil_02: document.getElementById('periode_hasil_02').value,
    // NOTIFIKASI
    notif_aktif: document.getElementById('notif_aktif').value || "AKTIF",
    jam_notif_suami_1: document.getElementById('jam_notif_suami_1').value,
    jam_notif_suami_2: document.getElementById('jam_notif_suami_2').value,
    jam_notif_istri_1: document.getElementById('jam_notif_istri_1').value,
    jam_notif_istri_2: document.getElementById('jam_notif_istri_2').value,
    jam_notif_bersama: document.getElementById('jam_notif_bersama').value
  };
  const btnSimpan = document.querySelector('button[onclick="saveKeceDataRT()"]');
  if (btnSimpan) { btnSimpan.disabled = true; btnSimpan.textContent = '...Sedang proses menyimpan...'; }
  // ----------------------------------------------------------
  // BACKEND CALL
  // ----------------------------------------------------------
  try {
    const response = await requestKeceDataRT({action:'addKeceDataRT',formData:formData});
    onSaveSuccess(response);
  } catch (err) {
    if (btnSimpan) { btnSimpan.disabled = false; btnSimpan.textContent = 'Simpan'; }
    handleError(err);
  }
}
// ============================================================
// SAVE RESPONSE
// ============================================================
function onSaveSuccess(response) {
  const btnSimpan = document.querySelector('button[onclick="saveKeceDataRT()"]');
  if (response && response.success) {
    alert("Proses simpan berhasil");
    const form = document.querySelector('form');
    if (form) form.reset();
    const elIdKel = document.getElementById('id_kel');
    if (elIdKel) elIdKel.value = currentIdKel;
    onSumberHasil01Change();
    onSumberHasil02Change();
    if (btnSimpan) { btnSimpan.style.display = 'none'; btnSimpan.disabled = true; }
    const btnDashboard = document.querySelector('button[onclick="returnToDashboard()"]'); if (btnDashboard) { btnDashboard.disabled = false; btnDashboard.style.display = ''; }
    const successContainer = document.getElementById('saveSuccessContainer');
    if (successContainer) successContainer.style.display = 'none';
  } else {
    if (btnSimpan) { btnSimpan.disabled = false; btnSimpan.textContent = 'Simpan'; }
    alert("Gagal menyimpan: " + (response && (response.message || response.error) ? (response.message || response.error) : "Terjadi kesalahan."));
  }
}
// ============================================================
// NAVIGASI KEMBALI KE DASHBOARD USER
// ============================================================
function returnToDashboard() {
  const elIdKel = document.getElementById('id_kel');
  const idKel = currentIdKel || (elIdKel ? elIdKel.value.trim() : "");
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = "/pages/KeceDashboardUser.html?id=" + encodeURIComponent(idKel);
}
// ============================================================
// ERROR HANDLER
// ============================================================
function handleError(err) {
  alert("Error: " + (err.message || err));
}
