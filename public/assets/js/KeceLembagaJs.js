/*
FILE        : KeceLembagaJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 19-12-2026
JAM REV     : 22:30 WIB
DESKRIPSI   : Konversi frontend KeceLembaga ke Cloudflare Workers: requestKeceLembaga memakai kecePanggil (api.js) ke /api/<aksi>; flow lembaga, hirarki wilayah, dan WILAYAH BARU dipertahankan dari REV-1.1 GAS.
STATUS      : Konversi transport frontend; menunggu penambahan aksi Router, deploy Apps Script, dan pengujian.
*/
async function requestKeceLembaga(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
document.addEventListener("DOMContentLoaded", function () {
  initPageData();
  loadProvinsi();
  hideLembagaCustom();
  hideCustomWilayah("kabupaten_kota_custom");
  hideCustomWilayah("kecamatan_custom");
  hideCustomWilayah("kelurahan_desa_custom");
  const namaLembagaSelect = document.getElementById("nama_lembaga");
  if (namaLembagaSelect) namaLembagaSelect.addEventListener("change", onNamaLembagaChange);
  const kabCustomInput = document.getElementById("kabupaten_kota_custom");
  if (kabCustomInput) kabCustomInput.addEventListener("input", onKabCustomInput);
  const kecCustomInput = document.getElementById("kecamatan_custom");
  if (kecCustomInput) kecCustomInput.addEventListener("input", onKecCustomInput);
  const dashboardButton = document.getElementById("returnToDashboard");
  if (dashboardButton) dashboardButton.addEventListener("click", returnToDashboard);
});
// =========================================================
// 1. INITIAL DATA
// =========================================================
function getIdKel() {
  const input = document.getElementById("id_kel");
  const dariInput = input ? String(input.value || "").trim() : "";
  return dariInput || String(new URLSearchParams(window.location.search).get("id") || "").trim();
}
async function initPageData() {
  const idKel = getIdKel();
  if (!idKel) { alert("ID Keluarga tidak ditemukan pada context halaman."); return; }
  showLoading(true);
  try {
    const response = await requestKeceLembaga({action:"getInitialLembagaData",idKel:idKel});
    showLoading(false);
    if (response && response.success) populateNamaLembagaDropdown(response.data.namaLembagaList);
    else alert("Gagal memuat data awal: " + (response && response.message ? response.message : "Respons server tidak valid."));
  } catch (err) {
    showLoading(false);
    console.error("[KeceLembaga] Gagal memuat data awal:", err);
    alert("Terjadi kesalahan sistem: " + (err && err.message ? err.message : err));
  }
}
function populateNamaLembagaDropdown(list) {
  const select = document.getElementById("nama_lembaga");
  if (!select) return;
  select.innerHTML = '<option value="">-- Pilih Lembaga --</option>';
  const data = (Array.isArray(list) ? list.slice() : []).sort(function (a, b) { const ca = /_CUSTOM$/i.test(String(a.kode || "").trim()), cb = /_CUSTOM$/i.test(String(b.kode || "").trim()); return (ca - cb) || String(a.nama_lembaga || a.kode || "").localeCompare(String(b.nama_lembaga || b.kode || ""), "id"); });
  data.forEach(function (item) {
    const kode = String(item.kode || "").trim();
    if (!kode) return;
    const opt = document.createElement("option");
    opt.value = item.id_lembaga || kode;
    opt.textContent = String(item.nama_lembaga || kode).trim();
    opt.dataset.kode = kode;
    opt.dataset.namaLembaga = String(item.nama_lembaga || "").trim();
    select.appendChild(opt);
  });
  if (select.options.length === 1) select.innerHTML = '<option value="">-- Data Lembaga Tidak Tersedia --</option>';
}
function onNamaLembagaChange() {
  const select = document.getElementById("nama_lembaga");
  if (!select) return;
  const selectedOpt = select.options[select.selectedIndex];
  const kode = selectedOpt ? String(selectedOpt.dataset.kode || "").trim().toUpperCase() : "";
  const isCustom = ["MASJID_CUSTOM", "MUSOLA_CUSTOM", "PANTI_CUSTOM", "PESANTREN_CUSTOM"].indexOf(kode) !== -1;
  const container = document.getElementById("lembagaForCustomContainer");
  const input = document.getElementById("lembagaForCustom");
  if (container) container.style.display = isCustom ? "block" : "none";
  if (input) { input.required = isCustom; if (isCustom) input.focus(); else input.value = ""; }
}
function hideLembagaCustom() {
  const container = document.getElementById("lembagaForCustomContainer");
  const input = document.getElementById("lembagaForCustom");
  if (container) container.style.display = "none";
  if (input) { input.required = false; input.value = ""; }
}
// =========================================================
// 2. HELPER WILAYAH
// =========================================================
function isWilayahBaru(value) {
  const nilai = String(value || "").trim().toUpperCase();
  return nilai === "WILAYAH BARU" || nilai === "NAMA WILAYAH BARU";
}
function sortWilayahData(data) { 
  return data.slice().sort(function (a, b) { 
    const la = String(a.label || "").trim(), lb = String(b.label || "").trim(); 
    return (isWilayahBaru(la) - isWilayahBaru(lb)) || la.localeCompare(lb, "id"); }); }
function appendWilayahOptions(select, data) {
  if (!select || !Array.isArray(data)) return;
  sortWilayahData(data).forEach(function (item) {
    const label = String(item.label || "").trim();
    if (!label) return;
    const opt = document.createElement("option");
    opt.value = isWilayahBaru(label) ? label : String(item.kode_wilayah || "").trim();
    opt.textContent = label; select.appendChild(opt);
  });
}
async function appendWilayahBaruOption(select, level, parentKode) {
  if (!select || !level) return;
  try {
    const item = await requestKeceLembaga({action:"getWilayah",mode:"baru",level:level,parentKode:parentKode});
    if (!item) return;
    const exists = Array.from(select.options).some(function (opt) { 
      return isWilayahBaru(opt.value) || isWilayahBaru(opt.textContent); });
    if (exists) return;
    const opt = document.createElement("option");
    opt.value = item.label || "WILAYAH BARU";
    opt.textContent = item.label || "WILAYAH BARU";
    select.appendChild(opt);
  } catch (err) { console.error("Gagal memuat opsi WILAYAH BARU:", err); }
}
function appendLocalWilayahBaruOption(select) {
  if (!select) return;
  const exists = Array.from(select.options).some(function (opt) { 
    return isWilayahBaru(opt.value) || isWilayahBaru(opt.textContent); });
  if (exists) return;
  const opt = document.createElement("option");
  opt.value = "WILAYAH BARU";
  opt.textContent = "WILAYAH BARU";
  select.appendChild(opt);
}
function onKabCustomInput() {
  const input = document.getElementById("kabupaten_kota_custom");
  const kecSelect = document.getElementById("kecamatan");
  const kelSelect = document.getElementById("kelurahan_desa");
  if (!input || !kecSelect || !kelSelect) return;
  kecSelect.innerHTML = '<option value="">-- Pilih Kecamatan --</option>';
  kelSelect.innerHTML = '<option value="">-- Pilih Kecamatan Dahulu --</option>';
  hideCustomWilayah("kecamatan_custom");
  hideCustomWilayah("kelurahan_desa_custom");
  if (input.value.trim()) { appendLocalWilayahBaruOption(kecSelect); }
}
function onKecCustomInput() {
  const input = document.getElementById("kecamatan_custom");
  const kelSelect = document.getElementById("kelurahan_desa");
  if (!input || !kelSelect) return;
  kelSelect.innerHTML = '<option value="">-- Pilih Kelurahan/Desa --</option>';
  hideCustomWilayah("kelurahan_desa_custom");
  if (input.value.trim()) { appendLocalWilayahBaruOption(kelSelect); }
}
function showCustomWilayah(customInputId) {
  const inputEl = document.getElementById(customInputId);
  const containerEl = document.getElementById(customInputId + "_container");
  const labelEl = document.querySelector('label[for="' + customInputId + '"]');
  if (containerEl) containerEl.style.display = "block";
  if (labelEl) labelEl.style.display = "block";
  if (inputEl) { inputEl.style.display = "block"; inputEl.required = true; }
}
function hideCustomWilayah(customInputId) {
  const inputEl = document.getElementById(customInputId);
  const containerEl = document.getElementById(customInputId + "_container");
  const labelEl = document.querySelector('label[for="' + customInputId + '"]');
  if (containerEl) containerEl.style.display = "none";
  if (labelEl) labelEl.style.display = "none";
  if (inputEl) { inputEl.style.display = "none"; inputEl.required = false; inputEl.value = ""; }
}
function setWilayahSelectRequired(selectId, required) {
  const select = document.getElementById(selectId);
  if (select) select.required = required;
}
function toggleCustomWilayah(selectId, customInputId) {
  const selectEl = document.getElementById(selectId);
  const inputEl = document.getElementById(customInputId);
  const containerEl = document.getElementById(customInputId + "_container");
  const labelEl = document.querySelector('label[for="' + customInputId + '"]');
  if (!selectEl || !inputEl || !containerEl) return;
  const isCustom = isWilayahBaru(selectEl.value);
  const display = isCustom ? "block" : "none";
  containerEl.style.display = display;
  inputEl.style.display = display;
  if (labelEl) labelEl.style.display = display;
  inputEl.required = isCustom;
  if (!isCustom) inputEl.value = "";
}
function resetCustomWilayah(selectId, customInputId) {
  const select = document.getElementById(selectId);
  if (select) select.value = "";
  hideCustomWilayah(customInputId);
}
function getWilayahText(selectId) {
  const select = document.getElementById(selectId);
  if (!select || !select.value) return "";
  if (isWilayahBaru(select.value)) return "WILAYAH BARU";
  return select.options[select.selectedIndex].text.trim();
}
function getWilayahKode(selectId) {
  const select = document.getElementById(selectId);
  if (!select || !select.value) return "";
  if (isWilayahBaru(select.value)) return "WILAYAH BARU";
  return select.value;
}
// =========================================================
// 3. DROPDOWN WILAYAH
// =========================================================
async function loadProvinsi() {
  const provSelect = document.getElementById("provinsi");
  if (!provSelect) return;
  try {
    const data = await requestKeceLembaga({action:"getWilayah",mode:"options",level:"PROVINSI"});
    provSelect.innerHTML = '<option value="">-- Pilih Provinsi --</option>';
    if (data && data.length > 0) {
      sortWilayahData(data).forEach(function (item) {
        const opt = document.createElement("option");
        opt.value = item.kode_wilayah;
        opt.textContent = item.label;
        provSelect.appendChild(opt);
      });
    } else { provSelect.innerHTML = '<option value="">-- Wilayah Tidak Tersedia --</option>'; }
  } catch (err) {
    console.error("Error loading Provinsi:", err);
    provSelect.innerHTML = '<option value="">-- Gagal Memuat Provinsi --</option>';
  }
}
async function onProvChange() {
  const provKode = document.getElementById("provinsi").value;
  const parentKode = /^\d+$/.test(provKode) ? provKode + ".00" : provKode;
  const kabSelect = document.getElementById("kabupaten_kota");
  const kecSelect = document.getElementById("kecamatan");
  const kelSelect = document.getElementById("kelurahan_desa");
  kabSelect.innerHTML = '<option value="">-- Pilih Kabupaten/Kota --</option>';
  kecSelect.innerHTML = '<option value="">-- Pilih Kabupaten/Kota Dahulu --</option>';
  kelSelect.innerHTML = '<option value="">-- Pilih Kecamatan Dahulu --</option>';
  hideCustomWilayah("kabupaten_kota_custom");
  hideCustomWilayah("kecamatan_custom");
  hideCustomWilayah("kelurahan_desa_custom");
  setWilayahSelectRequired("kabupaten_kota", true);
  setWilayahSelectRequired("kecamatan", true);
  setWilayahSelectRequired("kelurahan_desa", true);
  if (!provKode) return;
  kabSelect.innerHTML = '<option value="">-- Memuat Kabupaten/Kota... --</option>';
  try {
    const data = await requestKeceLembaga({action:"getWilayah",mode:"options",level:"KABUPATEN",parentKode:parentKode});
    kabSelect.innerHTML = '<option value="">-- Pilih Kabupaten/Kota --</option>';
    appendWilayahOptions(kabSelect, data);
    appendWilayahBaruOption(kabSelect, "KABUPATEN", parentKode);
  } catch (err) {
    console.error("Error loading Kab/Kota:", err);
    kabSelect.innerHTML = '<option value="">-- Gagal Memuat Kabupaten/Kota --</option>';
  }
}
async function onKabChange() {
  const kabSelect = document.getElementById("kabupaten_kota");
  const kabKode = kabSelect ? kabSelect.value : "";
  const kecSelect = document.getElementById("kecamatan");
  const kelSelect = document.getElementById("kelurahan_desa");
  toggleCustomWilayah("kabupaten_kota", "kabupaten_kota_custom");
  hideCustomWilayah("kecamatan_custom");
  hideCustomWilayah("kelurahan_desa_custom");
  kecSelect.innerHTML = '<option value="">-- Pilih Kecamatan --</option>';
  kelSelect.innerHTML = '<option value="">-- Pilih Kecamatan Dahulu --</option>';
  setWilayahSelectRequired("kecamatan", true);
  setWilayahSelectRequired("kelurahan_desa", true);
  if (!kabKode) return;
  if (isWilayahBaru(kabKode)) return;
  kecSelect.innerHTML = '<option value="">-- Memuat Kecamatan... --</option>';
  try {
    const data = await requestKeceLembaga({action:"getWilayah",mode:"options",level:"KECAMATAN",parentKode:kabKode});
    kecSelect.innerHTML = '<option value="">-- Pilih Kecamatan --</option>';
    appendWilayahOptions(kecSelect, data);
    appendWilayahBaruOption(kecSelect, "KECAMATAN", kabKode);
  } catch (err) {
    console.error("Error loading Kecamatan:", err);
    kecSelect.innerHTML = '<option value="">-- Gagal Memuat Kecamatan --</option>';
  }
}
async function onKecChange() {
  const kecSelect = document.getElementById("kecamatan");
  const kecKode = kecSelect ? kecSelect.value : "";
  const kelSelect = document.getElementById("kelurahan_desa");
  toggleCustomWilayah("kecamatan", "kecamatan_custom");
  hideCustomWilayah("kelurahan_desa_custom");
  kelSelect.innerHTML = '<option value="">-- Pilih Kelurahan/Desa --</option>';
  setWilayahSelectRequired("kelurahan_desa", true);
  if (!kecKode) return;
  if (isWilayahBaru(kecKode)) return;
  kelSelect.innerHTML = '<option value="">-- Memuat Kelurahan/Desa... --</option>';
  try {
    const data = await requestKeceLembaga({action:"getWilayah",mode:"options",level:"KELURAHAN",parentKode:kecKode});
    kelSelect.innerHTML = '<option value="">-- Pilih Kelurahan/Desa --</option>';
    appendWilayahOptions(kelSelect, data);
    appendWilayahBaruOption(kelSelect, "KELURAHAN", kecKode);
  } catch (err) {
    console.error("Error loading Kelurahan/Desa:", err);
    kelSelect.innerHTML = '<option value="">-- Gagal Memuat Kelurahan/Desa --</option>';
  }
}
function onKelChange() { toggleCustomWilayah("kelurahan_desa", "kelurahan_desa_custom"); }
// =========================================================
// 4. VALIDASI DAN SIMPAN FORM
// =========================================================
async function handleFormSubmit(e) {
  if (e) e.preventDefault();
  const form = document.getElementById("lembagaForm");
  if (form && !form.checkValidity()) { form.classList.add("was-validated"); return; }
  const idKel = getIdKel();
  if (!idKel) { alert("ID Keluarga tidak ditemukan. Silakan kembali ke Dashboard."); return; }
  const lembagaSelect = document.getElementById("nama_lembaga");
  const selectedLembaga = lembagaSelect.options[lembagaSelect.selectedIndex];
  const kodeLembaga = selectedLembaga ? String(selectedLembaga.dataset.kode || "").trim() : "";
  const isCustomLembaga = /_CUSTOM$/.test(kodeLembaga);
  const namaLembagaCustom = document.getElementById("lembagaForCustom").value.trim();
  if (!lembagaSelect.value) { alert("Nama lembaga wajib dipilih."); lembagaSelect.focus(); return; }
  if (isCustomLembaga && !namaLembagaCustom) { alert("Nama lembaga baru wajib diisi."); document.getElementById("lembagaForCustom").focus(); return; }
  const provSelect = document.getElementById("provinsi");
  const provinsiKode = provSelect ? provSelect.value : "";
  const provinsiNama = getWilayahText("provinsi");
  const kabCustom = document.getElementById("kabupaten_kota_custom").value.trim();
  const kecCustom = document.getElementById("kecamatan_custom").value.trim();
  const kelCustom = document.getElementById("kelurahan_desa_custom").value.trim();
  const kabupatenKode = getWilayahKode("kabupaten_kota");
  const kecamatanKode = getWilayahKode("kecamatan");
  const kelurahanKode = getWilayahKode("kelurahan_desa");
  const kabupatenNama = isWilayahBaru(kabupatenKode) ? "WILAYAH BARU" : getWilayahText("kabupaten_kota");
  const kecamatanNama = isWilayahBaru(kecamatanKode) ? "WILAYAH BARU" : getWilayahText("kecamatan");
  const kelurahanNama = isWilayahBaru(kelurahanKode) ? "WILAYAH BARU" : getWilayahText("kelurahan_desa");
  if (!provinsiKode || !provinsiNama) { alert("Provinsi wajib dipilih."); return; }
  if (!kabupatenKode) { alert("Kabupaten/Kota wajib dipilih."); document.getElementById("kabupaten_kota").focus(); return; }
  if (isWilayahBaru(kabupatenKode) && !kabCustom) { alert("Nama Kabupaten/Kota baru wajib diisi."); document.getElementById("kabupaten_kota_custom").focus(); return; }
  if (!kecamatanKode) { alert("Kecamatan wajib dipilih."); document.getElementById("kecamatan").focus(); return; }
  if (isWilayahBaru(kecamatanKode) && !kecCustom) { alert("Nama Kecamatan baru wajib diisi."); document.getElementById("kecamatan_custom").focus(); return; }
  if (!kelurahanKode) { alert("Kelurahan/Desa wajib dipilih."); document.getElementById("kelurahan_desa").focus(); return; }
  if (isWilayahBaru(kelurahanKode) && !kelCustom) { alert("Nama Kelurahan/Desa baru wajib diisi."); document.getElementById("kelurahan_desa_custom").focus(); return; }
  const nohpInput = document.getElementById("nohp_pic");
  let nohp = nohpInput ? nohpInput.value.trim().replace(/\D/g, "") : "";
  if (nohp.startsWith("62")) nohp = nohp.substring(2);
  if (nohp.startsWith("0")) nohp = nohp.substring(1);
  if (!nohp) { alert("Nomor HP PIC wajib diisi."); nohpInput.focus(); return; }
  const payload = {
    id_kel: idKel,
    id_lembaga: isCustomLembaga ? "" : lembagaSelect.value,
    kode_lembaga: kodeLembaga,
    nama_lembaga: isCustomLembaga ? namaLembagaCustom : selectedLembaga.textContent.trim(),
    nama_lembaga_custom: isCustomLembaga ? namaLembagaCustom : "",
    pic_lembaga: document.getElementById("pic_lembaga").value.trim(),
    nohp_pic: nohp,
    norek_lembaga: document.getElementById("norek_lembaga").value.trim(),
    provinsi: provinsiNama,
    provinsi_kode: /^\d+$/.test(provinsiKode) ? provinsiKode + ".00" : provinsiKode,
    kabupaten_kota: kabupatenNama,
    kabupaten_kota_kode: kabupatenKode,
    kabupaten_kota_custom: kabCustom,
    kecamatan: kecamatanNama,
    kecamatan_kode: kecamatanKode,
    kecamatan_custom: kecCustom,
    kelurahan_desa: kelurahanNama,
    kelurahan_desa_kode: kelurahanKode,
    kelurahan_desa_custom: kelCustom,
    keterangan: document.getElementById("keterangan").value.trim()
  };
  if (!payload.pic_lembaga) { alert("Nama PIC lembaga wajib diisi."); document.getElementById("pic_lembaga").focus(); return; }
  if (!payload.norek_lembaga) { alert("Nomor rekening lembaga wajib diisi."); document.getElementById("norek_lembaga").focus(); return; }
  const btnSubmit = document.getElementById("btnSubmit");
  if (btnSubmit) { btnSubmit.disabled = true; btnSubmit.innerText = "...Sedang proses menyimpan..."; }
  showLoading(true);
  try {
    const res = await requestKeceLembaga({action:"saveLembagaTransaction",payload:payload});
    showLoading(false);
    if (btnSubmit) { btnSubmit.disabled = false; btnSubmit.innerText = "Simpan"; }
    if (res && res.success) {
      alert(res.message || "Pilihan lembaga berhasil disimpan."); resetForm();
      document.getElementById("btnSubmit").style.display = "none";
      initPageData();
    } else { alert("Penyimpanan gagal:\n" + (res && (res.message || res.error) ? (res.message || res.error) : "Tidak ada respons dari server.")); }
  } catch (err) {
    showLoading(false);
    if (btnSubmit) { btnSubmit.disabled = false; btnSubmit.innerText = "Simpan"; }
    console.error("[KeceLembaga] Gagal menyimpan:", err);
    alert("Terjadi kesalahan sistem:\n" + (err && err.message ? err.message : err));
  }
}
function resetForm() {
  const form = document.getElementById("lembagaForm");
  if (form) { form.reset(); form.classList.remove("was-validated"); }
  hideLembagaCustom();
  hideCustomWilayah("kabupaten_kota_custom");
  hideCustomWilayah("kecamatan_custom");
  hideCustomWilayah("kelurahan_desa_custom");
  setWilayahSelectRequired("kabupaten_kota", true);
  setWilayahSelectRequired("kecamatan", true);
  setWilayahSelectRequired("kelurahan_desa", true);
  document.getElementById("kabupaten_kota").innerHTML = '<option value="">-- Pilih Provinsi Dahulu --</option>';
  document.getElementById("kecamatan").innerHTML = '<option value="">-- Pilih Kabupaten/Kota Dahulu --</option>';
  document.getElementById("kelurahan_desa").innerHTML = '<option value="">-- Pilih Kecamatan Dahulu --</option>';
}
// =========================================================
// 5. NAVIGASI DAN LOADING
// =========================================================
function returnToDashboard() {
  const idKel = getIdKel();
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = "/pages/KeceDashboardUser.html?id=" + encodeURIComponent(idKel);
}
function showLoading(show) {
  const overlay = document.getElementById("loadingOverlay");
  if (!overlay) return;
  if (show) overlay.classList.remove("d-none"); else overlay.classList.add("d-none");
}
