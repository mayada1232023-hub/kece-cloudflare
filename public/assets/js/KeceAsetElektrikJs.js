/*
FILE        : KeceAsetElektrikJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 22-12-2026
JAM REV     : 14:20 WIB
DESKRIPSI   : Konversi dari KeceAsetElektrikJs.html (Rev1.2, 25-11-2026, PASS): hapus tag script dan google.script; id_kel dari URL/sessionStorage; google.script.run diganti kecePanggil (api.js); kembali ke /pages/KeceDashboardUser.html; flow cek duplikasi dan Simpan dipertahankan.
BACKEND     : getDropdown, isAsetElektrikDuplikat, saveAsetElektrik melalui Worker (proxy).
*/
let currentIdKel = '';
function initKeceAsetElektrik() {
  const urlParams = new URLSearchParams(window.location.search);
  currentIdKel = String(urlParams.get('id_kel') || urlParams.get('id') || sessionStorage.getItem('kece_id_kel') || '').trim();
  document.getElementById('id_kel').value = currentIdKel;
  const tglBeliEl = document.getElementById('tgl_beli');
  if (tglBeliEl && !tglBeliEl.value) tglBeliEl.value = getTanggalLokal();
  siapkanFieldTambahanAsetElek_();
  loadDropdownOptions('ASET_ELEK', 'nama_aset_elek', '-- Pilih Aset --');
  loadDropdownOptions('PART_KRITIS', 'part_kritis', '-- Pilih Part Kritis --');
}
function getTanggalLokal() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}
function siapkanFieldTambahanAsetElek_() {
  const konfigurasi = [
    {selectId:'nama_aset_elek',containerId:'container_nama_aset_elek_lain',inputId:'nama_aset_elek_custom',label:'Nama Aset Elektrik / Elektronik Baru',placeholder:'Masukkan nama aset baru'},
    {selectId:'part_kritis',containerId:'container_part_kritis_lain',inputId:'part_kritis_custom',label:'Nama Part Kritis Baru',placeholder:'Masukkan nama part kritis baru'}
  ];
  konfigurasi.forEach(item => {
    const select = document.getElementById(item.selectId);
    if (!select || document.getElementById(item.containerId)) return;
    const container = document.createElement('div');
    container.id = item.containerId;
    container.className = 'form-group';
    container.style.display = 'none';
    const label = document.createElement('label');
    label.htmlFor = item.inputId;
    label.textContent = item.label;
    label.style.cssText = 'background:#fff3cd;color:#664d03;border:1px solid #ffc107;border-radius:4px;padding:2px 8px;display:inline-block;';
    const input = document.createElement('input');
    input.type = 'text';
    input.id = item.inputId;
    input.placeholder = item.placeholder;
    input.autocomplete = 'off';
    input.required = false;
    container.append(label, input);
    const parent = select.closest('.form-group') || select.parentElement;
    parent.insertAdjacentElement('afterend', container);
    select.addEventListener('change', () => {
      const selected = select.options[select.selectedIndex];
      const isLainnya = selected && ['LAINNYA','LAINNYA_'].includes(String(selected.dataset.kode || '').trim().toUpperCase());
      container.style.display = isLainnya ? 'block' : 'none';
      input.required = Boolean(isLainnya);
      if (!isLainnya) input.value = '';
    });
  });
  const hargaBeli = document.getElementById('harga_beli');
  if (hargaBeli && !document.getElementById('qty')) {
    const container = document.createElement('div');
    container.className = 'form-group';
    container.id = 'container_qty';
    const label = document.createElement('label');
    label.htmlFor = 'qty';
    label.textContent = 'Qty';
    const input = document.createElement('input');
    input.type = 'number';
    input.id = 'qty';
    input.name = 'qty';
    input.min = '1';
    input.step = '1';
    input.value = '1';
    input.required = true;
    input.placeholder = 'Masukkan jumlah aset';
    container.append(label, input);
    const parent = hargaBeli.closest('.form-group') || hargaBeli.parentElement;
    parent.insertAdjacentElement('afterend', container);
  }
}
function sortOpsiDropdown(options) { 
  const getK = o => String(o && typeof o === 'object' ? o.kode || o[2] || '' : o || '').trim(); 
  const getL = o => String(o && typeof o === 'object' ? o.label || o.kode || o[3] || o[2] || '' : o || '').trim(); 
  const isL = o => ['LAINNYA','LAINNYA_'].includes(getK(o).toUpperCase()); 
  return options.slice().sort((a, b) => (isL(a) - isL(b)) || getL(a).localeCompare(getL(b), 'id')); 
}
async function loadDropdownOptions(kategori, elementId, defaultText) {
  const selectEl = document.getElementById(elementId);
  if (!selectEl) return;
  selectEl.disabled = true; selectEl.innerHTML = '<option value="">Memuat data...</option>';
  try {
    const options = await kecePanggil('getDropdown', { kategori: kategori });
    selectEl.innerHTML = `<option value="">${defaultText}</option>`;
    if (Array.isArray(options) && options.length) {
      sortOpsiDropdown(options).forEach(function(item) {
        const kode = String(item && typeof item === 'object' ? item.kode || item[2] || '' : item || '').trim();
        const label = String(item && typeof item === 'object' ? item.label || item.kode || item[3] || item[2] || '' : item || '').trim();
        if (!label) return;
        const opt = document.createElement('option');
        opt.value = ['LAINNYA','LAINNYA_'].includes(kode.toUpperCase()) ? kode : label; opt.textContent = label; opt.dataset.kode = kode;
        selectEl.appendChild(opt);
      });
    } else { selectEl.innerHTML = `<option value="">-- Data ${kategori} Kosong --</option>`; }
    selectEl.disabled = false;
  } catch (err) {
    selectEl.innerHTML = '<option value="">-- Gagal Memuat --</option>';  selectEl.disabled = false;
    console.error(`Gagal memuat dropdown ${kategori}:`, err);
  }
}
function hitungTglPerkiraan() {
  const tglBeli = document.getElementById('tgl_beli').value;
  const standarBln = parseInt(document.getElementById('standar_bln').value, 10);
  const output = document.getElementById('tgl_perkiraan');
  if (!tglBeli || !Number.isInteger(standarBln) || standarBln < 1) { output.value = ''; return; }
  const bagianTanggal = tglBeli.split('-').map(Number);
  if (bagianTanggal.length !== 3 || bagianTanggal.some(Number.isNaN)) { output.value = ''; return; }
  const tahun = bagianTanggal[0], bulan = bagianTanggal[1] - 1, hari = bagianTanggal[2];
  const tanggalTarget = new Date(tahun, bulan + standarBln, 1);
  const hariTerakhir = new Date(tanggalTarget.getFullYear(), tanggalTarget.getMonth() + 1, 0).getDate();
  tanggalTarget.setDate(Math.min(hari, hariTerakhir));
  output.value = `${tanggalTarget.getFullYear()}-${String(tanggalTarget.getMonth() + 1).padStart(2, '0')}-${String(tanggalTarget.getDate()).padStart(2, '0')}`;
}
async function handleFormSubmit(e) {
  e.preventDefault();
  const btnSave = document.getElementById('btnSave');
  const form = document.getElementById('formElektrik');
  if (!form || !form.reportValidity()) return;
  const selectAset = document.getElementById('nama_aset_elek');
  const selectPart = document.getElementById('part_kritis');
  const asetLainnya = selectAset.options[selectAset.selectedIndex]?.dataset.kode || '';
  const partLainnya = selectPart.options[selectPart.selectedIndex]?.dataset.kode || '';
  const namaCustom = document.getElementById('nama_aset_elek_custom')?.value.trim() || '';
  const partCustom = document.getElementById('part_kritis_custom')?.value.trim() || '';
  const namaAsetFinal = ['LAINNYA','LAINNYA_'].includes(asetLainnya.toUpperCase()) ? namaCustom : selectAset.value;
  if (!namaAsetFinal) { showAlert('Nama aset elektrik wajib dipilih atau diisi.'); return; }
  if (!(['LAINNYA','LAINNYA_'].includes(asetLainnya.toUpperCase())) && !selectAset.value) { showAlert('Nama aset elektrik wajib dipilih.'); return; }
  const partKritisFinal = ['LAINNYA','LAINNYA_'].includes(partLainnya.toUpperCase()) ? partCustom : selectPart.value;
  if (!partKritisFinal) { showAlert('Part kritis wajib dipilih atau diisi.'); return; }
  const qty = Number(document.getElementById('qty')?.value);
  if (!Number.isInteger(qty) || qty < 1) { showAlert('Qty harus berupa angka bulat minimal 1.'); return; }
  btnSave.disabled = true;
  btnSave.textContent = '...Sedang proses menyimpan...';
  const formData = {
    id_aset_elek:document.getElementById('id_aset_elek').value,
    id_kel:document.getElementById('id_kel').value,
    nama_aset_elek:selectAset.value,
    nama_aset_elek_custom:namaCustom,
    part_kritis:selectPart.value,
    part_kritis_custom:partCustom,
    qty:qty,
    standar_bln:document.getElementById('standar_bln').value,
    tgl_beli:document.getElementById('tgl_beli').value,
    harga_beli:document.getElementById('harga_beli').value,
    tgl_perkiraan:document.getElementById('tgl_perkiraan').value,
    estimasi_biaya:document.getElementById('estimasi_biaya').value,
    status_mainten:document.getElementById('status_mainten').value,
    catatan:document.getElementById('catatan').value
  };
  let cek;
  try {
    cek = await kecePanggil('isAsetElektrikDuplikat', { id_kel: formData.id_kel, namaAsetFinal: namaAsetFinal, tgl_beli: formData.tgl_beli, harga_beli: formData.harga_beli });
  } catch (error) {
    btnSave.disabled = false; btnSave.textContent = 'Simpan';
    showAlert('Gagal memeriksa duplikasi: ' + (error && error.message ? error.message : error)); return;
  }
  if (cek === true || (cek && cek.isDuplicate === true)) {
    btnSave.disabled = false; btnSave.textContent = 'Simpan';
    showAlert('Data aset elektrik sudah terdaftar.'); return;
  }
  if (cek !== false && (!cek || cek.success !== true)) {
    btnSave.disabled = false; btnSave.textContent = 'Simpan';
    showAlert(cek && cek.message ? cek.message : 'Gagal memeriksa duplikasi data.'); return;
  }
  try {
    const res = await kecePanggil('saveAsetElektrik', { formData: formData });
    if (res && res.success === true) {
      showAlert('Proses Simpan berhasil.');
      btnSave.style.display = 'none';
    } else {
      btnSave.disabled = false; btnSave.textContent = 'Simpan';
      showAlert(res && res.message ? res.message : 'Proses Simpan gagal.');
    }
  } catch (error) {
    btnSave.disabled = false;
    btnSave.textContent = 'Simpan';
    showAlert('Gagal menyimpan: ' + (error && error.message ? error.message : error));
  }
}
function showAlert(msg, type = 'success') {
  const box = document.getElementById('alertBox');
  if (!box) return;
  box.className = `alert alert-${type}`; box.textContent = msg; box.style.display = 'block';
  setTimeout(() => { box.style.display = 'none'; }, 4000);
}
function returnToDashboard() {
  if (!currentIdKel) currentIdKel = document.getElementById('id_kel').value;
  if (!currentIdKel) { alert('ID keluarga tidak ditemukan.'); return; }
  window.location.href = `/pages/KeceDashboardUser.html?id=${encodeURIComponent(currentIdKel)}`;
}
if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', initKeceAsetElektrik); } else { initKeceAsetElektrik(); }
