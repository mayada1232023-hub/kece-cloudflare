/*
FILE        : KeceTargetJs.js
REVISI      : REV Cloudflare 1.1
TANGGAL REV : 23-12-2026
JAM REV     : 22:55 WIB
DESKRIPSI   : Konversi frontend KeceTarget ke Cloudflare Workers: requestKeceTarget memakai kecePanggil (api.js) ke /api/<aksi>; anti duplikasi, preview, dan flow REV-2.3 GAS (PASS) dipertahankan; id_kel dari ?id=; navigasi Dashboard ke halaman statis.
STATUS      : menunggu deploy Apps Script, dan pengujian.
*/
async function requestKeceTarget(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
let targetIdKel = "";
let targetAnggotaOptions = [];
let targetNamaOptions = [];
let isTargetCheckPassed = false;
let isTargetCheckPending = false;
function getTargetDuplicateKey() {
  const idAnggota = document.getElementById("id_anggota")?.value || "";
  const namaTargetSelect = document.getElementById("nama_target")?.value || "";
  const namaTargetCustom = document.getElementById("nama_target_custom")?.value.trim() || "";
  const tglMulai = document.getElementById("tgl_mulai")?.value || "";
  const isCustom = isNamaTargetCustom(namaTargetSelect);
  const namaTarget = isCustom ? namaTargetCustom : getNamaTargetLabel();
  const anggota = targetAnggotaOptions.find(function (item) { return String(item.id_anggota || item.id || "") === String(idAnggota); });
  const atasNama = anggota ? (anggota.nama || anggota.atas_nama || "") : "";
  return { atas_nama: atasNama, nama_target: namaTarget, tgl_mulai: tglMulai };
}
async function handleTargetDuplicateCheck() {
  const key = getTargetDuplicateKey();
  if (!key.atas_nama || !key.nama_target || !key.tgl_mulai) { isTargetCheckPassed = false; return; }
  if (isTargetCheckPending) return;
  isTargetCheckPassed = false;
  isTargetCheckPending = true;
  try {
    const exists = await requestKeceTarget({action:"isKeceTargetExists",atas_nama:key.atas_nama,nama_target:key.nama_target,tgl_mulai:key.tgl_mulai});
    isTargetCheckPending = false;
    if (exists === true) {
      isTargetCheckPassed = false; alert("Impian dengan Atas Nama, Nama Target, dan Tanggal Mulai ini sudah ada."); hideTargetSubmitShowDashboard();
    } else if (exists === false) {
      isTargetCheckPassed = true;
    } else {
      isTargetCheckPassed = false; alert("Hasil pengecekan target tidak valid.");
    }
  } catch (error) {
    isTargetCheckPending = false;
    isTargetCheckPassed = false; alert("Pengecekan target gagal: " + (error.message || error));
  }
}
function hideTargetSubmitShowDashboard() {
  const submitButton = document.getElementById("btnSubmitTarget");
  const dashboardButton = document.getElementById("btnDashboardTarget");
  if (submitButton) { submitButton.style.display = "none"; submitButton.disabled = true; }
  if (dashboardButton) { dashboardButton.style.display = ""; }
}
/**
 * Inisialisasi halaman.
 */
document.addEventListener("DOMContentLoaded", function () {
  loadAnggotaOptions();
  loadNamaTargetOptions();
  calculateTargetPreview();
  ["id_anggota", "nama_target", "nama_target_custom", "tgl_mulai"].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) el.addEventListener("change", handleTargetDuplicateCheck);
    if (el && el.tagName === "INPUT") el.addEventListener("input", handleTargetDuplicateCheck);
  });
});
/** Mengambil parameter URL. */
function getQueryParam(name) {
  try {
    const params = new URLSearchParams(window.location.search);
    const value = params.get(name);
    if (value) return value;
  } catch (error) { console.warn("[KeceTarget] Gagal membaca query parameter:", error); }
  return "";
}
/** Mendapatkan id_kel dari URL. */
function loadTargetIdKel(callback) {
  targetIdKel = getQueryParam("id") || "";
  if (typeof callback === "function") callback(targetIdKel);
}
/** * Memuat daftar anggota keluarga. */
function loadAnggotaOptions() {
  const select = document.getElementById("id_anggota");
  if (!select) return;
  select.innerHTML = '<option value="">-- Memuat Anggota... --</option>';
  loadTargetIdKel(async function (idKel) {
    if (!idKel) { select.innerHTML = '<option value="">ID Keluarga tidak ditemukan</option>'; return; }
    try {
      const anggotaList = await requestKeceTarget({action:"getAnggotaOptions",idKel:idKel});
      targetAnggotaOptions = Array.isArray(anggotaList) ? anggotaList : [];
      select.innerHTML = '<option value="">-- Pilih Anggota --</option>';
      targetAnggotaOptions.forEach(function (anggota) {
        const option = document.createElement("option");
        option.value = anggota.id_anggota || anggota.id || "";
        option.textContent = anggota.nama || anggota.atas_nama || anggota.label || "";
        select.appendChild(option);
      });
      if (targetAnggotaOptions.length === 0) select.innerHTML = '<option value="">Anggota belum tersedia</option>';
    } catch (error) {
      console.error("[KeceTarget] Gagal memuat anggota:", error);
      select.innerHTML = '<option value="">Gagal memuat anggota</option>';
    }
  });
}
/*** Memuat pilihan nama target. */
async function loadNamaTargetOptions() {
  const select = document.getElementById("nama_target");
  if (!select) return;
  select.innerHTML = '<option value="">-- Memuat Opsi Impian... --</option>';
  try {
    const options = await requestKeceTarget({action:"getMasterDropdownOptions",kategori:"NAMA_TARGET"});
    targetNamaOptions = Array.isArray(options) ? options : [];
    select.innerHTML = '<option value="">-- Pilih Nama Impian --</option>';
    targetNamaOptions.forEach(function (item) {
      const label = typeof item === "string" ? item : (item.label || item.value || ""); const kode = typeof item === "string" ? item : (item.kode || item.code || label);
      if (!label) return;
      const option = document.createElement("option");
      option.value = kode; option.dataset.label = label;
      option.textContent = label;
      select.appendChild(option);
    });
    if (targetNamaOptions.length === 0) select.innerHTML = '<option value="">Opsi impian belum tersedia</option>';
    onNamaTargetChange();
  } catch (error) {
    console.error("[KeceTarget] Gagal memuat nama impian:", error);
    select.innerHTML = '<option value="">Gagal memuat opsi target</option>';
  }
}
/*** Memastikan pilihan merupakan LAINNYA.*/
function isNamaTargetCustom(value) {
  const normalized = String(value || "").trim().toLowerCase().replace(/\s+/g, "_");
  return normalized === "target_lain" || normalized.includes("lainnya");
}
function getNamaTargetLabel() { 
const s = document.getElementById("nama_target"); const o = s && s.selectedOptions[0]; return o ? (o.dataset.label || o.value) : ""; }
/*** Menampilkan input nama target custom.*/
function onNamaTargetChange() {
  const select = document.getElementById("nama_target");
  const container = document.getElementById("container_target_lain");
  const input = document.getElementById("nama_target_custom");
  if (!select || !container || !input) return;
  const isCustom = isNamaTargetCustom(select.value);
  container.style.display = isCustom ? "" : "none";
  input.required = isCustom;
  if (!isCustom) input.value = "";
}
/*** Memformat input Rupiah.*/
function formatCurrencyInput(input) {
  if (!input) return;
  const digits = String(input.value || "").replace(/\D/g, "");
  if (!digits) { input.value = ""; return; }
  input.value = Number(digits).toLocaleString("id-ID");
}
/*** Mengambil angka dari input berformat Rupiah.*/
function parseCurrency(value) {
  if (typeof value === "number") return value;
  return Number(String(value || "").replace(/\D/g, "")) || 0;
}
/*** Memformat nilai Rupiah untuk tampilan.*/
function formatRupiah(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "Rp 0";
  return "Rp " + Math.round(number).toLocaleString("id-ID");
}
/**
 * Format tanggal untuk tampilan Indonesia.
 */
