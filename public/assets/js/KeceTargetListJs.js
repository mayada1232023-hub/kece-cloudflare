/*
FILE        : KeceTargetListJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 19-12-2026
JAM REV     : 23:30 WIB
DESKRIPSI   : Konversi frontend KeceTargetList ke Cloudflare Workers: requestKeceTargetList memakai kecePanggil (api.js) ke /api/<aksi>; render, edit, dan simpan dari Rev1.0 GAS dipertahankan; id_kel dari ?id=; navigasi Dashboard ke halaman statis.
BACKEND     : getTargetListByKel(idKel), updateTargetByIdTarget(data)
STATUS      : Konversi transport frontend; menunggu penambahan aksi Router, deploy Apps Script, dan pengujian.
*/
async function requestKeceTargetList(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
function getIdKelTargetList() { return String(new URLSearchParams(window.location.search).get("id") || "").trim(); }
// ============================================================
// LOAD LIST DATA TARGET
// ============================================================
async function loadTargetList() {
  var idKel = getIdKelTargetList();
  if (!idKel) { console.error("[KeceTargetList] ID Keluarga tidak ditemukan."); showTargetEmpty("ID Keluarga tidak ditemukan."); return; }
  console.log("[KeceTargetList] ID Keluarga:", idKel);
  console.log("[KeceTargetList] Memanggil backend:", idKel);
  try {
    var response = await requestKeceTargetList({action:"getTargetListByKel",idKel:idKel});
    console.log("[KeceTargetList] RESPONSE TYPE:", typeof response);
    console.log("[KeceTargetList] RESPONSE VALUE:", response);
    if (!response || !response.success) { showTargetEmpty(response && response.message ? response.message : "Gagal mengambil data target."); return; }
    renderTargetList(response.data || []);
  } catch (error) {
    console.error("[KeceTargetList] Backend failure:", error);
    showTargetEmpty("Gagal mengambil data target.");
  }
}
// INIT — mendukung HTML partial
if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", loadTargetList); } else { loadTargetList(); }
// ============================================================
// RENDER LIST DATA TARGET
// ============================================================
function renderTargetList(data) {
  var container = document.getElementById("targetList");
  var empty = document.getElementById("targetEmpty");
  if (!container) return;
  container.innerHTML = "";
  if (!data || data.length === 0) {
    if (empty) { empty.style.display = "block"; empty.textContent = "Belum ada data target."; }
    return;
  }
  if (empty) empty.style.display = "none";
  data.forEach(function(target, index) {
    var row = document.createElement("div");
    row.className = "target-row";
    row.dataset.idTarget = target.id_target || "";
    // NO
    var no = document.createElement("div");
    no.className = "target-id";
    no.textContent = index + 1;
    // FIELDS
    var fields = document.createElement("div");
    // DATA TARGET
    var targetSection = createTargetSection(target.ket || "Data Target");
    targetSection.appendChild(createTargetField("Atas Nama", "text", "field-atas-nama", target.atas_nama, true));
    targetSection.appendChild(createTargetField("Nama Impian", "text", "field-nama-target", target.nama_target, true));
    targetSection.appendChild(createTargetField("Nilai Impian", "text", "field-nilai-target", formatRupiah(target.nilai_target), true));
    targetSection.appendChild(createTargetField("Tanggal Mulai", "date", "field-tgl-mulai", target.tgl_mulai, true));
    targetSection.appendChild(createTargetField("Jangka Waktu", "number", "field-jangka-waktu", target.jangka_waktu, true));
    targetSection.appendChild(createTargetField("Satuan Waktu", "text", "field-satuan-waktu", target.satuan_waktu, true));
    targetSection.appendChild(createTargetField("Nilai Per Hari Wajib Disimpan", "text", "field-nilai-per-hari", formatRupiah(target.nilai_per_hari), true));
    targetSection.appendChild(createTargetField("Tanggal Tercapai", "date", "field-tgl-tercapai", target.tgl_tercapai, true));
    targetSection.appendChild(createTargetField("Yang Sudah Terkumpul", "text", "field-sudah-terkumpul", formatRupiah(target.sudah_terkumpul), false));
    fields.appendChild(targetSection);
    // ACTIONS
    var actions = document.createElement("div");
    actions.className = "target-actions";
    var btnEdit = document.createElement("button");
    btnEdit.type = "button";
    btnEdit.className = "btn-edit-target";
    btnEdit.textContent = "Edit";
    btnEdit.onclick = function() { editTarget(row, btnEdit); };
    actions.appendChild(btnEdit);
    row.appendChild(no);
    row.appendChild(fields);
    row.appendChild(actions);
    container.appendChild(row);
  });
}
// ============================================================
// CREATE SECTION
// ============================================================
function createTargetSection(title) {
  var section = document.createElement("div");
  section.className = "target-section";
  var heading = document.createElement("h4");
  heading.className = "target-section-title";
  heading.textContent = title;
  var fields = document.createElement("div");
  fields.className = "target-fields";
  section.appendChild(heading);
  section.appendChild(fields);
  // Memudahkan append field langsung ke section.
  section.appendChild = (function(originalAppend) { return function(element) { fields.appendChild(element); }; })(section.appendChild);
  return section;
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
// CREATE FIELD
// ============================================================
function createTargetField(labelText, type, className, value, readOnly) {
  var wrap = document.createElement("div");
  wrap.className = "target-field";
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
// HITUNG NILAI PER HARI
// ============================================================
function hitungNilaiPerHari(nilaiTarget, jangkaWaktu, satuanWaktu) {
  var nilai = Number(nilaiTarget);
  var jangka = Number(jangkaWaktu);
  if (!isFinite(nilai) || !isFinite(jangka) || jangka <= 0) { return ""; }
  var totalHari;
  if (String(satuanWaktu).toLowerCase() === "hari") { totalHari = jangka; }
  else if (String(satuanWaktu).toLowerCase() === "bulan") { totalHari = jangka * 30; }
  else { return ""; }
  if (totalHari <= 0) return "";
  return Math.ceil(nilai / totalHari);
}
// ============================================================
// HITUNG TANGGAL TERCAPAI
// ============================================================
function hitungTanggalTercapai(tglMulai, jangkaWaktu, satuanWaktu) {
  if (!tglMulai || !jangkaWaktu || !satuanWaktu) return "";
  var tanggal = new Date(tglMulai);
  var jangka = Number(jangkaWaktu);
  if (isNaN(tanggal.getTime()) || !isFinite(jangka) || jangka <= 0) { return ""; }
  if (String(satuanWaktu).toLowerCase() === "hari") { tanggal.setDate(tanggal.getDate() + jangka); }
  else if (String(satuanWaktu).toLowerCase() === "bulan") { tanggal.setMonth(tanggal.getMonth() + jangka); }
  else { return ""; }
  return tanggal.toISOString().slice(0, 10);
}
// ============================================================
// EDIT TARGET
// ============================================================
function editTarget(row, btnEdit) {
  var input = row.querySelector(".field-sudah-terkumpul");
  if (!input) { alert("Field sudah terkumpul tidak ditemukan."); return; }
  input.disabled = false;
  input.classList.add("editable");
  input.value = parseRupiah(input.value);
  input.focus();
  if (btnEdit) {
    btnEdit.textContent = "Simpan";
    btnEdit.className = "btn-simpan-target";
    btnEdit.onclick = function() { simpanTarget(row, btnEdit); };
  }
  console.log("[KeceTargetList] Edit target:", row.dataset.idTarget);
}
// ============================================================
// SIMPAN TARGET
// ============================================================
async function simpanTarget(row, btnSimpan) {
  var idTarget = row.dataset.idTarget;
  if (!idTarget) { alert("ID Target tidak ditemukan."); return; }
  var sudahTerkumpul = parseRupiah(row.querySelector(".field-sudah-terkumpul").value);
  if (sudahTerkumpul === "" || !isFinite(Number(sudahTerkumpul)) || Number(sudahTerkumpul) < 0) { alert("Nilai sudah terkumpul harus berupa angka yang valid."); return; }
  var data = { id_target: idTarget, sudah_terkumpul: sudahTerkumpul };
  console.log("[KeceTargetList] Simpan target:", data);
  if (btnSimpan) { btnSimpan.textContent = "...Sedang menyimpan....."; btnSimpan.disabled = true; }
  try {
    var response = await requestKeceTargetList({action:"updateTargetByIdTarget",data:data});
    console.log("[KeceTargetList] Simpan response:", response);
    if (!response || !response.success) { alert(response && response.message ? response.message : "Gagal menyimpan data target."); return; }
    var input = row.querySelector(".field-sudah-terkumpul");
    input.value = formatRupiah(input.value);
    input.disabled = true;
    input.classList.remove("editable");
    if (btnSimpan) { btnSimpan.remove(); }
    alert("Data target berhasil disimpan.");
  } catch (error) {
    console.error("[KeceTargetList] Gagal simpan target:", error);
    alert("Gagal menyimpan data target.");
  }
}
// ============================================================
// EMPTY STATE
// ============================================================
function showTargetEmpty(message) {
  var container = document.getElementById("targetList");
  var empty = document.getElementById("targetEmpty");
  if (container) container.innerHTML = "";
  if (empty) { empty.style.display = "block"; empty.textContent = message; }
}
// ============================================================
// KEMBALI KE DASHBOARD
// ============================================================
function kembaliKeDashboard() {
  var idKel = getIdKelTargetList();
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = "/pages/KeceDashboardUser.html?id=" + encodeURIComponent(idKel);
}
