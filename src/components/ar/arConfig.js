/*
 * arConfig.js — SEMUA konten AR InsideLab (route /ar) ada di sini.
 * Menambah postcard baru = tambah 1 objek di `markers`, tanpa mengubah arEngine.js.
 *
 * Letak aset (folder public):
 * - Gambar          : public/assets/images/ar/
 * - Model 3D & .mind: public/models/ar/
 * Folder /models dan /assets di-cache 1 tahun (lihat next.config.js), jadi setiap kali
 * file model / targets.mind diganti, NAIKKAN `ASET_VERSI` supaya HP tidak memakai file lama.
 *
 * Catatan:
 * - targetIndex = urutan gambar saat compile di MindAR Image Target Compiler (0, 1, 2, ...).
 * - model.src boleh kosong / file belum ada: arEngine.js otomatis memakai model placeholder.
 * - Teks bertanda [CEK AHLI] masih draft dan perlu diperiksa oleh analis/ahli lab.
 */
const ASET_VERSI = "2026-12-22";
const GAMBAR = "/assets/images/ar";
const MODEL = "/models/ar";

const arConfig = {
  app: {
    judul: "InsideLab",
    subjudul: "BBPOM di MATARAM",
    // targets.mind berisi 3 gambar (urutan = targetIndex):
    //   0 = mkr_002_uhplc-postcard.png (postcard UHPLC desain Nurul, versi contoh)
    //   1 = mkr_003_gcms-postcard.png  (postcard GC-MS FINAL desain Nurul, 21 Des 2026)
    //   2 = mkr_004_icpms-postcard.png (postcard ICP-MS desain Nurul, 22 Des 2026)
    // Kalau desain postcard yang dicetak berubah, compile ulang targets.mind dari file finalnya.
    targetSrc: `${MODEL}/targets.mind?v=${ASET_VERSI}`,
    maxTrack: 1,
    // Detik tanpa deteksi sebelum tips scan muncul
    tipsSetelahDetik: 8,

    // Saat Alur proses diputar / langkah dipilih: model otomatis zoom ke modul yang sedang aktif
    zoomAlur: true,
    // Bagian lain yang TIDAK disorot: 1 = tetap utuh berwarna, 0 = hilang. Nilai tinggi = warna tetap kelihatan.
    redupAlur: 0.8,        // saat Alur proses
    redupFokus: 0.65,      // saat bagian alat diketuk (fokus)
    zoomAlurMaks: 1.6,     // zoom maksimal. Lebih besar = modul lebih jelas, tapi badan alat makin banyak terpotong
    zoomKecepatan: 2.5,    // makin besar makin cepat pindah fokus
    // Saat bagian alat diketuk: bagian itu diperbesar maksimal sekian kali (bagian kecil seperti kuadrupol jadi jelas)
    fokusMaks: 3,
    // Lama tiap langkah saat "Putar alur" (detik)
    detikPerLangkah: 3.5,

    // ---- Stabilitas & letak model (dipakai arEngine.js bagian 10) ----
    // Tanpa panel, model ikut postcard tapi dijaga tetap di dalam layar. Saat panel terbuka,
    // model diam di tengah area yang tidak tertutup panel dan tidak terpengaruh goyangan HP.
    stabil: {
      // Filter bawaan MindAR sengaja dilewati (nilai besar = tanpa filter). Filter itu menghaluskan posisi dan
      // kemiringan dengan kecepatan berbeda, akibatnya model terlempar ke samping. Penghalusnya angka di bawah.
      filterMinCF: 1000000,
      filterBeta: 0,
      warmupTolerance: 5,   // frame berturut-turut sebelum dianggap "ketemu"
      missTolerance: 10,    // frame berturut-turut sebelum dianggap "hilang" (biar tidak kedip)
      responsif: 7,         // kecepatan mengejar posisi postcard. Terasa telat = naikkan
      responsifSudut: 3,    // kecepatan mengejar kemiringan postcard
      zonaDiam: 0.012,      // geseran < 1,2% lebar postcard diabaikan. Masih tremor = naikkan
      zonaDiamSudut: 2,     // putaran < 2 derajat diabaikan
      ikutMiring: 0.5,      // 0 = selalu tegak menghadap kamera, 1 = miring penuh mengikuti postcard
      lompatPosisi: 0.2,    // bacaan yang melompat > 20% lebar postcard dicurigai salah baca
      lompatSudut: 15,      // begitu juga kemiringan yang melompat > 15 derajat
      lompatFrame: 3,       // baru dipercaya setelah sekian bacaan berturut-turut sepakat
      tahanHilangMs: 1500,  // model tetap tampil sebentar saat postcard sekilas hilang
    },

    // ---- Gerakan jari ----
    gerak: {
      putarPerPx: 0.007,    // kecepatan putar saat digeser 1 jari (radian per piksel)
      miringMaks: 35,       // batas putar ke atas / bawah (derajat)
      zoomMin: 0.5,
      zoomMaks: 3,
    },
  },

  markers: [
    {
      id: "002",
      targetIndex: 0,
      nama: "UHPLC",
      namaPanjang: "Ultra-High Performance Liquid Chromatography",
      kategori: "Instrumen analisis kimia",
      lokasi: "Laboratorium Kimia [CEK AHLI: nama ruang]",
      gambar: `${GAMBAR}/img_008_hplc-diagram.webp`,
      ringkas:
        "UHPLC (kromatografi cair kinerja ultra tinggi) adalah teknik pemisahan kimia yang mengembangkan HPLC dengan tekanan jauh lebih tinggi, sehingga senyawa bisa dipisahkan, dikenali, dan diukur lebih cepat serta lebih tajam.",
      fungsi:
        "Memisahkan, mengidentifikasi, dan mengukur kadar senyawa di dalam sampel cair. Contohnya kadar bahan aktif obat, pengawet atau pemanis pada pangan, dan bahan kimia obat yang dilarang pada obat tradisional atau kosmetik. [CEK AHLI]",

      model: {
        src: `${MODEL}/mdl_002_uhplc.glb?v=${ASET_VERSI}`,
        // Lebar postcard = 1 unit. Model asli kira-kira 1 m lebar; skala 1,1 = sedikit lebih lebar dari postcard.
        // Pengguna juga bisa cubit 2 jari (pinch) untuk perbesar/perkecil.
        scale: 1.1,
        position: "0 -0.36 0.1",
        rotation: "0 0 0",
        // Klip animasi dari Blender (mdl_002_uhplc.py). Diputar otomatis saat postcard terdeteksi.
        animasi: { klip: "LC_Animasi", autoplay: true, kecepatan: 1 },
      },

      info: [
        {
          judul: "Contoh pengujian",
          isi: "Penetapan kadar zat aktif obat, analisis pengawet/pemanis pada pangan, dan deteksi bahan kimia obat pada jamu. [CONTOH, CEK AHLI]",
        },
      ],

      // `part` = awalan nama objek di model Blender (LC_...). Saat langkah dipilih, bagian itu disorot.
      diagram: {
        judul: "Alur proses di dalam UHPLC",
        langkah: [
          { id: "botol", label: "Botol pelarut", part: "LC_Bottle", tahap: "Fase gerak",
            isi: "Pelarut (fase gerak), misalnya air dan asetonitril atau metanol, disedot dari botol lewat selang. [CEK AHLI]" },
          { id: "degasser", label: "Degasser", part: "LC_Degasser", tahap: "Persiapan",
            isi: "Gelembung udara di pelarut dibuang lewat membran bervakum supaya aliran dan sinyal stabil. [CEK AHLI]" },
          { id: "pompa", label: "Pompa", part: "LC_Pump", tahap: "Tekanan tinggi",
            isi: "Piston pompa mendorong pelarut dengan laju tetap dan tekanan sangat tinggi. Pada UHPLC tekanannya bisa ratusan sampai lebih dari seribu bar. [CEK AHLI]" },
          { id: "autosampler", label: "Autosampler", part: "LC_Autosampler", tahap: "Injeksi",
            isi: "Jarum otomatis mengambil beberapa mikroliter sampel dari vial lalu menyuntikkannya ke aliran pelarut. [CEK AHLI]" },
          { id: "kolom", label: "Kolom & oven", part: "LC_ColumnOven_1", tahap: "Pemisahan",
            isi: "Kolom berisi partikel sangat halus. Tiap senyawa tertahan berbeda-beda sehingga keluar di waktu berbeda (waktu retensi). Oven menjaga suhu kolom tetap. [CEK AHLI]" },
          { id: "detektor", label: "Detektor PDA", part: "LC_Detector_PDA", tahap: "Deteksi",
            isi: "Cahaya UV-Vis melewati sel alir. Senyawa yang lewat menyerap cahaya dan terbaca sebagai sinyal. PDA merekam banyak panjang gelombang sekaligus. [CEK AHLI]" },
          { id: "data", label: "Kromatogram", part: "LC_Chromatogram", tahap: "Data",
            isi: "Sinyal digambar jadi kromatogram. Posisi puncak membantu mengenali senyawa, luas puncak menunjukkan kadarnya. Sisa cairan masuk wadah limbah. [CEK AHLI]" },
        ],
      },
      // Bagian yang bisa DIKETUK di model 3D (mode fokus).
      // `part` = awalan nama objek Blender. Urutan dicek dari atas, yang pertama cocok dipakai.
      // `langkah` = id langkah di diagram (opsional), supaya panel bisa bilang "langkah ke-n".
      modul: [
        { part: "LC_Bottle", nama: "Botol pelarut (reservoir)", langkah: "botol",
          isi: "Wadah fase gerak, misalnya air, asetonitril, atau metanol. Selang di tiap botol menyalurkan pelarut ke degasser. [CEK AHLI]" },
        { part: "LC_Degasser", nama: "Degasser", langkah: "degasser",
          isi: "Membuang gelembung udara dari pelarut lewat membran bervakum, supaya tekanan dan sinyal detektor stabil. [CEK AHLI]" },
        { part: "LC_Pump", nama: "Pompa", langkah: "pompa",
          isi: "Dua piston bergantian mendorong pelarut dengan laju tetap dan tekanan sangat tinggi. Dua pompa (A dan B) bisa mencampur pelarut (gradien). [CEK AHLI]" },
        { part: "LC_Autosampler", nama: "Autosampler (injektor)", langkah: "autosampler",
          isi: "Rak vial sampel dan jarum otomatis. Jarum mengambil beberapa mikroliter sampel lalu menyuntikkannya ke aliran pelarut. [CEK AHLI]" },
        { part: "LC_ColumnOven", nama: "Oven kolom & kolom", langkah: "kolom",
          isi: "Kolom berisi partikel sangat halus tempat senyawa dipisahkan. Oven menjaga suhu kolom tetap supaya hasil konsisten. [CEK AHLI]" },
        { part: "LC_Detector_PDA", nama: "Detektor PDA", langkah: "detektor",
          isi: "Membaca senyawa yang keluar dari kolom dengan cahaya UV-Vis di banyak panjang gelombang sekaligus. [CEK AHLI]" },
        { part: "LC_Detector_UV", nama: "Detektor UV-Vis",
          isi: "Detektor tambahan yang membaca serapan cahaya UV-Vis pada panjang gelombang tertentu. [CEK AHLI]" },
        { part: "LC_Detector_FL", nama: "Detektor fluoresensi",
          isi: "Detektor untuk senyawa yang bisa berpendar (fluoresensi). Sangat peka untuk kadar sangat kecil. [CEK AHLI]" },
        { part: "LC_Controller", nama: "Pengendali sistem",
          isi: "Panel kendali untuk mengatur dan memantau semua modul (laju alir, suhu, status). [CEK AHLI]" },
        { part: "LC_Chromatogram", nama: "Kromatogram (data)", langkah: "data",
          isi: "Hasil akhir berupa grafik puncak. Waktu munculnya puncak membantu mengenali senyawa, luas puncak menunjukkan kadarnya. [CEK AHLI]" },
        { part: "LC_Waste", nama: "Wadah limbah",
          isi: "Menampung cairan sisa yang sudah melewati detektor. [CEK AHLI]" },
      ],

      fitur: { bongkar: false },
    },

    {
      id: "001",
      targetIndex: 1,
      nama: "GC-MS",
      namaPanjang: "Gas Chromatography – Mass Spectrometry",
      kategori: "Instrumen analisis kimia",
      lokasi: "Laboratorium [CEK AHLI: nama ruang]",
      gambar: `${GAMBAR}/img_022_gcms-diagram.webp`,
      // Diagram berlisensi CC BY 4.0: `sumberGambar` WAJIB tetap tampil di bawah gambar (syarat lisensi).
      sumberGambar: {
        teks: "Sumber: Kim dkk. (2016), Exp Mol Med 48:e203, Gambar 4 (CC BY 4.0), dipotong dan diubah ke WebP",
        url: "https://doi.org/10.1038/emm.2015.97",
        lisensi: "https://creativecommons.org/licenses/by/4.0/",
      },
      ringkas:
        "GC-MS (Kromatografi Gas – Spektrometri Massa) menggabungkan dua alat: GC memisahkan campuran senyawa satu per satu, lalu MS mengenali tiap senyawa dari pola pecahan massanya, seperti sidik jari.",
      fungsi:
        "Mengenali dan mengukur kadar senyawa yang mudah menguap dan tahan panas, misalnya cemaran pada pangan, residu pestisida, atau bahan terlarang pada kosmetik. [CEK AHLI]",

      model: {
        src: `${MODEL}/mdl_001_gcms.glb?v=${ASET_VERSI}`,
        placeholder: "gcms",
        // Lebar postcard = 1 unit. Model asli kira-kira 1 m lebar x 1,16 m tinggi (dengan autosampler).
        // Skala 1,05 = kira-kira selebar postcard. Pengguna juga bisa cubit 2 jari untuk zoom.
        scale: 1.05,
        position: "0.04 -0.42 0.1",
        rotation: "0 0 0",
        // Klip animasi dari Blender (mdl_001_gcms.py). Diputar otomatis saat postcard terdeteksi.
        animasi: { klip: "GCMS_Animasi", autoplay: true, kecepatan: 1 },
      },

      info: [
        {
          judul: "Cara kerja singkat",
          isi: "Bayangkan lomba lari: semua senyawa start bareng di kolom panjang, tapi sampai finish di waktu berbeda. Di garis finish, tiap senyawa dipecah jadi kepingan kecil dan polanya dicocokkan dengan pustaka sidik jari senyawa.",
        },
        {
          judul: "Contoh pengujian",
          isi: "Cemaran 3-MCPD pada kecap, residu pestisida, minyak mineral pada air minum kemasan, 1,4-dioksan pada kosmetik, serta identifikasi bahan obat (mikonazol, metronidazol) yang tidak boleh ada di kosmetik. [CONTOH, CEK AHLI]",
        },
        {
          judul: "Kenapa harus hampa udara?",
          isi: "Bagian MS dijaga hampa udara oleh pompa vakum, supaya ion bisa terbang ke detektor tanpa menabrak molekul udara. [CEK AHLI]",
        },
      ],

      // `part` = nama/awalan objek di model Blender (anak langsung "GCMS"). Saat langkah dipilih, bagian itu disorot.
      diagram: {
        judul: "Alur proses di dalam GC-MS",
        langkah: [
          { id: "gas", label: "Gas pembawa", part: "GAS_Supply", tahap: "Persiapan",
            isi: "Gas inert, umumnya helium, mengalir terus dari tabung lewat regulator ke GC. Gas ini yang nanti mendorong sampel melewati kolom. [CEK AHLI]" },
          { id: "sampel", label: "Autosampler", part: "AS_Autosampler", tahap: "Persiapan",
            isi: "Lengan robot bergerak ke vial, jarum suntik mengambil sekitar 1 µL sampel. Pada metode headspace, vial dipanaskan dulu dan yang diambil uapnya. [CEK AHLI]" },
          { id: "injektor", label: "Injektor", part: "GC_Injector", tahap: "GC",
            isi: "Sampel disuntik ke injektor yang sangat panas (bisa sampai 400 °C) sehingga langsung menguap dan terbawa gas pembawa. [CEK AHLI]" },
          { id: "kolom", label: "Kolom dalam oven", part: "GC_Oven", tahap: "GC",
            isi: "Kolom tipis sepanjang puluhan meter digulung di dalam oven. Suhu oven dinaikkan bertahap sehingga senyawa keluar satu per satu (waktu retensi). [CEK AHLI]" },
          { id: "transfer", label: "Transfer line", part: "MS_TransferLine", tahap: "GC → MS",
            isi: "Pipa berpemanas membawa senyawa dari kolom GC ke MS supaya tidak mengembun di jalan. [CEK AHLI]" },
          { id: "ionisasi", label: "Sumber ion", part: "MS_IonSource", tahap: "MS",
            isi: "Di ruang hampa udara, senyawa ditembak elektron (standar 70 eV) sehingga pecah jadi ion-ion dengan pola yang khas. [CEK AHLI]" },
          { id: "analisator", label: "Quadrupole", part: "MS_Quadrupole", tahap: "MS",
            isi: "Empat batang logam bertegangan listrik menyaring ion berdasarkan massa per muatan (m/z), hanya ion tertentu yang lolos tiap saat. [CEK AHLI]" },
          { id: "detektor", label: "Detektor", part: "MS_Detector", tahap: "MS",
            isi: "Ion yang lolos dihitung oleh pengganda elektron (electron multiplier) dan diubah jadi sinyal listrik. [CEK AHLI]" },
          { id: "data", label: "Data", part: "DATA_Chromatogram", tahap: "Data",
            isi: "Hasilnya kromatogram dan spektrum massa. Spektrum dicocokkan dengan pustaka (mis. NIST) untuk mengenali senyawa, luas puncak untuk menghitung kadar. [CEK AHLI]" },
        ],
      },

      // Bagian yang bisa DIKETUK di model 3D (mode fokus). Dicek dari atas, yang pertama cocok dipakai.
      modul: [
        { part: "GAS_Supply", nama: "Tabung gas pembawa", langkah: "gas",
          isi: "Sumber gas inert (umumnya helium) yang mengalir terus selama alat bekerja. Regulator menurunkan tekanan gas dari tabung. [CEK AHLI: jenis gas di BBPOM Mataram]" },
        { part: "AS_Autosampler", nama: "Autosampler (robot sampel)", langkah: "sampel",
          isi: "Robot yang bergerak di rel dengan jarum suntik, rak vial, dan stasiun cuci jarum. Bisa menyuntik cairan, uap headspace, atau memakai serat SPME secara otomatis. [CEK AHLI]" },
        { part: "GC_Injector", nama: "Injektor", langkah: "injektor",
          isi: "Port suntik berpemanas di atas GC. Sampel cair langsung menguap di sini lalu didorong gas pembawa ke kolom. [CEK AHLI]" },
        { part: "GC_Oven", nama: "Oven & kolom kapiler", langkah: "kolom",
          isi: "Kolom kapiler tipis yang digulung, dipanaskan oven berkipas sampai sekitar 450 °C. Di sinilah campuran senyawa dipisahkan. [CEK AHLI]" },
        { part: "GC_Unit", nama: "Kromatografi gas (GC)", langkah: "kolom",
          isi: "Badan GC dengan pintu oven dan layar sentuh untuk mengatur suhu dan aliran gas. [CEK AHLI]" },
        { part: "MS_TransferLine", nama: "Transfer line", langkah: "transfer",
          isi: "Pipa berpemanas yang menghubungkan ujung kolom GC ke sumber ion MS. [CEK AHLI]" },
        { part: "MS_IonSource", nama: "Sumber ion", langkah: "ionisasi",
          isi: "Filamen panas menembakkan elektron ke senyawa sehingga pecah jadi ion bermuatan. [CEK AHLI]" },
        { part: "MS_Quadrupole", nama: "Quadrupole (penyaring massa)", langkah: "analisator",
          isi: "Empat batang logam sejajar dengan tegangan listrik yang berubah cepat. Hanya ion dengan m/z tertentu yang bisa lolos sampai ujung. [CEK AHLI]" },
        { part: "MS_Detector", nama: "Detektor ion", langkah: "detektor",
          isi: "Pengganda elektron yang mengubah tiap ion yang datang menjadi sinyal listrik yang bisa dihitung. [CEK AHLI]" },
        { part: "MS_Vacuum", nama: "Ruang vakum & pompa turbo",
          isi: "Pompa turbo berputar sangat cepat untuk menjaga ruang MS hampa udara, supaya ion tidak menabrak molekul udara. [CEK AHLI]" },
        { part: "MS_Unit", nama: "Spektrometer massa (MS)", langkah: "ionisasi",
          isi: "Badan MS berisi ruang hampa udara dengan sumber ion, quadrupole, dan detektor. [CEK AHLI]" },
        { part: "DATA_Chromatogram", nama: "Kromatogram & spektrum massa", langkah: "data",
          isi: "Kiri: kromatogram (tiap puncak = satu senyawa). Kanan: spektrum massa senyawa itu, pola batangnya seperti sidik jari. Contoh grafik ilustratif. [CEK AHLI]" },
      ],

      fitur: { bongkar: false },
    },

    {
      id: "003",
      targetIndex: 2,
      nama: "ICP-MS",
      namaPanjang: "Inductively Coupled Plasma – Mass Spectrometry",
      kategori: "Instrumen analisis kimia",
      lokasi: "Laboratorium [CEK AHLI: nama ruang]",
      // Ilustrasi buatan sendiri (postcard-ar/design/source/icpms_alur_gen.py), jadi tidak perlu `sumberGambar`.
      // Nomor 1-11 di gambar = urutan `diagram.langkah` di bawah. Kalau langkah berubah, gambarnya ikut diubah.
      gambar: `${GAMBAR}/img_028_icpms-alur.webp`,
      // Sumber isi (yang tidak bertanda [CEK AHLI] sudah dicocokkan ke sumber ini):
      // - Wilschefski & Baxter 2019, Clin Biochem Rev (PMC6719745): bagian alat & cara kerja
      // - Clases & Gonzalez de Vega 2022, doi 10.1007/s00216-022-04259-1: plasma, sel tumbukan, quadrupole
      // - FDA Elemental Analysis Manual 4.7: pelarutan sampel pangan dengan asam, mode helium, kurva kalibrasi
      // - Peraturan BPOM No. 9 Tahun 2022: logam berat yang dibatasi pada pangan olahan
      // Rincian per kalimat: postcard-ar/docs/info_icpms.md
      ringkas:
        "ICP-MS (Spektrometri Massa Plasma Gandeng Induktif) adalah alat untuk mengukur unsur kimia, termasuk logam, dalam kadar yang sangat kecil. Sampel diubah jadi ion oleh plasma yang sangat panas, lalu ion-ionnya disaring berdasarkan massa dan dihitung.",
      fungsi:
        "Mengukur banyak unsur sekaligus dalam satu kali analisis, misalnya arsen, kadmium, merkuri, dan timbal pada pangan. Pemakaian sehari-hari di BBPOM di Mataram: [CEK AHLI].",

      model: {
        src: `${MODEL}/mdl_003_icpms.glb?v=${ASET_VERSI}`,
        // Lebar postcard = 1 unit. Model asli kira-kira 1,4 m lebar x 1,1 m tinggi (unit utama + autosampler).
        // Skala 0,74 = kira-kira selebar postcard. Pengguna juga bisa cubit 2 jari untuk zoom.
        scale: 0.74,
        position: "0 -0.4 0.1",
        rotation: "0 0 0",
        // Klip animasi dari Blender (mdl_003_icpms.py). Diputar otomatis saat postcard terdeteksi.
        animasi: { klip: "ICPMS_Animasi", autoplay: true, kecepatan: 1 },
      },

      info: [
        {
          judul: "Cara kerja singkat",
          isi: "Bayangkan sampel disemprot jadi kabut, lalu dilewatkan ke \"api\" gas argon yang suhunya bisa sampai 10.000 Kelvin. Senyawa terurai jadi atom, atom berubah jadi ion, lalu tiap ion disaring menurut massanya dan dihitung satu per satu.",
        },
        {
          judul: "Persiapan sampel",
          isi: "Sampel padat seperti makanan harus dilarutkan dulu. Pada metode FDA untuk pangan, sampel dipanaskan bersama asam nitrat di wadah tertutup dengan microwave sampai jadi larutan. Metode yang dipakai di BBPOM di Mataram: [CEK AHLI].",
        },
        {
          judul: "Kenapa penting untuk pangan?",
          isi: "Peraturan BPOM No. 9 Tahun 2022 membatasi cemaran arsen, timbal, kadmium, merkuri, dan timah dalam pangan olahan. Kadarnya bisa sangat kecil, jadi dibutuhkan alat yang peka. ICP-MS adalah salah satunya.",
        },
      ],

      // `part` = nama/awalan objek di model Blender (anak langsung "ICPMS"). Saat langkah dipilih, bagian itu disorot.
      diagram: {
        judul: "Alur proses di dalam ICP-MS",
        langkah: [
          { id: "sampel", label: "Autosampler", part: "AS_Autosampler", tahap: "Persiapan",
            isi: "Lengan otomatis mencelupkan jarum ke tabung berisi sampel yang sudah jadi larutan, satu per satu sesuai antrean." },
          { id: "pompa", label: "Pompa peristaltik", part: "SI_PeriPump_Rotor", tahap: "Sampel masuk",
            isi: "Rol berputar menekan selang sehingga larutan sampel terdorong ke nebulizer." },
          { id: "nebulizer", label: "Nebulizer", part: "SI_Nebulizer", tahap: "Sampel masuk",
            isi: "Aliran gas memecah cairan jadi kabut halus (aerosol)." },
          { id: "kabut", label: "Spray chamber", part: "SI_SprayChamber", tahap: "Sampel masuk",
            isi: "Tetesan besar disaring dan dibuang karena sulit diurai plasma. Biasanya hanya sekitar 1–2% sampel yang lanjut ke plasma." },
          { id: "plasma", label: "Torch & plasma", part: "ICP_Torch", tahap: "Ionisasi",
            isi: "Gas argon dipanaskan oleh kumparan listrik sampai jadi plasma bersuhu hingga 10.000 Kelvin. Senyawa terurai jadi atom, lalu atomnya jadi ion bermuatan." },
          { id: "cone", label: "Cone", part: "MS_Cones", tahap: "Masuk ke MS",
            isi: "Dua kerucut logam berlubang sangat kecil melewatkan ion dari plasma ke ruang hampa udara." },
          { id: "lensa", label: "Lensa ion", part: "MS_IonLens", tahap: "MS",
            isi: "Lensa bertegangan listrik mengarahkan ion ke jalurnya, sementara cahaya dari plasma ditahan supaya tidak mengganggu detektor. [CEK AHLI: arah belokan ion di model 3D]" },
          { id: "sel", label: "Sel tumbukan", part: "MS_CollisionCell", tahap: "MS",
            isi: "Ion menabrak gas helium. Ion gabungan yang mengganggu kehilangan lebih banyak energi, sehingga bisa ditahan dan hasil lebih akurat." },
          { id: "analisator", label: "Quadrupole", part: "MS_Quadrupole", tahap: "MS",
            isi: "Empat batang bertegangan listrik menyaring ion menurut massa per muatan (m/z). Tiap saat hanya satu massa yang lolos, lalu bergantian ke unsur berikutnya." },
          { id: "detektor", label: "Detektor", part: "MS_Detector", tahap: "MS",
            isi: "Ion yang lolos mengenai pengganda elektron (electron multiplier) dan diubah jadi sinyal listrik yang bisa dihitung." },
          { id: "data", label: "Hasil", part: "DATA_Spectrum", tahap: "Data",
            isi: "Jumlah ion tiap unsur dibandingkan dengan larutan standar yang kadarnya sudah diketahui, sehingga kadar unsur di sampel bisa dihitung." },
        ],
      },

      // Bagian yang bisa DIKETUK di model 3D (mode fokus). Dicek dari atas, yang pertama cocok dipakai.
      modul: [
        { part: "AS_Autosampler", nama: "Autosampler (robot sampel)", langkah: "sampel",
          isi: "Lengan dengan jarum, rak tabung sampel, dan wadah bilas. Setelah mengambil sampel, jarum dibilas dulu supaya sampel berikutnya tidak tercemar. [CEK AHLI]" },
        { part: "SI_PeriPump", nama: "Pompa peristaltik", langkah: "pompa",
          isi: "Pompa dengan rol berputar yang menekan selang lentur, sehingga larutan sampel mengalir ke nebulizer." },
        { part: "SI_Nebulizer", nama: "Nebulizer (pembuat kabut)", langkah: "nebulizer",
          isi: "Mengubah larutan sampel jadi kabut halus. Jenis yang paling umum memakai aliran gas (nebulizer pneumatik)." },
        { part: "SI_SprayChamber", nama: "Spray chamber (penyaring kabut)", langkah: "kabut",
          isi: "Hanya kabut paling halus yang boleh lewat. Tetesan lebih besar dari sekitar 10 mikrometer sulit diurai plasma, jadi dialirkan ke botol buangan." },
        { part: "ICP_Torch", nama: "Torch & plasma", langkah: "plasma",
          isi: "Tiga tabung kuarsa bersusun yang dialiri gas argon, dengan kumparan tembaga di ujungnya. Di sinilah plasma menyala dan unsur berubah jadi ion." },
        { part: "ICP_Unit", nama: "Unit utama ICP-MS",
          isi: "Badan alat yang melindungi ruang plasma dan spektrometer massa di dalamnya. Pintunya terbuka di animasi supaya isi alat kelihatan. [CEK AHLI: susunan bagian dalam disederhanakan]" },
        { part: "MS_Cones", nama: "Sampler cone & skimmer cone", langkah: "cone",
          isi: "Sepasang kerucut nikel atau platina yang memisahkan plasma dari ruang hampa udara. Lubangnya hanya sekitar 1 mm dan 0,5 mm." },
        { part: "MS_IonLens", nama: "Lensa ion", langkah: "lensa",
          isi: "Sekumpulan lensa elektrostatis di belakang cone. Tugasnya mengarahkan ion dan menahan cahaya plasma supaya tidak sampai ke detektor." },
        { part: "MS_CollisionCell", nama: "Sel tumbukan", langkah: "sel",
          isi: "Ruang kecil berisi gas helium untuk mengurangi gangguan dari ion gabungan yang massanya mirip dengan unsur yang dicari." },
        { part: "MS_Quadrupole", nama: "Quadrupole (penyaring massa)", langkah: "analisator",
          isi: "Empat batang sejajar dengan tegangan listrik yang diatur-atur. Hanya ion dengan m/z tertentu yang bisa lolos sampai ujung." },
        { part: "MS_Detector", nama: "Detektor ion", langkah: "detektor",
          isi: "Pengganda elektron yang mengubah ion yang datang menjadi sinyal listrik. Makin banyak ion, makin tinggi kadar unsurnya." },
        { part: "MS_Vacuum", nama: "Ruang vakum & pompa turbo",
          isi: "Pompa turbo menjaga ruang spektrometer massa hampa udara, supaya ion bisa bergerak tanpa menabrak molekul udara." },
        { part: "DATA_Spectrum", nama: "Grafik hasil", langkah: "data",
          isi: "Contoh hasil untuk arsen (As), kadmium (Cd), merkuri (Hg), dan timbal (Pb). Tinggi batang hanya ilustrasi, bukan data asli." },
      ],

      fitur: { bongkar: false },
    },
  ],
};

export default arConfig;
