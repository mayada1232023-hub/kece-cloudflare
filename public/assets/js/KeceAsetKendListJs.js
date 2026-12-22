/*
FILE        : KeceAsetKendListJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 22-12-2026
JAM REV     : 14:00 WIB
DESKRIPSI   : Konversi dari KeceAsetKendListJs.html (Rev 1.0, 07-11-2026): hapus tag script dan google.script; id_kel dari URL/sessionStorage; google.script.run diganti kecePanggil (api.js); kembali ke /pages/KeceDashboardUser.html; flow list, Edit, dan Simpan dipertahankan.
BACKEND     : getAsetKendListByKel(idKel) dan updateAsetKendByIdAsetKend(data) melalui Worker (proxy).
*/
// ============================================================
// LOAD LIST DATA KENDARAAN
// ============================================================
var currentAsetKendIdKel = "";
async function loadAsetKendList() {
  var idKel = String(new URLSearchParams(window.location.search).get("id") || sessionStorage.getItem("kece_id_kel") || "").trim();
  if (!idKel) { console.error("[KeceAsetKendList] ID Keluarga tidak ditemukan."); showAsetKendEmpty("ID Keluarga tidak ditemukan."); return; }
  currentAsetKendIdKel = idKel;
  console.log("[KeceAsetKendList] ID Keluarga:", idKel);
  try {
    var response = await kecePanggil("getAsetKendListByKel", { idKel: idKel });
    console.log("[KeceAsetKendList] RESPONSE:", response);
    if (!response || !response.success) { showAsetKendEmpty(response ? response.message : "Gagal mengambil data kendaraan."); return; }
    renderAsetKendList(response.data || []);
  } catch (error) {
    console.error("[KeceAsetKendList] Backend failure:", error);
    showAsetKendEmpty("Gagal mengambil data kendaraan.");
  }
}
// ============================================================
// INIT — MENDUKUNG HTML PARTIAL
// ============================================================
if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", loadAsetKendList); } else { loadAsetKendList(); }
// ============================================================
// RENDER LIST KENDARAAN
// ============================================================
function renderAsetKendList(data) {
  var container = document.getElementById("asetKendList");
  var empty = document.getElementById("asetKendEmpty");
  if (!container) return;
  container.innerHTML = "";
  if (!data || data.length === 0) { if (empty) empty.style.display = "block"; return; }
  if (empty) empty.style.display = "none";
  data.forEach(function(kend) {
    var row = document.createElement("div");
    row.className = "aset-kend-row";
    row.dataset.idAsetKend = kend.id_askend || "";
    // ID KENDARAAN
    var id = document.createElement("div");
    id.className = "aset-kend-id";
    id.textContent = kend.id_askend || "-";
    // CONTAINER FIELD
    var fields = document.createElement("div");
    // IDENTITAS KENDARAAN
    var identitasSection = createAsetKendSection("Identitas Kendaraan");
    identitasSection.appendChild(createAsetKendField("Jenis Kendaraan", "text", "field-jenis-kend", kend.jenis_kend));
    identitasSection.appendChild(createAsetKendField("Nama Kendaraan", "text", "field-nama-askend", kend.nama_askend));
    identitasSection.appendChild(createAsetKendField("Tahun Produksi", "number", "field-thn-produksi", kend.thn_produksi));
    identitasSection.appendChild(createAsetKendField("Tanggal Pembelian", "date", "field-tgl-dibeli", kend.tgl_dibeli));
    // NILAI DAN PEMBIAYAAN
    var nilaiSection = createAsetKendSection("Nilai dan Pembiayaan");
    nilaiSection.appendChild(createAsetKendField("Harga Beli", "text", "field-harga-beli", formatRupiahKend(kend.harga_beli)));
    nilaiSection.appendChild(createAsetKendField("Cicilan Per Bulan", "text", "field-cicilan-per-bln", formatRupiahKend(kend.cicilan_per_bln)));
    nilaiSection.appendChild(createAsetKendField("Harga Saat Ini", "text", "field-harga-now", formatRupiahKend(kend.harga_now), true));
    // PENGGUNAAN DAN KONDISI
    var kondisiSection = createAsetKendSection("Penggunaan dan Kondisi");
    kondisiSection.appendChild(createAsetKendField("Masa Pakai Ekonomis (Tahun)", "number", "field-masa-pakai", kend.masa_pakai));
    kondisiSection.appendChild(createAsetKendField("Jarak Tempuh Per Hari (KM)", "number", "field-km-per-hari", kend.km_per_hari));
    kondisiSection.appendChild(createAsetKendField("Kondisi Kendaraan", "text", "field-kondisi-askend", kend.kondisi_askend));
    // KEPEMILIKAN DAN STATUS
    var kepemilikanSection = createAsetKendSection("Kepemilikan dan Status");
    kepemilikanSection.appendChild(createAsetKendField("Atas Nama", "text", "field-atas-nama", kend.atas_nama));
    kepemilikanSection.appendChild(createAsetKendField("Status Kendaraan", "text", "field-status-askend", kend.status_askend));
    // TIMESTAMP
    var timestampSection = createAsetKendSection("Informasi Sistem");
    timestampSection.appendChild(createAsetKendField("Terakhir Diperbarui", "text", "field-updated-at", formatTanggalKend(kend.updated_at), true));
    fields.appendChild(identitasSection);
    fields.appendChild(nilaiSection);
    fields.appendChild(kondisiSection);
    fields.appendChild(kepemilikanSection);
    fields.appendChild(timestampSection);
    // ACTIONS
    var actions = document.createElement("div");
    actions.className = "aset-kend-actions";
    var btnEdit = document.createElement("button");
    btnEdit.type = "button";
    btnEdit.className = "btn-edit-aset-kend";
    btnEdit.textContent = "Edit";
    btnEdit.onclick = function() { editAsetKend(row, btnEdit); };
    actions.appendChild(btnEdit);
    row.appendChild(id);
    row.appendChild(fields);
    row.appendChild(actions);
    container.appendChild(row);
  });
}
// ============================================================
// CREATE SECTION
// ============================================================
function createAsetKendSection(title) {
  var section = document.createElement("div");
  section.className = "aset-kend-section";
  var heading = document.createElement("h4");
  heading.className = "aset-kend-section-title";
  heading.textContent = title;
  var fields = document.createElement("div");
  fields.className = "aset-kend-fields";
  section.appendChild(heading);
  section.appendChild(fields);
  section.appendChild = (function(originalAppend) { return function(element) { fields.appendChild(element); }; })(section.appendChild);
  return section;
}
// ============================================================
// CREATE FIELD
// ============================================================
function createAsetKendField(labelText, type, className, value, readOnly) {
  var wrap = document.createElement("div");
  wrap.className = "aset-kend-field";
  var label = document.createElement("label");
  label.textContent = labelText;
  var input = document.createElement("input");
  input.type = type;
  input.className = className;
  input.value = value !== null && value !== undefined ? value : "";
  input.disabled = true;
  if (readOnly) { input.dataset.systemField = "true"; }
  wrap.appendChild(label);
  wrap.appendChild(input);
  return wrap;
}
// ============================================================
// FORMAT RUPIAH
// ============================================================
function formatRupiahKend(value) {
  if (value === "" || value === null || value === undefined) { return ""; }
  var angka = Number(value);
  if (!isFinite(angka)) return ""; return "Rp" + angka.toLocaleString("id-ID");
}
function parseRupiahKend(value) {
  var angka = String(value || "").replace(/[^\d]/g, ""); return angka === "" ? "" : Number(angka);
}
// ============================================================
// FORMAT TANGGAL
// ============================================================
function formatTanggalKend(value) { return value ? String(value) : ""; }
// ============================================================
// EDIT KENDARAAN
// ============================================================
function editAsetKend(row, btnEdit) {
  var inputs = row.querySelectorAll("input");
  inputs.forEach(function(input) {
    if (input.dataset.systemField !== "true") {
      if (input.classList.contains("field-harga-beli") || input.classList.contains("field-cicilan-per-bln")) { input.value = parseRupiahKend(input.value); }
      input.disabled = false;
    }
  });
  if (btnEdit) {
    btnEdit.textContent = "Simpan";
    btnEdit.className = "btn-simpan-aset-kend";
    btnEdit.onclick = function() { simpanAsetKend(row, btnEdit); };
  }
  console.log("[KeceAsetKendList] Edit kendaraan:", row.dataset.idAsetKend);
}
// ============================================================
// SIMPAN KENDARAAN
// ============================================================
async function simpanAsetKend(row, btnSimpan) {
  var idAsetKend = row.dataset.idAsetKend;
  if (!idAsetKend) { alert("ID Kendaraan tidak ditemukan."); return; }
  var data = {
    id_askend: idAsetKend,
    id_kel: currentAsetKendIdKel,
    jenis_kend: row.querySelector(".field-jenis-kend").value.trim(),
    nama_askend: row.querySelector(".field-nama-askend").value.trim(),
    thn_produksi: row.querySelector(".field-thn-produksi").value,
    tgl_dibeli: row.querySelector(".field-tgl-dibeli").value,
    harga_beli: parseRupiahKend(row.querySelector(".field-harga-beli").value),
    cicilan_per_bln: parseRupiahKend(row.querySelector(".field-cicilan-per-bln").value),
    masa_pakai: row.querySelector(".field-masa-pakai").value,
    km_per_hari: row.querySelector(".field-km-per-hari").value,
    atas_nama: row.querySelector(".field-atas-nama").value.trim(),
    kondisi_askend: row.querySelector(".field-kondisi-askend").value.trim(),
    status_askend: row.querySelector(".field-status-askend").value.trim()
  };
  console.log("[KeceAsetKendList] Simpan kendaraan:", data);
  if (btnSimpan) { btnSimpan.textContent = "...Sedang menyimpan....."; btnSimpan.disabled = true; }
  try {
    var response = await kecePanggil("updateAsetKendByIdAsetKend", { data: data });
    console.log("[KeceAsetKendList] Simpan response:", response);
    if (!response || !response.success) {
      if (btnSimpan) { btnSimpan.remove(); }
      alert(response && response.message ? response.message : "Gagal menyimpan data kendaraan.");
      return;
    }
    // FORMAT KEMBALI NILAI RUPIAH
    row.querySelector(".field-harga-beli").value = formatRupiahKend(row.querySelector(".field-harga-beli").value);
    row.querySelector(".field-cicilan-per-bln").value = formatRupiahKend(row.querySelector(".field-cicilan-per-bln").value);
    // KUNCI KEMBALI FIELD
    row.querySelectorAll("input").forEach(function(input) { input.disabled = true; });
    if (btnSimpan) { btnSimpan.remove(); }
    alert("Data kendaraan berhasil disimpan.");
  } catch (error) {
    console.error("[KeceAsetKendList] Gagal simpan kendaraan:", error);
    if (btnSimpan) { btnSimpan.remove(); }
    alert("Gagal menyimpan data kendaraan.");
  }
}
// ============================================================
// EMPTY STATE
// ============================================================
function showAsetKendEmpty(message) {
  var container = document.getElementById("asetKendList");
  var empty = document.getElementById("asetKendEmpty");
  if (container) container.innerHTML = "";
  if (empty) { empty.style.display = "block"; empty.textContent = message; }
}
// ============================================================
// KEMBALI KE DASHBOARD
// ============================================================
function kembaliKeDashboard() {
  var idKel = String(new URLSearchParams(window.location.search).get("id") || sessionStorage.getItem("kece_id_kel") || "").trim();
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = `/pages/KeceDashboardUser.html?id=${encodeURIComponent(idKel)}`;
}
