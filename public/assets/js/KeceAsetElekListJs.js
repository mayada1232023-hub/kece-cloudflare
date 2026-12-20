/*
FILE        : KeceAsetElekListJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 20-12-2026
JAM REV     : 09:35 WIB
DESKRIPSI   : Konversi frontend KeceAsetElekList ke Cloudflare Workers: requestKeceAsetElekList memakai kecePanggil (api.js) ke /api/<aksi>; render, edit, dan simpan dari Rev1.0 GAS (PASS) dipertahankan; id_kel dari ?id_kel= atau ?id=; navigasi Dashboard ke halaman statis.
BACKEND     : getAsetElekListByKel(idKel), updateAsetElekById(data)
STATUS      : Konversi transport frontend; nama aksi perlu dicocokkan dengan Router.gs; menunggu deploy Apps Script dan pengujian.
*/
async function requestKeceAsetElekList(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
function getIdKelAsetElekList() {
  var params = new URLSearchParams(window.location.search);
  return String(params.get("id_kel") || params.get("id") || "").trim();
}
// ============================================================
// 1. LOAD DATA ASET ELEKTRIK
// ============================================================
var currentIdKel = "";
async function loadAsetElekList() {
  var idKel = getIdKelAsetElekList();
  currentIdKel = idKel;
  if (!idKel) { console.error("[KeceAsetElekList] ID Keluarga tidak ditemukan."); showAsetElekEmpty("ID Keluarga tidak ditemukan."); return; }
  console.log("[KeceAsetElekList] ID Keluarga:", idKel);
  try {
    var response = await requestKeceAsetElekList({action:"getAsetElekListByKel",idKel:idKel});
    console.log("[KeceAsetElekList] Response:", response);
    if (!response || !response.success) { showAsetElekEmpty(response ? response.message : "Gagal mengambil data aset elektrik."); return; }
    renderAsetElekList(response.data || []);
  } catch (error) {
    console.error("[KeceAsetElekList] Backend failure:", error);
    showAsetElekEmpty("Gagal mengambil data aset elektrik.");
  }
}
// INIT — MENDUKUNG HTML PARTIAL
if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", loadAsetElekList); } else { loadAsetElekList(); }
// ============================================================
// 2. VALIDASI RESPONSE DAN EMPTY STATE
// ============================================================
function showAsetElekEmpty(message) {
  var container = document.getElementById("asetElekList");
  var empty = document.getElementById("asetElekEmpty");
  if (container) container.innerHTML = "";
  if (empty) { empty.style.display = "block"; empty.textContent = message; }
}
// ============================================================
// 3. RENDER LIST ASET ELEKTRIK
// ============================================================
function renderAsetElekList(data) {
  var container = document.getElementById("asetElekList");
  var empty = document.getElementById("asetElekEmpty");
  if (!container) return;
  container.innerHTML = "";
  if (!data || data.length === 0) { if (empty) empty.style.display = "block"; return; }
  if (empty) empty.style.display = "none";
  data.forEach(function(aset) {
    var row = document.createElement("div");
    row.className = "aset-elek-row";
    row.dataset.idAsetElek = aset.id_aset_elek || "";
    var id = document.createElement("div");
    id.className = "aset-elek-id";
    id.textContent = aset.id_aset_elek || "-";
    var fields = document.createElement("div");
    var identitasSection = createAsetElekSection("Identitas Aset");
    identitasSection.appendChild(createAsetElekField("Nama Aset Elektrik", "text", "field-nama-aset-elek", aset.nama_aset_elek));
    identitasSection.appendChild(createAsetElekField("Part Kritis", "text", "field-part-kritis", aset.part_kritis));
    var pemeliharaanSection = createAsetElekSection("Informasi Pembelian dan Pemeliharaan");
    pemeliharaanSection.appendChild(createAsetElekField("Masa Garansi (Bulan)", "number", "field-standar-bln", aset.standar_bln));
    pemeliharaanSection.appendChild(createAsetElekField("Tanggal Beli", "date", "field-tgl-beli", formatTanggalInput(aset.tgl_beli)));
    pemeliharaanSection.appendChild(createAsetElekField("Harga Beli", "text", "field-harga-beli", formatRupiahAsetElek(aset.harga_beli)));
    pemeliharaanSection.appendChild(createAsetElekField("Tanggal Perkiraan Pemeliharaan", "date", "field-tgl-perkiraan", formatTanggalInput(aset.tgl_perkiraan), true));
    pemeliharaanSection.appendChild(createAsetElekField("Estimasi Biaya", "text", "field-estimasi-biaya", formatRupiahAsetElek(aset.estimasi_biaya)));
    pemeliharaanSection.appendChild(createAsetElekField("Status Pemeliharaan", "text", "field-status-mainten", aset.status_mainten));
    var catatanSection = createAsetElekSection("Catatan");
    catatanSection.appendChild(createAsetElekField("Catatan", "textarea", "field-catatan", aset.catatan));
    fields.appendChild(identitasSection);
    fields.appendChild(pemeliharaanSection);
    fields.appendChild(catatanSection);
    var actions = document.createElement("div");
    actions.className = "aset-elek-actions";
    var btnEdit = document.createElement("button");
    btnEdit.type = "button";
    btnEdit.className = "btn-edit-aset-elek";
    btnEdit.textContent = "Edit";
    btnEdit.onclick = function() { editAsetElek(row); };
    var btnSimpan = document.createElement("button");
    btnSimpan.type = "button";
    btnSimpan.className = "btn-simpan-aset-elek";
    btnSimpan.textContent = "Simpan";
    btnSimpan.style.display = "none";
    btnSimpan.onclick = function() { simpanAsetElek(row); };
    actions.appendChild(btnEdit);
    // actions.appendChild(btnSimpan);
    row.appendChild(id);
    row.appendChild(fields);
    row.appendChild(actions);
    container.appendChild(row);
  });
}
// ============================================================
// 3A. CREATE SECTION
// ============================================================
function createAsetElekSection(title) {
  var section = document.createElement("div");
  section.className = "aset-elek-section";
  var heading = document.createElement("h4");
  heading.className = "aset-elek-section-title";
  heading.textContent = title;
  var fields = document.createElement("div");
  fields.className = "aset-elek-fields";
  section.appendChild(heading);
  section.appendChild(fields);
  section.appendChild = (function(originalAppend) {
    return function(element) { fields.appendChild(element); };
  })(section.appendChild);
  return section;
}
// ============================================================
// 3B. CREATE FIELD
// ============================================================
function createAsetElekField(labelText, type, className, value, readOnly) {
  var wrap = document.createElement("div");
  wrap.className = "aset-elek-field";
  var label = document.createElement("label");
  label.textContent = labelText;
  var input = type === "textarea" ? document.createElement("textarea") : document.createElement("input");
  if (type !== "textarea") input.type = type;
  input.className = className;
  input.value = value !== null && value !== undefined ? value : "";
  input.disabled = true;
  if (readOnly) input.dataset.systemField = "true";
  wrap.appendChild(label);
  wrap.appendChild(input);
  return wrap;
}
// ============================================================
// 4. FORMAT DATA
// ============================================================
function formatRupiahAsetElek(value) {
  if (value === "" || value === null || value === undefined) return "";
  var angka = Number(value);
  if (!isFinite(angka)) return "";
  return "Rp " + angka.toLocaleString("id-ID");
}
function parseRupiahAsetElek(value) {
  var angka = String(value || "").replace(/[^\d]/g, "");
  return angka === "" ? "" : Number(angka);
}
function formatTanggalInput(value) {
  if (!value) return "";
  if (value instanceof Date && !isNaN(value.getTime())) {
    return value.getFullYear() + "-" + String(value.getMonth() + 1).padStart(2, "0") + "-" + String(value.getDate()).padStart(2, "0");
  }
  var teks = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(teks)) return teks;
  var tanggal = new Date(teks);
  if (isNaN(tanggal.getTime())) return "";
  return tanggal.getFullYear() + "-" + String(tanggal.getMonth() + 1).padStart(2, "0") + "-" + String(tanggal.getDate()).padStart(2, "0");
}
// ============================================================
// 5. EDIT DATA ASET ELEKTRIK
// ============================================================
function editAsetElek(row) {
  row.querySelectorAll("input, textarea").forEach(function(input) {
    if (input.dataset.systemField !== "true") {
      if (input.classList.contains("field-harga-beli") || input.classList.contains("field-estimasi-biaya")) {
        input.value = parseRupiahAsetElek(input.value);
      }
      input.disabled = false;
    }
  });
  var btnEdit = row.querySelector(".btn-edit-aset-elek");
  if (btnEdit) {
    btnEdit.textContent = "Simpan";
    btnEdit.className = "btn-simpan-aset-elek";
    btnEdit.onclick = function() { simpanAsetElek(row); };
  }
}
// ============================================================
// 6. SIMPAN DATA ASET ELEKTRIK
// ============================================================
async function simpanAsetElek(row) {
  var idAsetElek = row.dataset.idAsetElek;
  if (!idAsetElek) { alert("ID Aset Elektrik tidak ditemukan."); return; }
  var data = {
    id_aset_elek: idAsetElek,
    id_kel: currentIdKel,
    nama_aset_elek: row.querySelector(".field-nama-aset-elek").value.trim(),
    part_kritis: row.querySelector(".field-part-kritis").value.trim(),
    standar_bln: row.querySelector(".field-standar-bln").value.trim(),
    tgl_beli: row.querySelector(".field-tgl-beli").value,
    harga_beli: parseRupiahAsetElek(row.querySelector(".field-harga-beli").value),
    estimasi_biaya: parseRupiahAsetElek(row.querySelector(".field-estimasi-biaya").value),
    status_mainten: row.querySelector(".field-status-mainten").value.trim(),
    catatan: row.querySelector(".field-catatan").value.trim()
  };
  console.log("[KeceAsetElekList] Simpan:", data);
  var btnSimpan = row.querySelector(".btn-simpan-aset-elek");
  if (btnSimpan) { btnSimpan.disabled = true; btnSimpan.textContent = "Menyimpan..."; }
  try {
    var response = await requestKeceAsetElekList({action:"updateAsetElekById",data:data});
    if (!response || !response.success) {
      if (btnSimpan) { btnSimpan.disabled = false; btnSimpan.textContent = "Simpan"; }
      alert(response && response.message ? response.message : "Gagal menyimpan data aset elektrik.");
      return;
    }
    row.querySelectorAll("input, textarea").forEach(function(input) {
      if (input.classList.contains("field-harga-beli") || input.classList.contains("field-estimasi-biaya")) {
        input.value = formatRupiahAsetElek(input.value);
      }
      input.disabled = true;
    });
    alert("Data aset elektrik berhasil disimpan.");
    if (btnSimpan) btnSimpan.remove();
    var btnEdit = row.querySelector(".btn-edit-aset-elek");
    if (btnEdit) btnEdit.style.display = "inline-block";
  } catch (error) {
    if (btnSimpan) { btnSimpan.disabled = false; btnSimpan.textContent = "Simpan"; }
    console.error("[KeceAsetElekList] Gagal simpan:", error);
    alert("Gagal menyimpan data aset elektrik.");
  }
}
// ============================================================
// 7. KEMBALI KE DASHBOARD
// ============================================================
function kembaliKeDashboard() {
  var idKel = getIdKelAsetElekList();
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = "/pages/KeceDashboardUser.html?id=" + encodeURIComponent(idKel);
}
