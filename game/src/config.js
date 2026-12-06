// World data for Nusantara Bintang: three star systems linked by warp gates,
// eleven planets, six trade goods, six upgrade tracks and an 8-mission arc.
// Pure data + tiny helpers, no DOM and no Three.js, so node tests import it.

export const GOODS = [
  { id: 'mineral', name: 'Mineral Besi', base: 42, icon: '◆' },
  { id: 'es', name: 'Es Komet', base: 65, icon: '❄' },
  { id: 'kristal', name: 'Kristal Energi', base: 180, icon: '✦' },
  { id: 'rempah', name: 'Rempah Bintang', base: 120, icon: '✿' },
  { id: 'mesin', name: 'Komponen Mesin', base: 240, icon: '⚙' },
  { id: 'artefak', name: 'Artefak Kuno', base: 620, icon: '♛' },
];

// Planet kinds drive the procedural skin in textures.js.
export const SYSTEMS = [
  {
    id: 'arunika', name: 'Sistem Arunika', star: 'Arunika', starColor: 0xffd9a0,
    sunRadius: 90, nebula: ['#123a6e', '#3a1a5e', '#0a4a5e'], seed: 1103,
    station: { name: 'Stasiun Arunika', orbit: 620, angle: 0.7 },
    gate: { to: 'candra', orbit: 2350, angle: 2.4 },
    belt: { radius: 1650, count: 260, spread: 190 },
    pirates: 0,
    planets: [
      { id: 'laras', name: 'Laras', kind: 'hutan', radius: 62, orbit: 520, angle: 0.2, speed: 0.010, atmo: '#5ec8ff',
        lore: 'Hutan hujan seluas benua, sungai berkilau dari orbit. Koloni pertama Nusantara Bintang berdiri di tepi Danau Laras.' },
      { id: 'samudra', name: 'Samudra', kind: 'lautan', radius: 74, orbit: 880, angle: 2.9, speed: 0.0075, atmo: '#4da6ff',
        lore: 'Satu samudra global tanpa daratan. Paus langit berenang di awan-awan rendahnya, menyanyi di frekuensi radio.' },
      { id: 'bara', name: 'Bara', kind: 'vulkanik', radius: 48, orbit: 1180, angle: 4.6, speed: 0.006, atmo: '#ff9a5c',
        lore: 'Sungai lava mengukir wajah Bara setiap malam. Penambang menyebutnya dapur para dewa.' },
      { id: 'raksasa', name: 'Raksasa', kind: 'gas', radius: 150, orbit: 1980, angle: 5.6, speed: 0.0035, atmo: '#ffc98a', rings: true,
        lore: 'Raksasa gas bercincin es. Badai sebesar planet Laras telah berputar di sisinya selama tiga abad.' },
      { id: 'beku', name: 'Beku', kind: 'es', radius: 44, orbit: 2620, angle: 1.5, speed: 0.0026, atmo: '#bfe9ff',
        lore: 'Dunia es yang sunyi. Di bawah keraknya, radar menangkap lautan hangat dan sesuatu yang berdenyut.' },
    ],
    sites: [
      { id: 'reruntuhan-arunika', name: 'Reruntuhan Gerbang Lama', kind: 'reruntuhan', orbit: 1450, angle: 3.7,
        lore: 'Sisa gerbang warp pertama, dibangun sebelum peta bintang digambar. Siapa yang membangunnya?' },
    ],
  },
  {
    id: 'candra', name: 'Sistem Candra', star: 'Candra', starColor: 0xcfe4ff,
    sunRadius: 76, nebula: ['#0d2f4a', '#123a2e', '#2a1450'], seed: 2207,
    station: { name: 'Pelabuhan Candra', orbit: 700, angle: 3.4 },
    gate: { to: 'senja', orbit: 2400, angle: 5.1 },
    belt: { radius: 1500, count: 340, spread: 230 },
    pirates: 2,
    planets: [
      { id: 'rimba', name: 'Rimba', kind: 'hutan', radius: 68, orbit: 560, angle: 1.1, speed: 0.009, atmo: '#63ffb0',
        lore: 'Kanopi Rimba menyala hijau zamrud. Rempah bintang tumbuh liar di pucuk pohon tertingginya.' },
      { id: 'kawah', name: 'Kawah', kind: 'kawah', radius: 40, orbit: 940, angle: 5.0, speed: 0.0068, atmo: '#9ab6cc',
        lore: 'Permukaan Kawah adalah arsip tabrakan sejuta tahun. Kristal energi tumbuh di bibir kawah terdalam.' },
      { id: 'gurun', name: 'Gurun Pasir', kind: 'gurun', radius: 58, orbit: 1330, angle: 2.2, speed: 0.0052, atmo: '#ffd28a',
        lore: 'Lautan pasir sejauh mata memandang. Karavan robot menyeberanginya membawa es dari kutub.' },
      { id: 'mutiara', name: 'Mutiara', kind: 'gas', radius: 128, orbit: 2050, angle: 0.4, speed: 0.0032, atmo: '#a8c8ff', rings: true,
        lore: 'Raksasa pucat berbalut kabut mutiara. Cincinnya berdenting pelan saat kapal melintas.' },
    ],
    sites: [
      { id: 'kapal-hilang', name: 'Bangkai Kapal Hilang', kind: 'bangkai', orbit: 1720, angle: 4.1,
        lore: 'Kapal kargo yang hilang 40 tahun lalu, masih utuh. Kargonya menunggu penemu yang berani.' },
    ],
  },
  {
    id: 'senja', name: 'Sistem Senja', star: 'Senja', starColor: 0xff9a6a,
    sunRadius: 64, nebula: ['#4a1428', '#3a1a4e', '#571f10'], seed: 3313,
    station: { name: 'Pos Terdepan Senja', orbit: 640, angle: 1.9 },
    gate: { to: 'arunika', orbit: 2300, angle: 0.9 },
    belt: { radius: 1380, count: 300, spread: 260 },
    pirates: 4,
    planets: [
      { id: 'lazuardi', name: 'Lazuardi', kind: 'kristal', radius: 52, orbit: 600, angle: 3.0, speed: 0.0084, atmo: '#c89aff',
        lore: 'Menara kristal setinggi gunung memantulkan cahaya Senja jadi pelangi abadi di langitnya.' },
      { id: 'arang', name: 'Arang', kind: 'vulkanik', radius: 56, orbit: 1020, angle: 5.8, speed: 0.0062, atmo: '#ff7a4d',
        lore: 'Arang berdenyut merah seperti bara di tungku raksasa. Bajak laut bersembunyi di bayangannya.' },
      { id: 'senyap', name: 'Senyap', kind: 'es', radius: 66, orbit: 1560, angle: 1.7, speed: 0.0044, atmo: '#8ad8ff',
        lore: 'Tidak ada sinyal, tidak ada angin. Senyap menyimpan artefak tertua yang pernah ditemukan manusia.' },
    ],
    sites: [
      { id: 'relik', name: 'Relik Para Pendahulu', kind: 'relik', orbit: 1980, angle: 2.8,
        lore: 'Struktur raksasa yang berputar melawan arah orbit. Pindaianmu adalah yang pertama dalam sejarah.' },
    ],
  },
];

