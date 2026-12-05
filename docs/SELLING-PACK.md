# SELLING-PACK — PerpGuard: Paket yang MENJUAL, Bukan Sekadar Submit

**Untuk: PerpGuard — Solana "Perps and Prediction Markets" Hackathon (hackathons.solana.com)**
Disusun: Jumat, 4 Desember 2026 malam (WIB), riset segar. Deadline submit: **Rabu 9 Desember 2026, 04:00 WIB**. Target submit: 7 Des.
Dokumen induk: [WINNER-PLAYBOOK.md](sandbox://workspace/hackathon-solana-perps/WINNER-PLAYBOOK.md) (pola pemenang), [STRATEGY.md](sandbox://workspace/hackathon-solana-perps/STRATEGY.md), [PLAN-V2.md](sandbox://workspace/hackathon-solana-perps/PLAN-V2.md), bukti venue: [perpguard/TRADE-PROOF.md](sandbox://workspace/hackathon-solana-perps/perpguard/TRADE-PROOF.md). Draf submission baru: [SUBMISSION-DRAFT-V2.md](sandbox://workspace/hackathon-solana-perps/SUBMISSION-DRAFT-V2.md).

Dokumen ini MENYEMPURNAKAN playbook, bukan mengulanginya. Dua koreksi besar terhadap playbook dicatat di Bagian 5.

---

## 1. (a) POLA PEMENANG YANG BENAR-BENAR BERULANG — dengan sumber

Playbook Bagian 2–4 sudah memuat teardown lengkap (Stocklana, lima edisi Colosseum, riset Plinth atas 5.428 proyek, panduan resmi Colosseum). Di bawah ini hanya pola yang (i) muncul di ≥2 sumber independen, dan (ii) masih berdiri sesudah riset segar malam ini — ditambah tiga temuan baru yang belum ada di playbook.

### Pola inti (dari playbook, terverifikasi ulang malam ini)

1. **Yang bekerja mengalahkan yang dijanjikan.** Juara 1 Stocklana (edisi sebelumnya di platform yang sama) membuka deskripsinya dengan "14 markets live on Solana"; brief sponsor Meteora di edisi yang sama menulis terang-terangan *"Working code on mainnet beats slides."* Pemenang Colosseum saat submit selalu punya sesuatu yang berjalan di luar slide (Ore ditambang publik, TAPEDRIVE mengklaim angka terukur "1400x less", Xorr live di mainnet). Sumber: https://hackathons.solana.com/hackathons/stocklana · https://plinthdeck.vercel.app/decks/talk-5428-projects.html
2. **Agent yang menang adalah agent yang DIBATASI user, bukan agent yang bebas.** Xorr Finance (juara Stocklana, platform sama): agent trading di dalam aturan yang user tetapkan, izin on-chain yang bisa dicabut 1 tap, non-kustodial. Afterhours ($5.000): mandat holder + eksekusi otonom di dalam mandat. Sumber: https://hackathons.solana.com/hackathons/stocklana
3. **One-liner = user persis + pekerjaan persis, ±13–16 kata, tanpa kata sifat.** Riset Plinth: panjang one-liner dan kata hype TIDAK membedakan pemenang dari bukan pemenang (13 kata vs 13 kata; hype 4% vs 4%) — yang membedakan adalah isinya. Contoh juara 1 yang diangkat: Seer, Trepa. Sumber: https://plinthdeck.vercel.app/decks/talk-5428-projects.html
4. **Video rekaman, bukan deck; narasi jernih mengalahkan editing.** ±88% submission pemenang adalah video rekaman; kutipan panduan resmi Colosseum: *"A clear and well-structured narrative is more valuable than professional video editing."* Pitch memuat enam elemen: tim, produk, kenapa mulai, pasar, cara mendapat user pertama, demo. Sumber: https://tr.superteam.fun/colosseum/submission · https://blog.colosseum.com/how-to-win-a-colosseum-hackathon/
5. **Satu bukti validasi dari luar kepala tim.** Taksonomi Darlington Nnam: traction / behavioral / market / comparable proof — pemenang selalu punya minimal satu. Sumber: https://www.darlingtonnnam.com/writings/colosseum
6. **Build in public + akun X proyek yang TERTAUT** adalah satu-satunya pembeda statistik terukur di sampel Plinth (akun X tertaut: pemenang 96% vs bukan pemenang 80%). Sumber: https://plinthdeck.vercel.app/decks/talk-5428-projects.html
7. **"Kenapa Solana" = mekanisme + manfaat ekosistem**, bukan "cepat dan murah": bila produk berhasil, Solana mendapat apa (volume, retensi user, likuiditas). Sumber: https://www.darlingtonnnam.com/writings/colosseum · rubrik resmi edisi kita: https://hackathons.solana.com/hackathons/perps-and-prediction-markets

### Temuan segar malam ini (belum ada di playbook)

8. **Juri edisi ini adalah operator yang sedang MENCARI produk untuk didistribusikan.** Analisis Surf AI atas edisi ini: panel Phoenix, World, Solflare memposisikan diri sebagai mitra distribusi yang mendapat "first look" atas demo yang bekerja dengan biaya nyaris nol — hadiah uangnya kecil; hadiah sebenarnya adalah audiens operator. Implikasi jualan: submission harus menjawab, untuk tiap juri, "produk ini hidup di permukaan milikmu bagaimana" (Phoenix: volume + Flight builder fee; Solflare: lapisan aman di dalam wallet; World: manusia nyata + distribusi). Sumber (analisis, bukan fakta resmi): https://asksurf.ai/pulse/en/solana-hackathon-deal-flow-thin-liquidity
9. **Lapangannya tipis: submission jauh lebih sedikit daripada pendaftar.** CryptoNews melaporkan >1.115 pendaftar tetapi baru **18 submission** yang masuk tak lama sesudah peluncuran. Dengan enam hadiah main track, rasio efektif jauh lebih ramah daripada angka pendaftar — yang membedakan bukan kelangsungan hidup di kerumunan, melainkan apakah juri INGAT satu proyek di antara sedikit yang serius. Sumber: http://cryptonews.gg/article/tech/solanas-trading-hackathon-draws-1115-sign-ups-for-a-51000-pot
10. **Bahkan brief sponsor menghargai narasi secara eksplisit.** Kriteria bounty pm-AMM PREDICT di halaman resmi memuat komponen bernama "Narrative: why does this product matter, why now, and why will people care?" — di platform ini, cerita bukan hiasan; ia butir penilaian tertulis. Sumber: https://hackathons.solana.com/hackathons/perps-and-prediction-markets
11. **Angka hook yang bisa dikutip untuk masalah likuidasi ritel sekarang ada dan kuat.** Paper akademik (Jia, Zeng, Moallemi, Wang, "Who Loses and Why? Market Microstructure of Perpetual Futures", Maret 2026) atas data on-chain Hyperliquid yang lengkap: trader front-end (ritel) kehilangan **$1,11 miliar dalam 15 bulan**, dan **$226 juta** dari kerugian itu adalah *net forced exits* — likuidasi paksa. Ini angka perps-spesifik, dari data on-chain, dari sumber akademik — jauh lebih kuat daripada statistik blog "70–97% trader rugi". Sumber: https://papers.ssrn.com/sol3/papers.cfm?abstract_id=7270041 **[LIVE CHECK sebelum dipakai di video/submission: baca ulang abstraknya kata per kata; pastikan angka $226M memang dilabeli forced exits/liquidations di sana.]**

---

## 2. (b) SUDUT JUALAN PERPGUARD — cerita yang diingat juri

> **PerpGuard is the bodyguard, not the gambler.** Every other agent in this hackathon promises to make retail traders money. PerpGuard promises to keep them alive — and that is the promise the market is actually missing. An academic study of a full on-chain perps record found retail traders lost $1.11 billion in fifteen months, $226 million of it to forced liquidations: people who were not necessarily wrong, just not watching. PerpGuard is a non-custodial agent that trades only inside risk fences the trader sets — max leverage, max risk per trade, minimum liquidation distance, daily loss cap — refuses any order that breaks them, and de-risks the position before liquidation, with every action a transaction anyone can verify. And when this team hit a wall during the hackathon — the venue's own deposit handler was broken — they didn't fake the demo or quietly switch venues: they proved it, slot by slot and signature by signature, in a forensic report anyone can re-run. A guard you can audit, built by a team that verifies everything: that is who you trust with the job of keeping retail alive.

Tiga kait per juri (dari pola #8):
- **Phoenix:** setiap trader ritel yang selamat adalah volume yang bertahan di order book on-chain; jalur pendapatannya Flight builder fee — agent ini menambah flow, bukan mengambilnya.
- **Solflare:** Solflare meluncurkan perps di dalam wallet-nya pada Agustus 2026 dengan 65+ market — gelombang ritel itu nyata dan sedang masuk ke perps dari dalam wallet; mereka belum punya lapisan yang menjaga gelombang itu tetap hidup. **[DIPERIKSA 5 Des 2026: kalimat sebelumnya — volume $15 juta dalam enam hari — TIDAK bisa dikonfirmasi di halaman sumber Solana Compass (diperbarui 23 Nov 2026; angkanya tidak muncul di sana), jadi diganti fakta peluncuran yang terverifikasi dari sumber yang sama, persis seperti di SUBMISSION-DRAFT-V2 Evidence §5. Angka $15M/6 hari DILARANG dipakai di video maupun submission kecuali pengumuman resmi @solflare sendiri mengonfirmasinya.]** Sumber: https://solanacompass.com/trading/perps/perps-in-wallets
- **World:** user kami manusia spesifik (trader ritel yang trading dari HP sepulang kerja), dan cerita distribusinya konkret: dari beta tester komunitas ke permukaan wallet yang orang sudah pakai.

---

## 3. (c) DEMO VIDEO — shot list per adegan

Target total: **2:45–3:00** (di bawah 3 menit — panduan resmi). Satu video gabungan pitch+demo (platform kita tidak memisahkan keduanya). Anatomi mengikuti WINNER-PLAYBOOK 4.2. Segmen demo inti punya **dua varian** — A bila venue pulih sebelum hari rekam, B bila belum — supaya video bisa direkam pada 6 Des dalam keadaan apa pun. Jangan menunggu venue untuk merekam sisanya.

| # | Waktu | Di layar | Yang diucapkan / teks di layar | Bukti/angka yang muncul |
|---|---|---|---|---|
| 1 | 0:00–0:18 | Layar hitam → satu kalimat besar, lalu grafik harga SOL dengan wick tajam menembus garis "liquidation" | Hook: "Retail perps traders lost $226 million to forced liquidations alone in fifteen months on one venue's on-chain record. Not because they were wrong — because they weren't watching." | Angka $226M + sitasi kecil di layar: "Jia et al., 2026, SSRN" **[LIVE CHECK #11]** |
| 2 | 0:18–0:42 | Foto/nama builder + tangkapan layar hasil engine | Tim & kenapa kami: solo builder; engine sinyal yang sama mencetak hasil dev terukur di dua balapan trading make.fun sebelum hackathon ini (+$148.78 BTC 4h, +$87.29 stocks — diucapkan dengan penanda "before this hackathon, disclosed in our submission"); alasan membangun: ritel kalah saat tidak menonton | Dua angka engine, dilabeli "development race results, pre-existing engine" |
| 3 | 0:42–0:57 | Dashboard PerpGuard, kosong, bersih | One-liner persis seperti submission: "A perps agent for Solana retail traders — trades only inside your risk limits, de-risks before liquidation." + siapa usernya (trader HP, sepulang kerja) | One-liner sebagai teks di layar |
| 4a | 0:57–2:10 | **VARIAN A (venue pulih):** alur penuh tanpa potongan — hubungkan wallet → geser 3 pagar (3x, 2%, 15%) → agent buka posisi Drift devnet → dashboard live → satu order melanggar pagar DITOLAK → jarak likuidasi menipis → guard me-reduce → klik aksi → Solana Explorer terbuka | Narasi mengikuti aksi; momen "aha" = penolakan pagar + de-risk otomatis | Tautan explorer per aksi; angka posisi & jarak likuidasi real-time |
| 4b | 0:57–2:10 | **VARIAN B (venue masih rusak):** alur yang sama sampai langkah deposit — akun agent yang SUDAH terinisialisasi on-chain ditunjukkan di explorer (tx init), 1.000 USDC faucet di ATA ditunjukkan, lalu deposit dikirim dan GAGAL on-chain dengan error 6087 — ditunjukkan apa adanya, lalu potong ke: pagar menolak order yang melanggar (penolakan terjadi sebelum order, tetap bisa didemokan penuh), guard loop membaca state akun live dari chain, dan halaman laporan forensik | "This is the venue's deposit handler failing — for every user, not just us. We proved it eight ways; the report is in our repo, and the moment the venue heals, one command runs the full trade. Everything the guard controls, it controls today — watch it refuse." | Tx init `2N3Wvc…`, tx faucet `5YWDuv…`, tx deposit gagal `3CHdnmA…` (semua devnet explorer); log penolakan pagar |
| 5 | 2:10–2:38 | Segmen bukti: tiga kartu bergantian | Satu klaim satu bukti: (1) "Every guard action is a transaction" — klik-salah-satu di explorer; (2) hasil A/B guard vs tanpa guard **[hanya bila A/B benar-benar sudah berjalan — angka dari slot SUBMISSION-DRAFT-V2; bila belum, ganti dengan: jumlah cek forensik yang membuktikan regresi venue: 8 lapis verifikasi, 9 komposisi transaksi, 2 slot pihak ketiga]**; (3) beta tester: jumlah tester eksternal + satu kutipan verbatim **[hanya bila sesi beta sudah terjadi]** | Angka persis dari submission — tidak ada angka di video yang tidak ada di submission |
| 6 | 2:38–3:00 | One-liner lagi, lalu kalimat visi | Tutup: kalimat manfaat ekosistem (Bagian 8.3 PLAN-V2) + roadmap satu kalimat (eksekusi Phoenix via Rise + Flight; distribusi wallet) + dari mana user pertama datang. Bukan "thank you" | — |

Aturan produksi (dari playbook): rekam dari sesi yang benar-benar berhasil; jangan memotong kegagalan kecil secara menipu (di Varian B kegagalannya adalah kontennya); narasi jernih > editing; semua tautan yang disebut harus bisa dibuka juri.

---

## 4. (d) TUMPUKAN BUKTI YANG JUJUR — dan cara menyajikan blocker sebagai ketelitian

### 4.1 Yang bisa ditunjukkan SEKARANG (terverifikasi di TRADE-PROOF.md, 4 Des)

1. **Langkah on-chain yang BENAR-BENAR mendarat di Drift devnet** — bukan klaim, tanda tangan transaksi:
   - Inisialisasi akun agent ("PerpGuardAgent", subaccount 0): tx `2N3Wvc163MrfVTZtdVpaseod3ti2QRGAKwkfz7yZMkV586ULs3JrHDkwL78GNAzYqBU2sh5LZzc94W87JbojKXRk`
   - Faucet resmi venue: 1.000 USDC ter-mint ke ATA agent, saldo terverifikasi: tx `5YWDuvRsjqRy8dUZWVMaEfK36gK1r9gZk2T7smazeTjAuUkQdSzjeAwjWQ6T1r9gZk2T7smazeTjAuUkQdSzjeAwjWQ6Tjx9zgmoBPxr1oWkHjb56Je42SRcf`
   - Wrap 0,2 SOL → wSOL untuk probe market kedua: tx `3zDxXv8HkR2Du2Ypac4uW5yx9SDY8UXwjgZwrb6qX3KMiW1KdmY55CM8h9nZxsksmqFMdawPL1iK2xjzLVw8nRNf`
2. **Transaksi deposit yang gagal juga mendarat dan bisa dibuka siapa pun**: tx `3CHdnmAY5NYatS48q6mgXmno3XfU1uvBAefqmzmZCruTkCF6rAMD5k34DnjjmvdbxvrJCjb3FJfdpEyc4jc8Y5i7` — error 6087 `SpotMarketNotFound` di log programnya. Kegagalan ini adalah bukti, bukan aib: ia terdokumentasi di chain.
3. **Laporan forensik regresi venue** (TRADE-PROOF.md): diagnosis 8 lapis — IDL on-chain cocok dengan SDK; akun spot market sehat & terdekode benar; format wire terverifikasi ujung-ke-ujung; **matriks 9 komposisi transaksi semuanya gagal identik** (termasuk remaining accounts kosong — mengesampingkan kesalahan klien); kegagalan bukan artefak simulasi (kirim asli `skipPreflight`, gagal on-chain); bukan spesifik market (spot 0 dan spot 1 sama); **korroborasi pihak ketiga independen** — deposit pengguna lain di riwayat vault gagal dengan log identik di slot 465.516.700 & 465.517.231, sesudah deposit sukses di slot 457.222.985; forensik source code menunjukkan build yang ter-deploy adalah snapshot master tak bertag di antara v2.153–v2.154. Kesimpulan: regresi sisi program sesudah upgrade di antara slot ≈457M–≈465M.
4. **Konteks publik yang menguatkan (sumber luar, malam ini):** venue ini sedang dibangun ulang — Drift dieksploitasi April 2026 (±$295 juta), diluncurkan ulang sebagai Velocity, dan pada **25 November 2026 Velocity menghentikan semua transaksi karena bug** (Cointelegraph); laporan 26 November menyebut akun baru dan deposit masih ditangguhkan. Sumber: https://cointelegraph.com/news/solana-dex-velocity-halts-transactions-over-bug-coming-2-months-after-relaunch · https://coinmarketcap.com/cmc-ai/drift/what-is/ **[LIVE CHECK: kutip hanya yang bisa dibuka dari dua tautan ini; jangan mencampur operasi mainnet Velocity dengan program devnet yang kami uji — keduanya disajikan sebagai konteks, bukan sebagai bukti yang sama.]**
5. **Kesiapan satu perintah:** `src/trade-proof-v2.ts` — aliran split (init → faucet → deposit → order) sudah jadi; satu cek simulasi deposit per hari; begitu simulasi lolos, bukti trade penuh berjalan tanpa perubahan kode. Ini disiplin, ditunjukkan sebagai disiplin.
6. **Rekam jejak engine (pra-hackathon, diungkapkan):** +$148.78 (BTC 4h) dan +$87.29 (stocks) — hasil balapan pengembangan make.fun dari engine yang sama; dilabeli persis seperti itu, tidak pernah sebagai hasil PerpGuard atau profit mainnet.
7. **Penolakan pagar** — fungsi inti #1 bekerja sebelum order apa pun: order yang melanggar pagar user ditolak dan tercatat. **[LIVE CHECK: pastikan demo penolakan yang dipakai di video berasal dari sesi nyata yang terekam, dengan log-nya.]**

### 4.2 Yang TIDAK boleh diklaim (belum terbukti per 4 Des malam)

- Posisi perp yang terbuka/tertutup di Drift devnet (terhalang deposit — di atas).
- Hasil A/B guard vs tanpa guard (belum berjalan; bergantung venue pulih ATAU harness simulasi berlabel jelas — jangan menyajikan simulasi sebagai hasil devnet).
- Beta tester & kutipannya (sesi belum terjadi per dokumen ini; slot di draf V2 bersifat kondisional).
- User, volume, atau profit mainnet apa pun. (Dan jalur mainnet micro SUDAH DIBATALKAN user — lihat Bagian 5.)

### 4.3 Cara menyajikan blocker supaya terbaca sebagai ketelitian

Prinsip: **jangan meminta maaf atas venue; laporkan venue.** Urutan penyajian (di video Varian B dan di submission, bagian "Venue status"):

1. **Nyatakan fakta dalam satu kalimat netral:** "During the hackathon window, Drift's devnet deposit handler rejects every deposit — ours, and every other user's we could find on-chain."
2. **Tunjukkan buktinya, bukan keluhannya:** tiga tanda tangan transaksi + dua slot pihak ketiga. Juri teknis (Phoenix menjalankan venue sendiri) akan mengenali kualitas diagnosis ini seketika — tim venue tahu persis betapa sulitnya membuktikan regresi program vs kesalahan klien.
3. **Tunjukkan hipotesis yang gugur:** "Our first suspicion was our own client. We disproved it" — matriks 9 komposisi + remaining accounts kosong. Kalimat ini yang mengubah blocker menjadi kredibilitas: tim yang pertama-tama mencurigai kodenya sendiri.
4. **Tunjukkan konteks publiknya:** venue sedang dibangun ulang; penghentian transaksi 25 Nov dilaporkan pers. Kami tidak menemukan hal yang memalukan — kami menemukan hal yang sudah menjadi berita, dari sisi devnet, dengan presisi slot.
5. **Tutup dengan kesiapan:** satu perintah, satu cek harian, tanpa retry membabi buta ke handler yang rusak. "We don't loop retries against a broken handler. We check once a day, and the moment it passes, the full trade proof runs."
6. **Jangan pernah:** menyalahkan venue dengan nada kesal, menyebut nama orang, atau mengklaim deposit "pasti" berhasil bila venue pulih (yang benar: script-nya siap dan langkah-langkah sebelum deposit sudah terbukti mendarat).

Posisi strategisnya: di lapangan yang penuh demo agent yang tidak bisa diverifikasi, tim yang menyerahkan laporan forensik yang bisa di-rerun juri adalah tim yang paling bisa dipercaya — dan kepercayaan adalah produk yang dijual PerpGuard.

---

## 5. KOREKSI TERHADAP WINNER-PLAYBOOK (riset segar + fakta lapangan terbaru)

1. **Playbook 5.2-A merekomendasikan "Mainnet Micro Live Proof" 6 Des sebagai target eksplisit. ITU SUDAH DIBATALKAN USER** (addendum PLAN-V2, 3 Des 13:24 WIB: "Duh gada modal" — jalur resmi DEVNET MURNI, Rp0). SELLING-PACK ini tidak menghidupkannya lagi: tidak ada segmen mainnet di shot list, tidak ada slot mainnet di draf V2. Bukti dikompensasi dari tumpukan 4.1.
2. **Playbook & PLAN-V2 mengasumsikan A/B devnet dan sesi beta berjalan 5–6 Des di atas posisi Drift devnet.** Sesudah TRADE-PROOF.md (4 Des), asumsi itu bersyarat: posisi tidak bisa dibuka selama deposit venue rusak. Shot list di atas karena itu punya Varian B, dan draf V2 menulis A/B + beta sebagai bagian kondisional yang hanya masuk bila benar-benar terjadi. Bila venue pulih pada cek harian sebelum 7 Des, Varian A berlaku dan semua slot terisi normal.
3. **Playbook Bagian 0 benar bahwa rubrik yang mengikat adalah satu pertanyaan resmi** — riset segar mengonfirmasi kata per kata di halaman resmi, dan menambahkan bahwa halaman yang sama kini menampilkan bagian "How to win" yang dimulai dari launch video. Tidak ada perubahan rubrik.

---

## 6. SUMBER BARU MALAM INI

- Halaman resmi edisi ini (rubrik, hadiah, kriteria narasi sponsor): https://hackathons.solana.com/hackathons/perps-and-prediction-markets
- Analisis panel juri sebagai mitra distribusi (Surf AI): https://asksurf.ai/pulse/en/solana-hackathon-deal-flow-thin-liquidity
- Lapangan: 1.115 pendaftar, 18 submission awal (CryptoNews): http://cryptonews.gg/article/tech/solanas-trading-hackathon-draws-1115-sign-ups-for-a-51000-pot
- Liputan edisi ini (Solana Compass): https://solanacompass.com/news/solana-perps-and-prediction-markets-hackathon-offers-51k-as-superteam-and-coingecko-open-the-long-tail-hackathon
- Paper likuidasi ritel (SSRN): https://papers.ssrn.com/sol3/papers.cfm?abstract_id=7270041
- Velocity menghentikan transaksi karena bug, 25 Nov 2026 (Cointelegraph): https://cointelegraph.com/news/solana-dex-velocity-halts-transactions-over-bug-coming-2-months-after-relaunch
- Ringkasan status Drift→Velocity & penangguhan deposit (CoinMarketCap): https://coinmarketcap.com/cmc-ai/drift/what-is/
- Solflare Perps di dalam wallet (Solana Compass): https://solanacompass.com/trading/perps/perps-in-wallets
- Halaman produk Solflare Perps (80+ market, powered by Phoenix): https://www.solflare.com/perps/
