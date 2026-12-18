/**
 * Yıla ya da döneme göre değişen oranlar ve tutarlar.
 *
 * Her değerin kaynağı yanında yazılı. Yeni yıl verisi açıklandığında buraya
 * eklenir; veri olmayan bir yıl istenirse fonksiyonlar tahmin yürütmez, hata verir.
 * Son kontrol: 2026-12-21. 2027 asgari ücreti ve vergi dilimleri bu tarihte
 * henüz Resmî Gazete'de yayımlanmamıştı.
 */

export const VERI_TARIHI = '2026-12-21';

export interface GelirVergisiTarifesi {
  /** Dilim üst sınırları (son dilim sınırsız). Ücret gelirleri için 3. sınır farklıdır. */
  sinirlar: readonly [number, number, number, number];
  ucretUcuncuSinir: number;
  oranlar: readonly [number, number, number, number, number];
  kaynak: string;
}

/** GVK m.103 tarifesi. */
export const GELIR_VERGISI: Readonly<Record<number, GelirVergisiTarifesi>> = {
  2025: {
    sinirlar: [158_000, 330_000, 800_000, 4_300_000],
    ucretUcuncuSinir: 1_200_000,
    oranlar: [0.15, 0.2, 0.27, 0.35, 0.4],
    kaynak: 'GVK m.103, 2025 yılı tarifesi',
  },
  2026: {
    sinirlar: [190_000, 400_000, 1_000_000, 5_300_000],
    ucretUcuncuSinir: 1_500_000,
    oranlar: [0.15, 0.2, 0.27, 0.35, 0.4],
    kaynak: 'GVK m.103, 2026 yılı tarifesi',
  },
};

export interface BordroParametreleri {
  /** Aylık brüt asgari ücret. */
  asgariBrut: number;
  /** Aylık net asgari ücret (resmi). */
  asgariNet: number;
  /** SGK prime esas kazanç alt ve üst sınırı (aylık). */
  sgkTaban: number;
  sgkTavan: number;
  /** İşçi payları. */
  sgkIsci: number;
  issizlikIsci: number;
  /** İşveren payları (teşviksiz). */
  sgkIsveren: number;
  issizlikIsveren: number;
  /** Ücret damga vergisi oranı. */
  damgaUcret: number;
  kaynak: string;
}

export const BORDRO: Readonly<Record<number, BordroParametreleri>> = {
  2025: {
    asgariBrut: 26_005.5,
    asgariNet: 22_104.67,
    sgkTaban: 26_005.5,
    sgkTavan: 195_041.25,
    sgkIsci: 0.14,
    issizlikIsci: 0.01,
    // KVSK %2 + MYÖ %11 + GSS %7,5
    sgkIsveren: 0.205,
    issizlikIsveren: 0.02,
    damgaUcret: 0.00759,
    kaynak: 'Asgari Ücret Tespit Komisyonu 2025 kararı; 5510 s.K. m.81-82',
  },
  2026: {
    asgariBrut: 33_030,
    asgariNet: 28_075.5,
    sgkTaban: 33_030,
    // Asgari ücretin 9 katı (7566 s.K. ile 7,5 kattan yükseltildi)
    sgkTavan: 297_270,
    sgkIsci: 0.14,
    issizlikIsci: 0.01,
    // KVSK %2,25 + MYÖ %12 + GSS %7,5 (7566 s.K.)
    sgkIsveren: 0.2175,
    issizlikIsveren: 0.02,
    damgaUcret: 0.00759,
    kaynak: 'Asgari Ücret Tespit Komisyonu kararı (RG 26.12.2025); 5510 s.K. m.81-82; 7566 s.K.',
  },
};

export interface Donem<T> {
  /** Bu değerin geçerli olduğu ilk gün (YYYY-AA-GG). Sonraki kayda kadar geçerli. */
  baslangic: string;
  deger: T;
  kaynak: string;
}

