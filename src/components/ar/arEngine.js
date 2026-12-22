/*
 * arEngine.js — logika utama Postcard AR InsideLab (A-Frame 1.5.0 + MindAR 1.2.5).
 * Konten TIDAK ditulis di sini; semuanya dibaca dari arConfig.js.
 *
 * Dipanggil oleh komponen React <InsideLabAR /> setelah script A-Frame & MindAR termuat:
 *   const hentikan = startInsideLabAR(rootEl, arConfig, { fontFamily });
 *   ...saat halaman ditinggalkan: hentikan();
 * Semua elemen dicari di dalam `rootEl`, dan semua listener/timer dibersihkan oleh hentikan().
 *
 * Alur:
 *   onboarding (preload model) -> Berikutnya -> Petunjuk Penggunaan -> Mulai -> izin kamera
 *   -> scanning -> targetFound: nama alat + model 3D beranimasi + Alur proses / Putar
 *      + "Lihat Penjelasan Lengkap" (halaman Detail)
 *   -> targetLost: panduan scan muncul lagi
 *
 * Tombol back / swipe HP mundur satu lapis (lihat bagian 12):
 *   panel atau Detail -> scan -> Petunjuk -> onboarding -> baru keluar dari /ar
 */
// Scene A-Frame dibuat di sini (bukan oleh React) supaya baru dibuat setelah A-Frame & MindAR siap.
const SCENE_HTML = `
  <a-scene
    id="scene"
    gltf-model="dracoDecoderPath: https://www.gstatic.com/draco/versioned/decoders/1.5.6/"
    renderer="colorManagement: true; antialias: true; alpha: true"
    vr-mode-ui="enabled: false"
    device-orientation-permission-ui="enabled: false"
    loading-screen="enabled: false"
  >
    <a-assets id="assets" timeout="20000"></a-assets>
    <a-camera position="0 0 0" look-controls="enabled: false"></a-camera>
    <a-light type="ambient" intensity="0.9"></a-light>
    <a-light type="directional" position="0.5 1 1" intensity="0.8"></a-light>
  </a-scene>`;

/**
 * @param {HTMLElement} root  elemen pembungkus komponen (.insidelab-ar)
 * @param {any} CFG           isi arConfig.js
 * @param {{ fontFamily?: string }} [opsi]
 * @returns {() => void}      fungsi untuk menghentikan AR & membersihkan semuanya
 */
