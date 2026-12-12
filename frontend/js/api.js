/* api.js — klien REST tipis: POST text/plain (tanpa preflight CORS), cache memori stale-while-revalidate,
   deduplikasi permintaan yang sama, batch baca, dan retry otomatis saat server sibuk. */
(function () {
  var CACHE_MS = 60000;         // data baca dianggap segar selama 60 dtk (tampil instan dari memori)
  var TOKEN_KEY = 'bc_token';
  var mem = new Map();          // kunci -> { t, data }
  var inflight = new Map();     // kunci -> Promise

  function token() { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } }
  function simpanToken(t) { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch (e) {} }

  var BACA = { 'auth.boot': 1, 'konten.daftar': 1, 'konten.episode': 1, 'latihan.paket': 1, 'pengumuman.list': 1,
    'jadwal.list': 1, 'soal.bank': 1, 'progres.murid': 1, 'progres.daftar': 1, 'tagihan.list': 1, 'tagihan.piutang': 1,
    'sesi.list': 1, 'admin.users.list': 1, 'admin.log.list': 1, 'admin.pengaturan.get': 1, 'paket.list': 1,
    'crm.list': 1, 'notif.antrean': 1, 'kwitansi.verify': 1 };

  function kunci(action, payload) { return action + '|' + JSON.stringify(payload || {}); }
  function kirimMentah(body) {
    return fetch(BC_CONFIG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) {
        if (!r.ok) throw { code: 'NETWORK', message: 'Jaringan bermasalah. Periksa koneksi Anda.' };
        return r.json().catch(function () { throw { code: 'SERVER', message: 'Server membalas tidak valid. Pastikan URL berakhiran /exec dan akses Web App diatur "Siapa saja".' }; });
      });
  }

  async function panggil(action, payload, opsi) {
    opsi = opsi || {};
    if (!BC_CONFIG.API_URL || /GANTI_/.test(BC_CONFIG.API_URL)) throw { code: 'CONFIG', message: 'Alamat API belum diisi. Buka frontend/js/config.js dan isi API_URL dengan URL Web App (berakhiran /exec).' };
    var body = { action: action, token: token(), payload: payload || {} };
    var tries = 0;
    for (;;) {
      var res;
      try { res = await kirimMentah(body); }
      catch (e) { if (tries++ < 1) { await tunda(400); continue; } throw e; }
      if (res.tokenBaru) simpanToken(res.tokenBaru);
      if (res.ok) return res.data;
      if (res.error && res.error.code === 'SERVER_BUSY' && tries++ < 3) { await tunda(700 * tries); continue; }
      if (res.error && res.error.code === 'AUTH_REQUIRED') { simpanToken(''); window.dispatchEvent(new Event('bc:logout')); }
      throw res.error || { code: 'SERVER', message: 'Terjadi kesalahan.' };
    }
  }
  function tunda(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /** Baca dengan cache: langsung kembalikan data segar dari memori, dan segarkan di latar jika basi. */
  function baca(action, payload, opsi) {
    var k = kunci(action, payload), hit = mem.get(k), now = Date.now();
    if (hit && now - hit.t < CACHE_MS) return Promise.resolve(hit.data);
    if (inflight.has(k)) return inflight.get(k);
    var p = panggil(action, payload, opsi).then(function (d) {
      mem.set(k, { t: Date.now(), data: d }); inflight.delete(k); return d;
    }, function (e) { inflight.delete(k); throw e; });
    inflight.set(k, p);
    if (hit) { p.catch(function () {}); return Promise.resolve(hit.data); }   // stale: tampil dulu
    return p;
  }

  /** Tulis: lalu buang cache yang terpengaruh (sederhana: seluruh cache baca). */
  async function tulis(action, payload) {
    var d = await panggil(action, payload);
    mem.clear();
    return d;
  }

  /** Batch beberapa aksi baca dalam satu RTT. */
  function batch(calls) {
    return panggil('batch', { calls: calls });
  }

  window.API = {
    baca: baca,
    tulis: tulis,
    batch: batch,
    panggil: panggil,
    prime: function (action, payload, data) { mem.set(kunci(action, payload), { t: Date.now(), data: data }); },
    bersihkanCache: function () { mem.clear(); },
    simpanToken: simpanToken,
    punyaToken: function () { return !!token(); }
  };
})();
