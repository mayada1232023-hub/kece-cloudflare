/*
FILE        : KeceJurnalInListJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 19-12-2026
JAM REV     : 23:59 WIB
DESKRIPSI   : Konversi frontend KeceJurnalInList ke Cloudflare Workers: requestKeceJurnalInList memakai kecePanggil (api.js) ke /api/<aksi>; filter bulan, render, edit, dan simpan dari REV-1.0 GAS (PASS) dipertahankan; id_kel dari ?id=; navigasi Dashboard ke halaman statis.
BACKEND     : getJurnalInListByKel(idKel), updateJurnalInByIdJurnalIn(data)
STATUS      : Konversi transport frontend; menunggu penambahan aksi Router, deploy Apps Script, dan pengujian.
*/
async function requestKeceJurnalInList(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
function getIdKelJurnalInList() { return String(new URLSearchParams(window.location.search).get("id") || "").trim(); }
// ============================================================
// LOAD LIST DATA JURNAL PEMASUKAN
// ============================================================
var jurnalInListData = [];
async function loadJurnalInList() {
  var idKel = getIdKelJurnalInList();
  if (!idKel) { console.error("[KeceJurnalInList] ID Keluarga tidak ditemukan."); showJurnalInEmpty("ID Keluarga tidak ditemukan."); return; }
  console.log("[KeceJurnalInList] ID Keluarga:", idKel);
  try {
    var response = await requestKeceJurnalInList({action:"getJurnalInListByKel",idKel:idKel});
    console.log("[KeceJurnalInList] RESPONSE TYPE:", typeof response);
    console.log("[KeceJurnalInList] RESPONSE VALUE:", response);
    if (!response || !response.success) { showJurnalInEmpty(response && response.message ? response.message : "Gagal mengambil data jurnal pemasukan."); return; }
    // Memilih pemasukan bulan apa....
    jurnalInListData = response.data || [];
    inisialisasiFilterBulanJurnalIn();
    showJurnalInEmpty("Silakan pilih bulan untuk menampilkan data pemasukan.");
  } catch (error) {
    console.error("[KeceJurnalInList] Backend failure:", error);
    showJurnalInEmpty("Gagal mengambil data jurnal pemasukan.");
  }
}
// ============================================================
// FILTER BULAN JURNAL PEMASUKAN
// ============================================================
function getPeriodeJurnalIn(tanggal) {
  if (!tanggal) return "";
  var bagian = String(tanggal).split("-");
  if (bagian.length !== 3) return "";
  var tahun = bagian[0];
  var bulan = Number(bagian[1]);
  var namaBulan = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
  if (!/^\d{4}$/.test(tahun) || bulan < 1 || bulan > 12) return "";
  return namaBulan[bulan - 1] + " " + tahun;
}
function inisialisasiFilterBulanJurnalIn() {
  var select = document.getElementById("filterBulanJurnalIn");
  if (!select) return;
  var periodeUnik = [];
  jurnalInListData.forEach(function(jurnal) {
    var periode = getPeriodeJurnalIn(jurnal.tgl_jurnal_in);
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
function filterJurnalInByBulan() {
  var select = document.getElementById("filterBulanJurnalIn");
  if (!select || !select.value) { showJurnalInEmpty("Silakan pilih bulan untuk menampilkan data pemasukan."); return; }
  var dataFilter = jurnalInListData.filter(function(jurnal) { return getPeriodeJurnalIn(jurnal.tgl_jurnal_in) === select.value; });
  renderJurnalInList(dataFilter);
}
// INIT — mendukung HTML partial
if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", loadJurnalInList); } else { loadJurnalInList(); }
// ============================================================
// RENDER LIST DATA JURNAL PEMASUKAN
// ============================================================
function renderJurnalInList(data) {
  var container = document.getElementById("jurnalInList");
  var empty = document.getElementById("jurnalInEmpty");
  if (!container) return;
  container.innerHTML = "";
  if (!data || data.length === 0) {
    if (empty) { empty.style.display = "block"; empty.textContent = "Belum ada data jurnal pemasukan."; }
    return;
  }
  if (empty) empty.style.display = "none";
  data.forEach(function(jurnal) {
    var row = document.createElement("div");
    row.dataset.idKel = jurnal.id_kel || "";
    row.className = "jurnal-in-row";
    row.dataset.idJurnalIn = jurnal.id_jurnal_in || "";
    // ID JURNAL
    var id = document.createElement("div");
    id.className = "jurnal-in-id";
    id.textContent = jurnal.id_jurnal_in || "-";
    // FIELDS
    var fields = document.createElement("div");
    var jurnalSection = createJurnalInSection("Data Pemasukan Keluarga");
    jurnalSection.appendChild(createJurnalInField("Tanggal Transaksi", "text", "field-tgl-jurnal-in", jurnal.tgl_jurnal_in, false));
    jurnalSection.appendChild(createJurnalInField("Dicatat Oleh", "text", "field-entry-oleh", jurnal.entry_oleh, true));
    jurnalSection.appendChild(createJurnalInField("Sumber Pemasukan Utama", "text", "field-sumber-hasil-utama", jurnal.sumber_hasil_utama, false));
    jurnalSection.appendChild(createJurnalInField("Nilai Pemasukan Utama", "text", "field-nilai-income-utama", formatRupiahJurnalIn(jurnal.nilai_income_utama), true));
    jurnalSection.appendChild(createJurnalInField("Sumber Pemasukan Lain", "text", "field-sumber-hasil-lain", jurnal.sumber_hasil_lain, false));
    jurnalSection.appendChild(createJurnalInField("Nilai Pemasukan Lain", "text", "field-nilai-income-lain", formatRupiahJurnalIn(jurnal.nilai_income_lain), true));
    jurnalSection.appendChild(createJurnalInField("Keterangan", "textarea", "field-ket", jurnal.ket, false));
    fields.appendChild(jurnalSection);
    // ACTIONS
    var actions = document.createElement("div");
    actions.className = "jurnal-in-actions";
    var btnEdit = document.createElement("button");
    btnEdit.type = "button";
    btnEdit.className = "btn-edit-jurnal-in";
    btnEdit.textContent = "Edit";
    btnEdit.onclick = function() { editJurnalIn(row, btnEdit); };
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
function createJurnalInSection(title) {
  var section = document.createElement("div");
  section.className = "jurnal-in-section";
  var heading = document.createElement("h4");
  heading.className = "jurnal-in-section-title";
  heading.textContent = title;
  var fields = document.createElement("div");
  fields.className = "jurnal-in-fields";
  section.appendChild(heading);
  section.appendChild(fields);
  section.appendChild = (function(originalAppend) { return function(element) { fields.appendChild(element); }; })(section.appendChild);
  return section;
}
// ============================================================
// CREATE FIELD
// ============================================================
function createJurnalInField(labelText, type, className, value, readOnly) {
  var wrap = document.createElement("div");
  wrap.className = "jurnal-in-field";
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
function formatRupiahJurnalIn(value) {
  if (value === "" || value === null || value === undefined) return "";
  var angka = Number(value);
  if (!isFinite(angka)) return "";
  return "Rp " + angka.toLocaleString("id-ID");
}
// ============================================================
// EDIT JURNAL PEMASUKAN
// ============================================================
function editJurnalIn(row, btnEdit) {
  var editableFields = [".field-tgl-jurnal-in", ".field-sumber-hasil-utama", ".field-sumber-hasil-lain", ".field-ket"];
  var inputs = row.querySelectorAll(".jurnal-in-field input, .jurnal-in-field textarea");
  if (!inputs.length) { alert("Field jurnal pemasukan tidak ditemukan."); return; }
  inputs.forEach(function(input) {
    if (input.dataset.systemField !== "true" && editableFields.some(function(selector) { return input.matches(selector); })) {
      input.disabled = false;
      input.classList.add("editable");
    }
  });
  if (btnEdit) {
    btnEdit.textContent = "Simpan";
    btnEdit.className = "btn-simpan-jurnal-in";
    btnEdit.onclick = function() { simpanJurnalIn(row, btnEdit); };
  }
  console.log("[KeceJurnalInList] Edit jurnal:", row.dataset.idJurnalIn);
}
// ============================================================
// SIMPAN JURNAL PEMASUKAN
// ============================================================
async function simpanJurnalIn(row, btnSimpan) {
  var idJurnalIn = row.dataset.idJurnalIn;
  if (!idJurnalIn) { alert("ID Jurnal Pemasukan tidak ditemukan."); return; }
  var data = {
    id_jurnal_in: idJurnalIn,
    id_kel: row.dataset.idKel,
    tgl_jurnal_in: row.querySelector(".field-tgl-jurnal-in").value.trim(),
    sumber_hasil_utama: row.querySelector(".field-sumber-hasil-utama").value.trim(),
    sumber_hasil_lain: row.querySelector(".field-sumber-hasil-lain").value.trim(),
    ket: row.querySelector(".field-ket").value.trim()
  };
  if (!data.tgl_jurnal_in) { alert("Tanggal transaksi wajib diisi."); return; }
  console.log("[KeceJurnalInList] Simpan jurnal:", data);
  if (btnSimpan) { btnSimpan.textContent = "...Sedang prose menyimpan....."; btnSimpan.disabled = true; }
  try {
    var response = await requestKeceJurnalInList({action:"updateJurnalInByIdJurnalIn",data:data});
    console.log("[KeceJurnalInList] Simpan response:", response);
    if (!response || !response.success) {
      if (btnSimpan) { btnSimpan.textContent = "Simpan"; btnSimpan.disabled = false; }
      alert(response && response.message ? response.message : "Gagal menyimpan data jurnal pemasukan.");
      return;
    }
    var inputs = row.querySelectorAll(".jurnal-in-field input, .jurnal-in-field textarea");
    inputs.forEach(function(input) { input.disabled = true; input.classList.remove("editable"); });
    if (btnSimpan) btnSimpan.remove();
    alert("[Js] Edit pemasukan berhasil disimpan.");
  } catch (error) {
    console.error("[KeceJurnalInList] Gagal simpan jurnal:", error);
    if (btnSimpan) { btnSimpan.textContent = "Simpan"; btnSimpan.disabled = false; }
    alert("Gagal menyimpan data jurnal pemasukan.");
  }
}
// ============================================================
// EMPTY STATE
// ============================================================
function showJurnalInEmpty(message) {
  var container = document.getElementById("jurnalInList");
  var empty = document.getElementById("jurnalInEmpty");
  if (container) container.innerHTML = "";
  if (empty) { empty.style.display = "block"; empty.textContent = message; }
}
// ============================================================
// KEMBALI KE DASHBOARD
// ============================================================
function kembaliKeDashboard() {
  var idKel = getIdKelJurnalInList();
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = "/pages/KeceDashboardUser.html?id=" + encodeURIComponent(idKel);
}
