/*
FILE        : KeceLoginUserJs.js
REVISI      : REV-3.0
TANGGAL REV : 19-12-2026
JAM REV     : 20:00 WIB
DESKRIPSI   : Konversi ke Cloudflare Workers: login memakai kecePanggil (api.js) ke /api/login; simpan id_kel ke sessionStorage; redirect ke /pages/KeceDashboardUser.html.
BACKEND     : loginKeceKel() di Apps Script melalui Worker (proxy).
*/
document.addEventListener("DOMContentLoaded", function () {
  "use strict";
  const DASHBOARD_URL = "/pages/KeceDashboardUser.html";
  const form = document.getElementById("loginForm");
  const namaKel = document.getElementById("nama_kel");
  const kelurahan = document.getElementById("kelurahan");
  const nohpKel = document.getElementById("nohp_kel");
  const password = document.getElementById("password");
  const btnLogin = document.getElementById("btnLogin");
  const btnTogglePassword = document.getElementById("btnTogglePassword");
  const loginMessage = document.getElementById("loginMessage");
  if (!form || !btnLogin || !loginMessage) { console.error("[KeceLoginUserJs] Elemen form login tidak lengkap."); return; }
  function showMessage(message, type) { loginMessage.textContent = message; loginMessage.className = "alert alert-" + (type || "danger"); }
  function setLoading(loading) { btnLogin.disabled = loading; namaKel.readOnly = loading; kelurahan.readOnly = loading; nohpKel.readOnly = loading; password.readOnly = loading; btnLogin.textContent = loading ? "...Sedang memproses..." : "Masuk"; }
  if (btnTogglePassword) {
    btnTogglePassword.addEventListener("click", function () {
      const show = password.type === "password";
      password.type = show ? "text" : "password";
      btnTogglePassword.textContent = show ? "Sembunyi" : "Tampil";
      btnTogglePassword.setAttribute("aria-label", show ? "Sembunyikan password" : "Tampilkan password");
      btnTogglePassword.setAttribute("aria-pressed", String(show));
    });
  }
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const formData = { nama_kel: namaKel.value.trim(), kelurahan: kelurahan.value.trim(), nohp_kel: nohpKel.value.trim(), password: password.value };
    if (!formData.nama_kel || !formData.kelurahan || !formData.nohp_kel || !formData.password) { showMessage("Semua data login wajib diisi.", "warning"); return; }
    setLoading(true); loginMessage.textContent = "";
    try {
      const res = await kecePanggil("login", formData);
      setLoading(false);
      if (res && res.success) {
        sessionStorage.setItem("kece_id_kel", String(res.id_kel)); sessionStorage.setItem("kece_nama_kel", String(res.nama_kel || ""));
        showMessage("Login berhasil. ...Sedang membuka dashboard...", "success");
        window.location.href = DASHBOARD_URL + "?id=" + encodeURIComponent(res.id_kel);
      } else {
        showMessage(res && res.message ? res.message : "Login gagal. Silakan coba kembali.", "danger");
        password.value = ""; password.focus();
      }
    } catch (error) {
      setLoading(false);
      console.error("[KeceLogin] Server Error:", error.message);
      showMessage("Terjadi kesalahan sistem. Silakan coba kembali.", "danger");
    }
  });
});
