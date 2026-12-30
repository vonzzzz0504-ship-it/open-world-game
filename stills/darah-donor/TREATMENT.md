# Treatment: Kantong Darah

Gaya: 3D realistis, seluruhnya di Blender: model, cahaya, kamera, dan render (Cycles). Tanpa three.js dan tanpa Lemo-Opuscar. Bingkai 1080×1920. Tahap ini hanya still kunci.

**Logline.** Segelas darah menggumpal di meja, dan tiap akal untuk menyimpannya memunculkan masalah baru, sampai sekantong darah siap menolong beberapa orang.

**Dua dunia yang bergantian**
- **Ruang klinik:** benda asli dengan bahan asli, yaitu gelas, kantong plastik, kulkas, sentrifugasi. Dinding krem dan hijau, cahaya siang dari kiri.
- **Di dalam darah:** sel darah merah, sitrat, gula, dan trombosit dari dekat.

**Benang visual:** merah hanya untuk darah. Kuning untuk plasma, krem untuk trombosit, biru untuk kalsium.

**Teks di gambar** hanya yang memang ada di bendanya: label kantong, layar suhu, tulisan di ubin uji. Judul dan subtitle ditambahkan saat penyuntingan, jadi sepertiga bawah sengaja dibiarkan lapang di sebagian besar adegan.

| # | Kalimat | Gambar |
|---|---|---|
| 01 | darahnya udah menggumpal | gelas rebah, darahnya tetap diam di dalam; jam dinding di belakang |
| 02 | sitratnya ngiket kalsium | molekul sitrat mencengkeram ion kalsium di antara sel darah merah |
| 03 | kantongnya kamu goyang | kantong di atas alat goyang, selang dari kursi donor, layar volume |
| 04 | kamu tambahin gula | kubus gula melayang di antara sel darah merah |
| 05 | kulkas khusus | kulkas bank darah penuh kantong, 4°C |
| 06 | dia nggak tahan dingin | trombosit membulat dan berlengan di antara es; yang sehat masih cakram halus |
| 07 | kamu puter kencang | sentrifugasi terbuka, kantong di depannya sudah berlapis |
| 08 | suhu ruang, digoyang terus | rak goyang berisi trombosit, 22°C |
| 09 | uji silang serasi | dua tetes di ubin, satu rata, satu menggumpal |
| 10 | nolong lebih dari satu orang | satu kantong terbagi jadi tiga, ranjang pasien di belakang |

**Penyederhanaan:** bentuk molekul sitrat dan ukuran sel, molekul, dan kubus gula tidak satu skala. Uji silang aslinya dilakukan di tabung atau kartu gel, bukan di ubin.

**Riwayat gaya.** v1: datar bergaris tepi. v2: 3D mainan di three.js. Keduanya ditolak Capt dan dibuang; tersimpan di riwayat git (`bb4ab4c`). v3: dibuat ulang dari nol di Blender.

**Render ulang** (simpan dengan nomor versi baru):
`pip install bpy pillow`, lalu `python adegan.py hasil --tag v4 1 2 3`.
Pratinjau cepat: `--samples 24 --scale 0.4`.
