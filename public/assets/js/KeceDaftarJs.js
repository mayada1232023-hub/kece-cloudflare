/*
FILE        : KeceDaftarJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 19-12-2026
JAM REV     : 20:30 WIB
DESKRIPSI   : Konversi frontend KeceDaftar ke Cloudflare Workers: requestKeceDaftar memakai kecePanggil (api.js) ke /api/<aksi>; flow registrasi, dropdown, hirarki wilayah, WILAYAH BARU, dan anti-duplikat dipertahankan dari REV Netlify 1.0.
STATUS      : Konversi transport frontend; menunggu deploy Apps Script, Secret, dan pengujian.
*/
async function requestKeceDaftar(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
const KECE_WA_ADMIN = "6281399352347";
function bukaWhatsAppAdmin(namaKel, nohpKel, idKel) {
  const pesan = ["Halo Admin KECE, saya sudah mendaftar.", "Nama Keluarga: " + namaKel, "No. WhatsApp: " + nohpKel, "ID Keluarga: " + idKel].join("\n");
  window.location.href = "https://wa.me/" + KECE_WA_ADMIN + "?text=" + encodeURIComponent(pesan);
}
document.addEventListener("DOMContentLoaded", function () {
  const statusAplInput = document.getElementById("status_apl");
  if (statusAplInput) statusAplInput.value = "TRIAL";
  loadDropdown("STATUS_KEL", "status_kel");
  loadDropdown("APLIKASI_FOR", "aplikasi_for");
  const aplikasiForSelect = document.getElementById("aplikasi_for");
  if (aplikasiForSelect) aplikasiForSelect.addEventListener("change", onAplikasiForChange);
  hideAplikasiForCustom();
  loadProvinsi();
  hideCustomWilayah("kabupaten_kota_custom");
  hideCustomWilayah("kecamatan_custom");
  hideCustomWilayah("kelurahan_desa_custom");
  const returnToLoginButton = document.getElementById("returnToLogin");
  if (returnToLoginButton) returnToLoginButton.addEventListener("click", returnToLogin);
  const nohpInput = document.getElementById("nohp_input");
  if (nohpInput) {
    nohpInput.addEventListener("blur", checkNoHpKelDuplicateInput);
    nohpInput.addEventListener("input", function () {
      const btnSubmit = document.getElementById("btnSubmit");
      if (btnSubmit && btnSubmit.style.display === "none") {
        btnSubmit.style.display = "";
        btnSubmit.disabled = false;
        btnSubmit.innerText = "Daftar";
      }
    });
  }
  // A2: Kelurahan/Desa muncul setelah nama Kecamatan baru diisi.
  const kabCustomInput = document.getElementById("kabupaten_kota_custom");
  if (kabCustomInput) kabCustomInput.addEventListener("input", onKabCustomInput);
  const kecCustomInput = document.getElementById("kecamatan_custom");
  if (kecCustomInput) kecCustomInput.addEventListener("input", onKecCustomInput);
});
function sanitizePhoneInput(input) {
  if (input) input.value = input.value.replace(/[^\d\s]/g, "");
}
function isWilayahBaru(value) {
  const nilai = String(value || "").trim().toUpperCase();
  return nilai === "WILAYAH BARU" || nilai === "NAMA WILAYAH BARU";
}
function appendWilayahOptions(select, data) {
  if (!select || !Array.isArray(data)) return;
  data.forEach(function (item) {
    const label = String(item.label || "").trim();
    if (!label) return;
    const opt = document.createElement("option");
    opt.value = isWilayahBaru(label) ? label : String(item.kode_wilayah || "").trim();
    opt.textContent = label;
    select.appendChild(opt);
  });
}
async function appendWilayahBaruOption(select, level, parentKode) {
  if (!select || !level) return;
  try {
    const item = await requestKeceDaftar({action:"getWilayah",mode:"baru",level:level,parentKode:parentKode});
    if (!item) return;
    const exists = Array.from(select.options).some(function (opt) {
      return isWilayahBaru(opt.value) || isWilayahBaru(opt.textContent);
    });
    if (exists) return;
    const opt = document.createElement("option");
    opt.value = item.label;
    opt.textContent = item.label;
    select.appendChild(opt);
  } catch (err) {
    console.error("Gagal memuat opsi WILAYAH BARU:", err);
  }
}
function appendLocalWilayahBaruOption(select) {
  if (!select) return;
  const exists = Array.from(select.options).some(function (opt) {
    return isWilayahBaru(opt.value) || isWilayahBaru(opt.textContent);
  });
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
  if (input.value.trim()) appendLocalWilayahBaruOption(kecSelect);
}
function onKecCustomInput() {
  const input = document.getElementById("kecamatan_custom");
  const kelSelect = document.getElementById("kelurahan_desa");
  if (!input || !kelSelect) return;
  kelSelect.innerHTML = '<option value="">-- Pilih Kelurahan/Desa --</option>';
  hideCustomWilayah("kelurahan_desa_custom");
  if (input.value.trim()) appendLocalWilayahBaruOption(kelSelect);
}
// A1: helper untuk menampilkan entry custom secara langsung.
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
  const selectEl = document.getElementById(selectId);
  if (selectEl) selectEl.value = "";
  hideCustomWilayah(customInputId);
}
async function loadDropdown(kategori, targetSelectId) {
  const select = document.getElementById(targetSelectId);
  if (!select) return;
  try {
    const data = await requestKeceDaftar({action:"getDropdown",kategori:kategori});
    select.innerHTML = '<option value="">-- Pilih --</option>';
    if (data && data.length > 0) {
      data.forEach(function (item) {
        const opt = document.createElement("option");
        opt.value = item.kode;
        opt.textContent = item.label;
        select.appendChild(opt);
      });
    } else { select.innerHTML = '<option value="">-- Data Tidak Tersedia --</option>'; }
  } catch (err) {
    console.error("Error loading " + kategori + ":", err);
    select.innerHTML = '<option value="">-- Gagal Memuat Data --</option>';
  }
}
async function loadProvinsi() {
  const provSelect = document.getElementById("provinsi");
  if (!provSelect) return;
  try {
    const data = await requestKeceDaftar({action:"getWilayah",mode:"options",level:"PROVINSI"});
    provSelect.innerHTML = '<option value="">-- Pilih Provinsi --</option>';
    if (data && data.length > 0) {
      data.forEach(function (item) {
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
  if (!provKode) return;
  kabSelect.innerHTML = '<option value="">-- Memuat Kabupaten/Kota... --</option>';
  try {
    const data = await requestKeceDaftar({action:"getWilayah",mode:"options",level:"KABUPATEN",parentKode:parentKode});
    kabSelect.innerHTML = '<option value="">-- Pilih Kabupaten/Kota --</option>';
    appendWilayahOptions(kabSelect, data);
    appendWilayahBaruOption(kabSelect, "KABUPATEN", parentKode);
  } catch (err) {
    console.error("Error loading Kab/Kota:", err);
    kabSelect.innerHTML = '<option value="">-- Gagal Memuat Kabupaten/Kota --</option>';
  }
}
// A3: Kabupaten baru langsung menampilkan entry Kecamatan, tanpa request wilayah yang belum tersimpan.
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
    const data = await requestKeceDaftar({action:"getWilayah",mode:"options",level:"KECAMATAN",parentKode:kabKode});
    kecSelect.innerHTML = '<option value="">-- Pilih Kecamatan --</option>';
    appendWilayahOptions(kecSelect, data);
    appendWilayahBaruOption(kecSelect, "KECAMATAN", kabKode);
  } catch (err) {
    console.error("Error loading Kecamatan:", err);
    kecSelect.innerHTML = '<option value="">-- Gagal Memuat Kecamatan --</option>';
  }
}
// A4: Kecamatan baru langsung menampilkan entry Kelurahan/Desa.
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
    const data = await requestKeceDaftar({action:"getWilayah",mode:"options",level:"KELURAHAN",parentKode:kecKode});
    kelSelect.innerHTML = '<option value="">-- Pilih Kelurahan/Desa --</option>';
    appendWilayahOptions(kelSelect, data);
    appendWilayahBaruOption(kelSelect, "KELURAHAN", kecKode);
  } catch (err) {
    console.error("Error loading Kelurahan/Desa:", err);
    kelSelect.innerHTML = '<option value="">-- Gagal Memuat Kelurahan/Desa --</option>';
  }
}
function onKelChange() { toggleCustomWilayah("kelurahan_desa", "kelurahan_desa_custom"); }
function onAplikasiForChange() {
  const select = document.getElementById("aplikasi_for");
  const container = document.getElementById("aplikasiForCustomContainer");
  const input = document.getElementById("aplikasiForCustom");
  if (!select || !container || !input) return;
  const isCustom = String(select.value || "").trim().toUpperCase() === "LAINNYA";
  container.style.display = isCustom ? "block" : "none";
  input.required = isCustom;
  if (isCustom) input.focus(); else input.value = "";
}
function hideAplikasiForCustom() {
  const container = document.getElementById("aplikasiForCustomContainer");
  const input = document.getElementById("aplikasiForCustom");
  if (container) container.style.display = "none";
  if (input) { input.required = false; input.value = ""; }
}
async function checkNoHpKelDuplicateInput() {
  const nohpInput = document.getElementById("nohp_input");
  const btnSubmit = document.getElementById("btnSubmit");
  if (!nohpInput || !btnSubmit) return;
  let nohp = String(nohpInput.value || "").replace(/\D/g, "");
  if (nohp.startsWith("0")) nohp = nohp.substring(1);
  if (!nohp) return;
  const checkedPhone = "+62" + nohp;
  try {
    const res = await requestKeceDaftar({action:"cekNohp",nohp_kel:checkedPhone});
    let currentPhone = String(nohpInput.value || "").replace(/\D/g, "");
    if (currentPhone.startsWith("0")) currentPhone = currentPhone.substring(1);
    if (checkedPhone !== "+62" + currentPhone) return;
    if (res && res.duplicate) {
      alert(res.message || "Nomor HP sudah terdaftar.");
      btnSubmit.style.display = "none";
      btnSubmit.disabled = true;
    }
  } catch (err) {
    console.error("[checkNoHpKelDuplicateInput] Gagal memeriksa nomor HP:", err);
    alert("Nomor HP belum dapat diperiksa. Silakan coba kembali.");
  }
}
async function handleFormSubmit(e) {
  e.preventDefault();
  const pass = document.getElementById("password_kel").value;
  const passConfirm = document.getElementById("password_konfirmasi").value;
  if (!pass || !passConfirm) { alert("Password dan Konfirmasi Password wajib diisi."); return; }
  if (!/^(?=.*[A-Za-z])(?=.*[0-9]).{8,}$/.test(pass.trim())) {
    alert("Password minimal 8 karakter dan harus mengandung kombinasi huruf dan angka."); return;
  }
  if (pass !== passConfirm) { alert("Konfirmasi Password tidak sesuai!"); return; }
  // A5: backend tetap menerima penanda WILAYAH BARU untuk Kecamatan/Kelurahan pada flow entry otomatis.
  const getWilayahValue = function (selectId) {
    const select = document.getElementById(selectId);
    const kabSelect = document.getElementById("kabupaten_kota");
    const kecSelect = document.getElementById("kecamatan");
    if (isWilayahBaru(kabSelect.value) && (selectId === "kecamatan" || selectId === "kelurahan_desa")) return "WILAYAH BARU";
    if (selectId === "kelurahan_desa" && isWilayahBaru(kecSelect.value)) return "WILAYAH BARU";
    if (!select || !select.value) return "";
    if (isWilayahBaru(select.value)) return "WILAYAH BARU";
    return select.options[select.selectedIndex].text.trim();
  };
  const nohpInput = document.getElementById("nohp_input");
  let nohp = nohpInput ? nohpInput.value.trim() : "";
  nohp = nohp.replace(/\D/g, "");
  if (nohp.startsWith("0")) nohp = nohp.substring(1);
  const aplikasiForSelect = document.getElementById("aplikasi_for");
  const aplikasiForCustom = document.getElementById("aplikasiForCustom");
  const isAplikasiForCustom = String(aplikasiForSelect.value || "").trim().toUpperCase() === "LAINNYA";
  const aplikasiForCustomValue = aplikasiForCustom ? aplikasiForCustom.value.trim() : "";
  const formData = {
    nama_kel:document.getElementById("nama_kel").value.trim(),
    nohp_kel:"+62" + nohp,
    status_kel:document.getElementById("status_kel").value,
    aplikasi_for:isAplikasiForCustom ? aplikasiForCustomValue : aplikasiForSelect.value,
    aplikasi_for_custom:isAplikasiForCustom ? aplikasiForCustomValue : "",
    status_apl:"TRIAL",
    provinsi:getWilayahValue("provinsi", "provinsi_custom"),
    kabupaten_kota:getWilayahValue("kabupaten_kota", "kabupaten_kota_custom"),
    kecamatan:getWilayahValue("kecamatan", "kecamatan_custom"),
    kelurahan_desa:getWilayahValue("kelurahan_desa", "kelurahan_desa_custom"),
    kabupaten_kota_custom:document.getElementById("kabupaten_kota_custom").value.trim(),
    kecamatan_custom:document.getElementById("kecamatan_custom").value.trim(),
    kelurahan_desa_custom:document.getElementById("kelurahan_desa_custom").value.trim(),
    password_kel:pass
  };
  if (!formData.nama_kel) { alert("Nama Keluarga wajib diisi."); return; }
  if (!nohp) { alert("No. WhatsApp wajib diisi."); return; }
  if (!formData.status_kel) { alert("Status Keluarga wajib dipilih."); return; }
  if (!formData.aplikasi_for) { alert("Tujuan Menggunakan Aplikasi wajib dipilih."); return; }
  if (isAplikasiForCustom && !formData.aplikasi_for_custom) {
    alert("Tujuan penggunaan aplikasi wajib diisi."); return;
  }
  const wilayahWajib = [
    ["provinsi", "Provinsi"],
    ["kabupaten_kota", "Kabupaten/Kota"],
    ["kecamatan", "Kecamatan"],
    ["kelurahan_desa", "Kelurahan/Desa"]
  ];
  for (const [field, label] of wilayahWajib) {
    if (!formData[field]) { alert(label + " wajib dipilih atau diisi."); return; }
  }
  const btnSubmit = document.getElementById("btnSubmit");
  if (btnSubmit) { btnSubmit.disabled = true; btnSubmit.innerText = "...Sedang proses menyimpan..."; }
  try {
    const res = await requestKeceDaftar({action:"register",formData:formData});
    if (btnSubmit) { btnSubmit.disabled = false; btnSubmit.innerText = "Daftar"; }
    if (res && res.success) {
      alert(res.message + "\nID Keluarga: " + (res.id_kel || "-"));
      document.getElementById("daftarForm").reset();
      if (btnSubmit) btnSubmit.style.display = "none";
      hideAplikasiForCustom();
      const statusAplInput = document.getElementById("status_apl");
      if (statusAplInput) statusAplInput.value = "TRIAL";
      hideCustomWilayah("kabupaten_kota_custom");
      hideCustomWilayah("kecamatan_custom");
      hideCustomWilayah("kelurahan_desa_custom");
      document.getElementById("kabupaten_kota").innerHTML = '<option value="">-- Pilih Provinsi --</option>';
      document.getElementById("kecamatan").innerHTML = '<option value="">-- Pilih Kabupaten/Kota --</option>';
      document.getElementById("kelurahan_desa").innerHTML = '<option value="">-- Pilih Kecamatan --</option>';
      bukaWhatsAppAdmin(formData.nama_kel, formData.nohp_kel, res.id_kel || "-");
    } else {
      const errorMessage = res && (res.message || res.error) ? (res.message || res.error) : "Tidak ada respons dari server.";
      alert("Registrasi gagal:\n" + errorMessage);
      if (errorMessage.indexOf("[ANTI DUPLIKAT]") !== -1 && btnSubmit) {
        btnSubmit.style.display = "none";
        btnSubmit.disabled = true;
      }
    }
  } catch (err) {
    if (btnSubmit) { btnSubmit.disabled = false; btnSubmit.innerText = "Daftar"; }
    console.error("[handleFormSubmit] Server Error:", err && err.message ? err.message : err);
    if (err && err.message && err.message.indexOf("[ANTI DUPLIKAT]") !== -1 && btnSubmit) { btnSubmit.style.display = "none"; btnSubmit.disabled = true; }
    alert("Terjadi kesalahan sistem:\n" + (err && err.message ? err.message : err));
  }
}
function returnToLogin() {
  window.location.href = "/";
}
