# Treatment: Kantong Darah

Gaya: diorama mainan 3D. Benda utama dipahat di Blender (`model.py` → `model.glb`), cahaya, kamera, dan gambar oleh three.js (`studio3d.js`). Bingkai 1080×1920. Tahap ini hanya still kunci.

**Logline.** Orang-orang mini mengurus segelas darah raksasa, dan tiap akalnya memunculkan masalah baru, sampai sekantong darah siap menolong beberapa orang.

**Struktur yang dipertimbangkan**
1. Satu kota, sekali jalan: kantong naik truk dari pos ke pos. Rapi, tapi akibat gagalnya kecil di layar.
2. Dalam kantong terus: semua adegan mikroskopis. Kuat untuk sitrat, lemah untuk kulkas dan sentrifugasi.
3. **Dipilih: tiap masalah satu meja model.** Benda aslinya raksasa, pekerjanya mini. Satu meja, satu masalah, satu akal, jadi terbaca di layar ponsel.

**Yang dipelajari dari acuan:** tiap ketukan memperlihatkan akibat fisik, dan istilah muncul setelah fungsinya terlihat.
**Yang tidak diambil:** tokoh, rumah, warna, huruf, dan kalimat penutup halaman acuan.

**Benang visual:** "kamu" selalu orang mini berhelm kuning. Merah hanya untuk darah. Kuning pucat untuk plasma dan trombosit.

| # | Kalimat | Meja | Kamera |
|---|---|---|---|
| 01 | darahnya udah menggumpal | gelas raksasa, sendok berdiri tegak di darah yang jadi agar-agar | tiga perempat, agak tinggi |
| 02 | sitratnya ngiket kalsium | kantong dibelah, capit kuning memegang bola biru | potongan melintang |
| 03 | kantongnya kamu goyang | kantong di atas jungkat-jungkit, dua pekerja di ujungnya | tiga perempat rendah |
| 04 | kamu tambahin gula | sel darah merah di kolam, kubus gula diturunkan | tinggi, hampir dari atas |
| 05 | kulkas khusus | kulkas kaca penuh kantong, papan 4°C dan 35 hari | lurus, sedikit miring |
| 06 | dia nggak tahan dingin | trombosit mengerut berduri di antara salju | dekat, potongan melintang |
| 07 | kamu puter kencang | sentrifugasi sebagai komidi putar, kantong jadi berlapis | tinggi |
| 08 | suhu ruang, digoyang terus | rak goyang berisi kantong kuning, 22°C, 5 hari | tiga perempat |
| 09 | uji silang serasi | dua tetes di kartu, satu rata, satu menggumpal | hampir dari atas |
| 10 | nolong lebih dari satu orang | kursi donor, tiga jalur ke tiga ranjang | tinggi, seluruh meja |

**Riwayat gaya.** v1: Memphis Diorama, warna datar dan bergaris tepi. v2: Capt meminta animasi bergaya 3D dengan three.js, lalu menanyakan model dari Blender. Garis tepi dan bingkai kertas dibuang, diganti cahaya studio, bayangan lembut, kaca, dan plastik. File v1 tetap di `hasil/`.

**Pahat ulang model:** `pip install bpy`, lalu `python model.py`.

**Render ulang** (butuh pustaka Lemo-Opuscar di `~/lemo-opuscar`; angka = nomor still, simpan hasil dengan nomor versi baru):
`cd ~/lemo-opuscar && node core/render/still.mjs <folder ini> 1 2 3 --size 1080x1920 --q samples=72 --out <folder hasil>`
Pratinjau cepat: `samples=10`.
