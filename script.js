(function () {
  var KEY = "status-gizi-data-v1";

  // Median IMT (kg/m2) menurut umur 1..18 tahun, perkiraan dari acuan WHO.
  var MED = {
    L: [17.0, 16.0, 15.7, 15.5, 15.3, 15.3, 15.5, 15.7, 16.0, 16.4, 16.9, 17.5, 18.2, 18.9, 19.5, 20.1, 20.5, 20.9],
    P: [16.4, 15.7, 15.4, 15.3, 15.2, 15.2, 15.4, 15.7, 16.2, 16.7, 17.3, 18.0, 18.7, 19.3, 19.7, 20.0, 20.2, 20.4]
  };

  function median(jk, umur) {
    var a = MED[jk];
    var x = Math.min(18, Math.max(1, umur)) - 1;
    var i = Math.floor(x);
    if (i >= a.length - 1) return a[a.length - 1];
    return a[i] + (a[i + 1] - a[i]) * (x - i);
  }

  var LEVELS = {
    buruk:   { label: "Gizi Buruk",        cls: "bad",  tip: "Segera periksakan ke puskesmas atau dokter untuk penanganan gizi." },
    kurang:  { label: "Gizi Kurang",       cls: "warn", tip: "Tingkatkan asupan makanan bergizi dan pantau berat badan tiap bulan. Konsultasikan ke tenaga kesehatan." },
    baik:    { label: "Gizi Baik",         cls: "ok",   tip: "Pertahankan pola makan seimbang dan aktivitas fisik, lalu ukur ulang secara berkala." },
    risiko:  { label: "Risiko Gizi Lebih", cls: "warn", tip: "Atur porsi dan kurangi makanan atau minuman manis. Pantau pertumbuhan secara berkala." },
    lebih:   { label: "Gizi Lebih",        cls: "high", tip: "Konsultasikan pola makan dan aktivitas anak ke tenaga kesehatan." },
    obesitas:{ label: "Obesitas",          cls: "bad",  tip: "Periksakan ke dokter atau puskesmas untuk penanganan yang tepat." }
  };

  function hitung(umur, jk, bb, tb) {
    var imt = bb / Math.pow(tb / 100, 2);
    var r = imt / median(jk, umur) - 1;
    var lo = umur <= 5 ? 0.075 : umur < 10 ? 0.08 : 0.085;
    var hi = umur <= 5 ? 0.10 : umur < 10 ? 0.125 : 0.165;
    var z = r < 0 ? r / lo : r / hi;
    var key = z < -3 ? "buruk" : z < -2 ? "kurang" : z <= 1 ? "baik" : z <= 2 ? "risiko" : z <= 3 ? "lebih" : "obesitas";
    return { imt: imt, z: z, key: key };
  }

  function fmt(n, d) {
    return Number(n).toLocaleString("id-ID", { maximumFractionDigits: d === undefined ? 1 : d });
  }

  var data = [];
  try {
    var raw = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (Array.isArray(raw)) data = raw;
  } catch (e) { data = []; }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
  }

  var $ = function (id) { return document.getElementById(id); };
  var rows = $("rows"), errEl = $("error"), hasil = $("hasil"), hapusSemua = $("hapusSemua");

  function chip(key) {
    var s = document.createElement("span");
    s.className = "chip " + LEVELS[key].cls;
    s.textContent = LEVELS[key].label;
    return s;
  }

  function render() {
    rows.textContent = "";
    if (!data.length) {
      var tr = document.createElement("tr");
      var td = document.createElement("td");
      td.className = "empty";
      td.colSpan = 5;
      td.textContent = "Belum ada data. Isi formulir lalu tekan Simpan & Hitung Otomatis.";
      tr.appendChild(td);
      rows.appendChild(tr);
    }
    data.forEach(function (d) {
      var tr = document.createElement("tr");
      var c1 = document.createElement("td"); c1.className = "nama"; c1.textContent = d.nama;
      var c2 = document.createElement("td"); c2.textContent = fmt(d.umur) + " th";
      var c3 = document.createElement("td"); c3.textContent = fmt(d.bb) + " / " + fmt(d.tb);
      var c4 = document.createElement("td"); c4.appendChild(chip(d.key));
      var c5 = document.createElement("td"); c5.className = "aksi";
      var b = document.createElement("button");
      b.type = "button"; b.className = "del"; b.textContent = "×";
      b.setAttribute("aria-label", "Hapus data " + d.nama);
      b.addEventListener("click", function () {
        data = data.filter(function (x) { return x.id !== d.id; });
        save(); render();
      });
      c5.appendChild(b);
      [c1, c2, c3, c4, c5].forEach(function (c) { tr.appendChild(c); });
      rows.appendChild(tr);
    });
    hapusSemua.hidden = data.length === 0;
  }

  function showResult(d) {
    var L = LEVELS[d.key];
    hasil.textContent = "";
    var who = document.createElement("div");
    who.className = "who";
    who.textContent = d.nama + " (" + (d.jk === "L" ? "laki-laki" : "perempuan") + ", " + fmt(d.umur) + " tahun)";
    var nums = document.createElement("div");
    nums.className = "nums";
    nums.textContent = "IMT " + fmt(d.imt) + " kg/m² · BB " + fmt(d.bb) + " kg · TB " + fmt(d.tb) + " cm";
    var tip = document.createElement("p");
    tip.className = "advice";
    tip.textContent = L.tip;
    hasil.appendChild(who);
    hasil.appendChild(nums);
    hasil.appendChild(chip(d.key));
    hasil.appendChild(tip);
    hasil.hidden = false;
  }

  function num(id) {
    var v = $(id).value.trim().replace(",", ".");
    return v === "" ? NaN : Number(v);
  }

  $("form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var nama = $("nama").value.trim();
    var umur = num("umur"), bb = num("bb"), tb = num("tb");
    var jk = $("jk").value;
    var msg = "";
    if (!nama) msg = "Nama anak belum diisi.";
    else if (!(umur >= 1 && umur <= 18)) msg = "Umur harus antara 1 sampai 18 tahun. Untuk bayi di bawah 1 tahun, gunakan KMS atau buku KIA.";
    else if (!(bb >= 3 && bb <= 150)) msg = "Berat badan harus antara 3 sampai 150 kg.";
    else if (!(tb >= 50 && tb <= 220)) msg = "Tinggi badan harus antara 50 sampai 220 cm.";
    errEl.textContent = msg;
    if (msg) return;

    var h = hitung(umur, jk, bb, tb);
    var rec = { id: Date.now() + Math.random(), nama: nama, umur: umur, jk: jk, bb: bb, tb: tb, imt: h.imt, key: h.key };
    data.unshift(rec);
    save(); render(); showResult(rec);
    ["nama", "umur", "bb", "tb"].forEach(function (id) { $(id).value = ""; });
    $("nama").focus();
  });

  var armed = null;
  hapusSemua.addEventListener("click", function () {
    if (!armed) {
      hapusSemua.textContent = "Yakin? Tekan lagi untuk menghapus semua";
      armed = setTimeout(function () { armed = null; hapusSemua.textContent = "Hapus semua data"; }, 4000);
      return;
    }
    clearTimeout(armed); armed = null;
    hapusSemua.textContent = "Hapus semua data";
    data = []; save(); render(); hasil.hidden = true;
  });

  render();
})();