export const UPGRADES = [
  { id: 'mesin', name: 'Mesin Dorong', desc: 'Kecepatan & akselerasi +35%', costs: [350, 800, 1600] },
  { id: 'tangki', name: 'Tangki Bahan Bakar', desc: 'Kapasitas bahan bakar +60', costs: [300, 700, 1400] },
  { id: 'kargo', name: 'Ruang Kargo', desc: 'Kapasitas kargo +15', costs: [280, 650, 1300] },
  { id: 'pemindai', name: 'Pemindai Jarak Jauh', desc: 'Jangkauan pindai & tambang +60%', costs: [320, 750, 1500] },
  { id: 'laser', name: 'Laser Tempur', desc: 'Kerusakan laser +60%', costs: [380, 850, 1700] },
  { id: 'perisai', name: 'Perisai Plasma', desc: 'Kapasitas perisai +50', costs: [340, 780, 1550] },
];

// Mission arc: each step names the system/objective the tracker watches.
export const MISSIONS = [
  { id: 'm1', title: 'Pindaian Pertama', reward: 250, type: 'scan', target: 'laras',
    desc: 'Terbang ke planet Laras dan pindai dengan tombol F.' },
  { id: 'm2', title: 'Tambang Asteroid', reward: 400, type: 'mine', count: 6,
    desc: 'Tambang 6 unit mineral dari sabuk asteroid (tahan E di dekat asteroid).' },
  { id: 'm3', title: 'Jual Hasil Tambang', reward: 350, type: 'sell', count: 6,
    desc: 'Berlabuh di Stasiun Arunika (G) dan jual 6 unit barang di pasar.' },
  { id: 'm4', title: 'Seberangi Gerbang', reward: 600, type: 'warp', target: 'candra',
    desc: 'Masuk gerbang warp dan tiba di Sistem Candra.' },
  { id: 'm5', title: 'Bangkai Kapal Hilang', reward: 900, type: 'scan', target: 'kapal-hilang',
    desc: 'Temukan dan pindai Bangkai Kapal Hilang di Sistem Candra.' },
  { id: 'm6', title: 'Usir Bajak Laut', reward: 1100, type: 'kill', count: 3,
    desc: 'Hancurkan 3 kapal bajak laut dengan laser (klik / J).' },
  { id: 'm7', title: 'Ke Sistem Senja', reward: 1300, type: 'warp', target: 'senja',
    desc: 'Seberangi gerbang warp menuju Sistem Senja yang berbahaya.' },
  { id: 'm8', title: 'Relik Para Pendahulu', reward: 2500, type: 'scan', target: 'relik',
    desc: 'Pindai Relik Para Pendahulu dan ukir namamu di sejarah.' },
];

export const START = {
  credits: 500, fuel: 100, oxygen: 100, hull: 100, shield: 60, cargoCap: 20,
};

export function systemById(id) { return SYSTEMS.find((s) => s.id === id); }
export function planetCount() { return SYSTEMS.reduce((n, s) => n + s.planets.length, 0); }
export function siteCount() { return SYSTEMS.reduce((n, s) => n + s.sites.length, 0); }
