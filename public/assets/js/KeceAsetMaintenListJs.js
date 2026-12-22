/*
FILE        : KeceAsetMaintenListJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 22-12-2026
JAM REV     : 17:00 WIB
DESKRIPSI   : Konversi dari KeceAsetMaintenListJs.html (Rev1.0, 01-12-2026, PASS): hapus tag script dan google.script; id_kel dari URL/sessionStorage; google.script.run diganti kecePanggil (api.js); perbaikan nilai angka format id-ID saat Edit (titik ribuan); kembali ke /pages/KeceDashboardUser.html.
BACKEND     : getMaintenListByKel(idKel) dan updateMaintenByIdMainten(payload) melalui Worker (proxy).
*/
var maintenListIdKel = "";
var maintenListData = [];
// ============================================================
// LOAD DATA
// ============================================================
async function loadMaintenList() {
  var idKel = String(new URLSearchParams(window.location.search).get("id") || sessionStorage.getItem("kece_id_kel") || "").trim();
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); showMaintenEmpty("ID Keluarga tidak ditemukan."); return; }
  maintenListIdKel = idKel;
  document.getElementById("maintenList").innerHTML = "";
  try {
    var response = await kecePanggil("getMaintenListByKel", { idKel: maintenListIdKel });
    if (!response || response.success === false) { showMaintenEmpty(response && response.message ? response.message : "Gagal mengambil data perawatan kendaraan."); return; }
    maintenListData = response.data || [];
    setupMaintenFilter(maintenListData);
  } catch (error) {
    console.error("[KeceAsetMaintenList] LOAD ERROR:", error);
    showMaintenEmpty("Terjadi kesalahan saat mengambil data perawatan kendaraan.");
  }
}
// ============================================================
// FILTER TANGGAL AKHIR SERVICE
// ============================================================
function setupMaintenFilter(data) {
  var select = document.getElementById("maintenFilterTglAkhir");
  var container = document.getElementById("maintenList");
  if (!select) return;
  select.innerHTML = '<option value="">-- Pilih Tanggal Akhir Service --</option>';
  if (container) container.innerHTML = "";
  if (!data || data.length === 0) {
    select.disabled = true;
    showMaintenEmpty("Belum ada data perawatan kendaraan.");
    return;
  }
  select.disabled = false;
  var daftarTanggal = [];
  data.forEach(function(item) {
    var tanggal = normalisasiTanggalMainten(item.tgl_akhir_service);
    if (tanggal && daftarTanggal.indexOf(tanggal) === -1) daftarTanggal.push(tanggal);
  });
  daftarTanggal.sort(function(a,b) { return b.localeCompare(a); });
  daftarTanggal.forEach(function(tanggal) {
    var option = document.createElement("option");
    option.value = tanggal;
    option.textContent = formatTanggalMainten(tanggal);
    select.appendChild(option);
  });
  select.onchange = function() { filterMaintenList(); };
  showMaintenEmpty("Silakan pilih tanggal akhir service untuk menampilkan data.");
}
// ============================================================
// FILTER DAN TAMPILKAN DATA
// ============================================================
function filterMaintenList() {
  var select = document.getElementById("maintenFilterTglAkhir");
  if (!select) return;
  var tanggalDipilih = select.value;
  if (!tanggalDipilih) { showMaintenEmpty("Silakan pilih tanggal akhir service untuk menampilkan data."); return; }
  var hasilFilter = maintenListData.filter(function(item) { return normalisasiTanggalMainten(item.tgl_akhir_service) === tanggalDipilih; });
  console.log("[KeceAsetMaintenList] Filter tgl_akhir_service:", tanggalDipilih);
  console.log("[KeceAsetMaintenList] TOTAL HASIL FILTER:", hasilFilter.length);
  renderMaintenList(hasilFilter);
}
// ============================================================
// RENDER LIST
// ============================================================
function renderMaintenList(data) {
  var container = document.getElementById("maintenList");
  if (!container) return;
  container.innerHTML = "";
  if (!data || data.length === 0) { showMaintenEmpty("Tidak ada data perawatan pada tanggal tersebut."); return; }
  document.getElementById("maintenEmpty").style.display = "none";
  data.forEach(function(item) {
    var card = document.createElement("div");
    card.className = "mainten-card";
    card.dataset.idMainten = item.id_mainten || "";
    card.dataset.idKel = item.id_kel || "";
    var header = document.createElement("div");
    header.className = "mainten-card-header";
    var title = document.createElement("h3");
    title.className = "mainten-card-title";
    title.textContent = item.nama_askend || "-";
    header.appendChild(title);
    card.appendChild(header);
    var body = document.createElement("div");
    body.className = "mainten-card-body";
    body.appendChild(createMaintenField("Tanggal Akhir Service", "tgl_akhir_service", formatTanggalMainten(item.tgl_akhir_service), false, item));
    body.appendChild(createMaintenField("KM Akhir", "km_akhir", formatAngkaMainten(item.km_akhir), false, item));
    body.appendChild(createMaintenField("Nama Parts", "nama_parts", item.nama_parts, true, item));
    body.appendChild(createMaintenField("Qty Parts", "qty_parts", item.qty_parts, true, item));
    body.appendChild(createMaintenField("Estimasi Harga Parts", "est_harga_parts", formatAngkaMainten(item.est_harga_parts), true, item));
    body.appendChild(createMaintenField("KM per Hari", "km_per_hari", formatAngkaMainten(item.km_per_hari), true, item));
    card.appendChild(body);
    var actions = document.createElement("div");
    actions.className = "mainten-card-actions";
    actions.style.cssText = "display:flex;justify-content:flex-end;gap:8px;margin-top:16px;";
    var editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "btn-maint-edit";
    editButton.textContent = "Edit";
    editButton.style.cssText = "padding:8px 18px;border:0;border-radius:7px;background:#1d5fa8;color:#fff;cursor:pointer;";
    editButton.onclick = function() { editMainten(card); };
    actions.appendChild(editButton);
    card.appendChild(actions);
    container.appendChild(card);
  });
}
// ============================================================
// FIELD DATA
// ============================================================
function createMaintenField(labelText, fieldName, value, editable, item) {
  var field = document.createElement("div");
  field.className = "mainten-field";
  field.dataset.field = fieldName;
  var label = document.createElement("label");
  label.textContent = labelText;
  field.appendChild(label);
  var valueElement = document.createElement("div");
  valueElement.className = "field-value";
  valueElement.dataset.value = fieldName;
  valueElement.textContent = value === null || value === undefined || value === "" ? "-" : value;
  field.appendChild(valueElement);
  return field;
}
// ============================================================
// EDIT DATA
// ============================================================
function editMainten(card) {
  if (!card || card.dataset.editing === "true") return;
  card.dataset.editing = "true";
  var editableFields = ["nama_parts","qty_parts","est_harga_parts","km_per_hari"];
  editableFields.forEach(function(fieldName) {
    var field = card.querySelector('[data-field="' + fieldName + '"]');
    var valueElement = field ? field.querySelector(".field-value") : null;
    if (!valueElement) return;
    var input = document.createElement("input");
    input.type = fieldName === "nama_parts" ? "text" : "number";
    input.id = "edit_" + fieldName;
    input.dataset.editField = fieldName;
    var teksNilai = valueElement.textContent;
    input.value = teksNilai === "-" ? "" : (fieldName === "nama_parts" ? teksNilai : teksNilai.replace(/\./g, "").replace(/,/g, "."));
    if (fieldName !== "nama_parts") { input.min = "0"; input.step = fieldName === "qty_parts" || fieldName === "km_per_hari" ? "1" : "any"; }
    input.style.cssText = "width:100%;box-sizing:border-box;padding:9px;border:1px solid #cbd6e2;border-radius:7px;font-size:13px;";
    valueElement.replaceWith(input);
  });
  var actions = card.querySelector(".mainten-card-actions");
  actions.innerHTML = "";
  var saveButton = document.createElement("button");
  saveButton.type = "button";
  saveButton.textContent = "Simpan";
  saveButton.style.cssText = "padding:8px 18px;border:0;border-radius:7px;background:#198754;color:#fff;cursor:pointer;";
  saveButton.onclick = function() { simpanMainten(card); };
  var cancelButton = document.createElement("button");
  cancelButton.type = "button";
  cancelButton.textContent = "Batal";
  cancelButton.style.cssText = "padding:8px 18px;border:0;border-radius:7px;background:#ffc107;color:#243447;cursor:pointer;";
  cancelButton.onclick = function() { filterMaintenList(); };
  actions.appendChild(saveButton);
  actions.appendChild(cancelButton);
}
// ============================================================
// SIMPAN DATA
// ============================================================
async function simpanMainten(card) {
  if (!maintenListIdKel) { alert("ID Keluarga tidak ditemukan."); return; }
  var actions = card.querySelector(".mainten-card-actions");
  var saveButton = actions.querySelector("button");
  var payload = {
    id_mainten: card.dataset.idMainten,
    id_kel: maintenListIdKel,
    nama_parts: card.querySelector('[data-edit-field="nama_parts"]').value.trim(),
    qty_parts: card.querySelector('[data-edit-field="qty_parts"]').value,
    est_harga_parts: card.querySelector('[data-edit-field="est_harga_parts"]').value,
    km_per_hari: card.querySelector('[data-edit-field="km_per_hari"]').value
  };
  if (!payload.id_mainten) { alert("ID Maintenance tidak ditemukan."); return; }
  if (payload.qty_parts !== "" && Number(payload.qty_parts) < 0) { alert("Qty Parts tidak boleh negatif."); return; }
  if (payload.est_harga_parts !== "" && Number(payload.est_harga_parts) < 0) { alert("Estimasi Harga Parts tidak boleh negatif."); return; }
  if (payload.km_per_hari !== "" && Number(payload.km_per_hari) < 0) { alert("KM per Hari tidak boleh negatif."); return; }
  console.log("[KeceAsetMaintenList] PAYLOAD UPDATE:",payload);
  saveButton.disabled = true;
  saveButton.textContent = "...Sedang proses menyimpan...";
  try {
    var response = await kecePanggil("updateMaintenByIdMainten", { payload: payload });
    if (!response || response.success === false) {
      alert(response && response.message ? response.message : "Data perawatan gagal disimpan.");
      saveButton.disabled = false;
      saveButton.textContent = "Simpan";
      return;
    }
    alert(response.message || "Data perawatan berhasil diperbarui.");
    loadMaintenList();
  } catch (error) {
    console.error("[KeceAsetMaintenList] SAVE ERROR:",error);
    alert("Terjadi kesalahan saat menyimpan data perawatan.");
    saveButton.disabled = false;
    saveButton.textContent = "Simpan";
  }
}
// ============================================================
// EMPTY STATE
// ============================================================
function showMaintenEmpty(message) {
  var container = document.getElementById("maintenList");
  var empty = document.getElementById("maintenEmpty");
  if (container) container.innerHTML = "";
  if (empty) {
    empty.style.display = "block";
    empty.querySelector("p").textContent = message || "Belum ada data perawatan kendaraan.";
  }
}
// ============================================================
// FORMAT TANGGAL DAN ANGKA
// ============================================================
function normalisasiTanggalMainten(value) {
  if (!value) return "";
  if (value instanceof Date && !isNaN(value.getTime())) return value.getFullYear() + "-" + String(value.getMonth()+1).padStart(2,"0") + "-" + String(value.getDate()).padStart(2,"0");
  var text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.substring(0,10);
  var date = new Date(text);
  if (isNaN(date.getTime())) return text;
  return date.getFullYear() + "-" + String(date.getMonth()+1).padStart(2,"0") + "-" + String(date.getDate()).padStart(2,"0");
}
function formatTanggalMainten(value) {
  var tanggal = normalisasiTanggalMainten(value);
  if (!tanggal) return "-";
  var parts = tanggal.split("-");
  if (parts.length !== 3) return tanggal;
  return parts[2] + "-" + parts[1] + "-" + parts[0];
}
function formatAngkaMainten(value) {
  if (value === null || value === undefined || value === "") return "-";
  var angka = Number(value);
  return isNaN(angka) ? value : angka.toLocaleString("id-ID");
}
// ============================================================
// KEMBALI KE DASHBOARD
// ============================================================
function kembaliKeDashboard() {
  var idKel = String(new URLSearchParams(window.location.search).get("id") || sessionStorage.getItem("kece_id_kel") || "").trim();
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = `/pages/KeceDashboardUser.html?id=${encodeURIComponent(idKel)}`;
}
// ============================================================
// INIT
// ============================================================
if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", loadMaintenList); } else { loadMaintenList(); }
