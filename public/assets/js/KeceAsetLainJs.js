/*
FILE        : KeceAsetLainJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 22-12-2026
JAM REV     : 14:50 WIB
DESKRIPSI   : Konversi dari KeceAsetLainJs.html (Rev4.1, 26-11-2026): hapus tag script dan google.script; id_kel dari URL/sessionStorage; google.script.run diganti kecePanggil (api.js); perbaikan bug namaAsetFinal.value (string) pada cekDuplikasiAsetLain dan deklarasi asetLainNamaBaruDisimpan; kembali ke /pages/KeceDashboardUser.html.
BACKEND     : getDropdown, getAnggotaByIdKel, isKeceAsetLainDuplicate, simpanDataAsetLain melalui Worker (proxy).
*/
let asetLainDuplicateFound = false;
let asetLainDuplicateRequest = 0;
let asetLainDuplicateTimer = null;
let currentIdKel = "";
let isAsetLainCheckPassed = false;
let isAsetLainSaving = false;
let namaAsetCustomInput = null;
let asetLainNamaBaruDisimpan = false;
function initKeceAsetLain() {
  currentIdKel = String(new URLSearchParams(window.location.search).get("id") || sessionStorage.getItem("kece_id_kel") || "").trim();
  const idKelInput = document.getElementById("id_kel");
  if (idKelInput) idKelInput.value = currentIdKel;
  if (!currentIdKel) { alert("ID Keluarga tidak ditemukan."); return; }
  pasangEventAsetLain();
  loadNamaAsetOptions();
  loadAnggotaOptions();
}
function pasangEventAsetLain() {
  const namaAset = document.getElementById("nama_aset");
  const tglDibeli = document.getElementById("tgl_dibeli");
  const hargaBeli = document.getElementById("harga_beli");
  const atasNama = document.getElementById("atas_nama");
  const masaPakai = document.getElementById("masa_pakai");
  if (namaAset) namaAset.addEventListener("change", function() { handleNamaAsetChange(); cekDuplikasiAsetLain(); });
  if (tglDibeli) tglDibeli.addEventListener("change", function() { hitungHargaNow(); cekDuplikasiAsetLain(); });
  if (hargaBeli) hargaBeli.addEventListener("input", function() { hitungHargaNow(); cekDuplikasiAsetLain(); });
  if (atasNama) atasNama.addEventListener("change", cekDuplikasiAsetLain);
  if (masaPakai) masaPakai.addEventListener("input", hitungHargaNow);
}
async function loadNamaAsetOptions() {
  const select = document.getElementById("nama_aset");
  if (!select) return;
  select.innerHTML = '<option value="">-- Memuat Nama Aset... --</option>';
  try {
    const options = await kecePanggil("getDropdown", { kategori: "ASET_LAIN" });
    populateNamaAsetOptions(options);
  } catch (error) {
    select.innerHTML = '<option value="">-- Gagal Memuat Nama Aset --</option>';
    handleError(error);
  }
}
function populateNamaAsetOptions(options) {
  const select = document.getElementById("nama_aset");
  if (!select) return;
  select.innerHTML = '<option value="">-- Pilih Nama Aset --</option>';
  if (!Array.isArray(options)) {
    select.innerHTML = '<option value="">-- Data Nama Aset Tidak Valid --</option>';
    console.error("Data dropdown ASET_LAIN tidak valid."); return;
  }
  options.forEach(function(item) {
    if (!item || !item.label) return;
    const option = document.createElement("option");
    option.value = String(item.label).trim();
    option.textContent = String(item.label).trim();
    option.dataset.kode = item.kode || "";
    select.appendChild(option);
  });
  siapkanFieldNamaAsetLainnya();
  isAsetLainCheckPassed = false;
}
function siapkanFieldNamaAsetLainnya() {
  const select = document.getElementById("nama_aset");
  if (!select) return;
  if (document.getElementById("container_nama_aset_lainnya")) return;
  const container = document.createElement("div");
  container.id = "container_nama_aset_lainnya";
  container.style.display = "none";
  container.style.marginTop = "10px";
  const label = document.createElement("label");
  label.htmlFor = "nama_aset_custom";
  label.textContent = item.label;
  label.style.cssText = 'background:#fff3cd;color:#664d03;border:1px solid #ffc107;border-radius:4px;padding:2px 8px;display:inline-block;';
  const input = document.createElement("input");
  input.type = "text";
  input.id = "nama_aset_custom";
  input.name = "nama_aset_custom";
  input.placeholder = "Masukkan nama aset";
  input.className = "form-control";
  input.maxLength = 100;
  input.addEventListener("input", function() {
    isAsetLainCheckPassed = false;
    cekDuplikasiAsetLain();
  });
  container.appendChild(label);
  container.appendChild(input);
  select.insertAdjacentElement("afterend", container);
}
async function loadAnggotaOptions() {
  const select = document.getElementById("atas_nama");
  if (!select) return;
  select.innerHTML = '<option value="">-- Memuat Anggota Keluarga... --</option>';
  select.disabled = true;
  try {
    const options = await kecePanggil("getAnggotaByIdKel", { idKel: currentIdKel });
    populateAnggotaOptions(options);
  } catch (error) {
    select.innerHTML = '<option value="">-- Gagal Memuat Anggota --</option>';
    select.disabled = false;
    handleError(error);
  }
}
function populateAnggotaOptions(options) {
  const select = document.getElementById("atas_nama");
  if (!select) return;
  select.innerHTML = '<option value="">-- Pilih Atas Nama --</option>';
  if (!Array.isArray(options)) {
    select.innerHTML = '<option value="">-- Data Anggota Tidak Valid --</option>';
    select.disabled = false;
    console.error("Data anggota tidak valid.");
    return;
  }
  options.forEach(function(item) {
    if (!item || !item.nama) return;
    const nama = String(item.nama).trim();
    if (!nama) return;
    const option = document.createElement("option");
    option.value = nama;
    option.textContent = nama;
    select.appendChild(option);
  });
  select.disabled = false;
}
function handleNamaAsetChange() {
  const select = document.getElementById("nama_aset");
  const container = document.getElementById("container_nama_aset_lainnya");
  const input = document.getElementById("nama_aset_custom");
  if (!select || !container || !input) return false;
  const selectedOption = select.options[select.selectedIndex];
  const isLainnya = !!(selectedOption && selectedOption.dataset.kode === "LAINNYA");
  container.style.display = isLainnya ? "" : "none";
  input.required = isLainnya;
  if (!isLainnya) input.value = "";
  isAsetLainCheckPassed = false;
  return isLainnya;
}
function resetStatusDuplikasi() {
  asetLainDuplicateFound = false;
  isAsetLainCheckPassed = false;
  const btnSimpan = document.querySelector('button[onclick="saveKeceAsetLain()"]');
  if (btnSimpan && !isAsetLainSaving) {
    btnSimpan.style.display = "";
    btnSimpan.disabled = false;
    btnSimpan.textContent = "Simpan";
  }
}
function getNamaAsetFinal() {
  const select = document.getElementById("nama_aset");
  if (!select || !select.value) return "";
  const selectedOption = select.options[select.selectedIndex];
  if (selectedOption && selectedOption.dataset.kode === "LAINNYA") {
    const input = document.getElementById("nama_aset_custom");
    return input ? input.value.trim() : "";
  }
  return select.value.trim();
}
function cekDuplikasiAsetLain() {
  const namaAset = document.getElementById("nama_aset");
  const tglDibeli = document.getElementById("tgl_dibeli");
  const hargaBeli = document.getElementById("harga_beli");
  const atasNama = document.getElementById("atas_nama");
  if (!namaAset || !tglDibeli || !hargaBeli || !atasNama) return;
  asetLainDuplicateRequest++;
  const requestId = asetLainDuplicateRequest;
  if (asetLainDuplicateTimer) { clearTimeout(asetLainDuplicateTimer); asetLainDuplicateTimer = null; }
  resetStatusDuplikasi();
  const namaAsetFinal = getNamaAsetFinal();
  if (!namaAsetFinal.trim() || !tglDibeli.value || hargaBeli.value === "" || !atasNama.value.trim()) return;
  const formData = {
    id_kel: currentIdKel,
    nama_aset_lain: namaAsetFinal.trim(),
    tgl_dibeli: tglDibeli.value,
    harga_beli: Number(hargaBeli.value),
    atas_nama: atasNama.value.trim()
  };
  asetLainDuplicateTimer = setTimeout(async function() {
    isAsetLainCheckPassed = false;
    try {
      const exists = await kecePanggil("isKeceAsetLainDuplicate", { formData: formData });
      if (requestId !== asetLainDuplicateRequest) return;
      if (exists === true) {
        asetLainDuplicateFound = true;
        isAsetLainCheckPassed = false;
        const btnSimpan = document.querySelector('button[onclick="saveKeceAsetLain()"]');
        if (btnSimpan) btnSimpan.style.display = "none";
        alert("Aset ini sudah masuk data keluarga.");
        return;
      }
      if (exists === false) {
        asetLainDuplicateFound = false;
        isAsetLainCheckPassed = true;
        return;
      }
      asetLainDuplicateFound = false;
      isAsetLainCheckPassed = false;
      alert("Hasil pengecekan duplikasi aset tidak valid.");
    } catch (error) {
      if (requestId !== asetLainDuplicateRequest) return;
      isAsetLainCheckPassed = false;
      asetLainDuplicateFound = false;
      alert("Pengecekan duplikasi aset gagal: " + (error && error.message ? error.message : error));
    }
  }, 300);
}
function hitungHargaNow() {
  const hargaBeliInput = document.getElementById("harga_beli");
  const tglDibeliInput = document.getElementById("tgl_dibeli");
  const hargaNowInput = document.getElementById("harga_now");
  if (!hargaBeliInput || !tglDibeliInput || !hargaNowInput) return;
  const hargaBeli = Number(hargaBeliInput.value);
  const tanggalBeli = parseTanggalAsetLainClient(tglDibeliInput.value);
  if (!hargaBeliInput.value || !tanggalBeli || hargaBeli < 0) { hargaNowInput.value = ""; return; }
  const hariBerjalan = hitungHariBerjalanAsetLain(tanggalBeli, new Date());
  if (hariBerjalan < 0) { hargaNowInput.value = ""; return; }
  hargaNowInput.value = Math.round(hargaBeli * Math.pow(0.9, hariBerjalan / 365.25));
}
function parseTanggalAsetLainClient(value) {
  if (!value) return null;
  const parts = value.split("-").map(Number);
  if (parts.length !== 3) return null;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  if (date.getFullYear() !== parts[0] || date.getMonth() !== parts[1] - 1 || date.getDate() !== parts[2]) return null;
  return date;
}
function hitungHariBerjalanAsetLain(tanggalAwal, tanggalAkhir) {
  const awal = Date.UTC(tanggalAwal.getFullYear(), tanggalAwal.getMonth(), tanggalAwal.getDate());
  const akhir = Date.UTC(tanggalAkhir.getFullYear(), tanggalAkhir.getMonth(), tanggalAkhir.getDate());
  return Math.floor((akhir - awal) / 86400000);
}
async function saveKeceAsetLain() {
  const form = document.getElementById("form_kece_aset_lain");
  if (!form) { alert("Form Data Aset Lain tidak ditemukan."); return; }
  if (!form.reportValidity()) return;
  if (!currentIdKel) { alert("ID Keluarga tidak ditemukan."); return; }
  if (isAsetLainSaving) return;
  if (asetLainDuplicateFound) { alert("Aset ini sudah masuk data keluarga."); return; }
  const namaAset = document.getElementById("nama_aset");
  const atasNama = document.getElementById("atas_nama");
  const namaAsetFinal = getNamaAsetFinal();
  const selectedOption = namaAset && namaAset.options[namaAset.selectedIndex];
  const isNamaAsetBaru = !!(selectedOption && selectedOption.dataset.kode === "LAINNYA");
  if (!namaAset || !namaAset.value) { alert("Nama aset wajib dipilih."); return; }
  if (!namaAsetFinal) { alert("Nama aset yang diinginkan wajib diisi."); return; }
  if (!atasNama || !atasNama.value) { alert("Atas nama wajib dipilih."); return; }
  const formData = {
    id_kel: currentIdKel,
    nama_aset_lain: namaAsetFinal,
    is_nama_aset_baru: isNamaAsetBaru,
    status_aset: document.getElementById("status_aset").value,
    qty_aset: document.getElementById("qty_aset").value,
    tgl_dibeli: document.getElementById("tgl_dibeli").value,
    harga_beli: document.getElementById("harga_beli").value,
    masa_pakai: document.getElementById("masa_pakai").value,
    harga_now: document.getElementById("harga_now").value,
    atas_nama: atasNama.value,
    kondisi_aset: document.getElementById("kondisi_aset").value,
    catatan: document.getElementById("catatan") ? document.getElementById("catatan").value : ""
  };
  const btnSimpan = document.querySelector('button[onclick="saveKeceAsetLain()"]');
  isAsetLainSaving = true;
  if (btnSimpan) { btnSimpan.disabled = true; btnSimpan.textContent = "...Sedang proses menyimpan..."; }
  asetLainNamaBaruDisimpan = isNamaAsetBaru;
  try {
    const response = await kecePanggil("simpanDataAsetLain", { formData: formData });
    onSaveSuccess(response);
  } catch (error) {
    isAsetLainSaving = false;
    handleError(error);
  }
}
function onSaveSuccess(response) {
  const btnSimpan = document.querySelector('button[onclick="saveKeceAsetLain()"]');
  if (response && response.success) {
    alert("Proses simpan berhasil");
    const form = document.getElementById("form_kece_aset_lain");
    if (form) form.reset();
    const idKelInput = document.getElementById("id_kel");
    if (idKelInput) idKelInput.value = currentIdKel;
    asetLainDuplicateRequest++;
    if (asetLainDuplicateTimer) { clearTimeout(asetLainDuplicateTimer); asetLainDuplicateTimer = null; }
    isAsetLainSaving = false;
    resetStatusDuplikasi();
    if (asetLainNamaBaruDisimpan) loadNamaAsetOptions();
    asetLainNamaBaruDisimpan = false;
    if (btnSimpan) { btnSimpan.style.display = ""; btnSimpan.disabled = false; btnSimpan.textContent = "Simpan"; }
    hitungHargaNow();
    return;
  }
  isAsetLainSaving = false;
  if (btnSimpan) { btnSimpan.disabled = false; btnSimpan.textContent = "Simpan"; }
  alert(response && response.message ? response.message : "Gagal menyimpan data aset.");
}
function handleError(error) {
  isAsetLainSaving = false;
  const btnSimpan = document.querySelector('button[onclick="saveKeceAsetLain()"]');
  if (btnSimpan) { btnSimpan.disabled = false; btnSimpan.textContent = "Simpan"; }
  const message = error && error.message ? error.message : String(error || "Kesalahan tidak diketahui.");
  alert("Terjadi kesalahan: " + message);
  console.error("KeceAsetLain error:", error);
}
function returnToDashboard() {
  if (!currentIdKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = `/pages/KeceDashboardUser.html?id=${encodeURIComponent(currentIdKel)}`;
}
if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", initKeceAsetLain); } else { initKeceAsetLain(); }
