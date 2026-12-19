// Helper pemanggil API Kece (pengganti google.script.run).
// Pemakaian:  const data = await kecePanggil("ping", {});

const KECE_SESSION_KEY = "kece_session";

function keceSimpanSesi(token) {
  sessionStorage.setItem(KECE_SESSION_KEY, token || "");
}

function keceAmbilSesi() {
  return sessionStorage.getItem(KECE_SESSION_KEY) || "";
}

function keceHapusSesi() {
  sessionStorage.removeItem(KECE_SESSION_KEY);
}

async function kecePanggil(aksi, payload) {
  let res;
  try {
    res = await fetch("/api/" + encodeURIComponent(aksi), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        session: keceAmbilSesi(),
        payload: payload === undefined ? {} : payload,
      }),
    });
  } catch (e) {
    throw new Error("Tidak dapat terhubung ke server");
  }

  let hasil;
  try {
    hasil = await res.json();
  } catch (e) {
    throw new Error("Balasan server tidak dapat dibaca");
  }

  if (!hasil || hasil.ok !== true) {
    const pesan = (hasil && hasil.error) || "Terjadi kesalahan";
    const err = new Error(pesan);
    err.code = hasil && hasil.code;
    throw err;
  }
  return hasil.data;
}
