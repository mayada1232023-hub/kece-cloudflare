/*
FILE        : KeceAnggotaJs.js
REVISI      : REV Cloudflare 1.2
TANGGAL REV : 01-01-2027
JAM REV     : 11:29 WIB
DESKRIPSI   : Samakan flow dengan GAS Rev1.6: hasKeluargaRow, need_keluarga, isLainnya target_lain, handleKembali ke dashboard
STATUS      : Menunggu deploy dan pengujian aktual.
*/
async function requestKeceAnggota(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
let currentStatusKel = "";
let existingMembers = [];
let isDuplicateCheckPending = false;
let dropdownsLoadedCount = 0;
let isKeluargaLoaded = false;
let hasKeluargaRow = false;
const TOTAL_DROPDOWNS = 4;
function sanitizePhoneInput(el) {
    if (!el) return;
    el.value = el.value.replace(/\D/g, "");
    if (el.value.startsWith("0")) { el.value = el.value.substring(1); }
}
function normalizeLabel(value) { return String(value || "").trim().toLowerCase().replace(/\s+/g, "_"); }
function isLainnya(value) {
    const normalized = normalizeLabel(value);
    return normalized === "lainnya" || normalized === "lainnya_" || normalized === "target_lain";
}
function getSelectedLabel(selectEl) {
    if (!selectEl || !selectEl.selectedOptions || !selectEl.selectedOptions[0]) return "";
    return String(selectEl.selectedOptions[0].textContent || "").trim();
}
async function loadDropdown(kategori, targetSelectId) {
    const select = document.getElementById(targetSelectId);
    if (!select) return;
    try {
        const data = await requestKeceAnggota({action:"getDropdown",kategori:kategori});
        select.innerHTML = '<option value="">-- Pilih --</option>';
        if (data && data.length > 0) {
            data.forEach(function (item) {
                const kode = String(item && typeof item === "object" ? item.kode || "" : item || "").trim(); const label = String(item && typeof item === "object" ? item.label || item.kode || "" : item || "").trim(); if (!kode) return;
                const opt = document.createElement("option");
                opt.value = kode; opt.dataset.label = label; opt.textContent = label; select.appendChild(opt);
            });
        } else { select.innerHTML = '<option value="">-- Data Tidak Tersedia --</option>'; }
        dropdownsLoadedCount++; checkReadyAndApplyFlow();
    } catch (err) {
        console.error("Error loading " + kategori + ":", err);
        select.innerHTML = '<option value="">-- Error: ' + err.message + ' --</option>';
        dropdownsLoadedCount++;
        checkReadyAndApplyFlow();
    }
}
function checkReadyAndApplyFlow() {
    if (dropdownsLoadedCount >= TOTAL_DROPDOWNS && isKeluargaLoaded) { applyStatusKelFlow(); }
}
document.addEventListener("DOMContentLoaded", async function() {
    loadDropdown("PERAN_ANGGOTA", "peran_sbg");
    loadDropdown("JENIS_KELAMIN", "jenis_kelamin");
    loadDropdown("STATUS_ANGGOTA", "status_pernikahan");
    loadDropdown("PENDIDIKAN", "pendidikan");
    const idKelParam = String(new URLSearchParams(window.location.search).get("id") || "").trim();
    const elIdKelInput = document.getElementById("id_kel");
    if (elIdKelInput) { elIdKelInput.value = idKelParam; }
    if (!idKelParam) {
        alert("ID Keluarga tidak ditemukan di URL.\n" + "Gunakan parameter ?id=ID_KELUARGA");
        const btnSub = document.getElementById("btnSubmit");
        if (btnSub) { btnSub.disabled = true; } return;
    }
    let res;
    try {
        res = await requestKeceAnggota({action:"checkKeluargaExist",idKel:idKelParam});
    } catch (err) { onFailure(err); return; }
    onKeluargaLoaded(res);
});
function onKeluargaLoaded(res) {
    if (res && res.success && res.data) {
        currentStatusKel = res.data.status_kel || "";
        existingMembers = res.data.existing_members || [];
        hasKeluargaRow = res.data.has_keluarga === true;
        isKeluargaLoaded = true;
        checkReadyAndApplyFlow();
    } else {
        alert((res && res.error) ? res.error : "Gagal memuat data keluarga.");
        const btnSub = document.getElementById("btnSubmit");
        if (btnSub) btnSub.disabled = true;
    }
}
function applyStatusKelFlow() {
    const selectPeran = document.getElementById("peran_sbg");
    const selectGender = document.getElementById("jenis_kelamin");
    const selectStatus = document.getElementById("status_pernikahan");
    if (!selectPeran) return;
    if (currentStatusKel === "Pasutri") {
        const opsiPasutri = [{ value: "Suami", label: "Suami" }, { value: "Istri", label: "Istri" }];
        selectPeran.innerHTML = '<option value="">-- Pilih Peran --</option>';
        opsiPasutri.forEach(function (item) {
            const option = document.createElement("option");
            option.value = item.value; option.textContent = item.label;
            if (existingMembers.includes(item.value)) { option.disabled = true; option.textContent = item.label + " (Sudah Ada)"; }
            selectPeran.appendChild(option);
        });
        if (existingMembers.includes("Suami") && existingMembers.includes("Istri")) { alert("Informasi: Pasangan Suami & Istri pada keluarga Pasutri sudah lengkap."); }
    } else if (currentStatusKel === "Duda Punya Anak") {
        selectOptionByValue(selectPeran, "Ayah/Papa/Abi");
        selectOptionByValue(selectGender, "Laki-laki");
        togglePeranCustom();
    } else if (currentStatusKel === "Janda Punya Anak") {
        selectOptionByValue(selectPeran, "Ibu/Mama/Umi");
        selectOptionByValue(selectGender, "Perempuan");
        togglePeranCustom();
    } else if (currentStatusKel === "Sendiri") {
        selectOptionByValue(selectPeran, "Lajang");
        selectOptionByValue(selectStatus, "Belum Menikah");
        togglePeranCustom();
        toggleStatusCustom();
    }
}
function selectOptionByValue(selectEl, targetVal) {
    if (!selectEl) return;
    Array.from(selectEl.options).forEach(function(option, index) {
        if (option.value === targetVal || option.textContent === targetVal) { selectEl.selectedIndex = index; }
    });
}
function handlePeranChange() {
    const selectPeran = document.getElementById("peran_sbg");
    const val = selectPeran ? selectPeran.value : "";
    const label = getSelectedLabel(selectPeran);
    const selectGender = document.getElementById("jenis_kelamin");
    const selectStatus = document.getElementById("status_pernikahan");
    togglePeranCustom();
    if (label === "Suami") {
        selectOptionByValue(selectGender, "Laki-laki");
        selectOptionByValue(selectStatus, "Menikah");
        toggleStatusCustom();
    } else if (label === "Istri") {
        selectOptionByValue(selectGender, "Perempuan");
        selectOptionByValue(selectStatus, "Menikah");
        toggleStatusCustom();
    }
}
function handleStatusChange() { toggleStatusCustom(); }
function handlePendidikanChange() { togglePendidikanCustom(); }
function togglePeranCustom() {
    const elPeran = document.getElementById("peran_sbg");
    const val = elPeran ? elPeran.value : "";
    const groupCustom = document.getElementById("group_peran_custom");
    const inputCustom = document.getElementById("peran_custom");
    if (!groupCustom || !inputCustom) return;
    if (isLainnya(val)) { groupCustom.classList.remove("hidden"); inputCustom.required = true; }
    else { groupCustom.classList.add("hidden"); inputCustom.required = false; inputCustom.value = ""; }
}
function toggleStatusCustom() {
    const elStatus = document.getElementById("status_pernikahan");
    const val = elStatus ? elStatus.value : "";
    const groupCustom = document.getElementById("group_status_custom");
    const inputCustom = document.getElementById("status_custom");
    if (!groupCustom || !inputCustom) return;
    if (isLainnya(val)) { groupCustom.classList.remove("hidden"); inputCustom.required = true; }
    else { groupCustom.classList.add("hidden"); inputCustom.required = false; inputCustom.value = ""; }
}
function togglePendidikanCustom() {
    const elPendidikan = document.getElementById("pendidikan");
    const val = elPendidikan ? elPendidikan.value : "";
    const groupCustom = document.getElementById("group_pendidikan_custom");
    const inputCustom = document.getElementById("pendidikan_custom");
    if (!groupCustom || !inputCustom) return;
    if (isLainnya(val)) { groupCustom.classList.remove("hidden"); inputCustom.required = true; }
    else { groupCustom.classList.add("hidden"); inputCustom.required = false; inputCustom.value = ""; }
}
async function handleFormSubmit(e) {
    e.preventDefault();
    const elIdKel = document.getElementById("id_kel");
    const elNama = document.getElementById("nama_anggota");
    const elPeran = document.getElementById("peran_sbg");
    const elPeranCustom = document.getElementById("peran_custom");
    const elGender = document.getElementById("jenis_kelamin");
    const elStatus = document.getElementById("status_pernikahan");
    const elStatusCustom = document.getElementById("status_custom");
    const elPendidikan = document.getElementById("pendidikan");
    const elPendidikanCustom = document.getElementById("pendidikan_custom");
    const elTglLahir = document.getElementById("tanggal_lahir");
    const nohpInput = document.getElementById("nohp_input");
    let nohp = nohpInput ? nohpInput.value.trim() : ""; nohp = nohp.replace(/\D/g, "");
    if (nohp.startsWith("0")) { nohp = nohp.substring(1); }
    const nohpAnggota = nohp ? "+62" + nohp : "";
    const idKel = elIdKel ? elIdKel.value.trim() : "";
    const namaAnggota = elNama ? elNama.value.trim() : "";
    const peranSbg = elPeran ? elPeran.value : "";
    const peranCustom = elPeranCustom ? elPeranCustom.value.trim() : "";
    const gender = elGender ? elGender.value : "";
    const statusAnggota = elStatus ? elStatus.value : "";
    const statusCustom = elStatusCustom ? elStatusCustom.value.trim() : "";
    const pendidikanVal = elPendidikan ? elPendidikan.value : "";
    const pendidikanCustom = elPendidikanCustom ? elPendidikanCustom.value.trim() : "";
    const tglLahir = elTglLahir ? elTglLahir.value : "";
    if (!idKel) { alert("ID Keluarga tidak valid."); return; }
    if (!namaAnggota) { alert("Nama Anggota wajib diisi."); return; }
    if (!nohp) { alert("No. WhatsApp wajib diisi."); return; }
    if (!peranSbg) { alert("Peran Dalam Keluarga wajib dipilih."); return; }
    if (isLainnya(peranSbg) && !peranCustom) { alert("Sebutkan peran lainnya wajib diisi."); return; }
    if (!gender) { alert("Jenis Kelamin wajib dipilih."); return; }
    if (!statusAnggota) { alert("Status Anggota wajib dipilih."); return; }
    if (isLainnya(statusAnggota) && !statusCustom) { alert("Sebutkan status anggota lainnya wajib diisi."); return; }
    if (isLainnya(pendidikanVal) && !pendidikanCustom) { alert("Sebutkan pendidikan lainnya wajib diisi."); return; }
    if (currentStatusKel === "Pasutri") {
        const selectedPeranLabel = getSelectedLabel(elPeran);
        if (selectedPeranLabel === "Suami" && existingMembers.includes("Suami")) { alert("Peran Suami sudah terdaftar di keluarga ini."); return; }
        if (selectedPeranLabel === "Istri" && existingMembers.includes("Istri")) { alert("Peran Istri sudah terdaftar di keluarga ini."); return; }
    }
    const btnSubmit = document.getElementById("btnSubmit");
    if (btnSubmit) { btnSubmit.disabled = true; btnSubmit.innerText = "...Sedang proses menyimpan..."; }
    const finalPeran = isLainnya(peranSbg) ? peranCustom : getSelectedLabel(elPeran);
    const finalStatus = isLainnya(statusAnggota) ? statusCustom : getSelectedLabel(elStatus);
    const finalPendidikan = isLainnya(pendidikanVal) ? pendidikanCustom : getSelectedLabel(elPendidikan);
    const finalGender = getSelectedLabel(elGender);
    const formData = {
        id_kel: idKel,
        nama_anggota: namaAnggota,
        nohp_anggota: nohpAnggota,
        peran_sbg: finalPeran,
        peran_custom: peranCustom,
        jenis_kelamin: finalGender,
        status_pernikahan: finalStatus,
        status_custom: statusCustom,
        pendidikan: finalPendidikan,
        pendidikan_custom: pendidikanCustom,
        tanggal_lahir: tglLahir,
        need_keluarga: !hasKeluargaRow
    };
    if (isDuplicateCheckPending) return;
    isDuplicateCheckPending = true;
    let res;
    try {
        res = await requestKeceAnggota({action:"isKeceAnggotaDuplicate",formData:formData});
    } catch (err) { onFailure(err); return; }
    isDuplicateCheckPending = false;
    if (!res || res.success !== true) { onFailure({ message: (res && res.message) || "Pemeriksaan duplikasi gagal." }); return; }
    if (res.duplicate === true) {
        if (btnSubmit) { btnSubmit.disabled = false; btnSubmit.innerText = "Simpan"; }
        alert("Data anggota terindikasi duplikat.\n" + "Ada" + res.matchedCount + " dari 6 yang sama.\n" + "Data tidak disimpan.");
        return;
    }
    let saved;
    try {
        saved = await requestKeceAnggota({action:"addAnggotaKeluarga",formData:formData});
    } catch (err) { onFailure(err); return; }
    onSuccess(saved);
}
async function onSuccess(res) {
    isDuplicateCheckPending = false;
    const btnSubmit = document.getElementById("btnSubmit");
    if (btnSubmit) { btnSubmit.disabled = false; btnSubmit.innerText = "Simpan"; }
    if (res && res.success) {
        alert((res.message || "Anggota keluarga berhasil ditambahkan!") + "\nID Anggota: " + (res.id_anggota || "-"));
        const form = document.getElementById("form_anggota");
        if (form) form.reset();
        togglePeranCustom();
        toggleStatusCustom();
        togglePendidikanCustom();
        const elId = document.getElementById("id_kel");
        if (elId && elId.value) {
            isKeluargaLoaded = false;
            try {
                onKeluargaLoaded(await requestKeceAnggota({action:"checkKeluargaExist",idKel:elId.value}));
            } catch (err) { console.error("[onSuccess] Gagal memuat ulang data keluarga:", err); }
        }
    } else {
        alert("Gagal menyimpan data:\n" + ((res && (res.message || res.error)) ? (res.message || res.error) : "Tidak ada respons dari server."));
    }
}
function onFailure(err) {
    isDuplicateCheckPending = false;
    const btnSubmit = document.getElementById("btnSubmit");
    if (btnSubmit) { btnSubmit.disabled = false; btnSubmit.innerText = "Simpan"; }
    console.error("[handleFormSubmit] Server Error:", err);
    alert("Terjadi kesalahan sistem:\n" + (err && err.message ? err.message : err));
}
function handleKembali() {
    const elIdKel = document.getElementById("id_kel");
    const idKel = elIdKel ? elIdKel.value.trim() : "";
    if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
    window.location.href = "/pages/KeceDashboardUser.html?id=" + encodeURIComponent(idKel);
}
