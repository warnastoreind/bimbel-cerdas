/* views-konten.js — Kelola konten untuk Operator, Admin, dan Tutor: bab & episode, materi, bank soal, dan paket latihan.
   Dibuka dari halaman Kursus lewat #kursus/<mapel>/kelola/<tab>. Tulis lewat konten.simpan, soal.simpan, dan paket.soal.simpan. */
(function () {
  var U = UI, E = U.esc, V = {};
  var STAF_KONTEN = ['operator', 'admin', 'tutor'];
  var TAB = [['konten', 'Bab & episode'], ['soal', 'Bank soal'], ['paket', 'Paket latihan']];
  var JENIS_SOAL = { pilihan_ganda: 'Pilihan ganda', isian: 'Isian singkat', uraian: 'Uraian' };
  var JENIS_MATERI = [['pdf', 'Dokumen PDF'], ['lembar_kerja', 'Lembar kerja'], ['lainnya', 'Lainnya']];

  function ringkas(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function labelMateri(tipe) { var t = JENIS_MATERI.find(function (x) { return x[0] === tipe; }); return t ? t[1] : (tipe || ''); }
  function segarkan() { U.tutup(); API.bersihkanCache(); window.dispatchEvent(new Event('bc:refresh')); }
  /** Jalankan fungsi async; galat ditampilkan sebagai toast (dipakai untuk pemuatan data sebelum modal terbuka). */
  function aman(fn) {
    return Promise.resolve().then(fn).catch(function (err) { U.toast((err && err.message) || 'Terjadi kesalahan.', true); });
  }
  function opsiPengguna(daftar, nilai) {
    return '<option value="">— belum dipilih —</option>' + daftar.map(function (u) {
      return '<option value="' + E(u.id) + '"' + (u.id === nilai ? ' selected' : '') + '>' + E(u.nama) + ' · ' + E(u.email) + '</option>';
    }).join('');
  }

  /* ---------- Halaman utama ---------- */
  V.kelola = async function (ctx, el, mapelParam, tab) {
    if (STAF_KONTEN.indexOf(ctx.me.role) < 0) throw { message: 'Halaman ini hanya untuk staf pengajar.' };
    var data = await API.baca('konten.daftar', { id_mapel: mapelParam || '' });
    var aktif = data.aktif;
    var tabAktif = TAB.some(function (t) { return t[0] === tab; }) ? tab : 'konten';
    if (!aktif) {
      el.innerHTML = '<div class="judul-baris"><h1 class="judul">Kelola konten</h1></div><div class="kartu kosong"><p>' +
        (ctx.me.role === 'tutor' ? 'Belum ada mapel binaan Anda. Minta admin menetapkan Anda sebagai tutor pengampu sebuah mapel.' : 'Belum ada mapel. Tambahkan mapel pertama.') + '</p>' +
        (ctx.me.role !== 'tutor' ? '<button class="btn primer" id="mapel-pertama">+ Mapel</button>' : '') + '</div>';
      var mp = el.querySelector('#mapel-pertama');
      if (mp) mp.onclick = function () { aman(function () { return formMapel(ctx, null); }); };
      return;
    }
    var mapel = data.mapel.find(function (m) { return m.id === aktif; });
    var basis = 'kursus/' + encodeURIComponent(aktif) + '/kelola';
    var pills = data.mapel.map(function (m) {
      return '<a class="pill" role="button" aria-pressed="' + (m.id === aktif) + '" href="#kursus/' + encodeURIComponent(m.id) + '/kelola/' + tabAktif + '" style="text-decoration:none;color:inherit">' + E(m.nama_mapel) + '</a>';
    }).join('');
    el.innerHTML = '<div class="judul-baris"><div><a class="btn kecil" href="#kursus/' + encodeURIComponent(aktif) + '">← Kembali ke kursus</a>' +
      '<h1 class="judul" style="margin-top:10px">Kelola konten</h1></div><div class="pills">' + pills + '</div></div>' +
      '<div class="pills" role="tablist" style="margin-bottom:16px">' + TAB.map(function (t) {
        return '<a class="pill" role="tab" aria-selected="' + (t[0] === tabAktif) + '" aria-pressed="' + (t[0] === tabAktif) + '" href="#' + basis + '/' + t[0] + '" style="text-decoration:none;color:inherit">' + t[1] + '</a>';
      }).join('') + '</div><div id="isi-kelola"></div>';
    var box = el.querySelector('#isi-kelola');
    if (tabAktif === 'konten') return renderKonten(box, ctx, data, mapel);
    var bank = await API.baca('soal.bank', { id_mapel: aktif });
    if (tabAktif === 'soal') return renderSoal(box, data, bank);
    return renderPaket(box, data, bank);
  };

  /* ---------- Bab & episode ---------- */
  function renderKonten(box, ctx, data, mapel) {
    var bab = data.series.map(function (s) {
      var eps = data.episode.filter(function (e) { return e.id_series === s.id; });
      return '<section class="kartu" style="margin-bottom:16px">' +
        '<div class="judul-baris" style="margin-bottom:8px"><div><span class="label-kat">Bab ' + E(s.urutan) + '</span>' +
        '<h2 class="judul-panel" style="margin-top:8px">' + E(s.judul_bab) + '</h2></div>' +
        '<div class="baris-aksi" style="margin-top:0;justify-content:flex-end"><button class="btn kecil" data-bab="' + E(s.id) + '">Ubah bab</button>' +
        '<button class="btn kecil primer" data-episode-baru="' + E(s.id) + '">+ Episode</button></div></div>' +
        (eps.length ? '<table class="tbl kartu-hp"><thead><tr><th>No</th><th>Judul</th><th>Durasi</th><th class="r"></th></tr></thead><tbody>' +
          eps.map(function (ep) {
            return '<tr><td data-label="No">' + E(ep.nomor) + '</td><td data-label="Judul"><b>' + E(ep.judul) + '</b></td>' +
              '<td data-label="Durasi">' + E(ep.durasi || '—') + '</td>' +
              '<td class="r"><button class="btn kecil" data-episode="' + E(ep.id) + '">Ubah</button> ' +
              '<button class="btn kecil" data-materi="' + E(ep.id) + '">Materi</button></td></tr>';
          }).join('') + '</tbody></table>' : '<p class="muted">Belum ada episode di bab ini.</p>') +
        '</section>';
    }).join('');
    box.innerHTML = '<div class="baris-aksi" style="margin:0 0 16px;justify-content:flex-end">' +
      (ctx.me.role !== 'tutor' ? '<button class="btn kecil" data-aksi="mapel-baru">+ Mapel</button>' : '') +
      '<button class="btn kecil" data-aksi="mapel-ubah">Ubah mapel</button>' +
      '<button class="btn kecil primer" data-aksi="bab-baru">+ Bab</button></div>' +
      (bab || '<div class="kartu kosong">Belum ada bab untuk mapel ini.</div>');
    box.onclick = function (e) {
      var t = e.target.closest('[data-aksi],[data-bab],[data-episode-baru],[data-episode],[data-materi]');
      if (!t) return;
      if (t.dataset.aksi === 'mapel-baru') return aman(function () { return formMapel(ctx, null); });
      if (t.dataset.aksi === 'mapel-ubah') return aman(function () { return formMapel(ctx, mapel); });
      if (t.dataset.aksi === 'bab-baru') return formBab(data, null);
      if (t.dataset.bab) return formBab(data, data.series.find(function (s) { return s.id === t.dataset.bab; }));
      if (t.dataset.episodeBaru) return aman(function () { return formEpisode(data, t.dataset.episodeBaru, null); });
      if (t.dataset.episode) return aman(function () { return formEpisode(data, null, t.dataset.episode); });
      if (t.dataset.materi) return aman(function () { return formMateri(t.dataset.materi); });
    };
  }

  async function formMapel(ctx, mapel) {
    var tutor = [];
    if (ctx.me.role !== 'tutor') {
      tutor = (await API.baca('admin.users.list', {})).filter(function (u) { return u.role === 'tutor' && u.status === 'aktif'; });
    }
    var m = U.modal(mapel ? 'Ubah mapel' : 'Mapel baru',
      '<form id="f-mapel">' + (mapel ? '<input type="hidden" name="id" value="' + E(mapel.id) + '">' : '') +
      '<div class="field"><label for="k-nama">Nama mapel</label><input class="input" id="k-nama" name="nama_mapel" required value="' + E(mapel ? mapel.nama_mapel : '') + '"></div>' +
      '<div class="field"><label for="k-jenjang">Jenjang</label><input class="input" id="k-jenjang" name="jenjang" placeholder="mis. SMP, SMA, Umum" value="' + E(mapel ? mapel.jenjang : '') + '"></div>' +
      (tutor.length ? '<div class="field"><label for="k-tutor">Tutor pengampu' + (mapel ? ' (kosongkan bila tidak diubah)' : '') + '</label><select class="select" id="k-tutor" name="id_tutor">' + opsiPengguna(tutor, '') + '</select></div>' : '') +
      '<button class="btn primer lebar" type="submit">Simpan</button></form>');
    m.querySelector('#f-mapel').onsubmit = async function (ev) {
      ev.preventDefault();
      var d = U.bacaForm(ev.target);
      if (!d.id_tutor) delete d.id_tutor;
      var r = await U.jalankan(function () { return API.panggil('konten.simpan', { jenis: 'mapel', data: d }); }, 'Mapel tersimpan');
      if (r) segarkan();
    };
  }

  function formBab(data, seri) {
    var m = U.modal(seri ? 'Ubah bab' : 'Bab baru',
      '<form id="f-bab">' + (seri ? '<input type="hidden" name="id" value="' + E(seri.id) + '">' : '') +
      '<input type="hidden" name="id_mapel" value="' + E(data.aktif) + '">' +
      '<div class="field"><label for="b-judul">Judul bab</label><input class="input" id="b-judul" name="judul_bab" required value="' + E(seri ? seri.judul_bab : '') + '"></div>' +
      '<div class="field"><label for="b-urut">Urutan</label><input class="input" id="b-urut" name="urutan" type="number" min="1" value="' + E(seri ? seri.urutan : data.series.length + 1) + '"></div>' +
      '<button class="btn primer lebar" type="submit">Simpan</button></form>');
    m.querySelector('#f-bab').onsubmit = async function (ev) {
      ev.preventDefault();
      var r = await U.jalankan(function () { return API.panggil('konten.simpan', { jenis: 'series', data: U.bacaForm(ev.target) }); }, 'Bab tersimpan');
      if (r) segarkan();
    };
  }

  async function formEpisode(data, seriId, episodeId) {
    var ep = null, sid = seriId;
    if (episodeId) {
      var det = await API.baca('konten.episode', { id: episodeId });
      ep = det.episode;
      sid = det.series ? det.series.id : sid;
    }
    var nomorBaru = data.episode.filter(function (x) { return x.id_series === sid; })
      .reduce(function (a, x) { return Math.max(a, Number(x.nomor) || 0); }, 0) + 1;
    var m = U.modal(ep ? 'Ubah episode' : 'Episode baru',
      '<form id="f-episode">' + (ep ? '<input type="hidden" name="id" value="' + E(ep.id) + '">' : '') +
      '<input type="hidden" name="id_series" value="' + E(sid) + '">' +
      '<div class="baris-form"><div class="field"><label for="e-no">Nomor</label><input class="input" id="e-no" name="nomor" type="number" min="1" required value="' + E(ep ? ep.nomor : nomorBaru) + '"></div>' +
      '<div class="field"><label for="e-dur">Durasi</label><input class="input" id="e-dur" name="durasi" placeholder="mis. 18 menit" value="' + E(ep ? ep.durasi : '') + '"></div></div>' +
      '<div class="field"><label for="e-judul">Judul episode</label><input class="input" id="e-judul" name="judul" required value="' + E(ep ? ep.judul : '') + '"></div>' +
      '<div class="field"><label for="e-link">Tautan video (YouTube atau Google Drive)</label><input class="input" id="e-link" name="link_video" type="url" placeholder="https://…" value="' + E(ep ? ep.link_video : '') + '"></div>' +
      '<div class="field"><label for="e-ts">Poin penting (satu poin per baris)</label><textarea class="textarea" id="e-ts" name="timestamp_penting" rows="4" style="height:auto;padding:10px 12px">' + E(ep ? ep.timestamp_penting : '') + '</textarea></div>' +
      '<button class="btn primer lebar" type="submit">Simpan</button></form>');
    m.querySelector('#f-episode').onsubmit = async function (ev) {
      ev.preventDefault();
      var r = await U.jalankan(function () { return API.panggil('konten.simpan', { jenis: 'episode', data: U.bacaForm(ev.target) }); }, 'Episode tersimpan');
      if (r) segarkan();
    };
  }

  /* ---------- Materi ---------- */
  async function formMateri(episodeId) {
    var det = await API.baca('konten.episode', { id: episodeId });
    var daftar = det.materi.map(function (x) {
      return '<li style="display:flex;justify-content:space-between;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)">' +
        '<span><b>' + E(x.judul) + '</b> <span class="muted">' + E(labelMateri(x.tipe)) + '</span></span>' +
        '<a class="btn kecil" href="' + E(x.preview) + '" target="_blank" rel="noopener">Pratinjau</a></li>';
    }).join('');
    var m = U.modal('Materi · ' + det.episode.judul,
      (daftar ? '<ul style="list-style:none;margin:0 0 16px;padding:0">' + daftar + '</ul>' : '<p class="muted" style="margin-bottom:16px">Belum ada materi untuk episode ini.</p>') +
      '<form id="f-materi"><input type="hidden" name="id_episode" value="' + E(episodeId) + '">' +
      '<div class="field"><label for="m-judul">Judul materi</label><input class="input" id="m-judul" name="judul" required></div>' +
      '<div class="baris-form"><div class="field"><label for="m-file">ID atau tautan file Google Drive</label><input class="input" id="m-file" name="id_file_drive" required placeholder="Tempel tautan file Drive"></div>' +
      '<div class="field"><label for="m-tipe">Jenis</label><select class="select" id="m-tipe" name="tipe">' + JENIS_MATERI.map(function (t) { return '<option value="' + t[0] + '">' + E(t[1]) + '</option>'; }).join('') + '</select></div></div>' +
      '<button class="btn primer lebar" type="submit">+ Tambah materi</button></form>');
    m.querySelector('#f-materi').onsubmit = async function (ev) {
      ev.preventDefault();
      var d = U.bacaForm(ev.target);
      var cocok = /\/d\/([\w-]+)/.exec(d.id_file_drive || '');
      if (cocok) d.id_file_drive = cocok[1];           // tautan /file/d/ID/view → ambil ID-nya
      var r = await U.jalankan(function () { return API.panggil('konten.simpan', { jenis: 'materi', data: d }); }, 'Materi ditambahkan');
      if (r) { U.tutup(); API.bersihkanCache(); aman(function () { return formMateri(episodeId); }); }
    };
  }

  /* ---------- Bank soal ---------- */
  function renderSoal(box, data, bank) {
    var baris = bank.soal.map(function (s) {
      return '<tr><td data-label="Topik"><b>' + E(s.topik) + '</b><div class="sub">' + E(s.tingkat) + '</div></td>' +
        '<td data-label="Jenis">' + E(JENIS_SOAL[s.tipe] || s.tipe) + '</td>' +
        '<td data-label="Pertanyaan">' + E(ringkas(s.pertanyaan, 120)) + '</td>' +
        '<td data-label="Kunci">' + E(s.kunci) + '</td>' +
        '<td class="r"><button class="btn kecil" data-soal="' + E(s.id) + '">Ubah</button></td></tr>';
    }).join('');
    box.innerHTML = '<div class="baris-aksi" style="margin:0 0 12px"><span class="muted">' + bank.soal.length + ' soal di mapel ini</span>' +
      '<button class="btn kecil primer" data-soal-baru="1">+ Soal</button></div>' +
      '<div class="panel-tabel">' + (baris ? '<table class="tbl kartu-hp"><thead><tr><th>Topik</th><th>Jenis</th><th>Pertanyaan</th><th>Kunci</th><th class="r"></th></tr></thead><tbody>' + baris + '</tbody></table>' : '<div class="kosong">Belum ada soal. Tambahkan soal pertama.</div>') + '</div>';
    box.onclick = function (e) {
      var t = e.target.closest('[data-soal],[data-soal-baru]');
      if (!t) return;
      if (t.dataset.soalBaru) return formSoal(data.aktif, bank, null);
      formSoal(data.aktif, bank, bank.soal.find(function (s) { return s.id === t.dataset.soal; }));
    };
  }

  function formSoal(idMapel, bank, s) {
    var tipeAktif = s ? s.tipe : 'pilihan_ganda';
    var tingkatAktif = s ? s.tingkat : 'Sedang';
    var opsiTeks = s && Array.isArray(s.opsi) ? s.opsi.join('\n') : '';
    var m = U.modal(s ? 'Ubah soal' : 'Soal baru',
      '<form id="f-soal">' + (s ? '<input type="hidden" name="id" value="' + E(s.id) + '">' : '') +
      '<input type="hidden" name="id_mapel" value="' + E(idMapel) + '">' +
      '<div class="baris-form"><div class="field"><label for="s-topik">Topik</label><input class="input" id="s-topik" name="topik" required value="' + E(s ? s.topik : '') + '"></div>' +
      '<div class="field"><label for="s-tingkat">Tingkat</label><select class="select" id="s-tingkat" name="tingkat">' + bank.tingkat.map(function (t) {
        return '<option' + (t === tingkatAktif ? ' selected' : '') + '>' + E(t) + '</option>';
      }).join('') + '</select></div></div>' +
      '<div class="field"><label for="s-tipe">Jenis soal</label><select class="select" id="s-tipe" name="tipe">' + bank.tipe.map(function (t) {
        return '<option value="' + E(t) + '"' + (t === tipeAktif ? ' selected' : '') + '>' + E(JENIS_SOAL[t] || t) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field"><label for="s-tanya">Pertanyaan</label><textarea class="textarea" id="s-tanya" name="pertanyaan" required rows="4" style="height:auto;padding:10px 12px">' + E(s ? s.pertanyaan : '') + '</textarea></div>' +
      '<div class="field"><label for="s-opsi">Opsi jawaban (pilihan ganda: satu opsi per baris, 2–5 opsi)</label><textarea class="textarea" id="s-opsi" name="opsi" rows="4" style="height:auto;padding:10px 12px">' + E(opsiTeks) + '</textarea></div>' +
      '<div class="baris-form"><div class="field"><label for="s-kunci">Kunci jawaban</label><input class="input" id="s-kunci" name="kunci" required value="' + E(s ? s.kunci : '') + '"><small class="muted">Pilihan ganda: huruf A–E. Isian: alternatif jawaban dipisah |. Uraian: rubrik singkat.</small></div>' +
      '<div class="field"><label for="s-bahas">Pembahasan (opsional)</label><textarea class="textarea" id="s-bahas" name="pembahasan" rows="3" style="height:auto;padding:10px 12px">' + E(s ? s.pembahasan || '' : '') + '</textarea></div></div>' +
      '<button class="btn primer lebar" type="submit">Simpan</button></form>');
    m.querySelector('#f-soal').onsubmit = async function (ev) {
      ev.preventDefault();
      var d = U.bacaForm(ev.target);
      d.opsi = String(d.opsi || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
      var r = await U.jalankan(function () { return API.panggil('soal.simpan', { data: d }); }, 'Soal tersimpan');
      if (r) segarkan();
    };
  }

  /* ---------- Paket latihan ---------- */
  function renderPaket(box, data, bank) {
    var baris = bank.paket.map(function (p) {
      return '<tr><td data-label="Nama"><b>' + E(p.nama) + '</b></td>' +
        '<td data-label="Mode">' + E(p.mode === 'tryout' ? 'Tryout' : 'Latihan') + '</td>' +
        '<td data-label="Soal">' + p.daftar_id_soal.length + ' soal</td>' +
        '<td data-label="Waktu">' + (p.durasi_menit ? p.durasi_menit + ' menit' : 'Tanpa batas') + '</td>' +
        '<td class="r"><button class="btn kecil" data-paket="' + E(p.id) + '">Ubah</button></td></tr>';
    }).join('');
    box.innerHTML = '<div class="baris-aksi" style="margin:0 0 12px"><span class="muted">' + bank.paket.length + ' paket di mapel ini</span>' +
      '<button class="btn kecil primer" data-paket-baru="1">+ Paket</button></div>' +
      '<div class="panel-tabel">' + (baris ? '<table class="tbl kartu-hp"><thead><tr><th>Nama</th><th>Mode</th><th>Soal</th><th>Waktu</th><th class="r"></th></tr></thead><tbody>' + baris + '</tbody></table>' : '<div class="kosong">Belum ada paket. Buat paket dari soal di Bank soal.</div>') + '</div>';
    box.onclick = function (e) {
      var t = e.target.closest('[data-paket],[data-paket-baru]');
      if (!t) return;
      if (t.dataset.paketBaru) return formPaket(data.aktif, bank, null);
      formPaket(data.aktif, bank, bank.paket.find(function (p) { return p.id === t.dataset.paket; }));
    };
  }

  function formPaket(idMapel, bank, p) {
    if (!bank.soal.length) { U.toast('Tambahkan soal di Bank soal dulu.', true); return; }
    var pilih = p ? p.daftar_id_soal : [];
    var daftarSoal = bank.soal.map(function (s) {
      return '<label style="display:flex;gap:8px;align-items:flex-start;margin:0 0 10px;cursor:pointer">' +
        '<input type="checkbox" name="soal" value="' + E(s.id) + '"' + (pilih.indexOf(s.id) >= 0 ? ' checked' : '') + ' style="margin-top:4px">' +
        '<span><b>' + E(s.topik) + '</b> · ' + E(JENIS_SOAL[s.tipe] || s.tipe) + '<br><span class="muted">' + E(ringkas(s.pertanyaan, 90)) + '</span></span></label>';
    }).join('');
    var m = U.modal(p ? 'Ubah paket' : 'Paket baru',
      '<form id="f-paket">' + (p ? '<input type="hidden" name="id" value="' + E(p.id) + '">' : '') +
      '<input type="hidden" name="id_mapel" value="' + E(idMapel) + '">' +
      '<div class="baris-form"><div class="field"><label for="p-nama">Nama paket</label><input class="input" id="p-nama" name="nama" required value="' + E(p ? p.nama : '') + '"></div>' +
      '<div class="field"><label for="p-mode">Mode</label><select class="select" id="p-mode" name="mode">' +
      '<option value="latihan"' + (!p || p.mode !== 'tryout' ? ' selected' : '') + '>Latihan</option>' +
      '<option value="tryout"' + (p && p.mode === 'tryout' ? ' selected' : '') + '>Tryout (berwaktu)</option></select></div></div>' +
      '<div class="field"><label for="p-durasi">Durasi (menit)</label><input class="input" id="p-durasi" name="durasi_menit" type="number" min="0" value="' + E(p ? p.durasi_menit : 0) + '"><small class="muted">0 = tanpa batas waktu.</small></div>' +
      '<div class="field"><b>Soal dalam paket</b><div style="max-height:260px;overflow:auto;border:var(--bw) solid var(--ink);border-radius:12px;padding:12px;margin-top:6px">' + daftarSoal + '</div></div>' +
      '<button class="btn primer lebar" type="submit">Simpan</button></form>');
    m.querySelector('#f-paket').onsubmit = async function (ev) {
      ev.preventDefault();
      var f = ev.target, d = U.bacaForm(f);
      delete d.soal;
      d.daftar_id_soal = Array.prototype.map.call(f.querySelectorAll('input[name="soal"]:checked'), function (x) { return x.value; });
      var r = await U.jalankan(function () { return API.panggil('paket.soal.simpan', { data: d }); }, 'Paket tersimpan');
      if (r) segarkan();
    };
  }

  window.VIEWS_KONTEN = V;
})();
