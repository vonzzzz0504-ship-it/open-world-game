// "ringan" = server tanpa GPU. "penuh" = Mac/GPU.
export const MODE = "penuh";
export const Q = {
  ringan: { skala: 0.5, hutan: 3200, daunJauh: 170, daunDekat: 2200, rumput: 7000, airY: 260, bayangan: 2048, ao: 12, antialias: true },
  penuh: { skala: 1, hutan: 6500, daunJauh: 300, daunDekat: 4200, rumput: 26000, airY: 620, bayangan: 4096, ao: 16, antialias: true },
}[MODE];
