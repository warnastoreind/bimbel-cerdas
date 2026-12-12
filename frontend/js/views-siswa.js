/* views-siswa.js — tampilan untuk Murid & Orang Tua (+ jadwal & progres yang dipakai semua peran). */
(function () {
  var U = UI, E = U.esc;
  var V = {};

  /* ---------- Beranda ---------- */
  V.beranda = async function (ctx, el) {
    if (ctx.me.role === 'murid' || ctx.me.role === 'ortu' || ctx.me.role === 'tutor') {
      var pakai = await API.baca('jadwal.list', {});
      var pengumuman = await API.baca('pengumuman.list', {});
      var pakai2 = ctx.me.role === 'murid' ? await API.baca('konten.daftar', {}) : null;
      el.innerHTML = '<div class="judul-baris"><h1 class="judul">Beranda</h1></div>' +
        '<div class="grid-8-4">' +
        '<div class="panel-tabel"><div class="panel-head"><h2 class="judul-panel">Sesi privat berikutnya</h2><a href="#jadwal">Lihat semua</a></div>' +
        tabelJadwal(pakai.filter(function (j) { return j.waktu >= new Date().toISOString().slice(0, 10); }).slice(0, 5)) + '</div>' +
        '<div class="kartu gelap"><div class="muted">Pengumuman terbaru</div>' +
        (pengumuman[0] ? '<h3 style="font-size:20px;line-height:28px;margin:12px 0">' + E(pengumuman[0].judul) + '</h3><p style="font-size:13px;opacity:.9">' + E(pengumuman[0].isi).slice(0, 200) + '</p>'
          : '<p style="margin-top:12px">Belum ada pengumuman.</p>') +
        '</div></div>' +
        (pakai2 ? '<h2 class="judul-panel" style="margin:22px 0 12px">Kursus saya</h2><div class="grid-3">' +
          (pakai2.mapel || []).map(function (m, i) {
            return '<a class="kartu kursus ' + U.warna(i) + '" href="#kursus/' + E(m.id) + '" style="color:inherit"><div class="kartu-top"><span class="label-kat">' + E(m.jenjang || 'Mapel') + '</span></div><h3>' + E(m.nama_mapel) + '</h3></a>';
          }).join('') + '</div>' : '');
      return;
    }
    el.innerHTML = '<div class="judul-baris"><h1 class="judul">Beranda</h1></div>' + U.skeleton(2);
    var d = await API.baca('progres.daftar', {});
    el.querySelector('.skeleton') && (el.innerHTML = '');
    var rata = d.length ? Math.round(d.reduce(function (a, x) { return a + x.persen_video; }, 0) / d.length) : 0;
    el.innerHTML = '<div class="judul-baris"><h1 class="judul">Beranda</h1></div><div class="grid-3">' +
      '<div class="kartu kuning"><div class="muted">Jumlah murid</div><div class="angka-besar">' + d.length + '</div></div>' +
      '<div class="kartu ungu"><div class="muted">Rata-rata penyelesaian video</div><div class="angka-besar">' + rata + '%</div></div>' +
      '<div class="kartu biru"><div class="muted">Tugas cepat</div><p style="margin:10px 0 0"><a href="#tagihan">Cek tagihan</a> · <a href="#kontak">Antrean WA</a></p></div></div>';
  };

  function tabelJadwal(list) {
    if (!list.length) return '<div class="kosong">Belum ada sesi terjadwal.</div>';
    return '<table class="tbl"><thead><tr><th>Waktu</th><th>Murid</th><th>Tutor</th><th class="r">Status</th></tr></thead><tbody>' +
      list.map(function (j) {
        return '<tr><td><b>' + E(String(j.waktu).replace('T', ' ').slice(0, 16)) + '</b></td><td>' + E(j.nama_murid) +
          '</td><td>' + E(j.nama_tutor) + '</td><td class="r"><span class="status st-netral">' + E(j.status) + '</span></td></tr>';
      }).join('') + '</tbody></table>';
  }

  /* ---------- Kursus (mapel → series → episode) ---------- */
  V.kursus = async function (ctx, el, param) {
    var data = await API.baca('konten.daftar', { id_mapel: param || '' });
    var aktif = data.mapel.find(function (m) { return m.id === data.aktif; });
    var pills = data.mapel.map(function (m) {
      return '<a class="pill" role="button" aria-pressed="' + (m.id === data.aktif) + '" href="#kursus/' + E(m.id) + '" style="text-decoration:none;color:inherit">' + E(m.nama_mapel) + '</a>';
    }).join('');
    var seriHtml = data.series.length ? data.series.map(function (s, i) {
      var eps = data.episode.filter(function (e) { return e.id_series === s.id; });
      var selesai = eps.filter(function (e) { return data.progres[e.id] && data.progres[e.id].status === 'selesai'; }).length;
      var pct = eps.length ? Math.round(selesai / eps.length * 100) : 0;
      var next = eps.find(function (e) { return !(data.progres[e.id] && data.progres[e.id].status === 'selesai'); }) || eps[0];
      return '<div class="kartu kursus ' + U.warna(i) + '">' +
        '<div class="kartu-top"><span class="label-kat">Bab ' + E(s.urutan) + '</span></div>' +
        '<h3>' + E(s.judul_bab) + '</h3>' +
        '<div class="kemajuan-baris"><span>Progres</span><span>' + selesai + '/' + eps.length + ' episode</span></div>' +
        '<div class="bilah"><i style="width:' + pct + '%"></i></div>' +
        '<div class="baris-aksi"><span class="muted">' + (eps.length ? 'Episode ' + E(eps[0].nomor) + '–' + E(eps[eps.length - 1].nomor) : 'Belum ada episode') + '</span>' +
        (next ? '<a class="btn primer kecil" href="#kursus/' + E(data.aktif) + '/ep/' + E(next.id) + '">Lanjutkan</a>' : '') + '</div></div>';
    }).join('') : '<div class="kartu kosong">Belum ada bab untuk mapel ini.</div>';

    var epHtml = data.episode.map(function (e) {
      var st = data.progres[e.id] && data.progres[e.id].status === 'selesai';
      return '<a class="ep ' + (st ? 'selesai' : '') + '" href="#kursus/' + E(data.aktif) + '/ep/' + E(e.id) + '" style="text-decoration:none;color:inherit">' +
        '<span class="no">' + (st ? '✓' : E(e.nomor)) + '</span><span style="flex:1"><b>' + E(e.judul) + '</b><br><span class="muted">' + E(e.durasi || '') + '</span></span></a>';
    }).join('') || '<div class="kosong">Belum ada episode.</div>';

    var kelola = ['operator', 'admin', 'tutor'].indexOf(ctx.me.role) >= 0 && aktif ? '<div class="baris-aksi" style="margin-top:0;justify-content:flex-end"><a class="btn kecil primer" href="#kursus/' + encodeURIComponent(aktif.id) + '/kelola/konten">Kelola konten</a></div>' : '';
    el.innerHTML = '<div class="judul-baris"><h1 class="judul">Kursus Saya</h1><div class="pills">' + pills + '</div></div>' + kelola +
      '<div class="grid-8-4"><div class="grid-3" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">' + seriHtml + '</div>' +
      '<div class="panel-tabel"><div class="panel-head"><h2 class="judul-panel">' + E(aktif ? aktif.nama_mapel : 'Episode') + '</h2></div><div class="daftar-eps">' + epHtml + '</div></div></div>';
  };

  /** Ubah tautan menjadi URL embed (YouTube atau Drive). */
  function urlEmbed(link, mulai) {
    var m = /(?:youtube\.com\/(?:watch\?v=|embed\/|live\/)|youtu\.be\/)([\w-]{6,})/.exec(link || '');
    if (m) return 'https://www.youtube-nocookie.com/embed/' + m[1] + '?rel=0&start=' + (mulai || 0);
    var d = /drive\.google\.com\/file\/d\/([\w-]+)/.exec(link || '');
    if (d) return 'https://drive.google.com/file/d/' + d[1] + '/preview';
    return '';
  }

  /** Player: video iframe, materi, navigasi episode, dan progres (waktu tonton perkiraan, disimpan tiap 15 dtk). */
  V.episode = async function (ctx, el, param) {
    var ep = await API.baca('konten.episode', { id: param });
    var detik = ep.progres ? ep.progres.detik : 0;
    var url = urlEmbed(ep.episode.link_video, detik);
    var sudah = ep.progres && ep.progres.status === 'selesai';
    el.innerHTML = '<div class="judul-baris"><div><div class="muted">' + E(ep.series ? ep.series.judul_bab : '') + '</div><h1 class="judul" style="font-size:24px">' + E(ep.episode.judul) + '</h1></div>' +
      '<a class="btn" href="#kursus/' + E(ep.series ? ep.series.id_mapel : '') + '">← Kembali</a></div>' +
      '<div class="grid-8-4"><div>' +
      '<div class="player">' + (url ? '<iframe src="' + E(url) + '" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen title="' + E(ep.episode.judul) + '"></iframe>' : '<div class="kosong" style="color:#fff">Video belum tersedia.</div>') + '</div>' +
      '<div class="judul-baris" style="margin-top:12px"><span class="muted" id="stat-tonton">Waktu tonton tercatat: ' + Math.floor(detik / 60) + ' mnt</span>' +
      (ctx.me.role === 'murid' ? '<button class="btn primer" id="btn-selesai" ' + (sudah ? 'disabled' : '') + '>' + (sudah ? 'Sudah selesai ✓' : 'Tandai selesai') + '</button>' : '') + '</div>' +
      (ep.episode.timestamp_penting ? '<div class="kartu" style="margin-top:12px"><b>Poin penting</b><p style="white-space:pre-line;margin:8px 0 0">' + E(ep.episode.timestamp_penting) + '</p></div>' : '') +
      '</div><div><div class="panel-tabel"><h2 class="judul-panel" style="margin-bottom:10px">Materi</h2>' +
      (ep.materi.length ? ep.materi.map(function (m) {
        return '<div class="ep" style="cursor:default"><span style="flex:1"><b>' + E(m.judul) + '</b><br><span class="muted">' + E(m.tipe || 'PDF') + '</span></span>' +
          '<a class="btn kecil" href="' + E(m.preview) + '" target="_blank" rel="noopener">Buka</a></div>';
      }).join('') : '<div class="kosong">Belum ada materi.</div>') +
      '<div class="judul-baris" style="margin-top:14px">' + (ep.prev && ep.series ? '<a class="btn kecil" href="#kursus/' + E(ep.series.id_mapel) + '/ep/' + E(ep.prev) + '">← Sebelumnya</a>' : '<span class="btn kecil" style="opacity:.45">← Sebelumnya</span>') +
      (ep.next && ep.series ? '<a class="btn kecil primer" href="#kursus/' + E(ep.series.id_mapel) + '/ep/' + E(ep.next) + '">Berikutnya →</a>' : '<span class="btn kecil primer" style="opacity:.45">Berikutnya →</span>') + '</div>' +
      '</div></div></div>';

    if (ctx.me.role !== 'murid') return;   // progres tonton hanya dicatat untuk murid
    var detikSekarang = detik, aktif = 0, timer = setInterval(async function () {
      if (document.hidden) return;
      aktif += 15; detikSekarang += 15;
      var stat = document.getElementById('stat-tonton');
      if (stat) stat.textContent = 'Waktu tonton tercatat: ' + Math.floor(detikSekarang / 60) + ' mnt';
      if (aktif % 60 === 0) { API.panggil('progres.tonton', { id_episode: ep.episode.id, detik: detikSekarang }).catch(function () {}); }
    }, 15000);
    ctx.bersihkan.push(function () { clearInterval(timer); if (aktif) API.panggil('progres.tonton', { id_episode: ep.episode.id, detik: detikSekarang }).catch(function () {}); });
    var btn = document.getElementById('btn-selesai');
    if (btn) btn.onclick = async function () {
      var r = await U.jalankan(function () { return API.panggil('progres.tonton', { id_episode: ep.episode.id, detik: detikSekarang, selesai: true }); }, 'Episode ditandai selesai');
      if (r) { btn.disabled = true; btn.textContent = 'Sudah selesai ✓'; API.bersihkanCache(); }
    };
  };

  /* ---------- Latihan & tryout ---------- */
  V.latihan = async function (ctx, el) {
    var paket = await API.baca('latihan.paket', {});
    el.innerHTML = '<div class="judul-baris"><h1 class="judul">Latihan</h1></div><div class="grid-3">' +
      (paket.map(function (p, i) {
        return '<div class="kartu kursus ' + U.warna(i) + '"><div class="kartu-top"><span class="label-kat">' + E(p.nama_mapel) + '</span><span class="label-kat">' + (p.mode === 'tryout' ? 'Tryout' : 'Latihan') + '</span></div>' +
          '<h3>' + E(p.nama) + '</h3><div class="kemajuan-baris"><span>' + p.jumlah + ' soal</span><span>' + (p.durasi_menit ? p.durasi_menit + ' mnt' : 'Tanpa batas') + '</span></div>' +
          '<div class="baris-aksi"><span class="muted">' + (p.mode === 'tryout' ? 'Skor & rekap waktu' : 'Pembahasan langsung') + '</span>' +
          '<button class="btn primer kecil" data-mulai="' + E(p.id) + '">Mulai</button></div></div>';
      }).join('') || '<div class="kartu kosong">Belum ada paket latihan.</div>') + '</div>';
    el.onclick = function (e) {
      var b = e.target.closest('[data-mulai]'); if (!b) return;
      mulaiLatihan(ctx, b.dataset.mulai, el);
    };
  };

  async function mulaiLatihan(ctx, idPaket, el) {
    var r = await U.jalankan(function () { return API.panggil('latihan.mulai', { id_paket: idPaket }); });
    if (!r) return;
    var jawaban = {}, waktu = {}, foto = {}, t0 = Date.now(), qIdx = 0, soal = r.soal, mode = r.attempt.mode;
    var durasi = (r.attempt.durasi_menit || 0) * 60, sisa = durasi;
    var tick = setInterval(function () {
      if (durasi) { sisa--; var tEl = document.getElementById('timer'); if (tEl) tEl.textContent = fmtDetik(sisa); if (sisa <= 0) kirim(); }
    }, 1000);
    function fmtDetik(s) { return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
    function catatWaktu() { var q = soal[qIdx]; if (q) waktu[q.id] = (waktu[q.id] || 0) + Math.round((Date.now() - t0) / 1000); t0 = Date.now(); }
    function render() {
      var q = soal[qIdx], opsi = q.opsi || [];
      var input = q.tipe === 'pilihan_ganda'
        ? opsi.map(function (o, i) {
            var huruf = String.fromCharCode(65 + i), on = jawaban[q.id] === huruf;
            return '<label class="opsi" aria-checked="' + on + '"><input type="radio" name="jw" value="' + huruf + '" ' + (on ? 'checked' : '') + '><b>' + huruf + '.</b> ' + E(o) + '</label>';
          }).join('')
        : q.tipe === 'isian' ? '<input class="input" id="jw-isian" placeholder="Jawaban singkat" value="' + E(jawaban[q.id] || '') + '">'
        : '<p class="muted">Soal uraian: jawab di kertas, lalu unggah fotonya di bawah ini.</p>' +
          '<div class="field" style="margin-top:6px"><label for="jw-foto">Foto jawaban (JPG, PNG, WEBP, atau PDF; maks. 5 MB)</label>' +
          '<input class="input" id="jw-foto" type="file" accept="image/*,application/pdf" style="padding-top:8px">' +
          '<small class="muted" id="jw-foto-st">' + (foto[q.id] ? '✓ Foto sudah terunggah' : 'Belum ada foto') + '</small></div>';
      el.innerHTML = '<div class="judul-baris"><h1 class="judul" style="font-size:24px">' + E(r.attempt.nama) + '</h1>' +
        (durasi ? '<div class="timer" id="timer">' + fmtDetik(sisa) + '</div>' : '') + '</div>' +
        '<div class="kartu"><div class="kartu-top"><span class="label-kat">Soal ' + (qIdx + 1) + ' dari ' + soal.length + '</span><span class="label-kat">' + E(q.topik) + ' · ' + E(q.tingkat) + '</span></div>' +
        '<div style="font-size:16px;margin:14px 0;white-space:pre-line">' + E(q.pertanyaan) + '</div>' + input +
        '<div class="judul-baris" style="margin-top:14px"><button class="btn" id="prev" ' + (qIdx === 0 ? 'disabled' : '') + '>← Sebelumnya</button>' +
        (qIdx < soal.length - 1 ? '<button class="btn primer" id="next">Berikutnya →</button>' : '<button class="btn primer" id="kirim">Kirim jawaban</button>') + '</div></div>' +
        '<div class="kartu" style="margin-top:12px"><b>Navigasi</b><div class="pills" style="margin-top:8px">' + soal.map(function (s, i) {
          return '<button class="pill" data-go="' + i + '" aria-pressed="' + (i === qIdx) + '">' + (i + 1) + ((jawaban[s.id] || foto[s.id]) ? ' ✓' : '') + '</button>';
        }).join('') + '</div></div>';
      el.querySelectorAll('input[name=jw]').forEach(function (inp) { inp.onchange = function () { jawaban[q.id] = inp.value; }; });
      var isi = document.getElementById('jw-isian'); if (isi) isi.oninput = function () { jawaban[q.id] = isi.value; };
      var p = document.getElementById('prev'); if (p) p.onclick = function () { catatWaktu(); qIdx--; render(); };
      var n = document.getElementById('next'); if (n) n.onclick = function () { catatWaktu(); qIdx++; render(); };
      var k = document.getElementById('kirim'); if (k) k.onclick = function () { if (unggahAktif > 0) { UI.toast('Tunggu foto selesai diunggah, lalu kirim.'); return; } if (confirm('Kirim jawaban sekarang?')) kirim(); };
      var fotoIn = document.getElementById('jw-foto'); if (fotoIn) fotoIn.onchange = function () { unggahFoto(q, fotoIn.files[0]); };
      el.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { catatWaktu(); qIdx = Number(b.dataset.go); render(); }; });
    }
    var sudahKirim = false, unggahAktif = 0;
    async function unggahFoto(q, f) {
      if (!f) return;
      var st = document.getElementById('jw-foto-st');
      if (f.size > 5 * 1024 * 1024) { if (st) st.textContent = 'Berkas lebih dari 5 MB. Perkecil dulu, lalu pilih lagi.'; return; }
      unggahAktif++; if (st) st.textContent = 'Mengunggah…';
      var berkas = await U.jalankan(async function () {
        var k = await UI.kompresGambar(f);
        return API.panggil('berkas.unggah', { kind: 'jawaban', mime: k.mime, base64: k.base64, nama: 'jawaban-' + q.id });
      });
      unggahAktif--;
      if (berkas && berkas.id) { foto[q.id] = berkas.id; if (!sudahKirim) render(); return; }
      var st2 = document.getElementById('jw-foto-st'); if (st2) st2.textContent = 'Gagal mengunggah. Coba pilih lagi.';
    }
    async function kirim() {
      if (sudahKirim) return; sudahKirim = true; catatWaktu(); clearInterval(tick);
      var h = await U.jalankan(function () { return API.panggil('latihan.kirim', { id_attempt: r.attempt.id, jawaban: jawaban, waktu: waktu, foto: foto }); });
      if (!h) { sudahKirim = false; return; }
      el.innerHTML = hasilHtml(h, r.attempt.nama);
    }
    ctx.bersihkan.push(function () { clearInterval(tick); });
    render();
  }
  function hasilHtml(h, nama) {
    var pemb = (h.pembahasan || []).map(function (p, i) {
      return '<div class="kartu" style="margin-top:10px"><b>' + (p.benar === null ? 'Uraian' : p.benar ? '✓ Benar' : '✗ Salah') + '</b>' +
        '<p class="muted" style="margin:6px 0">Kunci: <b>' + E(p.kunci) + '</b> · Jawaban kamu: ' + E(p.jawaban || '-') + '</p>' +
        (p.pembahasan ? '<p style="white-space:pre-line;margin:0">' + E(p.pembahasan) + '</p>' : '') + '</div>';
    }).join('');
    return '<div class="judul-baris"><h1 class="judul">Hasil: ' + E(nama) + '</h1></div>' +
      '<div class="grid-3"><div class="kartu kuning"><div class="muted">Skor</div><div class="angka-besar">' + h.skor + '</div></div>' +
      '<div class="kartu ungu"><div class="muted">Benar</div><div class="angka-besar">' + h.jumlah_benar + ' / ' + h.jumlah_soal + '</div></div>' +
      '<div class="kartu biru"><div class="muted">Status</div><p style="margin:8px 0 0;font-weight:600">' + (h.terlambat ? 'Dikirim melewati waktu' : 'Tepat waktu') + '</p></div></div>' +
      '<div class="panel-tabel" style="margin-top:16px"><h2 class="judul-panel">Rekap per topik</h2>' + h.rekap_topik.map(function (t, i) {
        var p = Math.round(t.benar / t.total * 100);
        return '<div class="bar-h"><span class="lbl">' + E(t.topik) + '</span><span class="trk"><i style="width:' + p + '%;background:' + ['var(--yellow)', 'var(--lilac)', 'var(--baby)'][i % 3] + '"></i></span><span class="val">' + p + '%</span></div>';
      }).join('') + '</div>' + (h.mode === 'latihan' ? '<h2 class="judul-panel" style="margin:18px 0 0">Pembahasan</h2>' + pemb : '') +
      '<div style="margin-top:16px"><a class="btn primer" href="#latihan">Kembali ke Latihan</a></div>';
  }

  /* ---------- Jadwal ---------- */
  V.jadwal = async function (ctx, el) {
    var list = await API.baca('jadwal.list', {});
    var staf = ['operator', 'admin', 'tutor'].indexOf(ctx.me.role) >= 0;
    el.innerHTML = '<div class="judul-baris"><h1 class="judul">Jadwal & Catatan</h1>' + (staf ? '<button class="btn primer" id="btn-jadwal">+ Jadwal sesi</button>' : '') + '</div>' +
      '<div class="panel-tabel"><div class="panel-head"><h2 class="judul-panel">Jadwal sesi</h2></div>' +
      (list.length ? '<table class="tbl kartu-hp"><thead><tr><th>Waktu</th><th>Murid</th><th>Tutor</th>' + (staf ? '<th>Catatan</th>' : '') + '<th class="r">Status</th></tr></thead><tbody>' +
        list.map(function (j) {
          return '<tr><td data-label="Waktu"><b>' + E(j.waktu.replace('T', ' ').slice(0, 16)) + '</b></td><td data-label="Murid">' + E(j.nama_murid) + '</td><td data-label="Tutor">' + E(j.nama_tutor) + '</td>' +
            (staf ? '<td data-label="Catatan" class="sub">' + E(j.catatan) + '</td>' : '') +
            '<td data-label="Status" class="r"><span class="status st-netral">' + E(j.status) + '</span></td></tr>';
        }).join('') + '</tbody></table>' : '<div class="kosong">Belum ada jadwal.</div>') + '</div>' +
      (ctx.me.role === 'murid' ? '' : '<div class="panel-tabel" style="margin-top:16px"><div class="panel-head"><h2 class="judul-panel">Catatan sesi</h2>' + (staf ? '<button class="btn kecil" id="btn-sesi">+ Catat sesi</button>' : '') + '</div><div id="isi-sesi"><div class="skeleton" style="height:120px"></div></div></div>');
    var b = document.getElementById('btn-jadwal');
    if (b) b.onclick = function () { ctx.modalJadwal && ctx.modalJadwal(); };
    if (ctx.me.role !== 'murid') muatSesi(ctx);
  };

  /* ---------- Catatan sesi (Tutor, Staf, Orang Tua) ---------- */
  async function muatSesi(ctx) {
    var role = ctx.me.role, isi = document.getElementById('isi-sesi');
    if (!isi) return;
    try {
      var daftar;
      if (role === 'ortu') {
        var anak = await API.baca('anak.list', {});
        if (!anak.length) { isi.innerHTML = '<div class="kosong">Belum ada anak yang terhubung.</div>'; return; }
        var per = await Promise.all(anak.map(function (a) { return API.baca('sesi.list', { id_murid: a.id }); }));
        daftar = per.reduce(function (acc, x) { return acc.concat(x); }, []);
      } else {
        daftar = (await API.baca('sesi.list', {})).slice();
      }
      daftar.sort(function (a, b) { return a.tanggal < b.tanggal ? 1 : -1; });
      isi.innerHTML = tabelSesi(daftar, role);
      isi.onclick = function (e) {
        var b = e.target.closest('[data-sesi]'); if (!b) return;
        window.STAF_SESI_MODAL(ctx, daftar.find(function (x) { return x.id === b.dataset.sesi; }));
      };
      var tambah = document.getElementById('btn-sesi');
      if (tambah) tambah.onclick = function () { window.STAF_SESI_MODAL(ctx, null); };
    } catch (e) {
      isi.innerHTML = '<div class="kosong">' + E(e.message || 'Catatan sesi belum dapat dimuat.') + '</div>';
    }
  }

  function tabelSesi(list, role) {
    if (!list.length) return '<div class="kosong">Belum ada catatan sesi.</div>';
    var staf = ['operator', 'admin', 'tutor'].indexOf(role) >= 0;
    return '<table class="tbl kartu-hp"><thead><tr><th>Tanggal</th><th>Murid</th><th>Kehadiran</th><th>Materi</th>' +
      (role !== 'ortu' ? '<th>PR</th>' : '') + (staf ? '<th class="r"></th>' : '') + '</tr></thead><tbody>' +
      list.slice(0, 50).map(function (s) {
        return '<tr><td data-label="Tanggal"><b>' + U.tgl(s.tanggal) + '</b></td><td data-label="Murid">' + E(s.nama_murid) + '</td>' +
          '<td data-label="Kehadiran"><span class="status st-netral">' + E(s.status_hadir) + '</span></td>' +
          '<td data-label="Materi" class="sub">' + E(s.materi_dibahas) + (s.action_plan ? '<div><b>Action plan:</b> ' + E(s.action_plan) + '</div>' : '') + '</td>' +
          (role !== 'ortu' ? '<td data-label="PR" class="sub">' + E(s.PR) + '</td>' : '') +
          (staf ? '<td class="r"><button class="btn kecil" data-sesi="' + E(s.id) + '">Ubah</button></td>' : '') + '</tr>';
      }).join('') + '</tbody></table>' + (list.length > 50 ? '<p class="sub" style="margin-top:8px">Menampilkan 50 catatan terbaru.</p>' : '');
  }

  /* ---------- Progres ---------- */
  V.progres = async function (ctx, el, param) {
    var me = ctx.me;
    var pilihan = null, idMurid = param || '';
    if (me.role === 'murid') idMurid = me.id;
    if (me.role === 'ortu') {
      var anak = await API.baca('anak.list', {});
      pilihan = anak;
      if (!idMurid && anak[0]) idMurid = anak[0].id;
    }
    if (me.role === 'tutor' || me.role === 'operator' || me.role === 'admin') {
      var daftar = await API.baca('progres.daftar', {});
      el.innerHTML = '<div class="judul-baris"><h1 class="judul">Progres Murid</h1></div>' +
        '<div class="panel-tabel">' + (daftar.length ? '<table class="tbl kartu-hp"><thead><tr><th>Murid</th><th>Rata-rata tes</th><th>Video selesai</th><th class="r"></th></tr></thead><tbody>' +
        daftar.map(function (m) {
          return '<tr><td data-label="Murid"><b>' + E(m.nama) + '</b></td><td data-label="Rata-rata">' + (m.rata_skor === null ? '—' : m.rata_skor) + '</td>' +
            '<td data-label="Video"><div class="bilah" style="width:140px;margin:0"><i style="width:' + m.persen_video + '%"></i></div> ' + m.persen_video + '%</td>' +
            '<td class="r"><a href="#progres/' + E(m.id) + '">Detail</a></td></tr>';
        }).join('') + '</tbody></table>' : '<div class="kosong">Belum ada murid.</div>') + '</div>';
      if (!param) return;
      idMurid = param;
    }
    if (!idMurid) { el.innerHTML = '<div class="kartu kosong">Belum ada murid terhubung.</div>'; return; }
    var d = await API.baca('progres.murid', { id_murid: idMurid });
    var selector = pilihan && pilihan.length > 1 ? '<div class="pills" style="margin-bottom:12px">' + pilihan.map(function (a) {
      return '<a class="pill" style="text-decoration:none;color:inherit" aria-pressed="' + (a.id === idMurid) + '" href="#progres/' + E(a.id) + '">' + E(a.nama) + '</a>';
    }).join('') + '</div>' : '';
    el.innerHTML = '<div class="judul-baris"><h1 class="judul">Progres ' + E(d.murid.nama) + '</h1></div>' + selector +
      '<div class="grid-3"><div class="kartu kuning"><div class="muted">Rata-rata skor</div><div class="angka-besar">' + (d.ringkas.rata_skor === null ? '—' : d.ringkas.rata_skor) + '</div></div>' +
      '<div class="kartu ungu"><div class="muted">Tes selesai</div><div class="angka-besar">' + d.ringkas.jumlah_tes + '</div></div>' +
      '<div class="kartu biru"><div class="muted">Sesi hadir</div><div class="angka-besar">' + d.ringkas.sesi_hadir + ' / ' + d.ringkas.sesi_total + '</div></div></div>' +
      '<div class="grid-2" style="margin-top:16px"><div class="kartu"><h2 class="judul-panel">Tren nilai tes</h2>' + grafikTren(d.tren) + '</div>' +
      '<div class="kartu"><h2 class="judul-panel">Video per mapel</h2>' + (d.mapel.map(function (m, i) {
        return '<div class="bar-h"><span class="lbl">' + E(m.nama_mapel) + '</span><span class="trk"><i style="width:' + m.persen + '%;background:' + ['var(--yellow)', 'var(--lilac)', 'var(--baby)'][i % 3] + '"></i></span><span class="val">' + m.persen + '%</span></div>';
      }).join('') || '<div class="kosong">Belum ada mapel.</div>') + '</div></div>' +
      '<div class="kartu" style="margin-top:16px"><h2 class="judul-panel">Topik lemah (untuk bahan sesi berikutnya)</h2>' + (d.topik.map(function (t, i) {
        return '<div class="bar-h"><span class="lbl">' + E(t.topik) + '</span><span class="trk"><i style="width:' + t.persen + '%;background:' + (t.persen < 60 ? 'var(--bad)' : t.persen < 80 ? 'var(--yellow)' : 'var(--ok)') + '"></i></span><span class="val">' + t.persen + '%</span></div>';
      }).join('') || '<div class="kosong">Belum ada jawaban yang dinilai.</div>') + '</div>';
  };

  /** Grafik garis SVG sederhana: titik oranye, sumbu abu tipis. */
  function grafikTren(tren) {
    if (!tren.length) return '<div class="kosong">Belum ada tes.</div>';
    var w = 480, h = 200, pad = 28, n = tren.length;
    var x = function (i) { return n === 1 ? w / 2 : pad + i * (w - pad * 2) / (n - 1); };
    var y = function (v) { return h - pad - (Math.max(0, Math.min(100, v)) / 100) * (h - pad * 2); };
    var pts = tren.map(function (t, i) { return x(i) + ',' + y(t.skor); }).join(' ');
    var dots = tren.map(function (t, i) {
      return '<circle cx="' + x(i) + '" cy="' + y(t.skor) + '" r="5" fill="#FF5B36" stroke="#1A1A1A" stroke-width="1.5"><title>' + E(t.nama) + ': ' + t.skor + '</title></circle>';
    }).join('');
    return '<svg class="grafik" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Tren nilai tes">' +
      [0, 50, 100].map(function (g) { return '<line x1="' + pad + '" x2="' + (w - pad) + '" y1="' + y(g) + '" y2="' + y(g) + '" stroke="#DDD" stroke-width="1"/><text x="4" y="' + (y(g) + 4) + '" font-size="11" fill="#8A8A8A">' + g + '</text>'; }).join('') +
      '<polyline points="' + pts + '" fill="none" stroke="#1A1A1A" stroke-width="2"/>' + dots + '</svg>';
  }

  /* ---------- Tagihan (Murid & Orang Tua) ---------- */
  V.tagihan = async function (ctx, el, param) {
    var me = ctx.me, anak = [], idMurid = param || '';
    if (me.role === 'ortu') { anak = await API.baca('anak.list', {}); if (!idMurid && anak[0]) idMurid = anak[0].id; }
    var list = await API.baca('tagihan.list', { id_murid: idMurid });
    var belum = list.filter(function (t) { return t.status === 'terkirim' || t.status === 'terlambat'; });
    el.innerHTML = '<div class="judul-baris"><h1 class="judul">Tagihan</h1>' +
      (belum.length ? '<button class="btn primer" id="btn-bukti" disabled>Unggah bukti untuk <span id="jml-pilih">0</span> tagihan</button>' : '') + '</div>' +
      (anak.length > 1 ? '<div class="pills" style="margin-bottom:12px">' + anak.map(function (a) {
        return '<a class="pill" style="text-decoration:none;color:inherit" aria-pressed="' + (a.id === idMurid) + '" href="#tagihan/' + E(a.id) + '">' + E(a.nama) + '</a>';
      }).join('') + '</div>' : '') +
      '<div class="panel-tabel">' + (list.length ? '<table class="tbl kartu-hp"><thead><tr><th></th><th>Periode</th><th>Item</th><th>Jatuh tempo</th><th>Jumlah</th><th class="r">Status</th></tr></thead><tbody>' +
        list.map(function (t) {
          var pilihBisa = t.status === 'terkirim' || t.status === 'terlambat';
          var adaVerif = (t.pembayaran || []).some(function (p) { return p.status_verifikasi === 'menunggu'; });
          var st = t.status === 'dibayar' ? ['st-lunas', 'Lunas'] : t.status === 'terlambat' ? ['st-terlambat', 'Terlambat'] :
            t.status === 'dibatalkan' ? ['st-netral', 'Dibatalkan'] : adaVerif ? ['st-menunggu', 'Menunggu verifikasi'] : ['st-menunggu', 'Belum bayar'];
          var kw = (t.pembayaran || []).find(function (p) { return p.status_verifikasi === 'diterima' && p.no_kwitansi; });
          return '<tr><td data-label="Pilih">' + (pilihBisa && !adaVerif ? '<input type="checkbox" class="checkbox" data-id="' + E(t.id) + '" aria-label="Pilih tagihan ' + E(t.periode) + '">' : '') + '</td>' +
            '<td data-label="Periode"><b>' + E(t.periode) + '</b></td><td data-label="Item">' + E(t.item) + (kw ? '<div class="sub">Kwitansi ' + E(kw.no_kwitansi) + ' · <a href="#kwitansi=' + encodeURIComponent(kw.kode_kwitansi) + '">Verifikasi</a></div>' : '') + '</td>' +
            '<td data-label="Jatuh tempo">' + U.tgl(t.jatuh_tempo) + '</td><td data-label="Jumlah">' + U.rp(t.total) + '</td>' +
            '<td data-label="Status" class="r"><span class="status ' + st[0] + '">' + st[1] + '</span></td></tr>';
        }).join('') + '</tbody></table>' : '<div class="kosong">Belum ada tagihan.</div>') + '</div>';

    var btn = document.getElementById('btn-bukti');
    function perbarui() {
      var pilih = el.querySelectorAll('input[data-id]:checked');
      document.getElementById('jml-pilih').textContent = pilih.length;
      btn.disabled = pilih.length === 0;
    }
    el.querySelectorAll('input[data-id]').forEach(function (c) { c.onchange = perbarui; });
    if (btn) btn.onclick = function () {
      var ids = Array.prototype.map.call(el.querySelectorAll('input[data-id]:checked'), function (c) { return c.dataset.id; });
      unggahBukti(ids, list, idMurid);
    };
  };

  function unggahBukti(ids, list, idMurid) {
    var total = list.filter(function (t) { return ids.indexOf(t.id) >= 0; }).reduce(function (a, t) { return a + Number(t.total); }, 0);
    var m = UI.modal('Unggah bukti transfer', '<p class="muted">Satu bukti untuk ' + ids.length + ' tagihan. Total tagihan: <b>' + U.rp(total) + '</b></p>' +
      '<form id="f-bukti"><div class="field"><label for="b-file">Foto / PDF bukti transfer (maks. 5 MB)</label><input class="input" id="b-file" type="file" accept="image/*,application/pdf" required style="padding-top:8px"></div>' +
      '<div class="field"><label for="b-nom">Nominal yang ditransfer (Rp)</label><input class="input" id="b-nom" type="number" min="0" value="' + total + '"></div>' +
      '<div class="field"><label for="b-met">Metode</label><select class="select" id="b-met"><option>Transfer</option><option>QRIS</option><option>Tunai</option></select></div>' +
      '<button class="btn primer lebar" type="submit" id="b-kirim">Kirim bukti</button></form>');
    m.querySelector('#f-bukti').onsubmit = async function (e) {
      e.preventDefault();
      var f = document.getElementById('b-file').files[0];
      if (!f) return;
      var btn = document.getElementById('b-kirim'); btn.disabled = true; btn.textContent = 'Mengunggah…';
      var r = await U.jalankan(async function () {
        var k = await UI.kompresGambar(f);
        var berkas = await API.panggil('berkas.unggah', { kind: 'bukti', mime: k.mime, base64: k.base64, nama: 'bukti-' + Date.now() });
        return API.panggil('tagihan.bukti', { ids: ids, bukti_drive_id: berkas.id, nominal: Number(document.getElementById('b-nom').value) || 0,
          metode: document.getElementById('b-met').value });
      }, 'Bukti terkirim. Menunggu verifikasi bendahara.');
      if (r) { U.tutup(); API.bersihkanCache(); window.dispatchEvent(new Event('bc:refresh')); }
      else { btn.disabled = false; btn.textContent = 'Kirim bukti'; }
    };
  }

  window.VIEWS_SISWA = V;
  window.VIEW_HELPERS = { tabelJadwal: tabelJadwal, grafikTren: grafikTren };
})();