/** Kıdem tazminatı tavanı (yıllık brüt, bir yıl için). Fesih tarihine göre uygulanır. */
export const KIDEM_TAVANI: readonly Donem<number>[] = [
  { baslangic: '2025-01-01', deger: 46_655.43, kaynak: 'Memur maaş katsayıları, 2025 Ocak-Haziran' },
  { baslangic: '2025-07-01', deger: 53_919.68, kaynak: 'Memur maaş katsayıları, 2025 Temmuz-Aralık' },
  { baslangic: '2026-01-01', deger: 64_948.77, kaynak: 'Memur maaş katsayıları, 2026 Ocak-Haziran' },
  { baslangic: '2026-07-01', deger: 73_729.87, kaynak: 'Memur maaş katsayıları, 2026 Temmuz-Aralık' },
];
export const KIDEM_TAVANI_SON = '2026-12-31';

/** 3095 s.K. m.1 kanuni (yasal) faiz, yıllık. */
export const YASAL_FAIZ: readonly Donem<number>[] = [
  { baslangic: '2006-01-01', deger: 0.09, kaynak: '3095 s.K. m.1' },
  { baslangic: '2024-06-01', deger: 0.24, kaynak: '3095 s.K. m.1 (7511 s.K. ile değişik)' },
  { baslangic: '2026-07-31', deger: 0.31, kaynak: '3095 s.K. m.1; TCMB reeskont oranının %80\'i' },
];

/** 3095 s.K. m.2/2 ticari temerrüt (avans) faizi, yıllık. */
export const AVANS_FAIZI: readonly Donem<number>[] = [
  { baslangic: '2026-01-01', deger: 0.3975, kaynak: 'TCMB kısa vadeli avans faiz oranı (31.12.2025)' },
];

/** 6183 s.K. m.51 gecikme zammı, aylık. */
export const GECIKME_ZAMMI: readonly Donem<number>[] = [
  { baslangic: '2024-11-14', deger: 0.045, kaynak: '6183 s.K. m.51, Cumhurbaşkanı Kararı (Kasım 2024)' },
  { baslangic: '2025-11-13', deger: 0.037, kaynak: '6183 s.K. m.51, Cumhurbaşkanı Kararı (Kasım 2025)' },
  { baslangic: '2026-11-27', deger: 0.032, kaynak: '12028 s. Cumhurbaşkanı Kararı (RG 27.11.2026, 33443)' },
];

/** Damga Vergisi Kanunu (1) sayılı tablo, nispi oranlar. Değişmedi; azami tutar yıllık güncellenir. */
export const DAMGA_ORANLARI = {
  sozlesme: { oran: 0.00948, ad: 'Belli parayı içeren sözleşme, taahhütname, temlikname' },
  kira: { oran: 0.00189, ad: 'Kira sözleşmesi (kira bedeli üzerinden)' },
  ihale: { oran: 0.00569, ad: 'İhale kararı (kamu)' },
  ucret: { oran: 0.00759, ad: 'Maaş, ücret ödemeleri' },
  makbuz: { oran: 0.00948, ad: 'Belli parayı içeren makbuz/borç senedi' },
} as const;
export type DamgaTuru = keyof typeof DAMGA_ORANLARI;

/** Bir kâğıt için alınabilecek azami damga vergisi (ücret hariç). */
export const DAMGA_AZAMI: Readonly<Record<number, { tutar: number; kaynak: string }>> = {
  2026: { tutar: 29_115_961.1, kaynak: 'Damga Vergisi Kanunu Genel Tebliği (Seri No: 71), RG 31.12.2025' },
};

/** KDV tevkifatı uygulanacak asgari fatura tutarı (KDV dahil). */
export const TEVKIFAT_SINIRI: Readonly<Record<number, number>> = {
  2025: 9_900,
  2026: 12_000,
};

/** Bir döneme ait değeri bulur; ilk kayıttan önceyse hata. */
export function donemDegeri<T>(liste: readonly Donem<T>[], tarih: string, ad: string): Donem<T> {
  let bulunan: Donem<T> | undefined;
  for (const d of liste) if (d.baslangic <= tarih) bulunan = d;
  if (!bulunan) throw new RangeError(`${ad} için ${tarih} tarihinde veri yok (ilk veri: ${liste[0]?.baslangic})`);
  return bulunan;
}

export function yilVerisi<T>(tablo: Readonly<Record<number, T>>, yil: number, ad: string): T {
  const v = tablo[yil];
  if (!v) {
    const yillar = Object.keys(tablo).join(', ');
    throw new RangeError(`${ad} için ${yil} yılı verisi yok. Mevcut yıllar: ${yillar}`);
  }
  return v;
}
