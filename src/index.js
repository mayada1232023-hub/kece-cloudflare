// Worker "kece": jembatan tipis ke Apps Script.
// Rahasia (APPS_SCRIPT_URL, SHARED_TOKEN) dibaca dari env (Secret Cloudflare).

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: JSON_HEADERS });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Selain /api/*, serahkan ke file statis (jaga-jaga).
    if (!url.pathname.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }

    if (request.method !== "POST") {
      return jsonResponse({ ok: false, error: "Metode harus POST" }, 405);
    }

    const action = url.pathname.slice("/api/".length);
    if (!/^[A-Za-z0-9_]{1,64}$/.test(action)) {
      return jsonResponse({ ok: false, error: "Nama aksi tidak valid" }, 400);
    }

    if (!env.APPS_SCRIPT_URL || !env.SHARED_TOKEN) {
      return jsonResponse({ ok: false, error: "Konfigurasi server belum lengkap" }, 500);
    }

    let body = {};
    try {
      body = await request.json();
    } catch (e) {
      body = {};
    }

    const forward = JSON.stringify({
      action: action,
      token: env.SHARED_TOKEN,
      session: body.session || "",
      payload: body.payload === undefined ? {} : body.payload,
    });

    try {
      const res = await fetch(env.APPS_SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: forward,
        redirect: "follow",
      });
      const text = await res.text();

      if (!text.trim().startsWith("{")) {
        return jsonResponse({ ok: false, error: "Balasan server tidak valid" }, 502);
      }
      return new Response(text, { status: 200, headers: JSON_HEADERS });
    } catch (e) {
      return jsonResponse({ ok: false, error: "Server data tidak dapat dihubungi" }, 502);
    }
  },
};
