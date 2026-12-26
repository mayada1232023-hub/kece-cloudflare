/*
FILE        : KeceDokJs.js
REVISI      : REV Cloudflare 1.1
TANGGAL REV : 26-12-2026
JAM REV     : 15:06 WIB
DESKRIPSI   : Dropdown nama_dok diurutkan ascending berdasarkan label (LAINNYA di paling bawah), pola KeceLembaga/KeceAsetElektrik/KeceAsetLain; flow lainnya tidak diubah.
BACKEND     : getInitialDokumenData(idKel), cekDuplikasiDokumen(idKel, namaDok, atasNama), saveDokumenTransaction(payload)
STATUS      : Menunggu deploy dan pengujian.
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
    list.slice().sort(function(a, b) { 
      const la = a.kode === 'LAINNYA', lb = b.kode === 'LAINNYA'; 
      return (la - lb) || String(a.label || '').trim().localeCompare(String(b.label || '').trim(), 'id'); }).forEach(function(item) {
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
