/*
FILE        : KeceAnggotaListJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 20-12-2026
JAM REV     : 09:20 WIB
DESKRIPSI   : Konversi frontend KeceAnggotaList ke Cloudflare Workers: requestKeceAnggotaList memakai kecePanggil (api.js) ke /api/<aksi>; render, edit, dan simpan dari Rev1.2 GAS dipertahankan; id_kel dari ?id=; navigasi Dashboard ke halaman statis.
BACKEND     : getAnggotaListByKel(idKel), updateAnggotaByIdAnggota(data)
STATUS      : Konversi transport frontend; routing Router.gs sudah ada; menunggu deploy Apps Script dan pengujian.
*/
async function requestKeceAnggotaList(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
function getIdKelAnggotaList() { return String(new URLSearchParams(window.location.search).get("id") || "").trim(); }
// ============================================================
// LOAD LIST ANGGOTA
// ============================================================
async function loadAnggotaList() {
  var idKel = getIdKelAnggotaList();
  if (!idKel) { console.error("[KeceAnggotaList] ID Keluarga tidak ditemukan."); showAnggotaEmpty("ID Keluarga tidak ditemukan."); return; }
  console.log("[KeceAnggotaList] ID Keluarga:", idKel);
  console.log("[KeceAnggotaList] Memanggil backend:", idKel);
  try {
    var response = await requestKeceAnggotaList({action:"getAnggotaListByKel",idKel:idKel});
    console.log("[KeceAnggotaList] RESPONSE TYPE:", typeof response);
    console.log("[KeceAnggotaList] RESPONSE VALUE:", response);
    if (!response || !response.success) { showAnggotaEmpty(response ? response.message : "Gagal mengambil data anggota."); return; }
    renderAnggotaList(response.data || []);
  } catch (error) {
    console.error("[KeceAnggotaList] Backend failure:", error);
    showAnggotaEmpty("Gagal mengambil data anggota.");
  }
}
// INIT — mendukung HTML partial
if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", loadAnggotaList); } else { loadAnggotaList(); }
// ============================================================
// RENDER LIST ANGGOTA
// ============================================================
function renderAnggotaList(data) {
  var container = document.getElementById("anggotaList");
  var empty = document.getElementById("anggotaEmpty");
  if (!container) return; container.innerHTML = "";
  if (!data || data.length === 0) { if (empty) empty.style.display = "block"; return; }
  if (empty) empty.style.display = "none";
  data.forEach(function(anggota) {
    var row = document.createElement("div");
    row.className = "anggota-row";
    row.dataset.idAnggota = anggota.id_anggota || "";
    var id = document.createElement("div");
    id.className = "anggota-id"; id.textContent = anggota.id_anggota || "-";
    var fields = document.createElement("div");
    fields.className = "anggota-fields";
    fields.appendChild(createField("Nama", "text", "field-nama", anggota.nama));
    fields.appendChild(createField("No. HP", "text", "field-nohp", anggota.nohp));
    fields.appendChild(createField("Tanggal Lahir", "date", "field-tgl-lahir", anggota.tgl_lahir));
    fields.appendChild(createField("Gender", "text", "field-gender", anggota.gender));
    fields.appendChild(createField("Pendidikan", "text", "field-pendidikan", anggota.pendidikan));
    fields.appendChild(createField("Peran", "text", "field-peran-sbg", anggota.peran_sbg));
    fields.appendChild(createField("Status Anggota", "text", "field-status-anggota", anggota.status_anggota));
    var actions = document.createElement("div"); actions.className = "anggota-actions";
    var btnEdit = document.createElement("button");
    btnEdit.type = "button";
    btnEdit.className = "btn-edit-anggota";
    btnEdit.textContent = "Edit";
    btnEdit.onclick = function() { editAnggota(row, btnEdit); };
    actions.appendChild(btnEdit);
    row.appendChild(id);
    row.appendChild(fields);
    row.appendChild(actions);
    container.appendChild(row);
  });
}
function createField(labelText, type, className, value) {
  var wrap = document.createElement("div"); wrap.className = "anggota-field";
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
function editAnggota(row, btnEdit) {
  var inputs = row.querySelectorAll("input");
  inputs.forEach(function(input) { input.disabled = false; });
  if (btnEdit) {
    btnEdit.textContent = "Simpan";
    btnEdit.className = "btn-simpan-anggota";
    btnEdit.onclick = function() { simpanAnggota(row, btnEdit); };
  }
  console.log("[KeceAnggotaList] Edit anggota:", row.dataset.idAnggota);
}
async function simpanAnggota(row, btnSimpan) {
  var idAnggota = row.dataset.idAnggota;
  var data = {
    id_anggota: idAnggota,
    nama: row.querySelector(".field-nama").value.trim(),
    nohp: row.querySelector(".field-nohp").value.trim(),
    tgl_lahir: row.querySelector(".field-tgl-lahir").value,
    gender: row.querySelector(".field-gender").value.trim(),
    pendidikan: row.querySelector(".field-pendidikan").value.trim(),
    peran_sbg: row.querySelector(".field-peran-sbg").value.trim(),
    status_anggota: row.querySelector(".field-status-anggota").value.trim()
  };
  if (!data.nama) { alert("Nama anggota wajib diisi."); return; }
  console.log("[KeceAnggotaList] Simpan anggota:", data);
  if (btnSimpan) { btnSimpan.textContent = "...Sedang menyimpan....."; btnSimpan.disabled = true; }
  try {
    var response = await requestKeceAnggotaList({action:"updateAnggotaByIdAnggota",data:data});
    console.log("[KeceAnggotaList] Simpan response:", response);
    if (!response || !response.success) {
      if (btnSimpan) { btnSimpan.remove(); }
      alert(response && response.message ? response.message : "Gagal menyimpan data anggota.");
      return;
    }
    row.querySelectorAll("input").forEach(function(input) { input.disabled = true; });
    if (btnSimpan) { btnSimpan.remove(); }
    alert("Proses Simpan berhasil");
  } catch (error) {
    console.error("[KeceAnggotaList] Gagal simpan anggota:", error);
    if (btnSimpan) { btnSimpan.remove(); }
    alert("Gagal menyimpan data anggota.");
  }
}
// ============================================================
// EMPTY STATE
// ============================================================
function showAnggotaEmpty(message) {
  var container = document.getElementById("anggotaList");
  var empty = document.getElementById("anggotaEmpty");
  if (container) container.innerHTML = "";
  if (empty) { empty.style.display = "block"; empty.textContent = message; }
}
// ============================================================
// KEMBALI KE DASHBOARD
// ============================================================
function kembaliKeDashboard() {
  var idKel = getIdKelAnggotaList();
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = "/pages/KeceDashboardUser.html?id=" + encodeURIComponent(idKel);
}
