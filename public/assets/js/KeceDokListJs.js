/*
FILE        : KeceDokListJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 21-12-2026
JAM REV     : 08:55 WIB
DESKRIPSI   : Konversi frontend KeceDokList ke Cloudflare Workers: requestKeceDokList memakai kecePanggil (api.js) ke /api/<aksi>; filter atas nama, render, edit, dan simpan dari Rev1.0 GAS (PASS) dipertahankan; id_kel dari ?id=; navigasi Dashboard ke halaman statis.
BACKEND     : getDokListByKel(idKel), updateDokByIdDok(data)
STATUS      : Konversi transport frontend; route ditambahkan di Router.gs REV Cloudflare 1.1; menunggu deploy Apps Script dan pengujian.
*/
async function requestKeceDokList(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
function getIdKelDokList() { return String(new URLSearchParams(window.location.search).get("id") || "").trim(); }
// ============================================================
// LOAD LIST DOKUMEN
// ============================================================
var dokListIdKel = "";
var dokListData = [];
async function loadDokList() {
  var idKel = getIdKelDokList();
  if (!idKel) { console.error("[KeceDokList] ID Keluarga tidak ditemukan."); showDokEmpty("ID Keluarga tidak ditemukan."); return; }
  dokListIdKel = idKel;
  console.log("[KeceDokList] ID Keluarga:", dokListIdKel);
  console.log("[KeceDokList] Memanggil backend:", idKel);
  try {
    var response = await requestKeceDokList({action:"getDokListByKel",idKel:idKel});
    console.log("[KeceDokList] RESPONSE TYPE:", typeof response);
    console.log("[KeceDokList] RESPONSE VALUE:", response);
    if (!response || !response.success) { showDokEmpty(response ? response.message : "Gagal mengambil data dokumen."); return; }
    dokListData = response.data || []; setupDokFilter(dokListData);
  } catch (error) {
    console.error("[KeceDokList] Backend failure:", error);
    showDokEmpty("Gagal mengambil data dokumen.");
  }
}
// INIT — mendukung HTML partial
if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", loadDokList); } else { loadDokList(); }
// ============================================================
// FILTER ATAS NAMA
// ============================================================
function setupDokFilter(data) {
  var select = document.getElementById("dokFilterAtasNama");
  var container = document.getElementById("dokList");
  if (!select) return;
  select.innerHTML = '<option value="">-- Pilih Atas Nama --</option>';
  if (container) container.innerHTML = "";
  if (!data || data.length === 0) { select.disabled = true; showDokEmpty("Belum ada data dokumen."); return; }
  select.disabled = false;
  var daftarNama = [];
  data.forEach(function(dok) {
    var nama = String(dok.atas_nama || "").trim();
    if (nama && daftarNama.indexOf(nama) === -1) { daftarNama.push(nama); }
  });
  daftarNama.sort();
  daftarNama.forEach(function(nama) {
    var option = document.createElement("option");
    option.value = nama;
    option.textContent = nama;
    select.appendChild(option);
  });
  select.onchange = function() { filterDokList(); };
  showDokEmpty("Silakan pilih atas nama untuk menampilkan dokumen.");
}
// ============================================================
// TAMPILKAN DOKUMEN BERDASARKAN ATAS NAMA
// ============================================================
function filterDokList() {
  var select = document.getElementById("dokFilterAtasNama");
  if (!select) return;
  var namaDipilih = select.value;
  if (!namaDipilih) { showDokEmpty("Silakan pilih atas nama untuk menampilkan dokumen."); return; }
  var hasilFilter = dokListData.filter(function(dok) { return String(dok.atas_nama || "").trim() === namaDipilih; });
  console.log("[KeceDokList] Filter atas_nama:", namaDipilih);
  console.log("[KeceDokList] TOTAL HASIL FILTER:", hasilFilter.length);
  renderDokList(hasilFilter);
}
// ============================================================
// RENDER LIST DOKUMEN
// ============================================================
function renderDokList(data) {
  var container = document.getElementById("dokList");
  var empty = document.getElementById("dokEmpty");
  if (!container) return; container.innerHTML = "";
  if (!data || data.length === 0) { if (empty) empty.style.display = "block"; return; }
  if (empty) empty.style.display = "none";
  data.forEach(function(dok) {
    var row = document.createElement("div");
    row.className = "dok-row";
    row.dataset.idDok = dok.id_dok || "";
    row.dataset.idKel = dok.id_kel || "";
    var id = document.createElement("div");
    id.className = "dok-id"; id.textContent = dok.id_dok || "-";
    var fields = document.createElement("div");
    fields.className = "dok-fields";
    fields.appendChild(createDokField("Atas Nama", "text", "field-atas-nama", dok.atas_nama));
    fields.appendChild(createDokField("Nama Dokumen", "text", "field-nama-dok", dok.nama_dok));
    fields.appendChild(createDokField("Tanggal Expired", "date", "field-tgl-expired", dok.tgl_expired));
    fields.appendChild(createDokField("Estimasi Biaya Urus", "number", "field-est-biaya-urus", dok.est_biaya_urus));
    var actions = document.createElement("div"); actions.className = "dok-actions";
    var btnEdit = document.createElement("button");
    btnEdit.type = "button";
    btnEdit.className = "btn-edit-dok";
    btnEdit.textContent = "Edit";
    btnEdit.onclick = function() { editDok(row, btnEdit); };
    actions.appendChild(btnEdit);
    row.appendChild(id);
    row.appendChild(fields);
    row.appendChild(actions);
    container.appendChild(row);
  });
}
function createDokField(labelText, type, className, value) {
  var wrap = document.createElement("div"); wrap.className = "dok-field";
  var label = document.createElement("label"); label.textContent = labelText;
  var input = document.createElement("input");
  input.type = type;
  input.className = className;
  input.value = value || "";
  input.disabled = true;
  wrap.appendChild(label);
  wrap.appendChild(input);
  return wrap;
}
// ============================================================
// EDIT / SIMPAN
// ============================================================
function editDok(row, btnEdit) {
  var inputs = row.querySelectorAll("input");
  inputs.forEach(function(input) { input.disabled = false; });
  if (btnEdit) {
    btnEdit.textContent = "Simpan";
    btnEdit.className = "btn-simpan-dok";
    btnEdit.onclick = function() { simpanDok(row, btnEdit); };
  }
  console.log("[KeceDokList] Edit dokumen:", row.dataset.idDok);
}
async function simpanDok(row, btnSimpan) {
  var idDok = row.dataset.idDok;
  if (!dokListIdKel) { alert("ID Keluarga tidak ditemukan."); return; }
  var data = {
    id_dok: idDok,
    id_kel: dokListIdKel,
    atas_nama: row.querySelector(".field-atas-nama").value.trim(),
    nama_dok: row.querySelector(".field-nama-dok").value.trim(),
    tgl_expired: row.querySelector(".field-tgl-expired").value,
    est_biaya_urus: row.querySelector(".field-est-biaya-urus").value
  };
  if (!data.atas_nama) { alert("Atas nama wajib diisi."); return; }
  if (!data.nama_dok) { alert("Nama dokumen wajib diisi."); return; }
  console.log("[KeceDokList] Simpan dokumen:", data);
  if (btnSimpan) { btnSimpan.textContent = "...Sedang menyimpan....."; btnSimpan.disabled = true; }
  try {
    var response = await requestKeceDokList({action:"updateDokByIdDok",data:data});
    console.log("[KeceDokList] Simpan response:", response);
    if (!response || !response.success) {
      if (btnSimpan) { btnSimpan.remove(); }
      alert(response && response.message ? response.message : "Gagal menyimpan data dokumen.");
      return;
    }
    row.querySelectorAll("input").forEach(function(input) { input.disabled = true; });
    if (btnSimpan) { btnSimpan.remove(); }
    alert("Proses Simpan berhasil");
  } catch (error) {
    console.error("[KeceDokList] Gagal simpan dokumen:", error);
    if (btnSimpan) { btnSimpan.remove(); }
    alert("Gagal menyimpan data dokumen.");
  }
}
// ============================================================
// EMPTY STATE
// ============================================================
function showDokEmpty(message) {
  var container = document.getElementById("dokList");
  var empty = document.getElementById("dokEmpty");
  if (container) container.innerHTML = "";
  if (empty) { empty.style.display = "block"; empty.textContent = message; }
}
// ============================================================
// KEMBALI KE DASHBOARD
// ============================================================
function kembaliKeDashboard() {
  var idKel = getIdKelDokList();
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = "/pages/KeceDashboardUser.html?id=" + encodeURIComponent(idKel);
}
