/*
FILE        : KeceLembagaListJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 21-12-2026
JAM REV     : 09:00 WIB
DESKRIPSI   : File baru mengikuti pola KeceAsetElekListJs.js; requestKeceLembagaList memakai kecePanggil (api.js) ke /api/<aksi>; field edit: nama_lembaga, pic_lembaga, nohp_pic, norek_lembaga, provinsi, kab_kota, kecamatan, kelurahan; id_kel dari ?id_kel= atau ?id=.
BACKEND     : getLembagaListByKel(idKel), updateLembagaByIdLembaga(data)  <-- SESUAIKAN dengan nama fungsi .gs
STATUS      : Menunggu fungsi GAS dan route Router.gs; belum diuji.
*/
async function requestKeceLembagaList(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
function getIdKelLembagaList() {
  var params = new URLSearchParams(window.location.search);
  return String(params.get("id_kel") || params.get("id") || "").trim();
}
// ============================================================
// 1. LOAD DATA LEMBAGA
// ============================================================
var currentIdKel = "";
async function loadLembagaList() {
  var idKel = getIdKelLembagaList();
  currentIdKel = idKel;
  if (!idKel) { console.error("[KeceLembagaList] ID Keluarga tidak ditemukan."); showLembagaEmpty("ID Keluarga tidak ditemukan."); return; }
  console.log("[KeceLembagaList] ID Keluarga:", idKel);
  try {
    var response = await requestKeceLembagaList({action:"getLembagaListByKel",idKel:idKel});
    console.log("[KeceLembagaList] Response:", response);
    if (!response || !response.success) { showLembagaEmpty(response ? response.message : "Gagal mengambil data lembaga."); return; }
    renderLembagaList(response.data || []);
  } catch (error) {
    console.error("[KeceLembagaList] Backend failure:", error);
    showLembagaEmpty("Gagal mengambil data lembaga.");
  }
}
// INIT — MENDUKUNG HTML PARTIAL
if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", loadLembagaList); } else { loadLembagaList(); }
// ============================================================
// 2. EMPTY STATE
// ============================================================
function showLembagaEmpty(message) {
  var container = document.getElementById("lembagaList");
  var empty = document.getElementById("lembagaEmpty");
  if (container) container.innerHTML = "";
  if (empty) { empty.style.display = "block"; empty.textContent = message; }
}
// ============================================================
// 3. RENDER LIST LEMBAGA
// ============================================================
function renderLembagaList(data) {
  var container = document.getElementById("lembagaList");
  var empty = document.getElementById("lembagaEmpty");
  if (!container) return;
  container.innerHTML = "";
  if (!data || data.length === 0) { if (empty) empty.style.display = "block"; return; }
  if (empty) empty.style.display = "none";
  data.forEach(function(lembaga) {
    var row = document.createElement("div");
    row.className = "lembaga-row";
    row.dataset.idLembaga = lembaga.id_lembaga || "";
    var id = document.createElement("div");
    id.className = "lembaga-id";
    id.textContent = lembaga.id_lembaga || "-";
    var fields = document.createElement("div");
    var identitasSection = createLembagaSection("Identitas Lembaga");
    identitasSection.appendChild(createLembagaField("Nama Lembaga", "text", "field-nama-lembaga", lembaga.nama_lembaga));
    identitasSection.appendChild(createLembagaField("Nama PIC Lembaga", "text", "field-pic-lembaga", lembaga.pic_lembaga));
    identitasSection.appendChild(createLembagaField("No. Telepon / WhatsApp PIC", "text", "field-nohp-pic", lembaga.nohp_pic));
    identitasSection.appendChild(createLembagaField("Nomor Rekening", "text", "field-norek-lembaga", lembaga.norek_lembaga));
    identitasSection.appendChild(createLembagaField("Total Insod Keluarga", "text", "field-tot-insod", lembaga.tot_insod_kel));
    var alamatSection = createLembagaSection("Alamat Lembaga");
    alamatSection.appendChild(createLembagaField("Provinsi", "text", "field-provinsi", lembaga.provinsi));
    alamatSection.appendChild(createLembagaField("Kabupaten / Kota", "text", "field-kab-kota", lembaga.kab_kota));
    alamatSection.appendChild(createLembagaField("Kecamatan", "text", "field-kecamatan", lembaga.kecamatan));
    alamatSection.appendChild(createLembagaField("Kelurahan / Desa", "text", "field-kelurahan", lembaga.kelurahan));
    fields.appendChild(identitasSection);
    fields.appendChild(alamatSection);
    var actions = document.createElement("div");
    actions.className = "lembaga-actions";
    var btnEdit = document.createElement("button");
    btnEdit.type = "button";
    btnEdit.className = "btn-edit-lembaga";
    btnEdit.textContent = "Edit";
    btnEdit.onclick = function() { editLembaga(row, btnEdit); };
    actions.appendChild(btnEdit);
    row.appendChild(id);
    row.appendChild(fields);
    row.appendChild(actions);
    container.appendChild(row);
  });
}
// ============================================================
// 3A. CREATE SECTION
// ============================================================
function createLembagaSection(title) {
  var section = document.createElement("div");
  section.className = "lembaga-section";
  var heading = document.createElement("h4");
  heading.className = "lembaga-section-title";
  heading.textContent = title;
  var fields = document.createElement("div");
  fields.className = "lembaga-fields";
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
function createLembagaField(labelText, type, className, value) {
  var wrap = document.createElement("div");
  wrap.className = "lembaga-field";
  var label = document.createElement("label");
  label.textContent = labelText;
  var input = document.createElement("input");
  input.type = type;
  input.className = className;
  input.value = value !== null && value !== undefined ? value : "";
  input.disabled = true;
  wrap.appendChild(label);
  wrap.appendChild(input);
  return wrap;
}
// ============================================================
// 4. EDIT DATA LEMBAGA
// ============================================================
function editLembaga(row, btnEdit) {
  row.querySelectorAll(".field-pic-lembaga, .field-nohp-pic").forEach(function(input) { input.disabled = false; });
  if (btnEdit) {
    btnEdit.textContent = "Simpan";
    btnEdit.className = "btn-simpan-lembaga";
    btnEdit.onclick = function() { simpanLembaga(row, btnEdit); };
  }
  console.log("[KeceLembagaList] Edit lembaga:", row.dataset.idLembaga);
}
// ============================================================
// 5. SIMPAN DATA LEMBAGA
// ============================================================
async function simpanLembaga(row, btnSimpan) {
  var idLembaga = row.dataset.idLembaga;
  if (!idLembaga) { alert("ID Lembaga tidak ditemukan."); return; }
  var data = {
    id_lembaga: idLembaga,
    id_kel: currentIdKel,
    nama_lembaga: row.querySelector(".field-nama-lembaga").value.trim(),
    pic_lembaga: row.querySelector(".field-pic-lembaga").value.trim(),
    nohp_pic: row.querySelector(".field-nohp-pic").value.trim(),
    norek_lembaga: row.querySelector(".field-norek-lembaga").value.trim(),
    provinsi: row.querySelector(".field-provinsi").value.trim(),
    kab_kota: row.querySelector(".field-kab-kota").value.trim(),
    kecamatan: row.querySelector(".field-kecamatan").value.trim(),
    kelurahan: row.querySelector(".field-kelurahan").value.trim()
  };
  if (!data.nama_lembaga) { alert("Nama lembaga wajib diisi."); return; }
  if (!data.pic_lembaga) { alert("Nama PIC lembaga wajib diisi."); return; }
  if (!data.nohp_pic) { alert("No. Telepon / WhatsApp PIC wajib diisi."); return; }
  console.log("[KeceLembagaList] Simpan:", data);
  if (btnSimpan) { btnSimpan.disabled = true; btnSimpan.textContent = "Menyimpan..."; }
  try {
    var response = await requestKeceLembagaList({action:"updateLembagaByIdLembaga",data:data});
    if (!response || !response.success) {
      if (btnSimpan) { btnSimpan.disabled = false; btnSimpan.textContent = "Simpan"; }
      alert(response && response.message ? response.message : "Gagal menyimpan data lembaga.");
      return;
    }
    row.querySelectorAll("input").forEach(function(input) { input.disabled = true; });
    if (btnSimpan) {
      btnSimpan.disabled = false;
      btnSimpan.textContent = "Edit";
      btnSimpan.className = "btn-edit-lembaga";
      btnSimpan.onclick = function() { editLembaga(row, btnSimpan); };
    }
    alert("Data lembaga berhasil disimpan.");
  } catch (error) {
    if (btnSimpan) { btnSimpan.disabled = false; btnSimpan.textContent = "Simpan"; }
    console.error("[KeceLembagaList] Gagal simpan:", error);
    alert("Gagal menyimpan data lembaga.");
  }
}
// ============================================================
// 6. KEMBALI KE DASHBOARD
// ============================================================
function kembaliKeDashboard() {
  var idKel = getIdKelLembagaList();
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = "/pages/KeceDashboardUser.html?id=" + encodeURIComponent(idKel);
}
