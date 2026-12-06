# Nusantara Bintang — Penjelajah Antariksa

[![Bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/hidrasi/space-exploration-3d/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/hidrasi/space-exploration-3d/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Game penjelajahan antariksa 3D di browser: tiga sistem bintang (Arunika, Candra,
Senja) terhubung gerbang warp, dua belas planet untuk dipindai, sabuk asteroid
untuk ditambang, stasiun untuk berdagang dan meningkatkan kapal, bajak laut
untuk dilawan, dan 8 misi sampai Relik Para Pendahulu. HUD Bahasa Indonesia,
log penemuan, radar, dan ekonomi antarstasiun dengan harga yang berbeda di
tiap sistem — rute dagang adalah keputusan, bukan hiasan.

## Cara main

Buka `game/index.html` lewat server statis apa pun, atau `node serve.ts` lalu
http://localhost:8080.

- **W A S D** dorong, **mouse** kemudi, **Shift** turbo, **Spasi** rem
- **F** pindai planet/situs, **E** tahan untuk menambang asteroid
- **G** berlabuh di stasiun (pasar, layanan, peningkatan kapal)
- **Klik / J** laser, **L** log penemuan, **H** sinyal darurat, **P** jeda

## Struktur

- `game/src/config.js` — data dunia: sistem, planet, barang, peningkatan, misi
- `game/src/world.js` — membangun adegan sistem bintang (matahari, planet, sabuk, stasiun, gerbang)
- `game/src/game.js` — terbang, pindai/tambang/berlabuh/warp, tempur bajak laut
- `game/src/economy.js` + `missions.js` — logika murni (harga, dagang, misi, log penemuan)
- `game/src/textures.js` — kulit planet prosedural, nebula, glow
- `game/src/hud.js`, `audio.js`, `bot.js` — HUD/radar, suara synth, autopilot
- Three.js r160 divendor sebagai `game/vendor/three.module.min.js`

Entry untuk bounty make.fun
[best-space-exploration-game-20261204-1200](https://make.fun/bounty/best-space-exploration-game-20261204-1200).
Lisensi MIT.
