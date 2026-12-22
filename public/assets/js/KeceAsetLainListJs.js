/*
FILE        : KeceAsetLainListJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 22-12-2026
JAM REV     : 15:25 WIB
DESKRIPSI   : Konversi dari KeceAsetLainListJs.html (Rev1.0, 10-11-2026): hapus tag script dan google.script; id_kel dari URL/sessionStorage; google.script.run diganti kecePanggil (api.js); kembali ke /pages/KeceDashboardUser.html; flow list, Edit, dan Simpan dipertahankan.
BACKEND     : getAsetLainListByKel(idKel) dan updateAsetLainByIdAsetLain(data) melalui Worker (proxy).
*/
// ============================================================
// LOAD LIST ASET LAIN
// ============================================================
var currentIdKel = "";
async function loadAsetLainList() {
  var idKel = String(new URLSearchParams(window.location.search).get("id") || sessionStorage.getItem("kece_id_kel") || "").trim();
  currentIdKel = idKel;
  if (!idKel) { console.error("[KeceAsetLainList] ID Keluarga tidak ditemukan."); showAsetLainEmpty("ID Keluarga tidak ditemukan."); return; }
  console.log("[KeceAsetLainList] ID Keluarga:", idKel);
  console.log("[KeceAsetLainList] Memanggil backend:", idKel);
  try {
    var response = await kecePanggil("getAsetLainListByKel", { idKel: idKel });
    console.log("[KeceAsetLainList] RESPONSE TYPE:", typeof response);
    console.log("[KeceAsetLainList] RESPONSE VALUE:", response);
    if (!response || !response.success) { showAsetLainEmpty(response ? response.message : "Gagal mengambil data aset lain."); return; }
    renderAsetLainList(response.data || []);
  } catch (error) {
    console.error("[KeceAsetLainList] Backend failure:", error);
    showAsetLainEmpty("Gagal mengambil data aset lain.");
  }
}
// INIT — mendukung HTML partial
if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", loadAsetLainList); } else { loadAsetLainList(); }
// ============================================================
// RENDER LIST ASET LAIN
// ============================================================
function renderAsetLainList(data) {
  var container = document.getElementById("asetLainList");
  var empty = document.getElementById("asetLainEmpty");
  if (!container) return;
  container.innerHTML = "";
  if (!data || data.length === 0) { if (empty) empty.style.display = "block"; return; }
  if (empty) empty.style.display = "none";
  data.forEach(function(aset) {
    var row = document.createElement("div");
    row.className = "aset-lain-row"; row.dataset.idAsetLain = aset.id_aset_lain || "";
    // ID ASET LAIN
    var id = document.createElement("div");
    id.className = "aset-lain-id"; id.textContent = aset.id_aset_lain || "-";
    // FIELDS
    var fields = document.createElement("div");
    // INFORMASI ASET LAIN
    var asetSection = createAsetLainSection("Informasi Aset Lain");
    asetSection.appendChild(createAsetLainField("Nama Aset", "text", "field-nama-aset-lain", aset.nama_aset_lain));
    asetSection.appendChild(createAsetLainField("Jumlah Aset", "number", "field-qty-aset", aset.qty_aset));
    asetSection.appendChild(createAsetLainField("Perkiraan Masa Pakai (Bulan)", "number", "field-masa-pakai", aset.masa_pakai));
    asetSection.appendChild(createAsetLainField("Tanggal Pembelian", "text", "field-tgl-beli", aset.tgl_dibeli));
    asetSection.appendChild(createAsetLainField("Harga Beli", "text", "field-harga-beli", formatRupiah(aset.harga_beli)));
    asetSection.appendChild(createAsetLainField("Harga Saat Ini", "text", "field-harga-now", formatRupiah(aset.harga_now)));
    asetSection.appendChild(createAsetLainField("Kondisi Aset", "text", "field-kondisi-aset", aset.kondisi_aset));
    asetSection.appendChild(createAsetLainField("Atas Nama", "text", "field-atas-nama", aset.atas_nama));
    asetSection.appendChild(createAsetLainField("Catatan", "textarea", "field-catatan", aset.catatan));
    fields.appendChild(asetSection);
    // ACTIONS
    var actions = document.createElement("div");
    actions.className = "aset-lain-actions";
    var btnEdit = document.createElement("button");
    btnEdit.type = "button";
    btnEdit.className = "btn-edit-aset-lain";
    btnEdit.textContent = "Edit";
    btnEdit.onclick = function() { editAsetLain(row); };
    var btnSimpan = document.createElement("button");
    btnSimpan.type = "button";
    btnSimpan.className = "btn-simpan-aset-lain";
    btnSimpan.textContent = "Simpan";
    btnSimpan.style.display = "none";
    btnSimpan.onclick = function() { simpanAsetLain(row); };
    actions.appendChild(btnEdit);
    //actions.appendChild(btnSimpan);
    row.appendChild(id);
    row.appendChild(fields);
    row.appendChild(actions);
    container.appendChild(row);
  });
}
// ============================================================
// CREATE SECTION
// ============================================================
function createAsetLainSection(title) {
  var section = document.createElement("div");
  section.className = "aset-lain-section";
  var heading = document.createElement("h4");
  heading.className = "aset-lain-section-title";
  heading.textContent = title;
  var fields = document.createElement("div");
  fields.className = "aset-lain-fields";
  section.appendChild(heading);
  section.appendChild(fields);
  // Memudahkan append field langsung ke section.
  section.appendChild = (function(originalAppend) { return function(element) { fields.appendChild(element); }; })(section.appendChild);
  return section;
}
// ============================================================
// CREATE FIELD
// ============================================================
function createAsetLainField(labelText, type, className, value, readOnly) {
  var wrap = document.createElement("div");
  wrap.className = "aset-lain-field";
  var label = document.createElement("label");
  label.textContent = labelText;
  var input;
  if (type === "textarea") { input = document.createElement("textarea"); } else { input = document.createElement("input"); input.type = type; }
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
function formatRupiah(value) {
  if (value === "" || value === null || value === undefined) { return ""; }
  var angka = Number(value);
  if (!isFinite(angka)) return "";
  return "Rp " + angka.toLocaleString("id-ID");
}
function parseRupiah(value) {
  var angka = String(value || "").replace(/[^\d]/g, "");
  return angka === "" ? "" : Number(angka);
}
// ============================================================
// EDIT ASET LAIN
// ============================================================
function editAsetLain(row) {
  row.querySelectorAll("input, textarea").forEach(function(input) {
    if (input.dataset.systemField !== "true") {
      if (input.classList.contains("field-harga-beli") || input.classList.contains("field-harga-now")) { input.value = parseRupiah(input.value); }
      input.disabled = false;
    }
  });
  var btnEdit = row.querySelector(".btn-edit-aset-lain");
  if (btnEdit) {
    btnEdit.textContent = "Simpan";
    btnEdit.className = "btn-simpan-aset-lain";
    btnEdit.onclick = function() { simpanAsetLain(row); };
  }
}
// ============================================================
// SIMPAN ASET LAIN
// ============================================================
async function simpanAsetLain(row) {
  var idAsetLain = row.dataset.idAsetLain;
  if (!idAsetLain) { alert("ID Aset Lain tidak ditemukan."); return; }
  var data = {
    id_aset_lain: idAsetLain,
    id_kel: currentIdKel,
    nama_aset_lain: row.querySelector(".field-nama-aset-lain").value.trim(),
    qty_aset: row.querySelector(".field-qty-aset").value,
    masa_pakai: row.querySelector(".field-masa-pakai").value,
    tgl_dibeli: row.querySelector(".field-tgl-beli").value,
    harga_beli: parseRupiah(row.querySelector(".field-harga-beli").value),
    harga_now: parseRupiah(row.querySelector(".field-harga-now").value),
    kondisi_aset: row.querySelector(".field-kondisi-aset").value.trim(),
    atas_nama: row.querySelector(".field-atas-nama").value.trim(),
    catatan: row.querySelector(".field-catatan").value.trim()
  };
  console.log("[KeceAsetLainList] Simpan data aset lain:", data);
  try {
    var response = await kecePanggil("updateAsetLainByIdAsetLain", { data: data });
    console.log("[KeceAsetLainList] Simpan response:", response);
    if (!response || !response.success) { alert(response && response.message ? response.message : "Gagal menyimpan data aset lain."); return; }
    // Format kembali nilai Rupiah setelah berhasil disimpan
    row.querySelector(".field-harga-beli").value = formatRupiah(row.querySelector(".field-harga-beli").value);
    row.querySelector(".field-harga-now").value = formatRupiah(row.querySelector(".field-harga-now").value);
    row.querySelectorAll("input, textarea").forEach(function(input) { input.disabled = true; });
    alert("Data aset lain berhasil disimpan.");
    // Hilangkan kedua tombol setelah berhasil disimpan
    var actions = row.querySelector(".aset-lain-actions");
    if (actions) { actions.innerHTML = ""; }
  } catch (error) {
    console.error("[KeceAsetLainList] Gagal simpan data aset lain:", error);
    alert("Gagal menyimpan data aset lain.");
  }
}
// ============================================================
// EMPTY STATE
// ============================================================
function showAsetLainEmpty(message) {
  var container = document.getElementById("asetLainList");
  var empty = document.getElementById("asetLainEmpty");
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
