/*
FILE        : KeceJurnalOutListJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 20-12-2026
JAM REV     : 08:15 WIB
DESKRIPSI   : Konversi frontend KeceJurnalOutList ke Cloudflare Workers: requestKeceJurnalOutList memakai kecePanggil (api.js) ke /api/<aksi>; filter bulan, render, edit, dan simpan dari REV-1.0 GAS (PASS) dipertahankan; id_kel dari ?id=; navigasi Dashboard ke halaman statis.
BACKEND     : getJurnalOutListByKel(idKel), updateJurnalOutByIdJurnalOut(data)
STATUS      : Konversi transport frontend; menunggu penambahan aksi Router, deploy Apps Script, dan pengujian.
*/
async function requestKeceJurnalOutList(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
function getIdKelJurnalOutList() { return String(new URLSearchParams(window.location.search).get("id") || "").trim(); }
// ============================================================
// LOAD LIST DATA JURNAL PENGELUARAN
// ============================================================
var jurnalOutListData = [];
async function loadJurnalOutList() {
  var idKel = getIdKelJurnalOutList();
  if (!idKel) { console.error("[KeceJurnalOutList] ID Keluarga tidak ditemukan."); showJurnalOutEmpty("ID Keluarga tidak ditemukan."); return; }
  console.log("[KeceJurnalOutList] ID Keluarga:", idKel);
  try {
    var response = await requestKeceJurnalOutList({action:"getJurnalOutListByKel",idKel:idKel});
    console.log("[KeceJurnalOutList] RESPONSE TYPE:", typeof response);
    console.log("[KeceJurnalOutList] RESPONSE VALUE:", response);
    if (!response || !response.success) { showJurnalOutEmpty(response && response.message ? response.message : "Gagal mengambil data jurnal pengeluaran."); return; }
    // Memilih pengeluaran bulan apa....
    jurnalOutListData = response.data || [];
    inisialisasiFilterBulanJurnalOut();
    showJurnalOutEmpty("Silakan pilih bulan untuk menampilkan data pengeluaran.");
  } catch (error) {
    console.error("[KeceJurnalOutList] Backend failure:", error);
    showJurnalOutEmpty("Gagal mengambil data jurnal pengeluaran.");
  }
}
// ============================================================
// FILTER BULAN JURNAL PENGELUARAN
// ============================================================
function getPeriodeJurnalOut(tanggal) {
  if (!tanggal) return "";
  var bagian = String(tanggal).split("-");
  if (bagian.length !== 3) return "";
  var tahun = bagian[0];
  var bulan = Number(bagian[1]);
  var namaBulan = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
  if (!/^\d{4}$/.test(tahun) || bulan < 1 || bulan > 12) return "";
  return namaBulan[bulan - 1] + " " + tahun;
}
function inisialisasiFilterBulanJurnalOut() {
  var select = document.getElementById("filterBulanJurnalOut");
  if (!select) return;
  var periodeUnik = [];
  jurnalOutListData.forEach(function(jurnal) {
    var periode = getPeriodeJurnalOut(jurnal.tgl_jurnal_out);
    if (periode && !periodeUnik.includes(periode)) periodeUnik.push(periode);
  });
  periodeUnik.sort(function(a, b) {
    var bagianA = a.split(" ");
    var bagianB = b.split(" ");
    var tahunA = Number(bagianA[1]);
    var tahunB = Number(bagianB[1]);
    if (tahunA !== tahunB) return tahunA - tahunB;
    var bulan = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
    return bulan.indexOf(bagianA[0]) - bulan.indexOf(bagianB[0]);
  });
  select.innerHTML = '<option value="">Pilih Bulan</option>';
  periodeUnik.forEach(function(periode) {
    var option = document.createElement("option");
    option.value = periode;
    option.textContent = periode;
    select.appendChild(option);
  });
}
function filterJurnalOutByBulan() {
  var select = document.getElementById("filterBulanJurnalOut");
  if (!select || !select.value) { showJurnalOutEmpty("Silakan pilih bulan untuk menampilkan data pengeluaran."); return; }
  var dataFilter = jurnalOutListData.filter(function(jurnal) { return getPeriodeJurnalOut(jurnal.tgl_jurnal_out) === select.value; });
  renderJurnalOutList(dataFilter);
}
// ============================================================
// INIT — MENDUKUNG HTML PARTIAL
// ============================================================
if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", loadJurnalOutList); } else { loadJurnalOutList(); }
// ============================================================
// RENDER LIST DATA JURNAL PENGELUARAN
// ============================================================
function renderJurnalOutList(data) {
  var container = document.getElementById("jurnalOutList");
  var empty = document.getElementById("jurnalOutEmpty");
  if (!container) return;
  container.innerHTML = "";
  if (!data || data.length === 0) {
    if (empty) { empty.style.display = "block"; empty.textContent = "Belum ada data jurnal pengeluaran pada bulan ini."; }
    return;
  }
  if (empty) empty.style.display = "none";
  data.forEach(function(jurnal) {
    var row = document.createElement("div");
    row.dataset.idKel = jurnal.id_kel || "";
    row.className = "jurnal-out-row";
    row.dataset.idJurnalOut = jurnal.id_jurnal_out || "";
    // ID JURNAL
    var id = document.createElement("div");
    id.className = "jurnal-out-id";
    id.textContent = jurnal.id_jurnal_out || "-";
    // FIELDS
    var fields = document.createElement("div");
    var jurnalSection = createJurnalOutSection("Data Pengeluaran Keluarga");
    jurnalSection.appendChild(createJurnalOutField("Tanggal Transaksi", "text", "field-tgl-jurnal-out", jurnal.tgl_jurnal_out, false));
    jurnalSection.appendChild(createJurnalOutField("Dicatat Oleh", "text", "field-entry-oleh", jurnal.entry_oleh, false));
    jurnalSection.appendChild(createJurnalOutField("Untuk Siapa", "text", "field-untuk-siapa", jurnal.untuk_siapa, false));
    jurnalSection.appendChild(createJurnalOutField("Nama Pengeluaran", "text", "field-nama-pengeluaran", jurnal.nama_pengeluaran, false));
    jurnalSection.appendChild(createJurnalOutField("Biaya Pengeluaran", "text", "field-biaya-pengeluaran", formatRupiahJurnalOut(jurnal.biaya_pengeluaran), true));
    jurnalSection.appendChild(createJurnalOutField("Keterangan", "textarea", "field-ket", jurnal.ket, false));
    fields.appendChild(jurnalSection);
    // ACTIONS
    var actions = document.createElement("div");
    actions.className = "jurnal-out-actions";
    var btnEdit = document.createElement("button");
    btnEdit.type = "button";
    btnEdit.className = "btn-edit-jurnal-out";
    btnEdit.textContent = "Edit";
    btnEdit.onclick = function() { editJurnalOut(row, btnEdit); };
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
function createJurnalOutSection(title) {
  var section = document.createElement("div");
  section.className = "jurnal-out-section";
  var heading = document.createElement("h4");
  heading.className = "jurnal-out-section-title";
  heading.textContent = title;
  var fields = document.createElement("div");
  fields.className = "jurnal-out-fields";
  section.appendChild(heading);
  section.appendChild(fields);
  section.appendChild = (function(originalAppend) { return function(element) { fields.appendChild(element); }; })(section.appendChild);
  return section;
}
// ============================================================
// CREATE FIELD
// ============================================================
function createJurnalOutField(labelText, type, className, value, readOnly) {
  var wrap = document.createElement("div");
  wrap.className = "jurnal-out-field";
  var label = document.createElement("label");
  label.textContent = labelText;
  var input;
  if (type === "textarea") { input = document.createElement("textarea"); } else { input = document.createElement("input"); input.type = type; }
  input.className = className;
  input.value = value !== null && value !== undefined ? value : "";
  input.disabled = true;
  if (readOnly) input.dataset.systemField = "true";
  wrap.appendChild(label);
  wrap.appendChild(input);
  return wrap;
}
// ============================================================
// FORMAT RUPIAH
// ============================================================
function formatRupiahJurnalOut(value) {
  if (value === "" || value === null || value === undefined) return "";
  var angka = Number(value);
  if (!isFinite(angka)) return "";
  return "Rp " + angka.toLocaleString("id-ID");
}
// ============================================================
// EDIT JURNAL PENGELUARAN
// ============================================================
function editJurnalOut(row, btnEdit) {
  var editableFields = [".field-tgl-jurnal-out", ".field-entry-oleh", ".field-untuk-siapa", ".field-nama-pengeluaran", ".field-ket"];
  var inputs = row.querySelectorAll(".jurnal-out-field input, .jurnal-out-field textarea");
  if (!inputs.length) { alert("Field jurnal pengeluaran tidak ditemukan."); return; }
  inputs.forEach(function(input) {
    if (input.dataset.systemField !== "true" && editableFields.some(function(selector) { return input.matches(selector); })) {
      input.disabled = false;
      input.classList.add("editable");
    }
  });
  if (btnEdit) {
    btnEdit.textContent = "Simpan";
    btnEdit.className = "btn-simpan-jurnal-out";
    btnEdit.onclick = function() { simpanJurnalOut(row, btnEdit); };
  }
  console.log("[KeceJurnalOutList] Edit jurnal:", row.dataset.idJurnalOut);
}
// ============================================================
// SIMPAN JURNAL PENGELUARAN
// ============================================================
async function simpanJurnalOut(row, btnSimpan) {
  var idJurnalOut = row.dataset.idJurnalOut;
  if (!idJurnalOut) { alert("ID Jurnal Pengeluaran tidak ditemukan."); return; }
  var data = {
    id_jurnal_out: idJurnalOut,
    id_kel: row.dataset.idKel,
    tgl_jurnal_out: row.querySelector(".field-tgl-jurnal-out").value.trim(),
    entry_oleh: row.querySelector(".field-entry-oleh").value.trim(),
    untuk_siapa: row.querySelector(".field-untuk-siapa").value.trim(),
    nama_pengeluaran: row.querySelector(".field-nama-pengeluaran").value.trim(),
    ket: row.querySelector(".field-ket").value.trim()
  };
  if (!data.id_kel) { alert("ID Keluarga tidak ditemukan."); return; }
  if (!data.tgl_jurnal_out) { alert("Tanggal transaksi wajib diisi."); return; }
  if (!data.entry_oleh) { alert("Dicatat oleh wajib diisi."); return; }
  if (!data.nama_pengeluaran) { alert("Nama pengeluaran wajib diisi."); return; }
  console.log("[KeceJurnalOutList] Simpan jurnal:", data);
  if (btnSimpan) { btnSimpan.textContent = "...Sedang proses menyimpan....."; btnSimpan.disabled = true; }
  try {
    var response = await requestKeceJurnalOutList({action:"updateJurnalOutByIdJurnalOut",data:data});
    console.log("[KeceJurnalOutList] Simpan response:", response);
    if (!response || !response.success) {
      if (btnSimpan) { btnSimpan.textContent = "Simpan"; btnSimpan.disabled = false; }
      alert(response && response.message ? response.message : "Gagal menyimpan data jurnal pengeluaran.");
      return;
    }
    var inputs = row.querySelectorAll(".jurnal-out-field input, .jurnal-out-field textarea");
    inputs.forEach(function(input) { input.disabled = true; input.classList.remove("editable"); });
    if (btnSimpan) btnSimpan.remove();
    alert("[Js] Edit pengeluaran berhasil disimpan.");
  } catch (error) {
    console.error("[KeceJurnalOutList] Gagal simpan jurnal:", error);
    if (btnSimpan) { btnSimpan.textContent = "Simpan"; btnSimpan.disabled = false; }
    alert("Gagal menyimpan data jurnal pengeluaran.");
  }
}
// ============================================================
// EMPTY STATE
// ============================================================
function showJurnalOutEmpty(message) {
  var container = document.getElementById("jurnalOutList");
  var empty = document.getElementById("jurnalOutEmpty");
  if (container) container.innerHTML = "";
  if (empty) { empty.style.display = "block"; empty.textContent = message; }
}
// ============================================================
// KEMBALI KE DASHBOARD
// ============================================================
function kembaliKeDashboard() {
  var idKel = getIdKelJurnalOutList();
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = "/pages/KeceDashboardUser.html?id=" + encodeURIComponent(idKel);
}
