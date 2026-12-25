/*
FILE        : KeceDataRTJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 20-12-2026
JAM REV     : 08:25 WIB
DESKRIPSI   : Konversi frontend KeceDataRT ke Cloudflare Workers: requestKeceDataRT memakai kecePanggil (api.js) ke /api/<aksi>; dropdown label, anti-duplikasi, dan flow REV-1.6 GAS dipertahankan; id_kel dari ?id=; navigasi Dashboard ke halaman statis.
STATUS      : Konversi transport frontend; routing Router.gs sudah ada; menunggu deploy Apps Script dan pengujian.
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
  options.forEach(opt => {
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
    if (exists === true) { alert("Data ini sudah diisi, silakan klik Dasboard"); lockFormDataRT(); }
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
  if (isSumberHasil01Lainnya && !customSumberHasil01) { alert("Silakan masukkan nama pemasukan utama baru."); if (customSumberHasil01Input) customSumberHasil01Input.focus(); return; }
  if (isSumberHasil02Lainnya && !customSumberHasil02) { alert("Silakan masukkan nama sumber hasil tambahan baru."); if (customSumberHasil02Input) customSumberHasil02Input.focus(); return; }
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
    if (btnSimpan) btnSimpan.style.display = 'none';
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
====
/*
FILE        : KeceDokJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 21-12-2026
JAM REV     : 08:40 WIB
DESKRIPSI   : Konversi frontend KeceDok ke Cloudflare Workers: requestKeceDok memakai kecePanggil (api.js) ke /api/<aksi>; id_kel dari ?id= ke input hidden; dropdown, deteksi LAINNYA, cek duplikasi, dan simpan dari REV-1.1 GAS dipertahankan; navigasi Dashboard ke halaman statis.
BACKEND     : getInitialDokumenData(idKel), cekDuplikasiDokumen(idKel, namaDok, atasNama), saveDokumenTransaction(payload)
STATUS      : Konversi transport frontend; routing Router.gs sudah ada; menunggu deploy Apps Script dan pengujian.
*/
async function requestKeceDok(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
// State Cache Global
let cacheAnggotaList = [];
document.addEventListener('DOMContentLoaded', function() {
  const elIdKel = document.getElementById('id_kel');
  if (elIdKel && !elIdKel.value) { elIdKel.value = String(new URLSearchParams(window.location.search).get('id') || '').trim(); }
  initPageData();
  setupFormValidation();
});
/** Initial Load: Memuat dropdown Master Dokumen dan Anggota Keluarga */
async function initPageData() {
  const idKel = document.getElementById('id_kel').value;
  showLoading(true);
  try {
    const response = await requestKeceDok({action:'getInitialDokumenData',idKel:idKel});
    showLoading(false);
    if (response.success) {
      populateNamaDokDropdown(response.data.namaDokList);
      populateAtasNamaDropdown(response.data.anggotaList);
    } else { alert("Gagal memuat data awal: " + response.message); }
  } catch (err) {
    showLoading(false);
    alert("Terjadi kesalahan sistem: " + err.message);
  }
}
/*** Populate Dropdown Nama Dokumen */
function populateNamaDokDropdown(list) {
  const select = document.getElementById('nama_dok');
  select.innerHTML = '<option value="">-- Pilih Jenis Dokumen --</option>';
  if (list && list.length > 0) {
    list.forEach(function(item) {
      const opt = document.createElement('option');
      opt.value = item.kode;
      opt.textContent = item.label;
      select.appendChild(opt);
    });
  }
}
/*** Populate Dropdown Atas Nama (Diambil dari kece_anggota)
 * FIX REV-1.2: Menggunakan item.nama_lengkap (bukan item.nama_anggota) */
function populateAtasNamaDropdown(list) {
  cacheAnggotaList = list || [];
  const select = document.getElementById('atas_nama');
  select.innerHTML = '<option value="">-- Pilih Atas Nama (Anggota Keluarga) --</option>';
  cacheAnggotaList.forEach(function(item) {
    const nama = item.nama_lengkap || item.nama_anggota || '';
    if (nama) {
      const opt = document.createElement('option');
      opt.value = nama; // Snapshot nama_lengkap ke field atas_nama
      opt.textContent = nama + (item.hubungan_keluarga ? ' (' + item.hubungan_keluarga + ')' : '');
      opt.dataset.idAnggota = item.id_anggota;
      select.appendChild(opt);
    }
  });
}
/** Event: Nama Dokumen Selected -> Toggle Input Custom LAINNYA */
function onNamaDokChange() {
  const select = document.getElementById('nama_dok');
  const containerCustom = document.getElementById('container_dokumen_lain');
  const inputCustom = document.getElementById('nama_dok_custom');
  if (select.value === 'LAINNYA') {
    containerCustom.classList.remove('d-none');
    inputCustom.setAttribute('required', 'required');
    inputCustom.focus();
  } else {
    containerCustom.classList.add('d-none');
    inputCustom.removeAttribute('required');
    inputCustom.value = '';
  }
}
/** Event: Atas Nama Selected -> Set Hidden id_anggota */
function onAtasNamaChange() {
  const select = document.getElementById('atas_nama');
  const selectedOpt = select.options[select.selectedIndex];
  const inputIdAnggota = document.getElementById('id_anggota');
  if (select.value && selectedOpt.dataset.idAnggota) { inputIdAnggota.value = selectedOpt.dataset.idAnggota; }
  else { inputIdAnggota.value = ''; }
}
/** Visual Preview Status (Informational UX Only - Compliance Status Locked) */
function calculateStatusPreview() {
  const tglExpiredVal = document.getElementById('tgl_expired').value;
  const pengingatHariVal = parseInt(document.getElementById('pengingat_hari').value, 10) || 30;
  const badge = document.getElementById('badge_status_preview');
  if (!tglExpiredVal) {
    badge.className = 'badge bg-success badge-status-preview';
    badge.textContent = 'BERLAKU';
    return;
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expDate = new Date(tglExpiredVal);
  expDate.setHours(0, 0, 0, 0);
  const diffTime = expDate - today;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    badge.className = 'badge bg-danger badge-status-preview';
    badge.textContent = 'JATUH TEMPO';
  } else if (diffDays <= pengingatHariVal) {
    badge.className = 'badge bg-warning text-dark badge-status-preview';
    badge.textContent = 'HAMPIR JATUH TEMPO (H-' + diffDays + ')';
  } else {
    badge.className = 'badge bg-success badge-status-preview';
    badge.textContent = 'BERLAKU';
  }
}
let statusDuplikasiDokumen = false;
let prosesCekDuplikasiDokumen = false;
async function cekDuplikasiDokumenForm() {
  const idKel = document.getElementById('id_kel').value.trim();
  const namaDokSelect = document.getElementById('nama_dok');
  const atasNama = document.getElementById('atas_nama').value.trim();
  const namaDokCustom = document.getElementById('nama_dok_custom').value.trim();
  const namaDok = namaDokSelect.value === 'LAINNYA' ? namaDokCustom : namaDokSelect.options[namaDokSelect.selectedIndex]?.textContent.trim();
  const tombolSimpan = document.querySelector('#formKeceDok button[type="submit"]');
  if (!idKel || !namaDokSelect.value || !atasNama || (namaDokSelect.value === 'LAINNYA' && !namaDokCustom)) return;
  if (prosesCekDuplikasiDokumen) return;
  prosesCekDuplikasiDokumen = true;
  try {
    const res = await requestKeceDok({action:'cekDuplikasiDokumen',idKel:idKel,namaDok:namaDok,atasNama:atasNama});
    prosesCekDuplikasiDokumen = false;
    if (res && res.duplicate) {
      statusDuplikasiDokumen = true;
      alert("Nama dokumen dan atas nama yang sama sudah ada.");
      if (tombolSimpan) tombolSimpan.style.display = 'none';
    } else {
      statusDuplikasiDokumen = false;
      if (tombolSimpan) tombolSimpan.style.display = '';
    }
  } catch (err) {
    prosesCekDuplikasiDokumen = false;
    alert("Gagal memeriksa duplikasi dokumen: " + err.message);
  }
}
/** Form Handler & Validasi Submisi */
function setupFormValidation() {
  const form = document.getElementById('formKeceDok');
  const tombolSimpan = form.querySelector('button[type="submit"]');
  ['nama_dok', 'atas_nama'].forEach(function(id) {
    document.getElementById(id).addEventListener('change', function() {
      statusDuplikasiDokumen = false;
      if (tombolSimpan) tombolSimpan.style.display = '';
      cekDuplikasiDokumenForm();
    });
  });
  document.getElementById('nama_dok_custom').addEventListener('change', cekDuplikasiDokumenForm);
  form.addEventListener('submit', async function(e) {
    e.preventDefault();
    if (statusDuplikasiDokumen) return;
    if (!form.checkValidity()) { e.stopPropagation(); form.classList.add('was-validated'); return; }
    const selectedNamaDok = document.getElementById('nama_dok').value;
    const customNamaDok = document.getElementById('nama_dok_custom').value.trim();
    if (selectedNamaDok === 'LAINNYA' && !customNamaDok) {
      alert("Silakan masukkan nama dokumen baru.");
      document.getElementById('nama_dok_custom').focus(); return;
    }
    const payload = {
      id_kel: document.getElementById('id_kel').value,
      id_anggota: document.getElementById('id_anggota').value,
      atas_nama: document.getElementById('atas_nama').value,
      nama_dok: selectedNamaDok,
      nama_dok_custom: selectedNamaDok === 'LAINNYA' ? customNamaDok : '',
      tgl_expired: document.getElementById('tgl_expired').value,
      pengingat_hari: document.getElementById('pengingat_hari').value,
      est_biaya_urus: document.getElementById('est_biaya_urus').value,
      bln_anggaran: document.getElementById('bln_anggaran').value,
      pos_anggaran: document.getElementById('pos_anggaran').value,
      ke_anggaran: document.getElementById('ke_anggaran').value,
      ket: document.getElementById('ket').value
    };
    showLoading(true);
    try {
      const res = await requestKeceDok({action:'saveDokumenTransaction',payload:payload});
      showLoading(false);
      if (res.duplicate) {
        statusDuplikasiDokumen = true;
        alert("Nama dokumen dan atas nama yang sama sudah ada.");
        if (tombolSimpan) tombolSimpan.style.display = 'none';
        return;
      }
      if (res.success) { alert(res.message || "Dokumen berhasil disimpan."); }
      else { alert(res.message || "Dokumen gagal disimpan."); }
      document.getElementById('btnSimpan').classList.add('d-none');
      document.getElementById('btnDashboard').classList.remove('d-none');
    } catch (err) {
      showLoading(false);
      alert("Gagal menyimpan dokumen: " + err.message);
    }
  });
}
/** Reset Form State */
function resetForm() {
  const form = document.getElementById('formKeceDok');
  form.reset();
  form.classList.remove('was-validated');
  document.getElementById('id_anggota').value = '';
  document.getElementById('container_dokumen_lain').classList.add('d-none');
  document.getElementById('nama_dok_custom').removeAttribute('required');
  calculateStatusPreview();
}
function showLoading(show) {
  const overlay = document.getElementById('loadingOverlay');
  if (show) { overlay.classList.remove('d-none'); } else { overlay.classList.add('d-none'); }
}
function returnToDashboard() {
  const idKel = document.getElementById('id_kel').value.trim();
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = "/pages/KeceDashboardUser.html?id=" + encodeURIComponent(idKel);
}
