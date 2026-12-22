/*
FILE        : KeceAsetKendaraanJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 22-12-2026
JAM REV     : 13:30 WIB
DESKRIPSI   : Konversi dari KeceAsetKendaraanJs.html (Rev 2.1): hapus tag script dan google.script; id_kel dari URL/sessionStorage; google.script.run diganti kecePanggil (api.js); kembali ke /pages/KeceDashboardUser.html; flow cek duplikasi dan Simpan dipertahankan.
BACKEND     : getDropdown, isKeceAsetKendaraanExists, saveAsetKendaraan melalui Worker (proxy).
*/
let currentIdKel = "";
let isAsetKendaraanCheckPassed = false;
let isAsetKendaraanCheckPending = false;
function initKeceAsetKendaraan() {
  console.log('[KECE TRACE] Init KeceAsetKendaraan');
  ['js_kend', 'nama_aset_kend', 'thn_produksi', 'tgl_beli'].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', handleAsetKendaraanCheck);
  });
  const params = new URLSearchParams(window.location.search);
  currentIdKel = String(params.get('id') || sessionStorage.getItem('kece_id_kel') || '').trim();
  const elIdKel = document.getElementById('id_kel');
  if (elIdKel) elIdKel.value = currentIdKel;
  if (!currentIdKel) { alert("ID Keluarga tidak ditemukan.\nSilakan login kembali."); document.getElementById('btnSimpan').disabled = true; return; }
  console.log('[KECE TRACE] ID Keluarga:', currentIdKel);
  const tglBeliEl = document.getElementById('tgl_beli');
  if (tglBeliEl && !tglBeliEl.value) tglBeliEl.valueAsDate = new Date();
  loadDropdownOptions("JENIS_KENDARAAN", "js_kend", "-- Pilih Jenis Kendaraan --");
  loadDropdownOptions("STATUS_ASET", "status_as", "-- Pilih Status Aset --");
  loadDropdownOptions("KONDISI_ASET", "kondisi_as", "-- Pilih Kondisi Aset --");
  toggleCicilanField();
  hitungHargaNow();
}
function toggleCicilanField() {
  const caraBayar = document.getElementById('cara_bayar').value;
  const boxCicilan = document.getElementById('boxCicilan');
  const inputCicilan = document.getElementById('cicilan_per_bln');
  if (caraBayar === 'CICIL') {
    boxCicilan.style.display = 'block';
    inputCicilan.setAttribute('required', 'required');
  } else {
    boxCicilan.style.display = 'none';
    inputCicilan.removeAttribute('required');
    inputCicilan.value = 0;
  }
}
async function loadDropdownOptions(kategori, elementId, defaultText) {
  try {
    const options = await kecePanggil('getDropdown', { kategori: kategori });
    const selectEl = document.getElementById(elementId);
    if (!selectEl) return;
    selectEl.innerHTML = `<option value="">${defaultText}</option>`;
    if (options && options.length > 0) {
      options.forEach(function (item) {
        const opt = document.createElement("option");
        if (typeof item === 'object' && item !== null) {
          opt.value = item.value || item.kode || item.label || item.nama || item[3] || item[2];
          opt.textContent = item.label || item.nama || item.kode || item[3] || item[2];
        } else { opt.value = item; opt.textContent = item; }
        selectEl.appendChild(opt);
      });
      console.log(`[KECE TRACE] Dropdown ${kategori} berhasil dimuat:`, options.length);
    } else { selectEl.innerHTML = `<option value="">-- Data ${kategori} Kosong --</option>`; }
  } catch (err) {
    console.error(`[KECE TRACE ERROR] Gagal memuat ${kategori}:`, err);
    const selectEl = document.getElementById(elementId);
    if (selectEl) selectEl.innerHTML = '<option value="">-- Gagal Memuat Data --</option>';
  }
}
// Perhitungan Realtime harga_now
function hitungHargaNow() {
  const hargaBeli = parseFloat(document.getElementById('harga_beli').value) || 0;
  const tglBeliVal = document.getElementById('tgl_beli').value;
  const jsKend = String(document.getElementById('js_kend').value).toUpperCase();
  if (hargaBeli <= 0 || !tglBeliVal) { document.getElementById('harga_now').value = hargaBeli > 0 ? Math.round(hargaBeli) : 0; return; }
  const tglBeli = new Date(tglBeliVal);
  const now = new Date();
  let selisihBulan = (now.getFullYear() - tglBeli.getFullYear()) * 12 + (now.getMonth() - tglBeli.getMonth());
  if (selisihBulan < 0) selisihBulan = 0;
  let totalBulanManfaat = 48;
  if (jsKend.includes('MOBIL')) totalBulanManfaat = 96;
  const susutPerBulan = hargaBeli / totalBulanManfaat;
  let hargaNow = hargaBeli - (selisihBulan * susutPerBulan);
  if (hargaNow < 0) hargaNow = 0;
  document.getElementById('harga_now').value = Math.round(hargaNow);
}
// ============================================================
// CEK DUPLIKASI DATA KENDARAAN
// ============================================================
async function handleAsetKendaraanCheck() {
  const idKel = currentIdKel;
  const jenisKend = document.getElementById('js_kend').value.trim();
  const namaKend = document.getElementById('nama_aset_kend').value.trim();
  const thnProduksi = document.getElementById('thn_produksi').value.trim();
  const tglBeli = document.getElementById('tgl_beli').value.trim();
  // Tunggu sampai seluruh kriteria lengkap
  if (!idKel || !jenisKend || !namaKend || !thnProduksi || !tglBeli) { isAsetKendaraanCheckPassed = false; return; }
  // Cegah pemanggilan ganda
  if (isAsetKendaraanCheckPending) return;
  isAsetKendaraanCheckPassed = false;
  isAsetKendaraanCheckPending = true;
  try {
    const exists = await kecePanggil('isKeceAsetKendaraanExists', { idKel: idKel, jenisKend: jenisKend, namaKend: namaKend, thnProduksi: thnProduksi, tglBeli: tglBeli });
    isAsetKendaraanCheckPending = false;
    if (exists === true) {
      alert("Data kendaraan sudah ada, silakan klik Dashboard");
      // Hilangkan tombol Simpan setelah alert ditutup
      const btnSimpan = document.getElementById('btnSimpan');
      if (btnSimpan) btnSimpan.style.display = 'none';
      kembaliKeDashboard();
    } else if (exists === false) { isAsetKendaraanCheckPassed = true; }
      else { alert("Hasil pengecekan duplikasi kendaraan tidak valid."); }
  } catch (err) {
    isAsetKendaraanCheckPending = false;
    isAsetKendaraanCheckPassed = false;
    alert("Pengecekan duplikasi kendaraan gagal: " + (err.message || err));
  }
}
// PROSES SIMPAN
async function handleFormSubmit(event) {
  event.preventDefault();
  // WAJIB LULUS PENGECEKAN DUPLIKASI
  if (!isAsetKendaraanCheckPassed || isAsetKendaraanCheckPending) { alert("Pengecekan duplikasi kendaraan belum selesai."); return; }
  const btnSimpan = document.getElementById('btnSimpan');
  if (btnSimpan.disabled) return;
  btnSimpan.disabled = true;
  btnSimpan.innerText = '...Sedang proses menyimpan...';
  const formData = {
    id_askend: document.getElementById('id_askend').value,
    id_kel: document.getElementById('id_kel').value.trim(),
    js_kend: document.getElementById('js_kend').value,
    nama_aset_kend: document.getElementById('nama_aset_kend').value,
    status_as: document.getElementById('status_as').value,
    qty_as: document.getElementById('qty_as').value,
    thn_produksi: document.getElementById('thn_produksi').value,
    tgl_beli: document.getElementById('tgl_beli').value,
    harga_beli: document.getElementById('harga_beli').value,
    cara_bayar: document.getElementById('cara_bayar').value,
    cicilan_per_bln: document.getElementById('cicilan_per_bln').value,
    harga_now: document.getElementById('harga_now').value,
    masa_pakai: document.getElementById('masa_pakai').value,
    atas_nama: document.getElementById('atas_nama').value,
    kondisi_as: document.getElementById('kondisi_as').value,
    km_per_hari: document.getElementById('km_per_hari').value
  };
  console.log('[KECE TRACE] Data disiapkan untuk disimpan:', formData);
  try {
    const response = await kecePanggil('saveAsetKendaraan', { formData: formData });
    if (response && response.duplicate === true) {
      alert("Data kendaraan sudah ada. Silakan klik Dashboard");
      // Hilangkan tombol Simpan setelah alert ditutup
      btnSimpan.style.display = 'none'; return;
    }
    if (response && response.success) {
      console.log('[KECE TRACE] Insert berhasil:', response);
      alert("Proses simpan berhasil");
      // Kosongkan form setelah user klik OK
      resetForm();
      // Hilangkan tombol Simpan
      btnSimpan.style.display = 'none';
      console.log('[KECE TRACE] Form berhasil dikosongkan.');
      console.log('[KECE TRACE] Tombol Simpan disembunyikan.');
    } else {
      btnSimpan.disabled = false;
      btnSimpan.innerText = 'Simpan';
      showAlert(response && response.message ? response.message : 'Gagal menyimpan data.', 'danger');
    }
  } catch (err) {
    console.error('[KECE TRACE ERROR] Simpan gagal:', err);
    btnSimpan.disabled = false;
    btnSimpan.innerText = 'Simpan';
    showAlert('Gagal menyimpan data: ' + (err.message || err), 'danger');
  }
}
// RESET FORM
function resetForm() {
  const form = document.getElementById('formKeceKendaraan');
  form.reset();
  isAsetKendaraanCheckPassed = false;
  isAsetKendaraanCheckPending = false;
  document.getElementById('id_askend').value = '';
  document.getElementById('id_kel').value = currentIdKel;
  const tglBeliEl = document.getElementById('tgl_beli');
  if (tglBeliEl) tglBeliEl.valueAsDate = new Date();
  toggleCicilanField();
  hitungHargaNow();
  hideAlert();
}
// KEMBALI KE DASHBOARD
function kembaliKeDashboard() { window.location.href = `/pages/KeceDashboardUser.html?id=${encodeURIComponent(currentIdKel)}`; }
function showAlert(msg, type = 'success') {
  const box = document.getElementById('alertBox');
  if (box) {
    box.className = `alert alert-${type}`;
    box.innerHTML = msg;
    box.style.display = 'block';
    setTimeout(() => { box.style.display = 'none'; }, 4000);
  }
}
function hideAlert() {
  const box = document.getElementById('alertBox');
  if (box) box.style.display = 'none';
}
if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', initKeceAsetKendaraan, { once: true }); } else { initKeceAsetKendaraan(); }
