/* ui.js — helper tampilan bersama: escape HTML, ikon, format, toast, modal, form. */
(function () {
  var IKON = {
    home: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5a5 5 0 0 1 6 4.5"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1"/><rect x="17" y="14" width="4" height="6" rx="1"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14 3h-4l-.6 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2L10 21h4l.6-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/>',
    logout: '<path d="M15 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5M15 12H3"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'
  };
  var IKON_MENU = { beranda: 'home', kursus: 'folder', latihan: 'pencil', jadwal: 'calendar', progres: 'users',
    tagihan: 'receipt', admin: 'headset', kontak: 'mail', pengaturan: 'gear' };

  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ikon(nama) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (IKON[nama] || '') + '</svg>'; }
  function rp(n) { return 'Rp ' + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function tgl(s) {
    if (!s) return '—';
    var d = new Date(String(s).length <= 10 ? s + 'T00:00:00+07:00' : String(s).replace(' ', 'T') + '+07:00');
    if (isNaN(d)) return esc(s);
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
  }
  function inisial(nama) {
    return String(nama || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase() || '?';
  }
  var WARNA = ['kuning', 'ungu', 'biru'];
  function warna(i) { return WARNA[i % 3]; }

  function toast(pesan, galat) {
    var el = document.createElement('div');
    el.className = 'toast' + (galat ? ' galat' : '');
    el.textContent = pesan;
    var wrap = document.getElementById('toast');
    wrap.appendChild(el);
    setTimeout(function () { el.remove(); }, 3200);
  }

  /** Modal sederhana. isi = HTML string; kembalikan elemen modal untuk diisi event. */
  function modal(judul, isi) {
    var lap = document.getElementById('lapisan');
    lap.innerHTML = '<div class="lapisan" role="dialog" aria-modal="true" aria-label="' + esc(judul) + '">' +
      '<div class="modal"><div class="judul-baris" style="margin-bottom:12px"><h2 class="judul-panel" style="margin:0">' + esc(judul) + '</h2>' +
      '<button class="btn kecil" data-tutup aria-label="Tutup">Tutup</button></div>' + isi + '</div></div>';
    var root = lap.firstElementChild;
    root.addEventListener('click', function (e) { if (e.target === root || e.target.hasAttribute('data-tutup')) tutup(); });
    document.addEventListener('keydown', escTutup);
    return root.querySelector('.modal');
  }
  function escTutup(e) { if (e.key === 'Escape') tutup(); }
  function tutup() {
    document.getElementById('lapisan').innerHTML = '';
    document.removeEventListener('keydown', escTutup);
  }

  /** Bungkus sebuah aksi tulis: tampilkan galat ramah; kembalikan hasil atau null. */
  async function jalankan(fn, pesanOk) {
    try {
      var r = await fn();
      if (pesanOk) toast(pesanOk);
      return r;
    } catch (e) {
      var msg = (e && e.message) || 'Terjadi kesalahan.';
      if (e && e.fields && e.fields.length) msg += ' (' + e.fields.join(', ') + ')';
      toast(msg, true);
      return null;
    }
  }

  /** Baca nilai form ke objek; kosongkan = '' (server yang memvalidasi). */
  function bacaForm(form) {
    var o = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name) return;
      if (el.type === 'checkbox') o[el.name] = el.checked;
      else if (el.type === 'file') return;
      else o[el.name] = el.value;
    });
    return o;
  }

  /** Baca berkas sebagai base64 (tanpa prefix data:). */
  function berkasKeBase64(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result).split(',')[1] || ''); };
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  /** Kompres gambar di browser (maks 1600px) agar aman di bawah batas unggah. */
  async function kompresGambar(file) {
    if (!/^image\//.test(file.type)) return { base64: await berkasKeBase64(file), mime: file.type };
    var bmp = await createImageBitmap(file);
    var skala = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    var c = document.createElement('canvas');
    c.width = Math.round(bmp.width * skala); c.height = Math.round(bmp.height * skala);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    var blob = await new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.85); });
    return { base64: await berkasKeBase64(blob), mime: 'image/jpeg' };
  }

  /** Kartu pemuatan untuk menghindari layar kosong saat data datang. */
  function skeleton(n) {
    var h = '<div class="grid-3" aria-hidden="true">';
    for (var i = 0; i < (n || 3); i++) h += '<div class="skeleton skeleton-kartu"></div>';
    return h + '</div>';
  }

  window.UI = {
    esc: esc, ikon: ikon, IKON_MENU: IKON_MENU, rp: rp, tgl: tgl, inisial: inisial, warna: warna,
    toast: toast, modal: modal, tutup: tutup, jalankan: jalankan, bacaForm: bacaForm,
    kompresGambar: kompresGambar, skeleton: skeleton
  };
})();