export function startInsideLabAR(root, CFG, opsi = {}) {
  const THREE = window.AFRAME.THREE;
  const FONT = opsi.fontFamily || "Ubuntu, system-ui, sans-serif";
  const $ = (s) => root.querySelector(s);
  const host = $("#ar-scene-host");
  host.innerHTML = SCENE_HTML;
  const scene = host.querySelector("a-scene");

  // Pembersihan saat komponen dilepas (pindah halaman)
  const ac = new AbortController();
  const sig = { signal: ac.signal };
  const blobUrls = [];
  const timers = new Set();
  let mati = false;
  let rafId = 0;
  const nanti = (fn, ms) => {
    const id = setTimeout(() => { timers.delete(id); if (!mati) fn(); }, ms);
    timers.add(id);
    return id;
  };

  const state = {
    aktif: null,        // marker yang sedang tampil
    models: {},         // id -> { root, parts, materials }
    putar: false,
    bongkar: false,
    langkah: -1,
    playTimer: null,
    anim: true,         // animasi glTF diputar?
    tipsTimer: null,
    started: false,
    ikut: {},           // id -> { el, target, sudahAda, hilangSejak, ... }  (model yang mengikuti postcard dengan halus)
    kunci: false,       // kunci posisi model di layar
    fokus: null,        // { md, mod, cfg } modul yang sedang difokuskan
    fokusT: 0,          // 0 = normal, 1 = fokus penuh (dianimasikan)
    hintKetuk: false,
  };

  /* ------------------------------------------------------------------ */
  /* 1. Intro + cek lingkungan                                           */
  /* ------------------------------------------------------------------ */
  $("#app-judul").textContent = CFG.app.judul;
  $("#app-sub").textContent = CFG.app.subjudul;

  function tampil(id) {
    ["#onboard", "#petunjuk", "#error"].forEach((s) => ($(s).hidden = s !== id));
  }
  $("#btn-berikutnya").addEventListener("click", () => tampil("#petunjuk"));
  $("#btn-kembali-ob").addEventListener("click", () => tampil("#onboard"));

  function cekLingkungan() {
    const ua = navigator.userAgent;
    if (!window.isSecureContext) {
      return "Halaman ini harus dibuka lewat HTTPS supaya kamera bisa dipakai.";
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return "Browser ini belum mendukung kamera untuk web. Coba buka di Chrome (Android) atau Safari (iPhone).";
    }
    // Browser bawaan aplikasi (Instagram, Facebook, Line, dll.) sering memblokir kamera.
    if (/FBAN|FBAV|Instagram|Line\/|Twitter|TikTok/i.test(ua)) {
      return "Sepertinya kamu membuka link dari dalam aplikasi. Kalau kamera tidak muncul, ketuk menu ⋮ lalu pilih 'Buka di browser'.";
    }
    return null;
  }
  const peringatan = cekLingkungan();
  if (peringatan) {
    $("#intro-warn").textContent = peringatan;
    $("#intro-warn").hidden = false;
  }

  /* ------------------------------------------------------------------ */
  /* 2. Preload model (.glb) dengan progress bar nyata                  */
  /* ------------------------------------------------------------------ */
  const preload = { total: CFG.markers.length, selesai: 0, bytes: 0 };

  function updatePreload(teks) {
    const pct = Math.round((preload.selesai / preload.total) * 100);
    $("#preload-bar").style.width = pct + "%";
    $("#preload-txt").textContent = teks || (pct >= 100 ? "Konten siap ✓" : `Memuat model… ${pct}%`);
  }

  function simpanBlob(url) { blobUrls.push(url); return url; }

  async function ambilModel(src) {
    // Mengembalikan blob URL kalau file ada, atau null (=> pakai placeholder).
    if (!src) return null;
    try {
      const res = await fetch(src);
      if (!res.ok) return null;
      const reader = res.body && res.body.getReader ? res.body.getReader() : null;
      if (!reader) return simpanBlob(URL.createObjectURL(await res.blob()));
      const parts = [];
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        preload.bytes += value.length;
        $("#preload-txt").textContent = `Memuat model… ${(preload.bytes / 1048576).toFixed(1)} MB`;
      }
      return simpanBlob(URL.createObjectURL(new Blob(parts, { type: "model/gltf-binary" })));
    } catch (e) {
      return null; // file:// atau offline -> placeholder
    }
  }

  /* ------------------------------------------------------------------ */
  /* 3. Placeholder GC-MS dari bentuk dasar (dipakai sampai .glb siap)  */
  /*    Nama objek mengikuti awalan Blender: GC_, MS_, AS_, GAS_, PC_    */
  /*    Satuan meter, origin di tengah bawah, depan menghadap +Z.        */
  /* ------------------------------------------------------------------ */
  const PLACEHOLDER = {
    gcms: [
      // [nama, primitif, atribut]
      ["GAS_tabung", "a-cylinder", { radius: 0.1, height: 1.15, position: "-0.82 0.575 -0.1", color: "#6f8f99" }],
      ["GAS_katup", "a-cylinder", { radius: 0.035, height: 0.08, position: "-0.82 1.19 -0.1", color: "#3d4f55" }],
      ["GC_badan", "a-box", { width: 0.6, height: 0.5, depth: 0.55, position: "-0.32 0.25 0", color: "#e9edef" }],
      ["GC_pintuOven", "a-box", { width: 0.42, height: 0.34, depth: 0.02, position: "-0.32 0.24 0.285", color: "#c7d2d6" }],
      ["GC_injektor", "a-cylinder", { radius: 0.03, height: 0.06, position: "-0.2 0.53 0.05", color: "#8a9aa0" }],
      ["AS_menara", "a-cylinder", { radius: 0.11, height: 0.28, position: "-0.42 0.64 0.02", color: "#f0b27a" }],
      ["AS_rakVial", "a-cylinder", { radius: 0.16, height: 0.03, position: "-0.42 0.515 0.02", color: "#d98c4a" }],
      ["MS_badan", "a-box", { width: 0.46, height: 0.46, depth: 0.6, position: "0.23 0.23 -0.02", color: "#dbe5ea" }],
      ["MS_panel", "a-box", { width: 0.3, height: 0.12, depth: 0.02, position: "0.23 0.32 0.29", color: "#2f4b57" }],
      ["PC_monitor", "a-box", { width: 0.46, height: 0.3, depth: 0.03, position: "0.78 0.42 0", color: "#22323a" }],
      ["PC_layar", "a-plane", { width: 0.42, height: 0.26, position: "0.78 0.42 0.017", color: "#7fd1d8" }],
      ["PC_kaki", "a-box", { width: 0.06, height: 0.26, depth: 0.06, position: "0.78 0.13 0", color: "#22323a" }],
    ],
  };

  function buatPlaceholder(jenis) {
    const g = document.createElement("a-entity");
    (PLACEHOLDER[jenis] || PLACEHOLDER.gcms).forEach(([nama, tag, attr]) => {
      const e = document.createElement(tag);
      Object.entries(attr).forEach(([k, v]) => e.setAttribute(k, v));
      e.setAttribute("material", "roughness: 0.6; metalness: 0.1");
      e.addEventListener("loaded", () => (e.object3D.name = nama));
      g.appendChild(e);
    });
    return g;
  }

  /* ------------------------------------------------------------------ */
  /* 4. Bangun entitas target dari config                               */
  /* ------------------------------------------------------------------ */
  async function bangunTarget(m) {
    const target = document.createElement("a-entity");
    target.setAttribute("mindar-image-target", `targetIndex: ${m.targetIndex}`);

    const pose = document.createElement("a-entity");
    pose.setAttribute("position", m.model.position || "0 0 0");
    pose.setAttribute("rotation", m.model.rotation || "0 0 0");

    const spin = document.createElement("a-entity");
    spin.classList.add("spin");

    const model = document.createElement("a-entity");
    const s = m.model.scale || 1;
    model.setAttribute("scale", `${s} ${s} ${s}`);

    const url = await ambilModel(m.model.src);
    if (url) {
      model.setAttribute("gltf-model", `url(${url})`);
      model.addEventListener("model-loaded", () => siapkanModel(m.id, model.getObject3D("mesh")));
      model.addEventListener("model-error", () => {
        console.warn("Model gagal dimuat, pakai placeholder:", m.model.src);
        model.removeAttribute("gltf-model");
        pasangPlaceholder(m, model);
      });
    } else {
      console.info(`[${m.id}] ${m.model.src} belum ada -> model placeholder dipakai.`);
      pasangPlaceholder(m, model);
    }

    spin.appendChild(model);
    pose.appendChild(spin);
    // Model TIDAK ditaruh langsung di dalam target MindAR. Ia ditaruh di entitas "ikut"
    // yang mengejar posisi postcard dengan halus (lerp + zona diam), supaya tidak tremor.
    const ikut = document.createElement("a-entity");
    ikut.classList.add("ikut");
    ikut.setAttribute("visible", "false");
    ikut.appendChild(pose);
    scene.appendChild(target);
    scene.appendChild(ikut);
    state.ikut[m.id] = { el: ikut, target, pose, spin, model, skala: s, sudahAda: false, hilangSejak: 0, bacaanBaru: false };
    target.addEventListener("targetUpdate", () => (state.ikut[m.id].bacaanBaru = true));

    target.addEventListener("targetFound", () => onFound(m));

    preload.selesai++;
    updatePreload();
  }

  function pasangPlaceholder(m, model) {
    const ph = buatPlaceholder(m.model.placeholder);
    model.appendChild(ph);
    // Tunggu semua primitif selesai dibuat, baru catat bagian-bagiannya.
    nanti(() => siapkanModel(m.id, model.object3D), 300);
  }

  // Simpan material asli (di-clone supaya sorotan tidak bocor ke model lain)
  function siapkanModel(id, root) {
    if (!root) return;
    const materials = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      materials.push({
        mesh: o,
        emissive: o.material.emissive ? o.material.emissive.clone() : null,
        emissiveIntensity: o.material.emissiveIntensity,
        opacity: o.material.opacity,
        transparent: o.material.transparent,
        depthWrite: o.material.depthWrite,
      });
    });
    // "parts" = anak langsung yang bernama (dipakai untuk efek bongkar)
    const parts = [];
    root.traverse((o) => {
      if (o !== root && o.name && /^(GC|MS|AS|GAS|PC|SI|ICP)_/i.test(o.name) && !/^(GC|MS|AS|GAS|PC|SI|ICP)_/i.test(o.parent.name || "")) {
        parts.push({ obj: o, asal: o.position.clone() });
      }
    });
    // Animasi dari Blender (klip glTF), diputar dengan THREE.AnimationMixer
    let mixer = null;
    const m = CFG.markers.find((x) => x.id === id);
    const anim = m && m.model.animasi;
    const clips = root.animations || [];
    if (anim && clips.length) {
      mixer = new THREE.AnimationMixer(root);
      const klip = THREE.AnimationClip.findByName(clips, anim.klip) || clips[0];
      mixer.clipAction(klip).play();
      mixer.timeScale = anim.kecepatan || 1;
    }
    const md = { root, materials, parts, mixer };
    if (m) siapkanModul(md, m);
    if (m) buatAlur(md, m);
    state.models[id] = md;
    if (state.aktif && state.aktif.id === id) aturTombolAnim();
  }

  /* ------------------------------------------------------------------ */
  /* 4b. Analisis model: kotak tiap modul + jalur alur proses            */
  /* ------------------------------------------------------------------ */
  // Objek aliran/partikel animasi: tidak dihitung sebagai modul & tidak bisa diketuk
  const BUKAN_MODUL = /^(LC_(Flow|Tube)|GAS_Flow|GC_Band|MS_Ion(_|$)|AS_Flow|SI_Mist)/i;
  const AWALAN_MODUL = /^(LC|GC|MS|AS|GAS|DATA|SI|ICP)_/;
  const _m4 = new THREE.Matrix4();
  const _b3 = new THREE.Box3();

  // Kotak (bounding box) semua mesh yang lolos `saring`, dalam koordinat lokal `wadah`
  function boxLokal(wadah, saring) {
    wadah.updateMatrixWorld(true);
    const inv = wadah.matrixWorld.clone().invert();
    const box = new THREE.Box3();
    wadah.traverse((o) => {
      if (!o.isMesh || !o.geometry || !saring(o)) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      _b3.copy(o.geometry.boundingBox).applyMatrix4(_m4.multiplyMatrices(inv, o.matrixWorld));
      box.union(_b3);
    });
    return box;
  }
  const bukanAliran = (o) => {
    for (let p = o; p; p = p.parent) if (BUKAN_MODUL.test(p.name || "")) return false;
    return true;
  };

  function siapkanModul(md, m) {
    // Wadah = objek induk yang anak-anaknya adalah modul (UHPLC: "LC_UHPLC", GC-MS: "GCMS", ICP-MS: "ICPMS")
    let wadah = null;
    md.root.traverse((o) => { if (!wadah && o.children.filter((c) => AWALAN_MODUL.test(c.name)).length > 2) wadah = o; });
    md.wadah = wadah || md.root;
    md.modul = [];
    md.kotakSemua = boxLokal(md.wadah, bukanAliran);
    md.wadah.children.forEach((obj) => {
      if (!obj.name || BUKAN_MODUL.test(obj.name)) return;
      const box = boxLokal(md.wadah, (o) => bukanAliran(o) && cocokBagian(o, md.root, obj.name));
      if (box.isEmpty()) return;
      const cfg = (m.modul || []).find((x) => obj.name.toLowerCase().startsWith(x.part.toLowerCase()));
      md.modul.push({ obj, box, cfg, asalPos: obj.position.clone(), asalScale: obj.scale.clone() });
    });
  }

  // Gambar teks ke kanvas -> tekstur sprite (label 3D)
  function kanvasLabel(teksLabel, aktif) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 128;
    const g = c.getContext("2d");
    g.font = `700 46px ${FONT}`;
    const w = Math.min(500, g.measureText(teksLabel).width + 60);
    const x = (512 - w) / 2;
    g.fillStyle = aktif ? "#ff8a1f" : "#1f4a57";
    g.beginPath(); g.roundRect ? g.roundRect(x, 20, w, 88, 44) : g.rect(x, 20, w, 88); g.fill();
    g.strokeStyle = "#ffffff"; g.lineWidth = 5; g.stroke();
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(teksLabel, 256, 66);
    return c;
  }
  function kanvasNomor(n) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = "#14c2b8"; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#fff"; g.lineWidth = 8; g.stroke();
    g.fillStyle = "#fff"; g.font = `700 64px ${FONT}`;
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(n), 64, 70);
    return c;
  }
  const matAtas = (opt) => Object.assign(new THREE.MeshBasicMaterial(opt), { depthTest: false, depthWrite: false, transparent: true });

  // Jalur alur proses: garis menyala yang melewati tiap modul berurutan + nomor + label
  function buatAlur(md, m) {
    const langkah = (m.diagram && m.diagram.langkah) || [];
    const titik = [];
    langkah.forEach((l, i) => {
      const b = boxLokal(md.wadah, (o) => bukanAliran(o) && cocokBagian(o, md.root, l.part));
      if (b.isEmpty()) return;
      const c = b.getCenter(new THREE.Vector3());
      const pusat = c.clone();
      c.z = b.max.z + 0.03; // sedikit di depan modul
      // Besar zoom saat langkah ini aktif: modul kecil di-zoom lebih banyak
      const sA = md.kotakSemua.getSize(new THREE.Vector3()), sB = b.getSize(new THREE.Vector3());
      const zoom = THREE.MathUtils.clamp((0.6 * Math.max(sA.x, sA.y)) / Math.max(sB.x, sB.y, 0.001), 1, CFG.app.zoomAlurMaks || 2.5);
      titik.push({ i, pos: c, pusat, zoom });
    });
    if (titik.length < 2) return;
    const grup = new THREE.Group();
    grup.name = "ALUR";
    grup.visible = false;
    const kurva = new THREE.CatmullRomCurve3(titik.map((t) => t.pos), false, "centripetal");
    const seg = (titik.length - 1) * 24, rad = 8;
    const dasar = new THREE.Mesh(new THREE.TubeGeometry(kurva, seg, 0.006, rad), matAtas({ color: "#14c2b8", opacity: 0.45 }));
    const nyala = new THREE.Mesh(new THREE.TubeGeometry(kurva, seg, 0.011, rad), matAtas({ color: "#ff8a1f", opacity: 0.95 }));
    nyala.geometry.setDrawRange(0, 0);
    const bola = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), matAtas({ color: "#fff3e0" }));
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), matAtas({ color: "#ff8a1f", opacity: 0.35 }));
    bola.add(halo);
    [dasar, nyala, bola, halo].forEach((o, k) => (o.renderOrder = 990 + k));
    grup.add(dasar, nyala, bola);
    const nomor = titik.map((t) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(kanvasNomor(t.i + 1)), depthTest: false, depthWrite: false }));
      sp.position.copy(t.pos); sp.scale.setScalar(0.05); sp.renderOrder = 995;
      grup.add(sp);
      return sp;
    });
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, depthWrite: false }));
    label.scale.set(0.34, 0.085, 1); label.renderOrder = 996; label.visible = false;
    grup.add(label);
    md.wadah.add(grup);
    md.alur = { grup, kurva, titik, nyala, bola, nomor, label, seg, rad, pos: 0, tujuan: 0, labelUntuk: -1 };
  }

  // Posisi alur (indeks titik, boleh pecahan) -> gambar garis & bola
  function gambarAlur(a, now) {
    const n = a.titik.length;
    const t = Math.max(0, Math.min(1, a.pos / (n - 1)));
    a.nyala.geometry.setDrawRange(0, Math.floor(t * a.seg) * a.rad * 6);
    a.kurva.getPoint(t, a.bola.position);
    // Saat auto zoom, nomor/label/bola dikecilkan balik supaya ukurannya di layar tetap
    const iz = 1 / (a.skalaZoom || 1);
    a.bola.scale.setScalar((1 + 0.25 * Math.sin(now / 160)) * iz);
    a.nomor.forEach((sp, k) => sp.scale.setScalar((k <= a.pos + 0.01 ? 0.065 : 0.045) * iz));
    a.label.scale.set(0.34 * iz, 0.085 * iz, 1);
  }

  function tampilAlur(on) {
    Object.values(state.models).forEach((md) => md.alur && (md.alur.grup.visible = !!on));
  }

  // Langkah diagram ke-i dipilih -> bola bergerak ke modul itu + label muncul
  function alurKe(i) {
    const md = state.aktif && state.models[state.aktif.id];
    const a = md && md.alur;
    if (!a) return;
    const k = a.titik.findIndex((t) => t.i === i);
    if (k < 0) return;
    if (k < a.pos - 0.01) a.pos = k; // mundur (atau mulai ulang dari 1) = lompat langsung
    a.tujuan = k;
    if (a.labelUntuk !== i) {
      const l = state.aktif.diagram.langkah[i];
      if (a.label.material.map) a.label.material.map.dispose();
      a.label.material.map = new THREE.CanvasTexture(kanvasLabel(`${i + 1}. ${l.label}`, true));
      a.label.material.needsUpdate = true;
      a.label.position.copy(a.titik[k].pos).add(new THREE.Vector3(0, 0.075, 0.02));
      a.label.visible = true;
      a.labelUntuk = i;
    }
  }

  /* ------------------------------------------------------------------ */
  /* 5. Sorot bagian model sesuai langkah diagram                        */
  /* ------------------------------------------------------------------ */
  function cocokBagian(mesh, root, awalan) {
    const a = awalan.toLowerCase();
    for (let o = mesh; o && o !== root.parent; o = o.parent) {
      if ((o.name || "").toLowerCase().startsWith(a)) return true;
    }
    return false;
  }

  // awalan = bagian yang disorot. opsi.nyala (oranye menyala, default true), opsi.redup (opacity bagian lain)
  function sorot(awalan, opsi = {}) {
    const md = state.aktif && state.models[state.aktif.id];
    if (!md) return;
    const nyala = opsi.nyala !== false, redup = opsi.redup ?? 0.25;
    let ketemu = 0;
    md.materials.forEach((x) => {
      const mat = x.mesh.material;
      const kena = awalan && cocokBagian(x.mesh, md.root, awalan);
      if (kena) ketemu++;
      const glow = kena && nyala;
      if (mat.emissive) mat.emissive.copy(glow ? new THREE.Color("#ff7a1a") : x.emissive);
      if (mat.emissive) mat.emissiveIntensity = glow ? 0.55 : x.emissiveIntensity;
      mat.transparent = awalan && !kena ? true : x.transparent;
      // Bagian yang aslinya bening (kaca, tabung vakum) jangan sampai jadi lebih pekat dan menutupi isinya
      mat.opacity = awalan && !kena ? Math.min(redup, x.opacity) : x.opacity;
      // Bagian padat yang diredupkan tetap menutupi bagian di belakangnya, supaya badan alat tidak terlihat tembus dan berantakan
      mat.depthWrite = x.depthWrite && !(awalan && !kena && (x.transparent || redup < 0.5));
      mat.needsUpdate = true;
    });
    if (awalan && !ketemu) toast("Bagian ini belum ditandai di model 3D");
  }

  /* ------------------------------------------------------------------ */
  /* 6. Mulai AR                                                         */
  /* ------------------------------------------------------------------ */
  function sceneSiap() {
    return new Promise((r) => (scene.hasLoaded ? r() : scene.addEventListener("loaded", r, { once: true })));
  }

  async function init() {
    await sceneSiap();
    if (mati) return;
    const st = CFG.app.stabil || {};
    const opsiFilter = ["filterMinCF", "filterBeta", "warmupTolerance", "missTolerance"]
      .filter((k) => st[k] != null).map((k) => `${k}: ${st[k]}`).join("; ");
    scene.setAttribute(
      "mindar-image",
      `imageTargetSrc: ${CFG.app.targetSrc}; maxTrack: ${CFG.app.maxTrack || 1}; autoStart: false; uiLoading: no; uiScanning: no; uiError: no` +
        (opsiFilter ? "; " + opsiFilter : "")
    );
    await Promise.all(CFG.markers.map(bangunTarget));
    updatePreload();
  }
  const siap = init();

  // MindAR baru bisa dimatikan setelah kameranya benar-benar menyala. Kalau pengguna menekan back
  // sebelum itu, matikan begitu siap; kalau tidak, kamera tetap hidup di belakang layar Petunjuk.
  let kameraMenyala = Promise.resolve();
  let kameraMati = Promise.resolve();
  function matikanKamera() {
    kameraMati = kameraMenyala.then(() => {
      if (mati) return;
      try { scene.systems["mindar-image-system"].stop(); } catch (e) { /* abaikan */ }
    });
  }
  scene.addEventListener("arReady", () => state.started && onReady());
  scene.addEventListener("arError", () => state.started && tampilError("VIDEO_FAIL"));

  $("#btn-mulai").addEventListener("click", mulai);
  $("#btn-coba-lagi").addEventListener("click", () => location.reload());
  $("#btn-kembali-scan").addEventListener("click", berhenti);

  async function mulai() {
    if (state.started) return; // sudah jalan
    aturTombolMulai(true);
    // Minta izin kamera di sini (langsung dari ketukan pengguna) supaya
    // kita bisa tahu jenis error-nya (ditolak / tidak ada kamera / dipakai app lain).
    try {
      const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      st.getTracks().forEach((t) => t.stop());
    } catch (e) {
      if (mati || $("#petunjuk").hidden) return aturTombolMulai(false);
      return tampilError(e && e.name);
    }
    await siap;
    await kameraMati;
    if (mati) return; // halaman sudah ditinggalkan
    if ($("#petunjuk").hidden) return aturTombolMulai(false); // pengguna keburu menekan back
    tampil(null);
    $("#topbar").hidden = false;
    $("#scan-guide").hidden = false;
    $("#chip-nama").textContent = "Cari postcard…";
    kameraMenyala = new Promise((r) => ["arReady", "arError"].forEach((e) => scene.addEventListener(e, r, { once: true })));
    // Bacaan yang telat dari sesi sebelumnya dihapus, supaya postcard terdeteksi dari awal lagi
    Object.values(state.ikut).forEach((k) => { k.sudahAda = false; k.target.object3D.visible = false; });
    scene.systems["mindar-image-system"].start();
    state.started = true;
    aturTombolMulai(false);
  }

  function aturTombolMulai(sibuk) {
    $("#btn-mulai").disabled = sibuk;
    $("#btn-mulai").textContent = sibuk ? "Membuka kamera…" : "Mulai";
  }

  // Tombol kembali di layar scan: matikan kamera, balik ke Petunjuk
  function berhenti() {
    matikanKamera();
    state.started = false;
    state.aktif = null;
    clearTimeout(state.tipsTimer);
    stopPlay(); tutupFokus(true); sorot(null); tampilAlur(false);
    state.kunci = false; aturTombolKunci();
    // Target MindAR juga ditandai "tidak terlihat". Kalau tidak, postcard tidak terdeteksi lagi saat Mulai ditekan ulang.
    Object.values(state.ikut).forEach((k) => { k.sudahAda = false; k.el.object3D.visible = false; k.target.object3D.visible = false; });
    aturUlang(true);
    ["#topbar", "#scan-guide", "#actions", "#sheet-diagram", "#sheet-modul", "#detail", "#scan-tips"].forEach((s) => ($(s).hidden = true));
    tampil("#petunjuk");
  }

  function onReady() {
    clearTimeout(state.tipsTimer);
    state.tipsTimer = nanti(() => ($("#scan-tips").hidden = !!state.aktif), (CFG.app.tipsSetelahDetik || 8) * 1000);
  }

  function tampilError(nama) {
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    const pesan = {
      NotAllowedError: [
        "Izin kamera ditolak",
        "Website butuh kamera untuk mengenali postcard.",
        ios
          ? ["Buka Pengaturan > Safari > Kamera, pilih 'Izinkan'.", "Atau ketuk ikon 'aA' di bilah alamat > Pengaturan Situs Web > Kamera > Izinkan.", "Kembali ke sini lalu ketuk Coba lagi."]
          : ["Ketuk ikon gembok/pengaturan di sebelah alamat website.", "Pilih Izin > Kamera > Izinkan.", "Ketuk Coba lagi."],
      ],
      NotFoundError: ["Kamera tidak ditemukan", "Perangkat ini tidak punya kamera yang bisa dipakai.", ["Coba buka link ini di HP."]],
      NotReadableError: ["Kamera sedang dipakai", "Kamera sedang dipakai aplikasi lain.", ["Tutup aplikasi kamera / video call lain.", "Ketuk Coba lagi."]],
    }[nama] || [
      "Kamera tidak bisa dibuka",
      "Browser ini mungkin belum mendukung AR di web, atau halaman tidak dibuka lewat HTTPS.",
      ["Pakai Chrome (Android) atau Safari (iPhone) versi terbaru.", "Pastikan alamat diawali https://", "Kalau dibuka dari Instagram/WhatsApp, pilih 'Buka di browser'."],
    ];
    $("#error-judul").textContent = pesan[0];
    $("#error-isi").textContent = pesan[1];
    $("#error-langkah").innerHTML = "";
    pesan[2].forEach((t) => {
      const li = document.createElement("li");
      li.textContent = t;
      $("#error-langkah").appendChild(li);
    });
    tampil("#error");
  }

  /* ------------------------------------------------------------------ */
  /* 7. Target ditemukan / hilang                                        */
  /* ------------------------------------------------------------------ */
  function onFound(m) {
    if (!state.started) return; // bacaan terakhir yang telat datang setelah kamera dimatikan
    // Posisi dikunci & postcard lain ikut tertangkap kamera (mis. orang lain sedang scan): abaikan
    // Begitu juga saat panel terbuka: yang sedang dibaca jangan tiba-tiba berganti alat
    if ((state.kunci || panelTerbuka()) && state.aktif && state.aktif.id !== m.id) return;
    clearTimeout(state.tipsTimer);
    $("#scan-guide").hidden = true;
    $("#scan-tips").hidden = true;
    if (!state.aktif || state.aktif.id !== m.id) { isiKonten(m); aturUlang(true); }
    state.aktif = m;
    $("#chip-nama").textContent = m.nama;
    $("#actions").hidden = false;
    aturTombolAnim();
    if (state.fokus) terapkanSorotFokus();
    else if (state.langkah >= 0 && !$("#sheet-diagram").hidden) pilihLangkah(state.langkah);
    if (!state.hintKetuk) {
      state.hintKetuk = true;
      nanti(() => toast("Ketuk bagian alat untuk melihat lebih dekat"), 900);
    }
  }

  // Dipanggil saat model benar-benar disembunyikan (bacaPostcard), bukan tiap kali deteksi terputus sekejap
  function onLost() {
    $("#scan-guide").hidden = false;
    toast("Postcard tidak terlihat, arahkan kamera lagi");
  }

  // Setelah kunci dilepas / panel ditutup: cocokkan lagi dengan postcard yang benar-benar terlihat kamera
  function cekPostcard() {
    if (!state.started || !state.aktif || state.kunci) return;
    const terlihat = (id) => state.ikut[id] && state.ikut[id].target.object3D.visible;
    if (terlihat(state.aktif.id)) return;
    const lain = CFG.markers.find((m) => terlihat(m.id));
    if (lain) onFound(lain);
  }

  // Teks dengan penanda [CEK AHLI] diberi warna oranye supaya mudah dicek
  function teks(el, str) {
    el.textContent = "";
    String(str || "").split(/(\[[^\]]+\])/).forEach((bag) => {
      if (!bag) return;
      if (/^\[.*\]$/.test(bag)) {
        const c = document.createElement("span"); c.className = "cek"; c.textContent = bag; el.appendChild(c);
      } else el.appendChild(document.createTextNode(bag));
    });
    return el;
  }

  function isiKonten(m) {
    $("#chip-nama").textContent = m.nama;

    // Halaman Detail
    const fig = $("#dt-gambar");
    fig.hidden = !m.gambar;
    if (m.gambar) { fig.querySelector("img").src = m.gambar; fig.querySelector("img").alt = "Diagram alur " + m.nama; }
    // Sumber gambar (opsional, dari config `sumberGambar`)
    let cap = fig.querySelector("figcaption");
    if (!cap) { cap = document.createElement("figcaption"); fig.appendChild(cap); }
    cap.textContent = "";
    cap.hidden = !m.sumberGambar;
    if (m.sumberGambar) {
      const tautan = (label, url) => {
        const a = document.createElement("a");
        a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = label;
        return a;
      };
      cap.append(m.sumberGambar.teks + ". ", tautan("Lihat sumber", m.sumberGambar.url), " · ", tautan("Lisensi", m.sumberGambar.lisensi));
    }
    $("#dt-nama").textContent = m.nama;
    $("#dt-panjang").textContent = m.namaPanjang || "";
    teks($("#dt-lokasi"), m.lokasi || "Penempatan Lab");
    const tl = $("#dt-timeline");
    tl.innerHTML = "";
    const blok = (judul, warna, isiFn) => {
      const li = document.createElement("li");
      const dot = document.createElement("span"); dot.className = "dot"; dot.style.setProperty("--c", warna);
      const h = document.createElement("h3"); h.textContent = judul;
      li.append(dot, h); isiFn(li); tl.appendChild(li);
    };
    blok("Fungsi", "#1559d6", (li) => {
      if (m.ringkas) li.appendChild(teks(document.createElement("p"), m.ringkas));
      const f = m.fungsi || (m.info && m.info[0] && m.info[0].isi);
      if (f) li.appendChild(teks(document.createElement("p"), f));
    });
    const langkah = (m.diagram && m.diagram.langkah) || [];
    if (langkah.length) blok("Mekanisme Alat", "#ffd66b", (li) => {
      const ol = document.createElement("ol");
      langkah.forEach((l) => {
        const x = document.createElement("li");
        const b = document.createElement("b"); b.textContent = l.label + ". ";
        x.append(b); teks(x.appendChild(document.createElement("span")), l.isi); ol.appendChild(x);
      });
      li.appendChild(ol);
    });
    (m.fungsi ? m.info || [] : (m.info || []).slice(1)).forEach((b) =>
      blok(b.judul, "#14c2b8", (li) => li.appendChild(teks(document.createElement("p"), b.isi)))
    );

    // Diagram
    $("#diag-judul").textContent = (m.diagram && m.diagram.judul) || "Alur proses";
    const flow = $("#diag-flow");
    flow.innerHTML = "";
    ((m.diagram && m.diagram.langkah) || []).forEach((l, i) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.dataset.i = i;
      const no = document.createElement("span"); no.className = "no"; no.textContent = i + 1;
      const lbl = document.createElement("span"); lbl.className = "lbl"; lbl.textContent = l.label;
      const th = document.createElement("span"); th.className = "tahap"; th.textContent = l.tahap || "";
      b.append(no, lbl, th);
      b.addEventListener("click", () => { stopPlay(); pilihLangkah(i); });
      li.appendChild(b);
      flow.appendChild(li);
    });
    $("#diag-detail").textContent = "Ketuk salah satu langkah, atau tekan Putar alur untuk melihat aliran cairan di model 3D.";
    state.langkah = -1;
    tutupFokus(true);

    root.querySelector('[data-act="bongkar"]').hidden = !(m.fitur && m.fitur.bongkar);
  }

  /* ------------------------------------------------------------------ */
  /* 8. Panel & tombol                                                   */
  /* ------------------------------------------------------------------ */
  function bukaSheet(id) {
    if (id && state.fokus) tutupFokus();
    ["#sheet-diagram"].forEach((s) => ($(s).hidden = s !== id || !$(s).hidden));
    const diagBuka = !$("#sheet-diagram").hidden;
    tampilAlur(diagBuka);
    if (!diagBuka) { stopPlay(); if (!state.fokus) sorot(null); }
    else if (state.langkah < 0) pilihLangkah(0);
  }
  root.querySelectorAll("[data-close]").forEach((b) =>
    b.addEventListener("click", () => bukaSheet(null))
  );

  $("#actions").addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    if (act === "detail") { bukaSheet(null); $("#detail").hidden = false; $("#detail").scrollTop = 0; }
    if (act === "diagram") bukaSheet("#sheet-diagram");
    if (act === "anim") { state.anim = !state.anim; aturTombolAnim(); }
    if (act === "putar") {
      state.putar = !state.putar;
      b.setAttribute("aria-pressed", state.putar);
    }
    if (act === "kunci") {
      state.kunci = !state.kunci;
      aturTombolKunci();
      toast(state.kunci ? "Posisi dikunci. HP boleh digeser, model tetap diam" : "Kunci dilepas, model ikut postcard lagi");
      cekPostcard();
    }
    if (act === "reset") aturUlang();
    if (act === "bongkar") {
      state.bongkar = !state.bongkar;
      b.setAttribute("aria-pressed", state.bongkar);
    }
  });

  root.querySelectorAll("[data-tutup-detail]").forEach((b) =>
    b.addEventListener("click", () => ($("#detail").hidden = true))
  );

  function aturTombolKunci() {
    const b = root.querySelector('[data-act="kunci"]');
    b.setAttribute("aria-pressed", state.kunci);
    b.textContent = state.kunci ? "Lepas kunci" : "Kunci posisi";
  }

  function aturTombolAnim() {
    const b = root.querySelector('[data-act="anim"]');
    const md = state.aktif && state.models[state.aktif.id];
    b.hidden = !(md && md.mixer);
    b.setAttribute("aria-pressed", state.anim);
    b.textContent = state.anim ? "Jeda animasi" : "Putar animasi";
  }

  function pilihLangkah(i) {
    const m = state.aktif;
    const daftar = (m && m.diagram && m.diagram.langkah) || [];
    if (!daftar.length) return;
    i = (i + daftar.length) % daftar.length;
    state.langkah = i;
    root.querySelectorAll("#diag-flow button").forEach((b) => b.classList.toggle("on", +b.dataset.i === i));
    const l = daftar[i];
    teks($("#diag-detail"), `${i + 1}. ${l.label}: ${l.isi}`);
    const aktifBtn = root.querySelector(`#diag-flow button[data-i="${i}"]`);
    if (aktifBtn) aktifBtn.scrollIntoView({ block: "nearest", behavior: "smooth" });
    sorot(l.part, { redup: CFG.app.redupAlur ?? 0.8 });
    alurKe(i);
  }
  $("#diag-prev").addEventListener("click", () => { stopPlay(); pilihLangkah(state.langkah - 1); });
  $("#diag-next").addEventListener("click", () => { stopPlay(); pilihLangkah(state.langkah + 1); });
  $("#diag-play").addEventListener("click", () => (state.playTimer ? stopPlay() : startPlay()));

  function startPlay() {
    $("#diag-play").setAttribute("aria-pressed", "true");
    $("#diag-play").textContent = "Jeda";
    pilihLangkah(state.langkah + 1);
    state.playTimer = setInterval(() => pilihLangkah(state.langkah + 1), CFG.app.detikPerLangkah ? CFG.app.detikPerLangkah * 1000 : 3500);
  }
  function stopPlay() {
    clearInterval(state.playTimer);
    state.playTimer = null;
    $("#diag-play").setAttribute("aria-pressed", "false");
    $("#diag-play").textContent = "Putar alur";
  }

  let toastTimer;
  function toast(t) {
    const el = $("#toast");
    el.textContent = t;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = nanti(() => (el.hidden = true), 2200);
  }

  /* ------------------------------------------------------------------ */
  /* 9. Putar (otomatis & geser jari) + Bongkar (fase lanjut, eksperimen) */
  /* ------------------------------------------------------------------ */
  // `mau` = nilai yang diminta jari, `kini` = yang tampil (mengejar `mau` dengan halus).
  //   ry/rx = putar kiri-kanan / atas-bawah (radian), z = zoom, u/v = geser (satuan layar, lihat bagian 10)
  const NORMAL = { ry: 0, rx: 0, z: 1, u: 0, v: 0 };
  const mau = { ...NORMAL }, kini = { ...NORMAL };
  const G = Object.assign({ putarPerPx: 0.007, miringMaks: 35, zoomMin: 0.5, zoomMaks: 3 }, CFG.app.gerak);

  // Kembalikan putaran / zoom / geseran jari ke awal. langsung = tanpa animasi
  function aturUlang(langsung) {
    const putaran = Math.PI * 2;
    kini.ry -= Math.round(kini.ry / putaran) * putaran; // pulang lewat arah terdekat
    Object.assign(mau, NORMAL);
    if (langsung) Object.assign(kini, NORMAL);
  }

  const canvasEl = () => scene.canvas;
  const jari = new Map(); // pointerId -> { x, y }
  let tekan = null;       // { x, y, t, geser } ketukan / geseran satu jari
  let cubit = null;       // { d, x, y } jarak & titik tengah dua jari
  const duaJari = () => {
    const [a, b] = [...jari.values()];
    return { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  window.addEventListener("pointerdown", (e) => {
    if (e.target !== canvasEl()) return;
    jari.set(e.pointerId, { x: e.clientX, y: e.clientY });
    tekan = jari.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), geser: false } : null;
    cubit = jari.size === 2 ? duaJari() : null;
  }, sig);
  window.addEventListener("pointermove", (e) => {
    const j = jari.get(e.pointerId);
    if (!j) return;
    const dx = e.clientX - j.x, dy = e.clientY - j.y;
    if (jari.size === 1 && tekan && !tekan.geser) {
      // Jari yang sedikit bergerak saat mengetuk belum dihitung sebagai geseran
      if (Math.hypot(e.clientX - tekan.x, e.clientY - tekan.y) < 10) return;
      tekan.geser = true;
      j.x = e.clientX; j.y = e.clientY;
      return;
    }
    j.x = e.clientX; j.y = e.clientY;
    if (jari.size === 1 && tekan) {
      const batas = THREE.MathUtils.degToRad(G.miringMaks);
      mau.ry += dx * G.putarPerPx;
      mau.rx = THREE.MathUtils.clamp(mau.rx + dy * G.putarPerPx, -batas, batas);
    } else if (jari.size === 2 && cubit) {
      const c = duaJari(), L = lensa();
      mau.z = THREE.MathUtils.clamp(mau.z * c.d / cubit.d, G.zoomMin, G.zoomMaks);
      mau.u = THREE.MathUtils.clamp(mau.u + (c.x - cubit.x) * L.perPx, -L.tx, L.tx);
      mau.v = THREE.MathUtils.clamp(mau.v - (c.y - cubit.y) * L.perPx, -L.ty, L.ty);
      cubit = c;
    }
  }, sig);
  function jariLepas(e) {
    if (!jari.delete(e.pointerId)) return;
    // Ketukan singkat (bukan geser) -> cek bagian alat yang diketuk
    if (e.type === "pointerup" && tekan && !tekan.geser && performance.now() - tekan.t < 500) ketuk(e.clientX, e.clientY);
    tekan = null; // sisa satu jari setelah cubit tidak ikut memutar model
    cubit = jari.size === 2 ? duaJari() : null;
  }
  window.addEventListener("pointerup", jariLepas, sig);
  window.addEventListener("pointercancel", jariLepas, sig);

  function gerakJari(dt) {
    if (state.putar && !panelTerbuka() && !jari.size) mau.ry += dt * 0.6;
    const f = 1 - Math.exp(-dt * 16);
    Object.keys(kini).forEach((n) => (kini[n] += (mau[n] - kini[n]) * f));
    const diubah = !state.putar && Object.keys(NORMAL).some((n) => Math.abs(mau[n] - NORMAL[n]) > 0.03);
    const b = root.querySelector('[data-act="reset"]');
    if (b.hidden === diubah) b.hidden = !diubah;
  }

  const tmpBox = new THREE.Box3();
  const tmpV = new THREE.Vector3();
  let bongkarT = 0; // 0 = rapat, 1 = terbongkar
  let last = performance.now();
  function loop(now) {
    if (mati) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    gerakJari(dt);
    if (state.anim) Object.values(state.models).forEach((md) => md.mixer && md.mixer.update(dt));
    bacaPostcard(dt, now);
    animasiFokus(dt);
    zoomAlur(dt);
    tempatkanModel(dt);
    Object.values(state.models).forEach((md) => {
      const a = md.alur;
      if (!a || !a.grup.visible) return;
      if (a.pos < a.tujuan) a.pos = Math.min(a.tujuan, a.pos + dt * 1.1); // kecepatan aliran: ~1 modul / detik
      gambarAlur(a, now);
    });

    const tujuan = state.bongkar ? 1 : 0;
    if (bongkarT !== tujuan) {
      bongkarT += Math.sign(tujuan - bongkarT) * dt * 2;
      bongkarT = Math.max(0, Math.min(1, bongkarT));
      const ease = bongkarT * bongkarT * (3 - 2 * bongkarT);
      Object.values(state.models).forEach((md) => {
        md.parts.forEach((p) => {
          if (!p.arah) {
            // arah = dari tengah model ke tengah bagian (horizontal + sedikit ke atas)
            tmpBox.setFromObject(p.obj).getCenter(tmpV);
            p.obj.parent.worldToLocal(tmpV);
            p.arah = new THREE.Vector3(tmpV.x, 0.35, tmpV.z * 2 + 0.2).normalize().multiplyScalar(0.3);
          }
          p.obj.position.copy(p.asal).addScaledVector(p.arah, ease);
        });
      });
    }
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  /* ------------------------------------------------------------------ */
  /* 10. Letak model: stabil, dan selalu di area layar yang terlihat      */
  /*                                                                      */
  /*  a. bacaPostcard   : hasil MindAR -> bacaan ngawur dibuang, getaran   */
  /*                      kecil diredam                                   */
  /*  b. tempatkanModel : tanpa panel = ikut postcard, tapi tidak boleh    */
  /*                      keluar layar. Panel terbuka = diam di tengah     */
  /*                      area yang tidak tertutup panel                  */
  /*                                                                      */
  /*  Letak di layar memakai u = x / jarak dan v = y / jarak dari kamera  */
  /*  (tengah layar = 0), jadi tidak terpengaruh jauh-dekatnya postcard.   */
  /* ------------------------------------------------------------------ */
  const S = Object.assign({
    responsif: 7, responsifSudut: 3, zonaDiam: 0.012, zonaDiamSudut: 2,
    lompatPosisi: 0.2, lompatSudut: 15, lompatFrame: 3, ikutMiring: 0.5, tahanHilangMs: 1500,
  }, CFG.app.stabil);
  const SUMBU_Z = new THREE.Vector3(0, 0, 1);
  const Q_NOL = new THREE.Quaternion();
  const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
  const _n = new THREE.Vector3(), _e = new THREE.Euler();

  const panelTerbuka = () => ["#sheet-diagram", "#sheet-modul", "#detail"].some((x) => !$(x).hidden);

  function lensa() {
    const cam = scene.camera, r = canvasEl().getBoundingClientRect();
    const ty = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    return { r, ty, tx: ty * cam.aspect, perPx: (2 * ty) / (r.height || 1) };
  }

  const sudut = (a, b) => THREE.MathUtils.radToDeg(a.angleTo(b));
  const beda = (a, b) => Math.max(Math.hypot(a.u - b.u, a.v - b.v) / b.lebar, Math.abs(Math.log(a.lebar / b.lebar)));

  // Saring bacaan yang tiba-tiba melompat (blur, pantulan, sudut sulit). Baru dipercaya kalau
  // beberapa bacaan berturut-turut sepakat. Posisi dan kemiringan disaring terpisah,
  // karena posisi biasanya tetap benar walau kemiringannya salah baca.
  function saring(k, nama, baru, melompat) {
    const c = k.calon[nama];
    if (!melompat(baru, k.terima[nama])) { k.terima[nama] = baru; k.calon[nama] = null; return; }
    const n = c && !melompat(baru, c.nilai) ? c.n + 1 : 1;
    k.calon[nama] = { nilai: baru, n };
    if (n >= S.lompatFrame) { k.terima[nama] = baru; k.calon[nama] = null; }
  }

  function bacaPostcard(dt, now) {
    Object.entries(state.ikut).forEach(([id, k]) => {
      const o = k.el.object3D, t = k.target.object3D;
      if (!state.aktif || state.aktif.id !== id) { o.visible = false; k.sudahAda = false; return; }
      if (state.kunci && k.sudahAda) return; // dikunci: diam di tempat walau postcard sudah tidak terlihat
      if (!t.visible) {
        if (!k.sudahAda) return;
        if (!k.hilangSejak || panelTerbuka()) k.hilangSejak = now;
        if (now - k.hilangSejak > S.tahanHilangMs) { o.visible = false; k.sudahAda = false; onLost(); }
        return;
      }
      k.hilangSejak = 0;
      if (k.bacaanBaru) {
        k.bacaanBaru = false;
        t.matrix.decompose(_p, _q, _s);
        const jarakKamera = -_p.z;
        _n.copy(SUMBU_Z).applyQuaternion(_q);
        if (jarakKamera > 0 && _n.z > 0.2) { // postcard di belakang kamera / nyaris dari samping: pasti salah baca
          const letak = { u: _p.x / jarakKamera, v: _p.y / jarakKamera, lebar: _s.x / jarakKamera };
          const arah = _q.clone();
          if (!k.sudahAda) {
            k.unit = _s.x;
            k.terima = { letak, arah };
            k.calon = {};
            k.halus = { ...letak, q: arah.clone() };
            k.sudahAda = true;
          } else {
            saring(k, "letak", letak, (a, b) => beda(a, b) > S.lompatPosisi);
            saring(k, "arah", arah, (a, b) => sudut(a, b) > S.lompatSudut);
          }
        }
      }
      if (!k.sudahAda) return;
      // Zona diam: selama selisihnya di bawah batas, model benar-benar diam. Lewat batas, yang dikejar
      // hanya kelebihannya, jadi tidak ada sentakan saat mulai / berhenti bergerak.
      const h = k.halus, { letak, arah } = k.terima;
      const lebih = (d, zona) => (d > zona ? (d - zona) / d : 0);
      const du = letak.u - h.u, dv = letak.v - h.v, jauh = Math.hypot(du, dv) / h.lebar;
      const fp = lebih(jauh, S.zonaDiam) * (1 - Math.exp(-dt * S.responsif * (1 + Math.min(3, jauh * 12))));
      h.u += du * fp; h.v += dv * fp;
      const dl = Math.log(letak.lebar / h.lebar);
      h.lebar *= Math.exp(dl * lebih(Math.abs(dl), S.zonaDiam * 2) * (1 - Math.exp(-dt * S.responsif)));
      const ds = sudut(h.q, arah);
      h.q.slerp(arah, lebih(ds, S.zonaDiamSudut) * (1 - Math.exp(-dt * S.responsifSudut)));
    });
  }

  // Area layar yang tidak tertutup bar atas, tombol, atau panel (satuan u/v), berubah dengan halus
  const area = { kiri: 0, kanan: 0, bawah: 0, atas: 0, siap: false };
  function ukurArea(dt, L) {
    const tepi = 10 * L.perPx, H = L.r.height;
    const kotak = (x) => $(x).getBoundingClientRect();
    const atasPx = $("#topbar").hidden ? 0 : kotak("#topbar").bottom - L.r.top;
    const penutup = ["#sheet-diagram", "#sheet-modul", "#actions"].find((x) => !$(x).hidden);
    const bawahPx = penutup ? kotak(penutup).top - L.r.top : H;
    const baru = {
      kiri: -L.tx + tepi, kanan: L.tx - tepi,
      atas: L.ty - atasPx * L.perPx - tepi,
      bawah: L.ty - Math.max(bawahPx, atasPx + 80) * L.perPx + tepi,
    };
    const f = area.siap ? 1 - Math.exp(-dt * 8) : 1;
    Object.keys(baru).forEach((n) => (area[n] += (baru[n] - area[n]) * f));
    area.siap = true;
  }

  let tPanel = 0;         // 0 = ikut postcard, 1 = diam di tengah area kosong
  let panelTadi = false;
  function tempatkanModel(dt) {
    const buka = panelTerbuka();
    if (buka !== panelTadi) { panelTadi = buka; aturUlang(); if (!buka) cekPostcard(); }
    const id = state.aktif && state.aktif.id;
    const k = id && state.ikut[id], md = id && state.models[id];
    if (!k || !md || !k.sudahAda || !scene.camera) return;
    const L = lensa();
    ukurArea(dt, L);
    tPanel = THREE.MathUtils.clamp(tPanel + (buka ? dt : -dt) * 2.2, 0, 1);
    const w = tPanel * tPanel * (3 - 2 * tPanel);

    // Kotak alat dalam satuan lebar postcard
    const rel = letakWadah(k, md);
    const ukuran = md.kotakSemua.getSize(new THREE.Vector3()).multiplyScalar(rel.getMaxScaleOnAxis() * k.skala);
    const pusat = md.kotakSemua.getCenter(new THREE.Vector3()).applyMatrix4(rel).multiplyScalar(k.skala);
    const pose = k.pose.object3D;
    const poros = pusat.clone().applyQuaternion(pose.quaternion).add(pose.position);
    // Skala terbesar supaya alat (termasuk sisi depannya yang lebih dekat kamera) muat di area
    const lebarArea = area.kanan - area.kiri, tinggiArea = area.atas - area.bawah;
    const muat = (isi) => Math.min(
      (isi * lebarArea) / (ukuran.x + isi * lebarArea * ukuran.z / 2),
      (isi * tinggiArea) / (ukuran.y + isi * tinggiArea * ukuran.z / 2)
    );

    // Bagian alat yang muat di area saat panel terbuka (satuan wadah), dipakai auto zoom alur proses
    const muatPanel = muat(0.92), perSatuan = muatPanel * rel.getMaxScaleOnAxis() * k.skala;
    const dekat = 1 - (muatPanel * ukuran.z * (md.zoom ? md.zoom.z : 1)) / 2;
    k.terlihat = { x: (lebarArea * dekat) / perSatuan, y: (tinggiArea * dekat) / perSatuan };

    // (1) Ikut postcard. Kalau dikunci, hasil terakhir dipakai terus.
    if (!state.kunci || !k.letak) {
      const h = k.halus;
      // Kemiringan postcard hanya diikuti sebagian, supaya alat tetap tegak dan tidak terlempar ke samping
      _n.copy(SUMBU_Z).applyQuaternion(h.q);
      const miring = new THREE.Quaternion().setFromUnitVectors(SUMBU_Z, _n);
      const guling = miring.clone().invert().multiply(h.q);
      const q = Q_NOL.clone().slerp(miring, S.ikutMiring).multiply(guling);
      _p.copy(poros).applyQuaternion(q).multiplyScalar(h.lebar); // geseran pusat alat dari pusat postcard
      const z = Math.max(0.2, 1 - _p.z);
      let u = (h.u + _p.x) / z, v = (h.v + _p.y) / z;
      const skala = Math.min(h.lebar / z, muat(1));
      const depan = 1 - (skala * ukuran.z) / 2;
      const jaga = (x, a, b, setengah) => (b - a <= 2 * setengah ? (a + b) / 2 : THREE.MathUtils.clamp(x, a + setengah, b - setengah));
      u = jaga(u, area.kiri, area.kanan, (skala * ukuran.x) / 2 / depan);
      v = jaga(v, area.bawah, area.atas, (skala * ukuran.y) / 2 / depan);
      k.letak = { u, v, skala, q };
    }
    // (2) Panel terbuka: tegak dan diam di tengah area kosong
    const A = k.letak;
    const u = THREE.MathUtils.lerp(A.u, (area.kiri + area.kanan) / 2, w) + kini.u;
    const v = THREE.MathUtils.lerp(A.v, (area.atas + area.bawah) / 2, w) + kini.v;
    const skala = Math.exp(THREE.MathUtils.lerp(Math.log(A.skala), Math.log(muatPanel), w));
    _q.copy(A.q).slerp(Q_NOL, w);

    // Kamera ada di titik 0 menghadap -Z. Jaraknya bebas, asal ukurannya ikut sebanding.
    const D = k.unit * 3, o = k.el.object3D;
    o.quaternion.copy(_q);
    o.scale.setScalar(skala * D);
    o.position.set(u * D, v * D, -D).sub(_p.copy(poros).multiplyScalar(skala * D).applyQuaternion(_q));
    o.visible = true;

    // Putar & zoom jari berporos di tengah alat, bukan di kakinya
    const sp = k.spin.object3D;
    sp.rotation.copy(_e.set(kini.rx, kini.ry, 0, "XYZ"));
    sp.scale.setScalar(kini.z);
    sp.position.copy(pusat).sub(_p.copy(pusat).multiplyScalar(kini.z).applyEuler(sp.rotation));
  }

  // Letak `wadah` di dalam entitas model (tetap, jadi cukup dihitung sekali)
  function letakWadah(k, md) {
    if (!md.rel) {
      md.wadah.updateWorldMatrix(true, false);
      md.rel = k.model.object3D.matrixWorld.clone().invert().multiply(md.wadah.matrixWorld);
    }
    return md.rel;
  }

  /* ------------------------------------------------------------------ */
  /* 10b. Auto zoom: saat Alur proses terbuka, model di-zoom ke modul     */
  /*      langkah yang sedang aktif (seperti kamera mendekat)              */
  /* ------------------------------------------------------------------ */
  // Titik yang ditaruh di tengah area. Digeser ke arah modul aktif secukupnya saja, seperti menggeser peta:
  // tepi alat tidak ditarik melewati tepi area, jadi badan alat tetap terlihat sebanyak mungkin.
  function fokusAlur(k, md, modul, z) {
    const B = md.kotakSemua, c = B.getCenter(new THREE.Vector3());
    if (!k.terlihat) return c;
    ["x", "y"].forEach((s) => {
      const sela = 0.1; // ruang untuk nomor & label di tepi alat
      const longgar = (B.max[s] - B.min[s]) / 2 + sela - k.terlihat[s] / z / 2;
      if (longgar > 0) c[s] += THREE.MathUtils.clamp(modul[s] - c[s], -longgar, longgar);
    });
    return c;
  }
  function zoomAlur(dt) {
    Object.entries(state.models).forEach(([id, md]) => {
      const k = state.ikut[id];
      if (!md.alur || !md.kotakSemua || !k || !k.model) return;
      const a = md.alur;
      const cA = md.kotakSemua.getCenter(new THREE.Vector3());
      let tc = cA, tz = 1;
      const aktif = CFG.app.zoomAlur !== false && state.aktif && state.aktif.id === id &&
        a.grup.visible && state.langkah >= 0 && !state.fokus;
      if (aktif) {
        const t = a.titik.find((x) => x.i === state.langkah);
        if (t) { tz = t.zoom; tc = fokusAlur(k, md, t.pusat, tz); }
      }
      if (!md.zoom) md.zoom = { c: cA.clone(), z: 1 };
      const zm = md.zoom;
      if (!aktif && zm.z < 1.001 && zm.c.distanceTo(cA) < 1e-4) return; // sudah normal
      const f = 1 - Math.exp(-dt * (CFG.app.zoomKecepatan || 2.5));
      zm.c.lerp(tc, f);
      zm.z += (tz - zm.z) * f;
      a.skalaZoom = zm.z;
      // Titik di koordinat wadah -> koordinat lokal entitas model
      const o = k.model.object3D;
      const rel = letakWadah(k, md);
      const cm = zm.c.clone().applyMatrix4(rel), am = cA.clone().applyMatrix4(rel);
      // Titik fokus ditaruh di tempat pusat alat semula, lalu diperbesar
      o.scale.setScalar(k.skala * zm.z);
      o.position.copy(am.multiplyScalar(k.skala)).sub(cm.multiplyScalar(k.skala * zm.z));
    });
  }

  /* ------------------------------------------------------------------ */
  /* 11. Ketuk bagian alat -> modul membesar & maju, bagian lain redup   */
  /* ------------------------------------------------------------------ */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function ketuk(x, y) {
    const m = state.aktif;
    const md = m && state.models[m.id];
    const k = m && state.ikut[m.id];
    if (!md || !md.modul || !md.modul.length || !k || !k.el.object3D.visible) return;
    const r = canvasEl().getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    scene.object3D.updateMatrixWorld(true);
    ray.setFromCamera(ndc, scene.camera);
    const hits = ray.intersectObjects(md.modul.map((x) => x.obj), true);
    for (const h of hits) {
      if (!bukanAliran(h.object)) continue;
      let o = h.object;
      while (o && o.parent !== md.wadah) o = o.parent;
      const mod = md.modul.find((x) => x.obj === o);
      if (mod) { if (!state.fokus || state.fokus.mod !== mod) bukaFokus(md, mod); return; }
    }
  }

  function bukaFokus(md, mod) {
    if (!$("#sheet-diagram").hidden) { $("#sheet-diagram").hidden = true; stopPlay(); tampilAlur(false); }
    if (state.fokus && state.fokus.mod !== mod) resetModul(state.fokus.mod);
    // Target: pusat modul pindah ke depan-tengah alat, diperbesar sampai ~70% ukuran alat
    const A = md.kotakSemua, B = mod.box;
    const cA = A.getCenter(new THREE.Vector3()), sA = A.getSize(new THREE.Vector3());
    const cB = B.getCenter(new THREE.Vector3()), sB = B.getSize(new THREE.Vector3());
    // Bagian kecil (mis. kuadrupol GC-MS) boleh diperbesar lebih banyak, maks `app.fokusMaks` kali
    const skala = THREE.MathUtils.clamp((0.5 * Math.max(sA.x, sA.y)) / Math.max(sB.x, sB.y, 0.001), 1.2, CFG.app.fokusMaks || 3);
    const P = new THREE.Vector3(cA.x, cA.y, A.max.z + sB.z * skala * 0.5 + 0.06);
    mod.tujuanPos = P.sub(cB.clone().multiplyScalar(skala)).add(mod.asalPos);
    mod.tujuanScale = skala;
    state.fokus = { md, mod, cfg: mod.cfg };
    state.fokusT = 0;
    terapkanSorotFokus();

    const cfg = mod.cfg || {};
    $("#mod-nama").textContent = cfg.nama || mod.obj.name.replace(AWALAN_MODUL, "").replace(/_/g, " ");
    teks($("#mod-isi"), cfg.isi || "Penjelasan bagian ini belum ditulis di config.js. [CEK AHLI]");
    const daftar = (state.aktif.diagram && state.aktif.diagram.langkah) || [];
    const idx = cfg.langkah ? daftar.findIndex((l) => l.id === cfg.langkah) : -1;
    $("#mod-langkah").hidden = idx < 0;
    if (idx >= 0) $("#mod-langkah").textContent = `Langkah ${idx + 1} dari ${daftar.length} di alur proses · ${daftar[idx].tahap || ""}`;
    $("#sheet-modul").hidden = false;
  }

  function terapkanSorotFokus() {
    if (state.fokus) sorot(state.fokus.mod.obj.name, { nyala: false, redup: CFG.app.redupFokus ?? 0.65 });
  }

  function resetModul(mod) {
    mod.obj.position.copy(mod.asalPos);
    mod.obj.scale.copy(mod.asalScale);
  }

  // langsung = tanpa animasi (dipakai saat ganti marker / keluar AR)
  function tutupFokus(langsung) {
    $("#sheet-modul").hidden = true;
    if (!state.fokus) return;
    if (langsung) { resetModul(state.fokus.mod); state.fokus = null; state.fokusT = 0; sorot(null); return; }
    state.fokus.keluar = true;
  }
  root.querySelectorAll("[data-tutup-fokus]").forEach((b) => b.addEventListener("click", () => tutupFokus()));

  function animasiFokus(dt) {
    const f = state.fokus;
    if (!f) return;
    state.fokusT = THREE.MathUtils.clamp(state.fokusT + (f.keluar ? -dt : dt) * 2.2, 0, 1);
    const t = state.fokusT, e = t * t * (3 - 2 * t);
    const mod = f.mod;
    mod.obj.position.lerpVectors(mod.asalPos, mod.tujuanPos, e);
    mod.obj.scale.copy(mod.asalScale).multiplyScalar(1 + (mod.tujuanScale - 1) * e);
    if (f.keluar && t === 0) { resetModul(mod); state.fokus = null; sorot(null); }
  }

  /* ------------------------------------------------------------------ */
  /* 12. Tombol back / swipe HP = mundur satu lapis                      */
  /* ------------------------------------------------------------------ */
  // Tiap lapis yang terbuka punya satu entri di riwayat browser. URL-nya tetap /ar, jadi Next.js
  // tidak memuat ulang halaman dan kamera tidak mati saat panel / Detail ditutup.
  //   0 onboarding, 1 Petunjuk, 2 scan (atau layar error), 3 panel / Detail
  const LAPIS = "insidelabLapis";
  let lapisRiwayat = 0;   // lapis menurut riwayat browser
  let menunggu = 0;       // timer: history.go() dari kode ini belum selesai

  function lapisTampilan() {
    if (!$("#onboard").hidden) return 0;
    if (!$("#petunjuk").hidden) return 1;
    if (!$("#error").hidden) return 2;
    return ["#detail", "#sheet-diagram", "#sheet-modul"].some((s) => !$(s).hidden) ? 3 : 2;
  }

  // Samakan riwayat dengan tampilan: lapis dibuka -> tambah entri, ditutup lewat tombol -> mundurkan
  function samakanRiwayat() {
    if (mati || menunggu) return;
    const tujuan = lapisTampilan();
    while (lapisRiwayat < tujuan) {
      lapisRiwayat++;
      history.pushState({ ...history.state, [LAPIS]: lapisRiwayat }, "");
    }
    if (lapisRiwayat > tujuan) {
      menunggu = nanti(selesaiMundur, 1000); // cadangan kalau popstate tidak datang
      history.go(tujuan - lapisRiwayat);
    }
  }
  function selesaiMundur() {
    clearTimeout(menunggu); timers.delete(menunggu);
    menunggu = 0;
    lapisRiwayat = (history.state && history.state[LAPIS]) || 0;
    samakanRiwayat();
  }

  // Tutup lapis-lapis teratas sampai tersisa lapis `tujuan`
  function mundurKe(tujuan) {
    if (tujuan < 3 && lapisTampilan() === 3) {
      $("#detail").hidden = true;
      bukaSheet(null);
      tutupFokus();
    }
    if (tujuan < 2 && lapisTampilan() === 2) {
      if (state.started) berhenti(); else tampil("#petunjuk");
      aturTombolMulai(false);
    }
    if (tujuan < 1) tampil("#onboard");
  }

  const halaman = location.pathname;
  window.addEventListener("popstate", () => {
    if (location.pathname !== halaman) return; // keluar dari /ar, diurus Next.js
    if (!menunggu) mundurKe((history.state && history.state[LAPIS]) || 0);
    selesaiMundur(); // tombol "maju" browser tidak membuka lapis lagi: riwayat dikembalikan
  }, sig);

  // Cukup pantau atribut `hidden`, jadi semua cara membuka/menutup layar ikut tercatat
  const pantau = new MutationObserver(samakanRiwayat);
  ["#onboard", "#petunjuk", "#error", "#detail", "#sheet-diagram", "#sheet-modul"].forEach((s) =>
    pantau.observe($(s), { attributes: true, attributeFilter: ["hidden"] })
  );
  // Halaman dimuat ulang saat berada di lapis dalam: tampilan mulai dari awal, riwayat ikut dimundurkan
  lapisRiwayat = (history.state && history.state[LAPIS]) || 0;
  samakanRiwayat();

  // Untuk uji di laptop (konsol browser): window.__ar.onFound(window.__ar.CFG.markers[0])
  window.__ar = { CFG, state, onFound, onLost, pilihLangkah, sorot, ketuk, bukaFokus, tutupFokus, bukaSheet };

  // Dipanggil saat halaman /ar ditinggalkan: matikan kamera, loop, timer, dan listener.
  return function hentikan() {
    mati = true;
    ac.abort();
    pantau.disconnect();
    cancelAnimationFrame(rafId);
    timers.forEach((id) => clearTimeout(id));
    clearInterval(state.playTimer);
    const sys = scene.systems && scene.systems["mindar-image-system"];
    if (sys) {
      if (state.started) { try { sys.stop(); } catch (e) { /* abaikan */ } }
      // Saat scene dilepas, A-Frame/MindAR memanggil pause() & stop() lagi, dan MindAR error
      // kalau kamera belum pernah dinyalakan. Kamera sudah dimatikan di atas, jadi cukup no-op.
      sys.pause = () => {};
      sys.stop = () => {};
      // Kamera yang masih dalam proses menyala: matikan juga begitu didapat
      const matikanTrek = () => sys.video && sys.video.srcObject && sys.video.srcObject.getTracks().forEach((t) => t.stop());
      matikanTrek();
      sys._startAR = matikanTrek;
      if (sys.controller) sys.controller.processVideo = () => {};
    }
    host.innerHTML = "";
    blobUrls.forEach((u) => URL.revokeObjectURL(u));
    document.documentElement.classList.remove("a-fullscreen");
    document.body.classList.remove("a-body");
    if (window.__ar && window.__ar.state === state) delete window.__ar;
  };
}