function formatTanggalIndonesia(date) {
  if (!(date instanceof Date) || isNaN(date.getTime())) return "-";
  const hari = String(date.getDate()).padStart(2, "0");
  const bulan = String(date.getMonth() + 1).padStart(2, "0");
  const tahun = date.getFullYear();
  return hari + "-" + bulan + "-" + tahun;
}
/**
 * Menghitung preview rencana berdasarkan input user.
 */
function calculateTargetPreview() {
  const nilaiTarget = parseCurrency(document.getElementById("nilai_target")?.value);
  const sudahTerkumpul = parseCurrency(document.getElementById("sudah_terkumpul")?.value);
  const tanggalMulaiValue = document.getElementById("tgl_mulai")?.value || "";
  const jangkaWaktu = Number(document.getElementById("jangka_waktu")?.value) || 0;
  const satuanWaktu = document.getElementById("satuan_waktu")?.value || "BULAN";
  const totalHari = satuanWaktu === "BULAN" ? jangkaWaktu * 30 : jangkaWaktu;
  const sisaTarget = Math.max(0, nilaiTarget - sudahTerkumpul);
  const nilaiPerHari = totalHari > 0 ? Math.ceil(sisaTarget / totalHari) : 0;
  let tanggalTercapai = null;
  if (tanggalMulaiValue && totalHari > 0) {
    const parts = tanggalMulaiValue.split("-").map(Number);
    tanggalTercapai = new Date(parts[0], parts[1] - 1, parts[2]);
    tanggalTercapai.setDate(tanggalTercapai.getDate() + totalHari);
  }
  const totalHariEl = document.getElementById("preview_total_hari");
  const tanggalEl = document.getElementById("preview_tgl_tercapai");
  const nilaiPerHariEl = document.getElementById("preview_nilai_per_hari");
  if (totalHariEl) totalHariEl.textContent = totalHari + " Hari";
  if (tanggalEl) tanggalEl.textContent = tanggalTercapai ? formatTanggalIndonesia(tanggalTercapai) : "-";
  if (nilaiPerHariEl) nilaiPerHariEl.textContent = formatRupiah(nilaiPerHari);
  renderFaktaTarget(nilaiTarget, sudahTerkumpul);
  return {
    total_hari: totalHari,
    sisa_target: sisaTarget,
    nilai_per_hari: nilaiPerHari,
    sudah_terkumpul: sudahTerkumpul,
    tgl_tercapai: tanggalTercapai ? formatTanggalIndonesia(tanggalTercapai) : ""
  };
}
/**
 * Menampilkan nilai terkumpul dan status berdasarkan input faktual user.
 */
