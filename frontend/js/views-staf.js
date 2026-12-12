/* views-staf.js — tampilan Operator & Admin: tagihan, admin (pengguna, paket, akses, pengumuman, log),
   kontak/CRM & antrean WA, pengaturan, serta modal jadwal & catatan sesi untuk Tutor/Staf. */
(function () {
  var U = UI, E = U.esc, V = {};
  var BULAN = new Date().toISOString().slice(0, 7);

  function tabs(aktif, daftar, basis) {
    return '<div class="pills" role="tablist" style="margin-bottom:16px">' + daftar.map(function (t) {
      return '<a class="pill" role="tab" aria-selected="' + (t[0] === aktif) + '" aria-pressed="' + (t[0] === aktif) + '" href="#' + basis + '/' + t[0] + '" style="text-decoration:none;color:inherit">' + t[1] + '</a>';
    }).join('') + '</div>';
  }

  /* Tagihan manual (operator/admin): dibuat sebagai draf, lalu diterbitkan dari baris tagihan. */
  async function formTagihan() {
    var semua = await API.baca('admin.users.list', {});
    var murid = semua.filter(function (u) { return u.role === 'murid' && u.status === 'aktif'; });
    if (!murid.length) { U.toast('Belum ada murid aktif.', true); return; }
    var m = U.modal('Tagihan manual',
      '<form id="f-tagihan">' +
      '<div class="field"><label for="t-murid">Murid</label><select class="select" id="t-murid" name="id_murid" required>' +
      murid.map(function (u) { return '<option value="' + E(u.id) + '">' + E(u.nama) + ' · ' + E(u.email) + '</option>'; }).join('') + '</select></div>' +
      '<div class="baris-form"><div class="field"><label for="t-periode">Periode (bulan)</label><input class="input" id="t-periode" name="periode" type="month" required></div>' +
      '<div class="field"><label for="t-jt">Jatuh tempo</label><input class="input" id="t-jt" name="jatuh_tempo" type="date" required></div></div>' +
      '<div class="field"><label for="t-item">Keterangan</label><input class="input" id="t-item" name="item" placeholder="mis. Les privat Matematika"></div>' +
      '<div class="baris-form"><div class="field"><label for="t-nom">Nominal (Rp)</label><input class="input" id="t-nom" name="nominal" type="number" min="0" required></div>' +
      '<div class="field"><label for="t-dis">Diskon (Rp)</label><input class="input" id="t-dis" name="diskon" type="number" min="0" value="0"></div></div>' +
      '<button class="btn primer lebar" type="submit">Simpan sebagai draf</button></form>');
    m.querySelector('#f-tagihan').onsubmit = async function (ev) {
      ev.preventDefault();
      var r = await U.jalankan(function () { return API.panggil('tagihan.buat', { data: U.bacaForm(ev.target) }); });
      if (r) {
        U.toast('Draf tagihan dibuat. Pilih "Terbitkan" pada baris tagihan agar murid dan ortu menerimanya.');
        U.tutup(); API.bersihkanCache(); window.dispatchEvent(new Event('bc:refresh'));
      }
    };
  }

  async function terbitkanTagihan(id) {
    var r = await U.jalankan(function () { return API.panggil('tagihan.terbitkan', { ids: [id] }); });
    if (!r) return;
    U.toast(r.terbit ? 'Tagihan diterbitkan dan masuk antrean notifikasi.' : 'Tagihan ini sudah tidak berstatus draf.', !r.terbit);
    API.bersihkanCache(); window.dispatchEvent(new Event('bc:refresh'));
  }

  async function kirimUlangTagihan(id) {
    var r = await U.jalankan(function () { return API.panggil('tagihan.kirimUlang', { id: id }); });
    if (r) U.toast('Pengingat masuk antrean notifikasi dan dikirim sesuai pengaturan WA dan email.');
  }

  /* ---------- Tagihan (staf) ---------- */
  V.tagihan = async function (ctx, el, param) {
    var sub = param || 'daftar';
    el.innerHTML = '<div class="judul-baris"><h1 class="judul">Tagihan</h1></div>' + tabs(sub, [['daftar', 'Daftar'], ['generate', 'Terbitkan'], ['verifikasi', 'Verifikasi bukti'], ['piutang', 'Piutang']], 'tagihan') + '<div id="sub"></div>';
    var box = el.querySelector('#sub');
    if (sub === 'generate') return tagihanGenerate(box);
    if (sub === 'verifikasi') return tagihanVerifikasi(box);
    if (sub === 'piutang') return tagihanPiutang(box);
    var list = await API.baca('tagihan.list', {});
    var bisaBuat = ctx.me.role === 'operator' || ctx.me.role === 'admin';
    box.innerHTML = (bisaBuat ? '<div class="baris-aksi" style="margin:0 0 12px;justify-content:flex-end"><button class="btn primer kecil" id="btn-tagihan-manual">+ Tagihan manual</button></div>' : '') + '<div class="panel-tabel">' + (list.length ? '<table class="tbl kartu-hp"><thead><tr><th>Murid</th><th>Periode</th><th>Jatuh tempo</th><th>Total</th><th class="r">Status</th></tr></thead><tbody>' +
      list.slice(0, 300).map(function (t) {
        var c = { terkirim: 'st-menunggu', terlambat: 'st-terlambat', dibayar: 'st-lunas' }[t.status] || 'st-netral';
        return '<tr><td data-label="Murid"><b>' + E(t.nama_murid) + '</b><div class="sub">' + E(t.nomor_invoice) + '</div></td><td data-label="Periode">' + E(t.periode) + '</td>' +
          '<td data-label="Jatuh tempo">' + U.tgl(t.jatuh_tempo) + '</td><td data-label="Total">' + U.rp(t.total) + '</td>' +
          '<td data-label="Status" class="r"><span class="status ' + c + '">' + E(t.status) + '</span>' +
          (bisaBuat && t.status === 'draft' ? ' <button class="btn kecil" data-terbit="' + E(t.id) + '">Terbitkan</button>' : '') +
          (bisaBuat && (t.status === 'terkirim' || t.status === 'terlambat') ? ' <button class="btn kecil" data-ulang="' + E(t.id) + '">Kirim ulang</button>' : '') +
          (t.status === 'dibatalkan' ? '' : ' <button class="btn kecil' + (t.status === 'dibayar' ? ' bahaya' : '') + '" data-batal="' + E(t.id) + '"' + (t.status === 'dibayar' ? ' data-lunas="1"' : '') + '>Batalkan</button>') + '</td></tr>';
      }).join('') + '</tbody></table>' : '<div class="kosong">Belum ada tagihan.</div>') + '</div>';
    box.onclick = async function (e) {
      if (e.target.closest('#btn-tagihan-manual')) return formTagihan().catch(function (err) { U.toast((err && err.message) || 'Gagal memuat.', true); });
      var terbit = e.target.closest('[data-terbit]'), ulang = e.target.closest('[data-ulang]');
      if (terbit) return terbitkanTagihan(terbit.dataset.terbit);
      if (ulang) return kirimUlangTagihan(ulang.dataset.ulang);
      var b = e.target.closest('[data-batal]'); if (!b) return;
      if (b.dataset.lunas && !confirm('Tagihan ini sudah lunas. Membatalkannya membuat kwitansinya tidak sah. Lanjutkan?')) return;
      var alasan = prompt('Alasan pembatalan (wajib):'); if (!alasan) return;
      if (await U.jalankan(function () { return API.panggil('tagihan.batal', { id: b.dataset.batal, alasan: alasan }); }, 'Tagihan dibatalkan')) { API.bersihkanCache(); window.dispatchEvent(new Event('bc:refresh')); }
    };
  };

  function tagihanGenerate(box) {
    box.innerHTML = '<div class="grid-2"><div class="kartu"><h2 class="judul-panel">1. Buat tagihan periode</h2>' +
      '<p class="muted">Dibuat dari tarif bulanan paket aktif setiap murid. Jalankan ulang aman: tagihan yang sudah ada tidak digandakan.</p>' +
      '<form id="f-gen"><div class="field"><label for="g-per">Periode (YYYY-MM)</label><input class="input" id="g-per" value="' + BULAN + '" pattern="\\d{4}-\\d{2}" required></div>' +
      '<div class="field"><label for="g-jt">Jatuh tempo</label><input class="input" id="g-jt" type="date" required></div>' +
      '<button class="btn primer" type="submit">Buat tagihan draft</button></form></div>' +
      '<div class="kartu" id="draft"><h2 class="judul-panel">2. Terbitkan (kirim ke murid)</h2><p class="muted">Pilih draft, lalu terbitkan. Notifikasi masuk antrean dan dikirim otomatis.</p><div id="daftar-draft"></div></div></div>';
    muatDraft(box);
    box.querySelector('#f-gen').onsubmit = async function (e) {
      e.preventDefault();
      var r = await U.jalankan(function () { return API.panggil('tagihan.generate', { periode: g('g-per'), jatuh_tempo: g('g-jt') }); });
      if (r) { U.toast('Dibuat ' + r.dibuat + ', dilewati ' + r.dilewati); API.bersihkanCache(); muatDraft(box); }
    };
    function g(id) { return document.getElementById(id).value; }
  }

  async function muatDraft(box) {
    var list = (await API.panggil('tagihan.list', { status: 'draft' })).filter(function (t) { return t.status === 'draft'; });
    var wadah = box.querySelector('#daftar-draft');
    if (!list.length) { wadah.innerHTML = '<div class="kosong">Tidak ada draft.</div>'; return; }
    wadah.innerHTML = '<label style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><input type="checkbox" class="checkbox" id="semua"> Pilih semua (' + list.length + ')</label>' +
      '<div style="max-height:320px;overflow:auto">' + list.map(function (t) {
        return '<label style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid #EFECE6"><input type="checkbox" class="checkbox" data-id="' + E(t.id) + '"> <span style="flex:1">' + E(t.nama_murid) + ' · ' + E(t.item) + '</span><b>' + U.rp(t.total) + '</b></label>';
      }).join('') + '</div><button class="btn primer" style="margin-top:12px" id="btn-terbit">Terbitkan terpilih</button>';
    wadah.querySelector('#semua').onchange = function (e) { wadah.querySelectorAll('input[data-id]').forEach(function (c) { c.checked = e.target.checked; }); };
    wadah.querySelector('#btn-terbit').onclick = async function () {
      var ids = Array.prototype.map.call(wadah.querySelectorAll('input[data-id]:checked'), function (c) { return c.dataset.id; });
      if (!ids.length) return U.toast('Pilih minimal satu draft', true);
      var r = await U.jalankan(function () { return API.panggil('tagihan.terbitkan', { ids: ids }); });
      if (r) { U.toast('Terbit ' + r.terbit + ' tagihan'); API.bersihkanCache(); muatDraft(box); }
    };
  }

  /** Antrean verifikasi: dikelompokkan per grup bukti (1 bukti = banyak tagihan, semua-atau-tidak). */
  async function tagihanVerifikasi(box) {
    var list = await API.baca('tagihan.list', {});
    var grup = {};
    list.forEach(function (t) {
      (t.pembayaran || []).forEach(function (p) {
        if (p.status_verifikasi !== 'menunggu') return;
        var k = p.grup_bayar || p.id;
        grup[k] = grup[k] || { id_pembayaran: p.id, nama: t.nama_murid, tagihan: [], total: 0, tanggal: p.tanggal, bukti: p.bukti_drive_id, catatan: p.catatan };
        grup[k].tagihan.push(t.periode + ' · ' + t.item); grup[k].total += Number(p.nominal) || 0;
      });
    });
    var k2 = Object.keys(grup);
    box.innerHTML = '<div class="panel-tabel"><div class="panel-head"><h2 class="judul-panel">Antrean verifikasi</h2><span class="muted">' + k2.length + ' bukti</span></div>' +
      (k2.length ? k2.map(function (k) {
        var x = grup[k];
        return '<div class="kartu" style="margin-bottom:12px"><div class="judul-baris"><div><b>' + E(x.nama) + '</b><div class="sub">' + U.tgl(x.tanggal) + ' · ' + x.tagihan.length + ' tagihan</div></div><b>' + U.rp(x.total) + '</b></div>' +
          '<ul class="muted" style="margin:8px 0;padding-left:18px">' + x.tagihan.map(function (t) { return '<li>' + E(t) + '</li>'; }).join('') + '</ul>' +
          (x.catatan ? '<p class="sub">' + E(x.catatan) + '</p>' : '') +
          '<div class="pills"><a class="btn kecil" target="_blank" rel="noopener" href="https://drive.google.com/file/d/' + E(x.bukti) + '/view">Lihat bukti</a>' +
          '<button class="btn primer kecil" data-aksi="terima" data-id="' + E(x.id_pembayaran) + '">Terima (lunasi semua)</button>' +
          '<button class="btn kecil bahaya" data-aksi="tolak" data-id="' + E(x.id_pembayaran) + '">Tolak</button></div></div>';
      }).join('') : '<div class="kosong">Tidak ada bukti yang menunggu.</div>') + '</div>';
    box.onclick = async function (e) {
      var b = e.target.closest('[data-aksi]'); if (!b) return;
      var catatan = '';
      if (b.dataset.aksi === 'tolak') { catatan = prompt('Alasan penolakan (wajib):') || ''; if (!catatan) return; }
      var r = await U.jalankan(function () { return API.panggil('tagihan.verifikasi', { id_pembayaran: b.dataset.id, aksi: b.dataset.aksi, catatan: catatan }); },
        b.dataset.aksi === 'terima' ? 'Pembayaran diterima. Kwitansi tercatat.' : 'Bukti ditolak');
      if (r) { API.bersihkanCache(); tagihanVerifikasi(box); }
    };
  }

  async function tagihanPiutang(box) {
    var d = await API.baca('tagihan.piutang', { periode: '' });
    box.innerHTML = '<div class="panel-tabel"><div class="panel-head"><h2 class="judul-panel">Laporan piutang per periode</h2></div>' +
      '<table class="tbl kartu-hp"><thead><tr><th>Periode</th><th>Jumlah</th><th>Lunas</th><th>Piutang</th><th class="r">Belum bayar</th></tr></thead><tbody>' +
      d.ringkas.map(function (r) {
        return '<tr><td data-label="Periode"><b>' + E(r.periode) + '</b></td><td data-label="Jumlah">' + r.jumlah + '</td><td data-label="Lunas">' + U.rp(r.lunas) + '</td>' +
          '<td data-label="Piutang">' + U.rp(r.piutang) + '</td><td data-label="Belum bayar" class="r">' + r.jumlah_belum + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="panel-tabel" style="margin-top:16px"><h2 class="judul-panel">Belum lunas</h2>' + (d.detail.length ? '<table class="tbl kartu-hp"><thead><tr><th>Murid</th><th>Periode</th><th>Jatuh tempo</th><th>Total</th><th class="r">Status</th></tr></thead><tbody>' +
        d.detail.map(function (t) {
          return '<tr><td data-label="Murid">' + E(t.nama_murid) + '</td><td data-label="Periode">' + E(t.periode) + '</td><td data-label="Jatuh tempo">' + U.tgl(t.jatuh_tempo) + '</td>' +
            '<td data-label="Total">' + U.rp(t.total) + '</td><td data-label="Status" class="r"><span class="status ' + (t.status === 'terlambat' ? 'st-terlambat' : 'st-menunggu') + '">' + E(t.status) + '</span></td></tr>';
        }).join('') + '</tbody></table>' : '<div class="kosong">Semua tagihan lunas.</div>') + '</div>';
  }

  /* ---------- Admin ---------- */
  V.admin = async function (ctx, el, param) {
    var sub = param || 'pengguna';
    var tabsList = [['pengguna', 'Pengguna'], ['paket', 'Paket & tarif'], ['akses', 'Akses murid'], ['pengumuman', 'Pengumuman']];
    if (ctx.me.role === 'operator') tabsList.push(['log', 'Log aktivitas']);
    el.innerHTML = '<div class="judul-baris"><h1 class="judul">Admin</h1></div>' + tabs(sub, tabsList, 'admin') + '<div id="sub"></div>';
    var box = el.querySelector('#sub');
    if (sub === 'paket') return adminPaket(box);
    if (sub === 'akses') return adminAkses(box, ctx);
    if (sub === 'pengumuman') return adminPengumuman(box);
    if (sub === 'log') return adminLog(box);
    return adminPengguna(box, ctx);
  };

  async function adminPengguna(box, ctx) {
    var list = await API.baca('admin.users.list', {});
    var operator = list.filter(function (u) { return u.role === 'operator'; }).length;
    box.innerHTML = '<div class="judul-baris"><span class="muted">' + list.length + ' pengguna · ' + operator + ' Operator</span><button class="btn primer" id="btn-tambah">+ Tambah pengguna</button></div>' +
      '<div class="panel-tabel">' + '<table class="tbl kartu-hp"><thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Status</th><th class="r"></th></tr></thead><tbody>' +
      list.map(function (u) {
        return '<tr><td data-label="Nama"><div class="orang"><div class="avatar">' + E(U.inisial(u.nama)) + '</div><b>' + E(u.nama) + '</b></div></td>' +
          '<td data-label="Email" class="sub">' + E(u.email) + '</td><td data-label="Peran">' + E(u.role) + '</td>' +
          '<td data-label="Status"><span class="status ' + (u.status === 'aktif' ? 'st-lunas' : 'st-netral') + '">' + E(u.status) + '</span></td>' +
          '<td class="r"><button class="btn kecil" data-edit="' + E(u.id) + '">Ubah</button></td></tr>';
      }).join('') + '</tbody></table></div>';
    box.querySelector('#btn-tambah').onclick = function () { formPengguna(null, list, ctx); };
    box.onclick = function (e) { var b = e.target.closest('[data-edit]'); if (b) formPengguna(list.find(function (u) { return u.id === b.dataset.edit; }), list, ctx); };
  }

  /* Pilihan tutor atau orang tua untuk akun murid: hanya pengguna dengan peran yang sesuai. */
  function pilihPengguna(daftar, peran, nilai) {
    return '<option value="">— belum dipilih —</option>' + daftar.filter(function (x) { return x.role === peran; }).map(function (x) {
      return '<option value="' + E(x.id) + '"' + (x.id === nilai ? ' selected' : '') + '>' + E(x.nama) + ' · ' + E(x.email) + '</option>';
    }).join('');
  }

  function formPengguna(u, semua, ctx) {
    var peran = ['tutor', 'murid', 'ortu', 'admin'].concat(ctx.me.role === 'operator' ? ['operator'] : []);
    var m = U.modal(u ? 'Ubah pengguna' : 'Tambah pengguna',
      '<form id="f-user">' + (u ? '<input type="hidden" name="id" value="' + E(u.id) + '">' : '') +
      '<div class="baris-form"><div class="field"><label for="u-n">Nama</label><input class="input" id="u-n" name="nama" value="' + E(u ? u.nama : '') + '" required></div>' +
      '<div class="field"><label for="u-e">Email Google</label><input class="input" id="u-e" name="email" type="email" value="' + E(u ? u.email : '') + '" required></div>' +
      '<div class="field"><label for="u-w">No. WhatsApp</label><input class="input" id="u-w" name="no_wa" placeholder="0812…" value="' + E(u ? u.no_wa : '') + '"></div>' +
      '<div class="field"><label for="u-r">Peran</label><select class="select" id="u-r" name="role">' + peran.map(function (p) { return '<option ' + (u && u.role === p ? 'selected' : '') + '>' + p + '</option>'; }).join('') + '</select></div>' +
      '<div class="field" data-murid-only' + (u && u.role === 'murid' ? '' : ' hidden') + '><label for="u-t">Tutor (untuk murid)</label><select class="select" id="u-t" name="id_tutor">' + pilihPengguna(semua, 'tutor', u ? u.id_tutor : '') + '</select></div>' +
      '<div class="field" data-murid-only' + (u && u.role === 'murid' ? '' : ' hidden') + '><label for="u-o">Orang tua (untuk murid)</label><select class="select" id="u-o" name="id_orang_tua">' + pilihPengguna(semua, 'ortu', u ? u.id_orang_tua : '') + '</select></div></div>' +
      '<div class="field"><label for="u-s">Status</label><select class="select" id="u-s" name="status"><option value="aktif">Aktif</option><option value="nonaktif" ' + (u && u.status === 'nonaktif' ? 'selected' : '') + '>Nonaktif</option></select></div>' +
      '<button class="btn primer lebar" type="submit">Simpan</button></form>');
    var peranEl = m.querySelector('#u-r');
    peranEl.onchange = function () {
      m.querySelectorAll('[data-murid-only]').forEach(function (f) { f.hidden = peranEl.value !== 'murid'; });
    };
    m.querySelector('#f-user').onsubmit = async function (e) {
      e.preventDefault();
      var r = await U.jalankan(function () { return API.panggil('admin.users.simpan', { data: U.bacaForm(e.target) }); }, 'Pengguna tersimpan');
      if (r) { U.tutup(); API.bersihkanCache(); window.dispatchEvent(new Event('bc:refresh')); }
    };
  }

  async function adminPaket(box) {
    var paket = await API.baca('paket.list', {});
    box.innerHTML = '<div class="grid-2">' + paket.map(function (p, i) {
      return '<div class="kartu kursus ' + U.warna(i) + '"><div class="kartu-top"><span class="label-kat">' + p.daftar_mapel.length + ' mapel</span><span class="label-kat">' + E(p.masa_aktif || '—') + ' hari</span></div>' +
        '<h3>' + E(p.nama_paket) + '</h3><p class="sub" style="margin:0 0 10px">' + E(p.deskripsi) + '</p>' +
        '<div style="background:var(--card);border:var(--bw) solid var(--ink);border-radius:12px;padding:8px 12px">' + (p.tarif.map(function (t) {
          return '<div style="display:flex;justify-content:space-between;padding:4px 0"><span>' + E(t.nama_item) + ' <span class="sub">(' + E(t.periode) + ')</span></span><b>' + U.rp(t.nominal) + '</b></div>';
        }).join('') || '<span class="sub">Belum ada tarif.</span>') + '</div>' +
        '<div class="baris-aksi"><button class="btn kecil" data-paket="' + E(p.id) + '">Ubah paket</button><button class="btn kecil" data-tarif="' + E(p.id) + '">+ Tarif</button></div></div>';
    }).join('') + '<div class="kartu" style="display:grid;place-items:center;min-height:200px"><button class="btn primer" id="btn-paket">+ Paket baru</button></div></div>';
    box.onclick = function (e) {
      var a = e.target.closest('[data-paket]'), b = e.target.closest('[data-tarif]');
      if (a) formPaket(paket.find(function (p) { return p.id === a.dataset.paket; }));
      if (b) formTarif(b.dataset.tarif);
      if (e.target.id === 'btn-paket') formPaket(null);
    };
  }

  function formPaket(p) {
    var m = U.modal(p ? 'Ubah paket' : 'Paket baru',
      '<form id="f-pk">' + (p ? '<input type="hidden" name="id" value="' + E(p.id) + '">' : '') +
      '<div class="field"><label for="p-n">Nama paket</label><input class="input" id="p-n" name="nama_paket" value="' + E(p ? p.nama_paket : '') + '" required></div>' +
      '<div class="field"><label for="p-d">Deskripsi</label><textarea class="textarea" id="p-d" name="deskripsi">' + E(p ? p.deskripsi : '') + '</textarea></div>' +
      '<div class="baris-form"><div class="field"><label for="p-m">Masa aktif (hari, kosong = tanpa batas)</label><input class="input" id="p-m" name="masa_aktif" type="number" value="' + E(p ? p.masa_aktif : '') + '"></div>' +
      '<div class="field"><label for="p-b">ID mapel (pisahkan koma)</label><input class="input" id="p-b" name="daftar_mapel" value="' + E(p ? p.daftar_mapel.join(', ') : '') + '"></div></div>' +
      '<button class="btn primer lebar" type="submit">Simpan paket</button></form>');
    m.querySelector('#f-pk').onsubmit = async function (e) {
      e.preventDefault();
      if (await U.jalankan(function () { return API.panggil('admin.paket.simpan', { data: U.bacaForm(e.target) }); }, 'Paket tersimpan')) { U.tutup(); API.bersihkanCache(); window.dispatchEvent(new Event('bc:refresh')); }
    };
  }

  function formTarif(idPaket) {
    var m = U.modal('Tarif baru',
      '<form id="f-tr"><input type="hidden" name="id_paket" value="' + E(idPaket) + '">' +
      '<div class="field"><label for="t-n">Nama item</label><input class="input" id="t-n" name="nama_item" value="SPP Les" required></div>' +
      '<div class="baris-form"><div class="field"><label for="t-v">Nominal (Rp)</label><input class="input" id="t-v" name="nominal" type="number" min="0" required></div>' +
      '<div class="field"><label for="t-p">Periode</label><select class="select" id="t-p" name="periode"><option value="bulanan">Bulanan</option><option value="sekali">Sekali bayar</option></select></div></div>' +
      '<div class="field"><label for="t-b">Berlaku mulai (YYYY-MM-01, opsional)</label><input class="input" id="t-b" name="berlaku_mulai" placeholder="2027-01-01"></div>' +
      '<button class="btn primer lebar" type="submit">Simpan tarif</button></form>');
    m.querySelector('#f-tr').onsubmit = async function (e) {
      e.preventDefault();
      if (await U.jalankan(function () { return API.panggil('admin.tarif.simpan', { data: U.bacaForm(e.target) }); }, 'Tarif tersimpan')) { U.tutup(); API.bersihkanCache(); window.dispatchEvent(new Event('bc:refresh')); }
    };
  }

  async function adminAkses(box, ctx) {
    var users = await API.baca('admin.users.list', {}), paket = await API.baca('paket.list', {});
    var murid = users.filter(function (u) { return u.role === 'murid'; });
    box.innerHTML = '<div class="grid-8-4"><div class="panel-tabel"><div class="panel-head"><h2 class="judul-panel">Murid</h2></div>' +
      '<table class="tbl kartu-hp"><tbody>' + murid.map(function (u) {
        return '<tr><td data-label="Nama"><b>' + E(u.nama) + '</b></td><td class="r"><button class="btn kecil" data-pilih="' + E(u.id) + '">Atur paket</button></td></tr>';
      }).join('') + '</tbody></table></div><div class="kartu" id="pane-akses"><div class="kosong">Pilih murid untuk mengatur paket belajarnya.</div></div></div>';
    box.onclick = async function (e) {
      var b = e.target.closest('[data-pilih]'); if (!b) return;
      var idM = b.dataset.pilih;
      var akses;
      try { akses = await API.panggil('admin.akses.get', { id_murid: idM }); }
      catch (err) { U.toast(err.message, true); return; }   // jangan tampilkan form kosong: menyimpannya akan menutup akses yang ada
      var pane = box.querySelector('#pane-akses');
      pane.innerHTML = '<form id="f-akses"><h2 class="judul-panel">' + E(murid.find(function (u) { return u.id === idM; }).nama) + '</h2><p class="muted">Centang paket yang aktif. Paket yang dilepas akan ditutup (riwayat tetap tersimpan).</p>' +
        paket.map(function (p) {
          var on = akses.paket.indexOf(p.id) >= 0;
          return '<label class="opsi"><input type="checkbox" name="paket" value="' + E(p.id) + '" class="checkbox"' + (on ? ' checked' : '') + '> <span><b>' + E(p.nama_paket) + '</b><br><span class="sub">' + p.daftar_mapel.length + ' mapel</span></span></label>';
        }).join('') + '<button class="btn primer lebar" style="margin-top:12px" type="submit">Simpan akses</button></form>';
      pane.querySelector('#f-akses').onsubmit = async function (ev) {
        ev.preventDefault();
        var pilih = Array.prototype.map.call(ev.target.querySelectorAll('input[name=paket]:checked'), function (c) { return c.value; });
        if (await U.jalankan(function () { return API.panggil('admin.akses.simpan', { id_murid: idM, paket: pilih }); }, 'Akses diperbarui')) { API.bersihkanCache(); }
      };
    };
  }

  async function adminPengumuman(box) {
    var list = await API.baca('pengumuman.list', {});
    box.innerHTML = '<div class="grid-8-4"><div class="panel-tabel"><h2 class="judul-panel" style="margin-bottom:10px">Riwayat</h2>' +
      (list.length ? list.map(function (p) {
        return '<div class="ep" style="cursor:default;align-items:flex-start"><span style="flex:1"><b>' + E(p.judul) + '</b><br><span class="sub">' + U.tgl(p.tanggal) + ' · untuk ' + E(p.target_role) + '</span><p style="margin:6px 0 0;white-space:pre-line">' + E(p.isi) + '</p></span></div>';
      }).join('') : '<div class="kosong">Belum ada pengumuman.</div>') + '</div>' +
      '<form class="kartu gelap" id="f-pgm"><div class="muted">Kirim pengumuman baru</div>' +
      '<div class="field" style="margin-top:12px"><label for="pg-j" style="color:#fff">Judul</label><input class="input" id="pg-j" name="judul" required></div>' +
      '<div class="field"><label for="pg-i" style="color:#fff">Isi</label><textarea class="textarea" id="pg-i" name="isi" required></textarea></div>' +
      '<div class="field"><label for="pg-t" style="color:#fff">Kepada</label><select class="select" id="pg-t" name="target_role"><option value="semua">Semua</option><option value="murid">Murid</option><option value="ortu">Orang tua</option><option value="tutor">Tutor</option></select></div>' +
      '<button class="btn primer lebar" type="submit">Kirim</button><p class="sub" style="margin-top:8px">Email dikirim lewat antrean otomatis.</p></form></div>';
    box.querySelector('#f-pgm').onsubmit = async function (e) {
      e.preventDefault();
      if (await U.jalankan(function () { return API.panggil('pengumuman.simpan', { data: U.bacaForm(e.target) }); }, 'Pengumuman terkirim ke antrean')) { API.bersihkanCache(); window.dispatchEvent(new Event('bc:refresh')); }
    };
  }

  async function adminLog(box) {
    var list = await API.baca('admin.log.list', {});
    box.innerHTML = '<div class="panel-tabel"><h2 class="judul-panel" style="margin-bottom:10px">300 aktivitas terakhir</h2>' +
      '<table class="tbl kartu-hp"><thead><tr><th>Waktu</th><th>Pelaku</th><th>Aksi</th><th>Tabel</th></tr></thead><tbody>' +
      list.map(function (l) {
        return '<tr><td data-label="Waktu" class="sub">' + E(String(l.waktu).replace('T', ' ').slice(0, 16)) + '</td><td data-label="Pelaku">' + E(l.role) + '</td><td data-label="Aksi"><b>' + E(l.aksi) + '</b></td><td data-label="Tabel">' + E(l.tabel) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ---------- Kontak / CRM & antrean WhatsApp ---------- */
  V.kontak = async function (ctx, el, param) {
    var sub = param || 'kontak';
    el.innerHTML = '<div class="judul-baris"><h1 class="judul">Kontak & Pesan</h1></div>' + tabs(sub, [['kontak', 'Kontak'], ['antrean', 'Antrean WA & email']], 'kontak') + '<div id="sub"></div>';
    var box = el.querySelector('#sub');
    if (sub === 'antrean') return antrean(box);
    var list = await API.baca('crm.list', {});
    box.innerHTML = '<div class="grid-8-4"><div class="panel-tabel"><div class="judul-baris" style="margin-bottom:8px"><h2 class="judul-panel">' + list.length + ' kontak</h2><button class="btn kecil" id="btn-impor">Impor daftar</button></div>' +
      '<table class="tbl kartu-hp"><thead><tr><th>Nama</th><th>WA</th><th>Segmen</th><th class="r">Opt-out</th></tr></thead><tbody>' +
      list.map(function (k) {
        return '<tr><td data-label="Nama"><b>' + E(k.nama) + '</b><div class="sub">' + E(k.email) + '</div></td><td data-label="WA">' + E(k.no_wa || '—') + '</td><td data-label="Segmen">' + E(k.segmen) + '</td><td data-label="Opt-out" class="r">' + E(k.opt_out) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<form class="kartu" id="f-crm"><h2 class="judul-panel">Tambah kontak</h2>' +
      '<div class="field"><label for="c-n">Nama</label><input class="input" id="c-n" name="nama" required></div>' +
      '<div class="field"><label for="c-w">No. WhatsApp</label><input class="input" id="c-w" name="no_wa" placeholder="0812…"></div>' +
      '<div class="field"><label for="c-e">Email</label><input class="input" id="c-e" name="email" type="email"></div>' +
      '<div class="field"><label for="c-s">Segmen</label><input class="input" id="c-s" name="segmen" value="umum"></div>' +
      '<button class="btn primer lebar" type="submit">Simpan kontak</button></form></div>';
    box.querySelector('#f-crm').onsubmit = async function (e) {
      e.preventDefault();
      if (await U.jalankan(function () { return API.panggil('crm.simpan', { data: U.bacaForm(e.target) }); }, 'Kontak tersimpan')) { API.bersihkanCache(); window.dispatchEvent(new Event('bc:refresh')); }
    };
    box.querySelector('#btn-impor').onclick = function () {
      var m = U.modal('Impor kontak', '<p class="muted">Satu baris per kontak: <code>nama,nomor_wa,email,segmen</code> (maks. 300 baris).</p>' +
        '<textarea class="textarea" id="imp" rows="8" placeholder="Budi,0812xxxx,budi@mail.com,orangtua"></textarea><button class="btn primer lebar" style="margin-top:10px" id="imp-go">Impor</button>');
      m.querySelector('#imp-go').onclick = async function () {
        var baris = document.getElementById('imp').value.split(/\n/).map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
          var p = l.split(','); return { nama: p[0], no_wa: p[1], email: p[2], segmen: p[3] };
        });
        var r = await U.jalankan(function () { return API.panggil('crm.impor', { baris: baris }); });
        if (r) { U.toast('Masuk ' + r.masuk + ', dilewati ' + r.dilewati); U.tutup(); API.bersihkanCache(); window.dispatchEvent(new Event('bc:refresh')); }
      };
    };
  };

  async function antrean(box) {
    var list = await API.panggil('notif.antrean', {});
    var waMode = (await API.baca('auth.boot', {})).waMode;
    box.innerHTML = '<div class="panel-tabel"><div class="panel-head"><h2 class="judul-panel">Antrean notifikasi</h2><span class="muted">Mode WA: ' + E(waMode) + '</span></div>' +
      (list.length ? '<table class="tbl kartu-hp"><thead><tr><th>Kanal</th><th>Tujuan</th><th>Pesan</th><th>Status</th><th class="r"></th></tr></thead><tbody>' +
        list.slice(0, 150).map(function (n) {
          var st = n.status === 'terkirim' ? 'st-lunas' : n.status === 'gagal' ? 'st-terlambat' : 'st-menunggu';
          var aksi = n.status === 'menunggu_manual' && n.wa_link ? '<a class="btn kecil primer" target="_blank" rel="noopener" href="' + E(n.wa_link) + '" data-wa="' + E(n.id) + '">Kirim WA</a>'
            : n.status === 'gagal' ? '<button class="btn kecil" data-ulang="' + E(n.id) + '">Ulangi</button>' : '';
          return '<tr><td data-label="Kanal">' + E(n.kanal) + '</td><td data-label="Tujuan">' + E(n.nama) + '<div class="sub">' + E(n.tujuan) + '</div></td>' +
            '<td data-label="Event" class="sub">' + E(n.event) + '</td><td data-label="Status"><span class="status ' + st + '">' + E(n.status) + '</span></td>' +
            '<td class="r">' + aksi + '</td></tr>';
        }).join('') + '</tbody></table>' : '<div class="kosong">Antrean kosong.</div>') + '</div>';
    box.onclick = async function (e) {
      var u = e.target.closest('[data-ulang]');
      if (u) { if (await U.jalankan(function () { return API.panggil('notif.ulangi', { id: u.dataset.ulang }); }, 'Dijadwalkan ulang')) { API.bersihkanCache(); antrean(box); } }
      var w = e.target.closest('[data-wa]');
      if (w) { setTimeout(function () { API.panggil('notif.manual', { id: w.dataset.wa }).then(function () { API.bersihkanCache(); antrean(box); }); }, 800); }
    };
  }

  /* ---------- Pengaturan (Operator) ---------- */
  V.pengaturan = async function (ctx, el) {
    var d = await API.panggil('admin.pengaturan.get', {});
    el.innerHTML = '<div class="judul-baris"><h1 class="judul">Pengaturan</h1></div><div class="grid-2">' +
      '<form class="kartu" id="f-pengaturan"><h2 class="judul-panel">Umum & notifikasi</h2>' +
      d.pengaturan.map(function (p) {
        var tipe = (p.key === 'NOTIF_EMAIL_AKTIF' || p.key === 'NOTIF_WA_AKTIF');
        var input = tipe ? '<select class="select" name="' + E(p.key) + '"><option value="on"' + (p.value === 'on' ? ' selected' : '') + '>Aktif</option><option value="off"' + (p.value === 'off' ? ' selected' : '') + '>Nonaktif</option></select>'
          : p.key === 'WA_MODE' ? '<select class="select" name="' + E(p.key) + '"><option value="link"' + (p.value === 'link' ? ' selected' : '') + '>Link wa.me (manual)</option><option value="fonnte"' + (p.value === 'fonnte' ? ' selected' : '') + '>Fonnte (otomatis)</option></select>'
          : '<input class="input" name="' + E(p.key) + '" value="' + E(p.value) + '">';
        return '<div class="field"><label for="k-' + E(p.key) + '">' + E(p.keterangan) + '</label><span id="k-' + E(p.key) + '">' + input + '</span></div>';
      }).join('') +
      '<button class="btn primer" type="submit">Simpan</button></form>' +
      '<div><div class="kartu gelap"><h2 class="judul-panel" style="color:#fff">Rahasia (tidak ditampilkan ulang)</h2>' +
      d.rahasia.map(function (r) {
        return '<form class="f-rahasia" style="margin-top:12px" data-key="' + E(r.key) + '"><label class="muted">' + E(r.key) + ' — ' + (r.terisi ? 'sudah terisi ✓' : 'belum diisi') + '</label>' +
          '<div style="display:flex;gap:8px;margin-top:6px"><input class="input" type="password" name="value" autocomplete="new-password" placeholder="Isi baru…"><button class="btn kecil" type="submit">Simpan</button></div></form>';
      }).join('') + '</div>' +
      '<div class="kartu" style="margin-top:16px"><h2 class="judul-panel">Pemicu otomatis</h2><p class="muted">Jalankan <code>pasangTrigger()</code> dari editor Apps Script bila belum terpasang (antrean tiap 5 menit, pengingat tagihan 07.00, pengingat sesi 18.00, laporan berkala Senin 07.00).</p></div></div></div>';
    el.querySelector('#f-pengaturan').onsubmit = async function (e) {
      e.preventDefault();
      var kiriman = Array.prototype.map.call(e.target.elements, function (x) { return x.name; }).filter(Boolean);
      var sukses = 0;
      for (var i = 0; i < kiriman.length; i++) {
        var nama = kiriman[i], nilai = e.target.elements[nama].value;
        try { await API.panggil('admin.pengaturan.simpan', { key: nama, value: nilai }); sukses++; } catch (err) { U.toast(err.message, true); }
      }
      if (sukses) { U.toast('Pengaturan tersimpan'); API.bersihkanCache(); }
    };
    el.querySelectorAll('.f-rahasia').forEach(function (f) {
      f.onsubmit = async function (e) {
        e.preventDefault();
        var v = f.elements.value.value; f.elements.value.value = '';
        if (await U.jalankan(function () { return API.panggil('admin.pengaturan.simpan', { key: f.dataset.key, value: v }); }, 'Rahasia disimpan')) { API.bersihkanCache(); window.dispatchEvent(new Event('bc:refresh')); }
      };
    });
  };

  /* ---------- Modal jadwal & catatan sesi (Tutor / Staf) ---------- */
  window.STAF_JADWAL_MODAL = async function (ctx) {
    var pilihan = await API.baca('sesi.pilihan', {}).catch(function (err) { U.toast(err.message, true); return { murid: [], tutor: [] }; });
    var murid = pilihan.murid, tutor = pilihan.tutor;
    var m = U.modal('Jadwal sesi privat',
      '<form id="f-jdw"><div class="field"><label for="j-m">Murid</label><select class="select" id="j-m" name="id_murid">' + murid.map(function (u) { return '<option value="' + E(u.id) + '">' + E(u.nama) + '</option>'; }).join('') + '</select></div>' +
      (ctx.me.role === 'tutor' ? '' : '<div class="field"><label for="j-t">Tutor</label><select class="select" id="j-t" name="id_tutor">' + tutor.map(function (u) { return '<option value="' + E(u.id) + '">' + E(u.nama) + '</option>'; }).join('') + '</select></div>') +
      '<div class="field"><label for="j-w">Waktu</label><input class="input" id="j-w" name="waktu" type="datetime-local" required></div>' +
      '<div class="field"><label for="j-c">Catatan internal</label><input class="input" id="j-c" name="catatan"></div>' +
      '<button class="btn primer lebar" type="submit">Simpan jadwal</button></form>');
    m.querySelector('#f-jdw').onsubmit = async function (e) {
      e.preventDefault();
      var d = U.bacaForm(e.target); d.waktu = d.waktu.replace('T', ' ');
      if (await U.jalankan(function () { return API.panggil('jadwal.simpan', { data: d }); }, 'Jadwal tersimpan')) { U.tutup(); API.bersihkanCache(); window.dispatchEvent(new Event('bc:refresh')); }
    };
  };

  /* ---------- Catatan sesi (Tutor / Staf): buat atau ubah ---------- */
  var HADIR = [['hadir', 'Hadir'], ['izin', 'Izin'], ['reschedule', 'Dijadwal ulang'], ['terjadwal', 'Terjadwal']];
  function hariIniJakarta() { return new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); }

  window.STAF_SESI_MODAL = async function (ctx, sesi) {
    var pilihan;
    try { pilihan = await API.baca('sesi.pilihan', {}); }
    catch (err) { U.toast(err.message, true); return; }
    var opsiMurid = pilihan.murid.map(function (u) {
      return '<option value="' + E(u.id) + '"' + (sesi && sesi.id_murid === u.id ? ' selected' : '') + '>' + E(u.nama) + '</option>';
    }).join('');
    var opsiTutor = pilihan.tutor.map(function (u) {
      return '<option value="' + E(u.id) + '"' + (sesi && sesi.id_tutor === u.id ? ' selected' : '') + '>' + E(u.nama) + '</option>';
    }).join('');
    var opsiHadir = HADIR.map(function (h) {
      return '<option value="' + h[0] + '"' + (sesi && sesi.status_hadir === h[0] ? ' selected' : '') + '>' + h[1] + '</option>';
    }).join('');
    var m = U.modal(sesi ? 'Ubah catatan sesi' : 'Catat sesi privat',
      '<form id="f-ses">' + (sesi ? '<input type="hidden" name="id" value="' + E(sesi.id) + '">' : '') +
      '<div class="baris-form"><div class="field"><label for="s-m">Murid</label><select class="select" id="s-m" name="id_murid" required>' + opsiMurid + '</select></div>' +
      '<div class="field"><label for="s-t">Tanggal</label><input class="input" id="s-t" name="tanggal" type="date" required value="' + E(sesi ? sesi.tanggal : hariIniJakarta()) + '"></div></div>' +
      (ctx.me.role === 'tutor' ? '' : '<div class="field"><label for="s-tu">Tutor</label><select class="select" id="s-tu" name="id_tutor">' + opsiTutor + '</select></div>') +
      '<div class="field"><label for="s-h">Kehadiran</label><select class="select" id="s-h" name="status_hadir">' + opsiHadir + '</select></div>' +
      '<div class="field"><label for="s-mt">Materi yang dibahas</label><textarea class="textarea" id="s-mt" name="materi_dibahas">' + E(sesi ? sesi.materi_dibahas : '') + '</textarea></div>' +
      '<div class="field"><label for="s-pr">PR (tugas murid)</label><textarea class="textarea" id="s-pr" name="PR">' + E(sesi ? sesi.PR : '') + '</textarea></div>' +
      '<div class="field"><label for="s-ap">Action plan (dibaca orang tua)</label><textarea class="textarea" id="s-ap" name="action_plan">' + E(sesi ? sesi.action_plan : '') + '</textarea></div>' +
      '<button class="btn primer lebar" type="submit">Simpan catatan</button></form>');
    m.querySelector('#f-ses').onsubmit = async function (e) {
      e.preventDefault();
      var d = U.bacaForm(e.target);
      if (!d.id) delete d.id;
      if (await U.jalankan(function () { return API.panggil('sesi.simpan', { data: d }); }, 'Catatan sesi tersimpan')) {
        U.tutup(); API.bersihkanCache(); window.dispatchEvent(new Event('bc:refresh'));
      }
    };
  };

  window.VIEWS_STAF = V;
})();
