/*
FILE        : KeceDataRTListJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 20-12-2026
JAM REV     : 08:35 WIB
DESKRIPSI   : Konversi frontend KeceDataRTList ke Cloudflare Workers: requestKeceDataRTList memakai kecePanggil (api.js) ke /api/<aksi>; render, edit, dan simpan dari Rev1.0 GAS (PASS) dipertahankan; id_kel dari ?id=; navigasi Dashboard ke halaman statis.
BACKEND     : getDataRTListByKel(idKel), updateDataRTByIdRT(data)
STATUS      : Konversi transport frontend; routing Router.gs sudah ada; menunggu deploy Apps Script dan pengujian.
*/
async function requestKeceDataRTList(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
function getIdKelDataRTList() { return String(new URLSearchParams(window.location.search).get("id") || "").trim(); }
// ============================================================
// LOAD LIST DATA RT
// ============================================================
async function loadDataRTList() {
  var idKel = getIdKelDataRTList();
  if (!idKel) { console.error("[KeceDataRTList] ID Keluarga tidak ditemukan."); showDataRTEmpty("ID Keluarga tidak ditemukan."); return; }
  console.log("[KeceDataRTList] ID Keluarga:", idKel);
  console.log("[KeceDataRTList] Memanggil backend:", idKel);
  try {
    var response = await requestKeceDataRTList({action:"getDataRTListByKel",idKel:idKel});
    console.log("[KeceDataRTList] RESPONSE TYPE:", typeof response);
    console.log("[KeceDataRTList] RESPONSE VALUE:", response);
    if (!response || !response.success) { showDataRTEmpty(response ? response.message : "Gagal mengambil data rumah tangga."); return; }
    renderDataRTList(response.data || []);
  } catch (error) {
    console.error("[KeceDataRTList] Backend failure:", error);
    showDataRTEmpty("Gagal mengambil data rumah tangga.");
  }
}
// INIT — mendukung HTML partial
if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", loadDataRTList); } else { loadDataRTList(); }
// ============================================================
// RENDER LIST DATA RT
// ============================================================
function renderDataRTList(data) {
  var container = document.getElementById("dataRTList");
  var empty = document.getElementById("dataRTEmpty");
  if (!container) return;
  container.innerHTML = "";
  if (!data || data.length === 0) { if (empty) empty.style.display = "block"; return; }
  if (empty) empty.style.display = "none";
  data.forEach(function(rt) {
    var row = document.createElement("div");
    row.className = "data-rt-row";
    row.dataset.idRT = rt.id_rt || "";
    // ID DATA RT
    var id = document.createElement("div");
    id.className = "data-rt-id";
    id.textContent = rt.id_rt || "-";
    // FIELDS
    var fields = document.createElement("div");
    // SUMBER HASIL
    var sumberSection = createDataRTSection("Sumber Hasil");
    sumberSection.appendChild(createDataRTField("Sumber Penghasilan Utama", "text", "field-sumber-hasil-01", rt.sumber_hasil_01));
    sumberSection.appendChild(createDataRTField("Periode Penghasilan Utama", "text", "field-periode-hasil-01", rt.periode_hasil_01));
    sumberSection.appendChild(createDataRTField("Perkiraan Penghasilan Utama", "text", "field-perkiraan-hasil-01", formatRupiah(rt.perkiraan_hasil_01)));
    sumberSection.appendChild(createDataRTField("Sumber Penghasilan Tambahan", "text", "field-sumber-hasil-02", rt.sumber_hasil_02));
    sumberSection.appendChild(createDataRTField("Perkiraan Penghasilan Tambahan", "text", "field-perkiraan-hasil-02", formatRupiah(rt.perkiraan_hasil_02)));
    sumberSection.appendChild(createDataRTField("Periode Penghasilan Tambahan", "text", "field-periode-hasil-02", rt.periode_hasil_02));
    // NOTIFIKASI
    var notifSection = createDataRTSection("Waktu mengingatkan");
    notifSection.appendChild(createDataRTField("Waktu mengingatkan Aktif", "text", "field-notif-aktif", rt.notif_aktif));
    notifSection.appendChild(createDataRTField("Jam pertama mengingatkan Suami ", "time", "field-jam-notif-suami-1", rt.jam_notif_suami_1));
    notifSection.appendChild(createDataRTField("Jam ke-2 mengingatkan Suami", "time", "field-jam-notif-suami-2", rt.jam_notif_suami_2));
    notifSection.appendChild(createDataRTField("Jam pertama mengingatkan Istri", "time", "field-jam-notif-istri-1", rt.jam_notif_istri_1));
    notifSection.appendChild(createDataRTField("Jam ke-2 mengingatkan Istri", "time", "field-jam-notif-istri-2", rt.jam_notif_istri_2));
    notifSection.appendChild(createDataRTField("Jam diingatkan Bersama", "time", "field-jam-notif-bersama", rt.jam_notif_bersama));
    fields.appendChild(sumberSection);
    fields.appendChild(notifSection);
    // ACTIONS
    var actions = document.createElement("div");
    actions.className = "data-rt-actions";
    var btnEdit = document.createElement("button");
    btnEdit.type = "button";
    btnEdit.className = "btn-edit-data-rt";
    btnEdit.textContent = "Edit";
    btnEdit.onclick = function() { editDataRT(row, btnEdit); };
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
function createDataRTSection(title) {
  var section = document.createElement("div");
  section.className = "data-rt-section";
  var heading = document.createElement("h4");
  heading.className = "data-rt-section-title";
  heading.textContent = title;
  var fields = document.createElement("div");
  fields.className = "data-rt-fields";
  section.appendChild(heading);
  section.appendChild(fields);
  // Memudahkan append field langsung ke section.
  section.appendChild = (function(originalAppend) { return function(element) { fields.appendChild(element); }; })(section.appendChild);
  return section;
}
// ============================================================
// CREATE FIELD
// ============================================================
function createDataRTField(labelText, type, className, value, readOnly) {
  var wrap = document.createElement("div");
  wrap.className = "data-rt-field";
  var label = document.createElement("label");
  label.textContent = labelText;
  var input;
  if (type === "textarea") { input = document.createElement("textarea"); } else { input = document.createElement("input"); input.type = type; }
  input.className = className;
  /*input.value = value !== null && value !== undefined ? value : "";*/
  var fieldValue = value !== null && value !== undefined ? String(value).trim() : "";
  if (type === "time" && /^\d{1,2}:\d{2}$/.test(fieldValue)) {
    var parts = fieldValue.split(":");
    fieldValue = parts[0].padStart(2, "0") + ":" + parts[1];
  }
  input.value = fieldValue;
  input.disabled = type !== "time";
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
// EDIT DATA RT
// ============================================================
function editDataRT(row, btnEdit) {
  var inputs = row.querySelectorAll("input, textarea");
  inputs.forEach(function(input) {
    if (input.dataset.systemField !== "true") {
      // Ubah tampilan Rupiah menjadi angka saat Edit
      if (input.classList.contains("field-perkiraan-hasil-01") || input.classList.contains("field-perkiraan-hasil-02")) { input.value = parseRupiah(input.value); }
      input.disabled = false;
    }
  });
  if (btnEdit) {
    btnEdit.textContent = "Simpan";
    btnEdit.className = "btn-simpan-data-rt";
    btnEdit.onclick = function() { simpanDataRT(row, btnEdit); };
  }
  console.log("[KeceDataRTList] Edit data RT:", row.dataset.idRT);
}
// ============================================================
// SIMPAN DATA RT
// ============================================================
async function simpanDataRT(row, btnSimpan) {
  var idRT = row.dataset.idRT;
  if (!idRT) { alert("ID Data RT tidak ditemukan."); return; }
  var data = {
    id_rt: idRT,
    sumber_hasil_01: row.querySelector(".field-sumber-hasil-01").value.trim(),
    periode_hasil_01: row.querySelector(".field-periode-hasil-01").value.trim(),
    perkiraan_hasil_01: parseRupiah(row.querySelector(".field-perkiraan-hasil-01").value),
    sumber_hasil_02: row.querySelector(".field-sumber-hasil-02").value.trim(),
    perkiraan_hasil_02: parseRupiah(row.querySelector(".field-perkiraan-hasil-02").value),
    periode_hasil_02: row.querySelector(".field-periode-hasil-02").value.trim(),
    notif_aktif: row.querySelector(".field-notif-aktif").value.trim(),
    jam_notif_suami_1: row.querySelector(".field-jam-notif-suami-1").value,
    jam_notif_suami_2: row.querySelector(".field-jam-notif-suami-2").value,
    jam_notif_istri_1: row.querySelector(".field-jam-notif-istri-1").value,
    jam_notif_istri_2: row.querySelector(".field-jam-notif-istri-2").value,
    jam_notif_bersama: row.querySelector(".field-jam-notif-bersama").value
  };
  console.log("[KeceDataRTList] Simpan data RT:", data);
  if (btnSimpan) { btnSimpan.textContent = "...Sedang menyimpan....."; btnSimpan.disabled = true; }
  try {
    var response = await requestKeceDataRTList({action:"updateDataRTByIdRT",data:data});
    console.log("[KeceDataRTList] Simpan response:", response);
    if (!response || !response.success) {
      if (btnSimpan) { btnSimpan.remove(); }
      alert(response && response.message ? response.message : "Gagal menyimpan data rumah tangga."); return;
    }
    // Format kembali nilai Rupiah setelah berhasil disimpan
    row.querySelector(".field-perkiraan-hasil-01").value = formatRupiah(row.querySelector(".field-perkiraan-hasil-01").value);
    row.querySelector(".field-perkiraan-hasil-02").value = formatRupiah(row.querySelector(".field-perkiraan-hasil-02").value);
    row.querySelectorAll("input, textarea").forEach(function(input) { input.disabled = true; });
    if (btnSimpan) { btnSimpan.remove(); }
    alert("Data rumah tangga berhasil disimpan.");
  } catch (error) {
    console.error("[KeceDataRTList] Gagal simpan data RT:", error);
    if (btnSimpan) { btnSimpan.remove(); }
    alert("Gagal menyimpan data rumah tangga.");
  }
}
// ============================================================
// EMPTY STATE
// ============================================================
function showDataRTEmpty(message) {
  var container = document.getElementById("dataRTList");
  var empty = document.getElementById("dataRTEmpty");
  if (container) container.innerHTML = "";
  if (empty) { empty.style.display = "block"; empty.textContent = message; }
}
// ============================================================
// KEMBALI KE DASHBOARD
// ============================================================
function kembaliKeDashboard() {
  var idKel = getIdKelDataRTList();
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = "/pages/KeceDashboardUser.html?id=" + encodeURIComponent(idKel);
}