function renderFaktaTarget(nilaiTarget, sudahTerkumpul) {
  const statusEl = document.getElementById("preview_status_target");
  if (!statusEl) return;
  if (nilaiTarget <= 0) statusEl.textContent = "Menunggu nilai target";
  else if (sudahTerkumpul >= nilaiTarget) statusEl.textContent = "BERHASIL";
  else statusEl.textContent = "BELUM TERCAPAI";
}
/**
 * Menangani penyimpanan target baru.
 */
async function handleTargetSubmit(event) {
  event.preventDefault();
  const form = document.getElementById("formKeceTarget");
  const submitButton = document.getElementById("btnSubmitTarget");
  if (!form || !form.reportValidity()) return;
  if (!targetIdKel) { alert("ID Keluarga tidak ditemukan."); return; }
  if (submitButton && submitButton.disabled) return;
  const idAnggota = document.getElementById("id_anggota").value;
  const namaTargetSelect = document.getElementById("nama_target").value;
  const namaTargetCustom = document.getElementById("nama_target_custom").value.trim();
  const isCustom = isNamaTargetCustom(namaTargetSelect);
  const nilaiTarget = parseCurrency(document.getElementById("nilai_target").value);
  const sudahTerkumpul = parseCurrency(document.getElementById("sudah_terkumpul").value);
  const tglMulai = document.getElementById("tgl_mulai").value;
  const jangkaWaktu = Number(document.getElementById("jangka_waktu").value);
  const satuanWaktu = document.getElementById("satuan_waktu").value;
  if (!idAnggota) { alert("Pilih anggota keluarga terlebih dahulu."); return; }
  if (!namaTargetSelect) { alert("Pilih nama target terlebih dahulu."); return; }
  if (isCustom && !namaTargetCustom) { alert("Nama target baru wajib diisi."); return; }
  if (nilaiTarget <= 0) { alert("Nilai target harus lebih besar dari nol."); return; }
  if (sudahTerkumpul < 0) { alert("Nilai terkumpul tidak valid."); return; }
  if (!tglMulai || jangkaWaktu <= 0) { alert("Tanggal mulai dan jangka waktu harus valid."); return; }
  if (isTargetCheckPending || !isTargetCheckPassed) { alert("Pengecekan duplikasi target belum selesai."); return; }
  const anggota = targetAnggotaOptions.find(function (item) { return String(item.id_anggota || item.id || "") === String(idAnggota); });
  const namaTargetFinal = isCustom ? namaTargetCustom : getNamaTargetLabel();
  const preview = calculateTargetPreview();
  const payload = {
    id_kel: targetIdKel,
    id_anggota: idAnggota,
    atas_nama: anggota ? (anggota.nama || anggota.atas_nama || "") : "",
    nama_target: namaTargetFinal,
    nama_target_custom: isCustom ? namaTargetCustom : "",
    nilai_target: nilaiTarget,
    sudah_terkumpul: sudahTerkumpul,
    tgl_mulai: tglMulai,
    tgl_tercapai: preview.tgl_tercapai,
    jangka_waktu: jangkaWaktu,
    satuan_waktu: satuanWaktu,
    nilai_per_hari: preview.nilai_per_hari
  };
  if (submitButton) { submitButton.disabled = true; submitButton.textContent = "...Sedang proses menyimpan..."; }
  try {
    const result = await requestKeceTarget({action:"saveKeceTarget",payload:payload});
    if (submitButton) { submitButton.disabled = false; submitButton.textContent = "Simpan"; }
    if (result && result.success) {
    alert("Target berhasil disimpan.\nID Target: " + (result.id_target || "-")); resetTargetForm(); hideTargetSubmitShowDashboard();
    } else {
      alert("Target belum berhasil disimpan: " + ((result && result.message) || "Respons backend tidak valid."));
    }
  } catch (error) {
    if (submitButton) { submitButton.disabled = false; submitButton.textContent = "Simpan"; }
    console.error("[KeceTarget] Gagal menyimpan target:", error);
    alert("Terjadi kesalahan saat menyimpan target. Silakan periksa kembali.");
  }
}
/*** Reset form dan preview.*/
function resetTargetForm() {
  const form = document.getElementById("formKeceTarget");
  if (form) form.reset();
  const customContainer = document.getElementById("container_target_lain");
  const customInput = document.getElementById("nama_target_custom");
  if (customContainer) customContainer.style.display = "none";
  if (customInput) customInput.required = false;
  calculateTargetPreview();
  const submitButton = document.getElementById("btnSubmitTarget");
  const dashboardButton = document.getElementById("btnDashboardTarget");
  if (submitButton) { submitButton.style.display = ""; submitButton.disabled = false; }
  if (dashboardButton) { dashboardButton.style.display = "none"; }
}
/*** Navigasi kembali ke Dashboard User.*/
function returnToDashboard() {
  if (!targetIdKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = "/pages/KeceDashboardUser.html?id=" + encodeURIComponent(targetIdKel);
}
