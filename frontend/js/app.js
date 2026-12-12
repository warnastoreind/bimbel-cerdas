/* app.js — router hash, login (Google + darurat), navigasi per peran, verifikasi kwitansi publik, dan pendaftaran SW. */
(function () {
  var U = UI, E = U.esc;
  var STAF = ['operator', 'admin', 'tutor'];
  var ctx = null;                 // { me, menu, institusi, bersihkan: [] }
  var sedangRender = 0;

  var $ = function (id) { return document.getElementById(id); };
  function tampil(bagian) {
    ['app', 'login', 'memuat'].forEach(function (k) { $(k).hidden = k !== bagian; });
    $('nav-bawah').hidden = bagian !== 'app';
  }

  /* ---------- Login ---------- */
  function tampilLogin() {
    tampil('login');
    $('galat-login').textContent = '';
    // Client ID Google diambil dari backend (auth.config), bukan dari config.js.
    API.baca('auth.config', {}).then(function (cfg) {
      if (cfg.institusi) $('judul-login').textContent = cfg.institusi;
      siapkanGis(cfg.googleClientId);
    }, function (e) {
      $('galat-login').textContent = e.message || 'Tidak dapat terhubung ke server. Periksa API_URL di js/config.js.';
    });
  }

  function siapkanGis(clientId) {
    if (!clientId) { $('galat-login').textContent = 'Login Google belum diatur. Gunakan akses darurat Operator.'; return; }
    var mulaiMs = Date.now();
    var tunggu = setInterval(function () {
      if (!window.google || !google.accounts || !google.accounts.id) {
        if (Date.now() - mulaiMs > 15000) {
          clearInterval(tunggu);
          $('galat-login').textContent = 'Tombol Google tidak dapat dimuat. Periksa koneksi, atau gunakan akses darurat.';
        }
        return;
      }
      clearInterval(tunggu);
      google.accounts.id.initialize({ client_id: clientId, callback: masukGoogle, auto_select: false, ux_mode: 'popup' });
      $('gsi').innerHTML = '';
      google.accounts.id.renderButton($('gsi'), { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: 280, locale: 'id' });
    }, 200);
  }

  // Respons login sudah membawa data boot: simpan token, isi cache boot, lalu buka aplikasi tanpa panggilan tambahan.
  function selesaiMasuk(r) {
    API.simpanToken(r.token);
    if (r.boot) API.prime('auth.boot', {}, r.boot);
    mulai(r.boot);
  }

  async function masukGoogle(resp) {
    $('galat-login').textContent = '';
    try {
      var r = await API.panggil('auth.login', { id_token: resp.credential });
      selesaiMasuk(r);
    } catch (e) { $('galat-login').textContent = e.message || 'Gagal masuk.'; }
  }

  $('form-darurat').onsubmit = async function (e) {
    e.preventDefault();
    $('galat-login').textContent = '';
    try {
      var r = await API.panggil('auth.login', { username: $('d-user').value.trim() || 'darurat', password: $('d-pass').value });
      $('d-pass').value = '';
      selesaiMasuk(r);
    } catch (err) { $('galat-login').textContent = err.message || 'Gagal masuk.'; }
  };

  $('btn-keluar').onclick = keluar;
  window.addEventListener('bc:logout', function () { ctx = null; API.bersihkanCache(); tampilLogin(); });
  function keluar() { API.simpanToken(''); API.bersihkanCache(); ctx = null; tampilLogin(); }

  /* ---------- Boot & navigasi ---------- */
  async function mulai(bootAwal) {
    tampil('memuat');
    try {
      var boot = bootAwal || await API.baca('auth.boot', {});
      ctx = { me: boot.me, menu: boot.menu, institusi: boot.institusi, bersihkan: [] };
      $('nama-institusi').textContent = boot.institusi || 'Bimbel Cerdas';
      $('nama-me').textContent = boot.me.nama;
      $('role-me').textContent = '@' + boot.me.role;
      $('avatar-me').textContent = U.inisial(boot.me.nama);
      pasangNav();
      tampil('app');
      route();
    } catch (e) {
      if (e.code === 'AUTH_REQUIRED') return tampilLogin();
      $('memuat').innerHTML = '<div class="kartu" style="max-width:420px">Gagal memuat: ' + E(e.message || 'kesalahan tidak diketahui') + ' <button class="btn kecil" id="ulang">Coba lagi</button></div>';
      $('ulang').onclick = function () { mulai(); };
    }
  }

  function pasangNav() {
    var item = ctx.menu.map(function (m) {
      return { id: m.id, label: m.label, ikon: U.IKON_MENU[m.id] || 'home' };
    });
    $('nav-side').innerHTML = item.map(function (m) {
      return '<a class="nav-btn" href="#' + m.id + '" title="' + E(m.label) + '" aria-label="' + E(m.label) + '" data-nav="' + m.id + '">' + U.ikon(m.ikon) + '</a>';
    }).join('');
    $('nav-bawah').innerHTML = item.slice(0, 5).map(function (m) {
      return '<a class="nav-btn" href="#' + m.id + '" aria-label="' + E(m.label) + '" data-nav="' + m.id + '">' + U.ikon(m.ikon) + '<span>' + E(m.label) + '</span></a>';
    }).join('');
    $('btn-keluar').innerHTML = U.ikon('logout');
  }

  function tandaAktif(nama) {
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      if (a.dataset.nav === nama) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  /** Router: #nama/param1/param2/param3 */
  async function route() {
    var h = location.hash.replace(/^#/, '');
    if (h.indexOf('kwitansi=') === 0) return verifikasiKwitansi(decodeURIComponent(h.slice(9)));
    // Tanpa sesi di memori: buka aplikasi bila token masih ada, atau tampilkan halaman masuk.
    if (!ctx) return API.punyaToken() ? mulai() : tampilLogin();
    tampil('app');
    var p = h.split('/').map(decodeURIComponent);
    var nama = p[0] || 'beranda';
    var menuIds = ctx.menu.map(function (m) { return m.id; });
    if (menuIds.indexOf(nama) < 0) { location.hash = '#beranda'; return; }
    tandaAktif(nama);
    var run = ++sedangRender;
    ctx.bersihkan.splice(0).forEach(function (f) { try { f(); } catch (e) {} });
    var el = $('view');
    el.innerHTML = '<div class="judul-baris"><div class="skeleton" style="height:40px;width:260px"></div></div>' + U.skeleton(3);
    window.scrollTo(0, 0);
    try {
      var staf = STAF.indexOf(ctx.me.role) >= 0 || ctx.me.role === 'operator';
      var fn;
      if (nama === 'beranda') fn = VIEWS_SISWA.beranda;
      else if (nama === 'kursus') fn = p[2] === 'ep' ? VIEWS_SISWA.episode : (p[2] === 'kelola' ? VIEWS_KONTEN.kelola : VIEWS_SISWA.kursus);
      else if (nama === 'latihan') fn = VIEWS_SISWA.latihan;
      else if (nama === 'jadwal') fn = VIEWS_SISWA.jadwal;
      else if (nama === 'progres') fn = VIEWS_SISWA.progres;
      else if (nama === 'tagihan') fn = staf ? VIEWS_STAF.tagihan : VIEWS_SISWA.tagihan;
      else if (nama === 'admin') fn = VIEWS_STAF.admin;
      else if (nama === 'kontak') fn = VIEWS_STAF.kontak;
      else if (nama === 'pengaturan') fn = VIEWS_STAF.pengaturan;
      var param = nama === 'kursus' ? (p[2] === 'ep' ? p[3] : p[1]) : p[1];
      if (nama === 'progres' && staf) param = p[1];
      if (nama === 'tagihan' && staf) param = p[1];
      if (nama === 'jadwal') { ctx.modalJadwal = function () { window.STAF_JADWAL_MODAL(ctx); }; }
      if (nama === 'kursus' && p[2] === 'ep') param = p[3];
      if (nama === 'kursus' && p[2] !== 'ep') param = p[1];
      if (!fn) throw { message: 'Halaman tidak tersedia.' };
      if (nama === 'kursus' && p[2] === 'kelola') await fn(ctx, el, p[1], p[3]);
      else if (nama === 'kursus' && p[2] === 'ep') await fn(ctx, el, p[3]);
      else await fn(ctx, el, param);
      if (run !== sedangRender) return;
      terapkanCari();
    } catch (e) {
      if (run !== sedangRender) return;
      if (e.code === 'AUTH_REQUIRED') return tampilLogin();
      el.innerHTML = '<div class="kartu kosong"><p>' + E(e.message || 'Terjadi kesalahan.') + '</p><button class="btn kecil" id="ulang2">Coba lagi</button></div>';
      $('ulang2').onclick = function () { API.bersihkanCache(); route(); };
    }
  }

  window.addEventListener('hashchange', route);
  window.addEventListener('bc:refresh', function () { route(); });

  /* ---------- Pencarian lokal (tanpa RTT tambahan) ---------- */
  function terapkanCari() {
    var q = $('cari').value.trim().toLowerCase();
    $('view').querySelectorAll('.kartu, .panel-tabel tbody tr, .ep').forEach(function (n) {
      if (!q) { n.style.display = ''; return; }
      n.style.display = n.textContent.toLowerCase().indexOf(q) >= 0 ? '' : 'none';
    });
  }
  $('cari').addEventListener('input', terapkanCari);
  $('btn-cari').onclick = terapkanCari;
  $('btn-notif').onclick = function () { U.toast('Tidak ada notifikasi baru.'); };

  /* ---------- Verifikasi kwitansi publik (dari QR) ---------- */
  async function verifikasiKwitansi(kode) {
    tampil('memuat');
    var hasil;
    try { hasil = await API.baca('kwitansi.verify', { kode: kode }, {}); }
    catch (e) { hasil = { valid: false }; }
    $('memuat').innerHTML = '<div class="kartu" style="max-width:460px;width:100%;text-align:center">' +
      (hasil.valid
        ? '<div class="logo-besar" style="background:#B8E6C1;color:#1A1A1A">✓</div><h1 style="font-size:24px;margin:0">Kwitansi asli</h1>' +
          '<p class="muted">Diterbitkan oleh ' + E('Bimbel Cerdas') + '</p>' +
          '<div class="kartu" style="text-align:left;margin-top:12px"><div>No. <b>' + E(hasil.no_kwitansi) + '</b></div><div>Peserta: <b>' + E(hasil.peserta) + '</b></div>' +
          '<div>Periode: <b>' + E(hasil.periode) + '</b></div><div>Jumlah: <b>' + U.rp(hasil.jumlah) + '</b></div><div>Tanggal: <b>' + U.tgl(hasil.tanggal) + '</b></div></div>'
        : '<div class="logo-besar" style="background:#FFB4B4;color:#1A1A1A">!</div><h1 style="font-size:24px;margin:0">Kwitansi tidak valid</h1><p class="muted">Kode tidak cocok dengan catatan kami.</p>') +
      '<a class="btn primer" style="margin-top:14px" href="#beranda">Ke aplikasi</a></div>';
    $('memuat').style.display = 'grid';
  }

  /* ---------- Start ---------- */
  if (location.hash.indexOf('#kwitansi=') === 0) { verifikasiKwitansi(decodeURIComponent(location.hash.slice(10))); }
  else if (API.punyaToken()) { mulai(); }
  else { tampilLogin(); }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
