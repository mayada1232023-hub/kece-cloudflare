/*
FILE        : KeceAnggaranListJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 20-12-2026
JAM REV     : 09:00 WIB
DESKRIPSI   : Konversi frontend KeceAnggaranList ke Cloudflare Workers: requestKeceAnggaranList memakai kecePanggil (api.js) ke /api/<aksi>; filter bulan, render, edit, dan simpan dari Rev1.0 GAS (PASS) dipertahankan; id_kel dari ?id=; navigasi Dashboard ke halaman statis.
BACKEND     : getAnggaranListByKel(idKel), updateAnggaranByIdAnggaran(data)
STATUS      : Konversi transport frontend; routing Router.gs sudah ada; menunggu deploy Apps Script dan pengujian.
*/
async function requestKeceAnggaranList(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
function getIdKelAnggaranList() { return String(new URLSearchParams(window.location.search).get("id") || "").trim(); }
// ============================================================
// LOAD LIST DATA ANGGARAN
// ============================================================
var anggaranListData = [];
async function loadAnggaranList() {
  var idKel = getIdKelAnggaranList();
  if (!idKel) { console.error("[KeceAnggaranList] ID Keluarga tidak ditemukan."); showAnggaranEmpty("ID Keluarga tidak ditemukan."); return; }
  console.log("[KeceAnggaranList] ID Keluarga:", idKel);
  console.log("[KeceAnggaranList] Memanggil backend:", idKel);
  try {
    var response = await requestKeceAnggaranList({action:"getAnggaranListByKel",idKel:idKel});
    console.log("[KeceAnggaranList] RESPONSE TYPE:", typeof response);
    console.log("[KeceAnggaranList] RESPONSE VALUE:", response);
    if (!response || !response.success) { showAnggaranEmpty(response && response.message ? response.message : "Gagal mengambil data anggaran."); return; }
    anggaranListData = response.data || [];
    initFilterBulanAnggaran();
    showAnggaranEmpty("Silakan pilih bulan anggaran untuk menampilkan data.");
  } catch (error) {
    console.error("[KeceAnggaranList] Backend failure:", error);
    showAnggaranEmpty("Gagal mengambil data anggaran.");
  }
}
// ============================================================
// INIT FILTER BULAN ANGGARAN
// ============================================================
function initFilterBulanAnggaran() {
  var select = document.getElementById("filterBulanAnggaran");
  if (!select) return;
  select.innerHTML = '<option value="">-- Pilih Bulan Anggaran --</option>';
  var daftarBulan = [];
  anggaranListData.forEach(function(anggaran) {
    var bulan = String(anggaran.bln_anggaran || "").trim();
    if (bulan && daftarBulan.indexOf(bulan) === -1) { daftarBulan.push(bulan); }
  });
  daftarBulan.forEach(function(bulan) {
    var option = document.createElement("option");
    option.value = bulan;
    option.textContent = bulan;
    select.appendChild(option);
  });
}
// ============================================================
// FILTER DATA BERDASARKAN BULAN
// ============================================================
function filterAnggaranByBulan() {
  var select = document.getElementById("filterBulanAnggaran");
  if (!select) return;
  var bulanTerpilih = select.value;
  var dataTampil = bulanTerpilih
    ? anggaranListData.filter(function(anggaran) { return String(anggaran.bln_anggaran || "").trim() === bulanTerpilih; })
    : anggaranListData;
  renderAnggaranList(dataTampil);
}
// INIT — mendukung HTML partial
if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", loadAnggaranList); } else { loadAnggaranList(); }
// ============================================================
// RENDER LIST DATA ANGGARAN
// ============================================================
function renderAnggaranList(data) {
  var container = document.getElementById("anggaranList");
  var empty = document.getElementById("anggaranEmpty");
  if (!container) return;
  container.innerHTML = "";
  if (!data || data.length === 0) {
    if (empty) { empty.style.display = "block"; empty.textContent = "Belum ada data anggaran."; }
    return;
  }
  if (empty) empty.style.display = "none";
  data.forEach(function(anggaran) {
    var row = document.createElement("div");
    row.className = "anggaran-row";
    row.dataset.idAnggaran = anggaran.id_anggaran || "";
    // ID ANGGARAN
    var id = document.createElement("div");
    id.className = "anggaran-id";
    id.textContent = anggaran.id_anggaran || "-";
    // FIELDS
    var fields = document.createElement("div");
    // DATA ANGGARAN
    var anggaranSection = createAnggaranSection(("Budget Anggaran untuk " + (anggaran.pok_prioritas || "")).trim());
    anggaranSection.appendChild(createAnggaranField("Bulan Anggaran", "text", "field-bln-anggaran", anggaran.bln_anggaran, true));
    anggaranSection.appendChild(createAnggaranField("Prioritas", "text", "field-pok-prioritas", anggaran.pok_prioritas, true));
    anggaranSection.appendChild(createAnggaranField("Pos Anggaran", "text", "field-pos-anggaran", anggaran.pos_anggaran, true));
    anggaranSection.appendChild(createAnggaranField("Rencana Biaya", "text", "field-rencana-biaya", formatRupiahAnggaran(anggaran.rencana_biaya), false));
    anggaranSection.appendChild(createAnggaranField("Realisasi Biaya", "text", "field-realisasi-biaya", formatRupiahAnggaran(anggaran.realisasi_biaya), true));
    anggaranSection.appendChild(createAnggaranField("Sisa Anggaran", "text", "field-sisa-anggaran", formatRupiahAnggaran(anggaran.sisa_anggaran), true));
    anggaranSection.appendChild(createAnggaranField("Status Anggaran", "text", "field-status-anggaran", anggaran.status_anggaran, true));
    fields.appendChild(anggaranSection);
    // ACTIONS
    var actions = document.createElement("div");
    actions.className = "anggaran-actions";
    var btnEdit = document.createElement("button");
    btnEdit.type = "button";
    btnEdit.className = "btn-edit-anggaran";
    btnEdit.textContent = "Edit";
    btnEdit.onclick = function() { editAnggaran(row, btnEdit); };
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
function createAnggaranSection(title) {
  var section = document.createElement("div");
  section.className = "anggaran-section";
  var heading = document.createElement("h4");
  heading.className = "anggaran-section-title";
  heading.textContent = title;
  var fields = document.createElement("div");
  fields.className = "anggaran-fields";
  section.appendChild(heading);
  section.appendChild(fields);
  // Memudahkan append field langsung ke section.
  section.appendChild = (function(originalAppend) { return function(element) { fields.appendChild(element); }; })(section.appendChild);
  return section;
}
// ============================================================
// CREATE FIELD
// ============================================================
function createAnggaranField(labelText, type, className, value, readOnly) {
  var wrap = document.createElement("div");
  wrap.className = "anggaran-field";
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
function formatRupiahAnggaran(value) {
  if (value === "" || value === null || value === undefined) { return ""; }
  var angka = Number(value);
  if (!isFinite(angka)) return "";
  return "Rp " + angka.toLocaleString("id-ID");
}
function parseRupiahAnggaran(value) {
  var angka = String(value || "").replace(/[^\d]/g, "");
  return angka === "" ? "" : Number(angka);
}
// ============================================================
// EDIT ANGGARAN
// ============================================================
function editAnggaran(row, btnEdit) {
  var input = row.querySelector(".field-rencana-biaya");
  if (!input) { alert("Field rencana biaya tidak ditemukan."); return; }
  input.disabled = false;
  input.classList.add("editable");
  input.value = parseRupiahAnggaran(input.value);
  input.focus();
  if (btnEdit) {
    btnEdit.textContent = "Simpan";
    btnEdit.className = "btn-simpan-anggaran";
    btnEdit.onclick = function() { simpanAnggaran(row, btnEdit); };
  }
  console.log("[KeceAnggaranList] Edit anggaran:", row.dataset.idAnggaran);
}
// ============================================================
// SIMPAN ANGGARAN
// ============================================================
async function simpanAnggaran(row, btnSimpan) {
  var idAnggaran = row.dataset.idAnggaran;
  if (!idAnggaran) { alert("ID Anggaran tidak ditemukan."); return; }
  var rencanaBiaya = parseRupiahAnggaran(row.querySelector(".field-rencana-biaya").value);
  if (rencanaBiaya === "" || !isFinite(Number(rencanaBiaya)) || Number(rencanaBiaya) < 0) { alert("Rencana biaya harus berupa angka yang valid."); return; }
  var data = { id_anggaran: idAnggaran, rencana_biaya: rencanaBiaya };
  console.log("[KeceAnggaranList] Simpan anggaran:", data);
  if (btnSimpan) { btnSimpan.textContent = "...Sedang menyimpan....."; btnSimpan.disabled = true; }
  try {
    var response = await requestKeceAnggaranList({action:"updateAnggaranByIdAnggaran",data:data});
    console.log("[KeceAnggaranList] Simpan response:", response);
    if (!response || !response.success) {
      if (btnSimpan) { btnSimpan.remove(); }
      alert(response && response.message ? response.message : "Gagal menyimpan data anggaran.");
      return;
    }
    var input = row.querySelector(".field-rencana-biaya");
    input.value = formatRupiahAnggaran(input.value);
    input.disabled = true;
    input.classList.remove("editable");
    if (btnSimpan) { btnSimpan.remove(); }
    alert("Data anggaran berhasil disimpan.");
  } catch (error) {
    console.error("[KeceAnggaranList] Gagal simpan anggaran:", error);
    if (btnSimpan) { btnSimpan.remove(); }
    alert("Gagal menyimpan data anggaran.");
  }
}
// ============================================================
// EMPTY STATE
// ============================================================
function showAnggaranEmpty(message) {
  var container = document.getElementById("anggaranList");
  var empty = document.getElementById("anggaranEmpty");
  if (container) container.innerHTML = "";
  if (empty) { empty.style.display = "block"; empty.textContent = message; }
}
// ============================================================
// KEMBALI KE DASHBOARD
// ============================================================
function kembaliKeDashboard() {
  var idKel = getIdKelAnggaranList();
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = "/pages/KeceDashboardUser.html?id=" + encodeURIComponent(idKel);
}
