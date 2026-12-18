/**
 * Vergi: KDV, KDV tevkifatı, gelir vergisi tarifesi, stopaj, serbest meslek
 * makbuzu, damga vergisi ve vergi daireleri.
 *
 * Sonuçlar bilgi amaçlıdır; oranlar `veri/oranlar.ts` içinde kaynaklarıyla durur.
 */
import { aramaMetni, kurus } from './ortak';
import { IL_VERISI } from './veri/iller';
import {
  DAMGA_AZAMI,
  DAMGA_ORANLARI,
  GELIR_VERGISI,
  TEVKIFAT_SINIRI,
  VERI_TARIHI,
  yilVerisi,
  type DamgaTuru,
} from './veri/oranlar';
import { VERGI_DAIRELERI, VERGI_DAIRELERI_TARIHI } from './veri/vergi-daireleri';

export { DAMGA_ORANLARI, VERI_TARIHI, VERGI_DAIRELERI_TARIHI };
export type { DamgaTuru };

// ---------------------------------------------------------------- KDV

export const KDV_ORANLARI = [0, 1, 10, 20] as const;

export interface KdvSonucu {
  /** KDV hariç tutar. */
  matrah: number;
  oran: number;
  kdv: number;
  /** KDV dahil tutar. */
  toplam: number;
}

/**
 * KDV hesabı. `dahil: false` (varsayılan): tutar KDV hariçtir, KDV eklenir.
 * `dahil: true`: tutar KDV dahildir, içinden ayrılır.
 */
export function kdvHesapla(tutar: number, oran: number, dahil = false): KdvSonucu {
  if (!Number.isFinite(tutar)) throw new RangeError('Tutar sayı olmalı');
  if (!(oran >= 0 && oran <= 100)) throw new RangeError('Oran 0-100 arasında olmalı (yüzde)');
  const o = oran / 100;
  if (dahil) {
    const toplam = kurus(tutar);
    const matrah = kurus(toplam / (1 + o));
    return { matrah, oran, kdv: kurus(toplam - matrah), toplam };
  }
  const matrah = kurus(tutar);
  const kdv = kurus(matrah * o);
  return { matrah, oran, kdv, toplam: kurus(matrah + kdv) };
}

export interface TevkifatKodu {
  kod: string;
  ad: string;
  /** "9/10" */
  oran: string;
  pay: number;
  payda: number;
}

const T = (kod: string, ad: string, pay: number): TevkifatKodu => ({ kod, ad, oran: `${pay}/10`, pay, payda: 10 });

/** e-Fatura kısmi tevkifat kodları (KDV GUT I/C-2.1.3). Son kontrol: Kasım 2026. */
export const TEVKIFAT_KODLARI: readonly TevkifatKodu[] = [
  T('601', 'Yapım işleri ile mühendislik-mimarlık ve etüt-proje hizmetleri', 4),
  T('602', 'Etüt, plan-proje, danışmanlık, denetim ve benzeri hizmetler', 9),
  T('603', 'Makine, teçhizat, demirbaş ve taşıtlara ait tadil, bakım ve onarım hizmetleri', 7),
  T('604', 'Yemek servis hizmeti', 5),
  T('605', 'Organizasyon hizmeti', 5),
  T('606', 'İşgücü temin hizmetleri', 9),
  T('607', 'Özel güvenlik hizmeti', 9),
  T('608', 'Yapı denetim hizmetleri', 9),
  T('609', 'Fason tekstil ve konfeksiyon, çanta ve ayakkabı dikim işleri', 7),
  T('610', 'Turistik mağazalara verilen müşteri bulma/götürme hizmetleri', 9),
  T('611', 'Spor kulüplerinin yayın, reklam ve isim hakkı gelirleri', 9),
  T('612', 'Temizlik hizmeti', 9),
  T('613', 'Çevre ve bahçe bakım hizmetleri', 9),
  T('614', 'Servis taşımacılığı hizmeti', 5),
  T('615', 'Her türlü baskı ve basım hizmetleri', 7),
  T('616', 'Kamu idarelerine yapılan diğer hizmetler (5018 s.K. cetvelleri)', 5),
  T('617', 'Hurda metalden elde edilen külçe teslimleri', 7),
  T('618', 'Hurda dışı bakır, çinko, demir-çelik, alüminyum, kurşun külçe teslimleri', 7),
  T('619', 'Bakır, çinko, alüminyum ve kurşun ürünlerinin teslimi', 7),
  T('620', 'İstisnadan vazgeçenlerin hurda ve atık teslimi', 7),
  T('621', 'Metal, plastik, lastik, kauçuk, kâğıt, cam hurda ve atıklarından elde edilen hammadde teslimi', 9),
  T('622', 'Pamuk, tiftik, yün, yapağı ile ham post ve deri teslimleri', 9),
  T('623', 'Ağaç ve orman ürünleri teslimi', 5),
  T('624', 'Yük taşımacılığı hizmeti', 2),
  T('625', 'Ticari reklam hizmetleri', 3),
  T('626', 'Kamu idarelerine yapılan diğer teslimler (5018 s.K. cetvelleri)', 2),
  T('627', 'Demir-çelik ürünlerinin teslimi', 5),
];

/** Tevkifat kodunu ya da iş türünü ("temizlik", "işgücü") arar. */
export function tevkifatKoduBul(sorgu: string): TevkifatKodu[] {
  const s = sorgu.trim();
  const kodla = TEVKIFAT_KODLARI.find((t) => t.kod === s);
  if (kodla) return [kodla];
  const q = aramaMetni(s);
  return TEVKIFAT_KODLARI.filter((t) => aramaMetni(t.ad).includes(q));
}

export interface TevkifatSonucu extends KdvSonucu {
  tevkifat: string;
  /** Alıcının beyan edip ödeyeceği KDV. */
  tevkifEdilenKdv: number;
  /** Satıcının tahsil edeceği KDV. */
  saticiyaKdv: number;
  /** Alıcının satıcıya ödeyeceği tutar: matrah + satıcıya KDV. */
  odenecek: number;
  /** KDV dahil toplam, tevkifat sınırının altındaysa uyarı. */
  uyari?: string;
}

/**
 * KDV tevkifatı. `tevkifat` "9/10" biçiminde oran ya da e-Fatura kodu ("606").
 */
export function kdvTevkifat(matrah: number, kdvOrani: number, tevkifat: string, yil = 2026): TevkifatSonucu {
  let pay: number;
  let payda: number;
  const m = /^(\d+)\s*\/\s*(\d+)$/.exec(tevkifat.trim());
  if (m) {
    pay = Number(m[1]);
    payda = Number(m[2]);
  } else {
    const k = TEVKIFAT_KODLARI.find((t) => t.kod === tevkifat.trim());
    if (!k) throw new RangeError(`Tevkifat oranı ("9/10") ya da kodu ("606") bekleniyor: ${tevkifat}`);
    pay = k.pay;
    payda = k.payda;
  }
  if (!(payda > 0 && pay >= 0 && pay <= payda)) throw new RangeError('Geçersiz tevkifat oranı');
  const k = kdvHesapla(matrah, kdvOrani);
  const tevkif = kurus((k.kdv * pay) / payda);
  const sinir = TEVKIFAT_SINIRI[yil];
  const sonuc: TevkifatSonucu = {
    ...k,
    tevkifat: `${pay}/${payda}`,
    tevkifEdilenKdv: tevkif,
    saticiyaKdv: kurus(k.kdv - tevkif),
    odenecek: kurus(k.matrah + k.kdv - tevkif),
  };
  if (sinir && k.toplam < sinir) {
    sonuc.uyari = `KDV dahil tutar ${yil} tevkifat sınırının (${sinir} TL) altında; tevkifat uygulanmayabilir.`;
  }
  return sonuc;
}

// ---------------------------------------------------------------- Gelir vergisi

export interface DilimDetayi {
  alt: number;
  ust: number | null;
  oran: number;
  matrah: number;
  vergi: number;
}

export interface GelirVergisiSonucu {
  yil: number;
  tur: 'ucret' | 'ucretDisi';
  matrah: number;
  vergi: number;
  /** vergi / matrah */
  ortalamaOran: number;
  /** En yüksek dilimin oranı. */
  marjinalOran: number;
  dilimler: DilimDetayi[];
  kaynak: string;
}

/**
 * Yıllık gelir vergisi (GVK m.103 tarifesi). Ücret gelirlerinde 3. dilim sınırı farklıdır.
 */
export function gelirVergisi(matrah: number, yil: number, tur: 'ucret' | 'ucretDisi' = 'ucret'): GelirVergisiSonucu {
  const t = yilVerisi(GELIR_VERGISI, yil, 'Gelir vergisi tarifesi');
  const s = [...t.sinirlar];
  if (tur === 'ucret') s[2] = t.ucretUcuncuSinir;
  const m = Math.max(0, matrah);
  const dilimler: DilimDetayi[] = [];
  let alt = 0;
  let vergi = 0;
  let marjinal = t.oranlar[0];
  for (let i = 0; i < t.oranlar.length; i++) {
    const ust = i < s.length ? s[i]! : null;
    const oran = t.oranlar[i]!;
    const bu = Math.max(0, Math.min(m, ust ?? Infinity) - alt);
    const v = bu * oran;
    if (bu > 0) {
      dilimler.push({ alt, ust, oran, matrah: kurus(bu), vergi: kurus(v) });
      marjinal = oran;
    }
    vergi += v;
    if (ust === null || m <= ust) break;
    alt = ust;
  }
  return {
    yil,
    tur,
    matrah: kurus(m),
    vergi: kurus(vergi),
    ortalamaOran: m > 0 ? Math.round((vergi / m) * 10000) / 10000 : 0,
    marjinalOran: marjinal,
    dilimler,
    kaynak: t.kaynak,
  };
}

/** Kümülatif matrahla bir ayın gelir vergisi: vergi(önceki + bu ay) - vergi(önceki). */
export function kumulatifGelirVergisi(oncekiMatrah: number, buAyMatrah: number, yil: number): number {
  return kurus(gelirVergisi(oncekiMatrah + buAyMatrah, yil).vergi - gelirVergisi(oncekiMatrah, yil).vergi);
}

// ---------------------------------------------------------------- Stopaj ve SMM

export const STOPAJ_TURLERI = {
  'serbest-meslek': { oran: 20, ad: 'Serbest meslek kazancı (GVK 94/2-b)' },
  kira: { oran: 20, ad: 'Gerçek kişiden işyeri kirası (GVK 94/5-a)' },
  'yillara-yaygin-insaat': { oran: 5, ad: 'Yıllara yaygın inşaat ve onarım işleri (GVK 94/3)' },
} as const;
export type StopajTuru = keyof typeof STOPAJ_TURLERI;

export interface StopajSonucu {
  brut: number;
  oran: number;
  stopaj: number;
  net: number;
}

/**
 * Stopaj (gelir vergisi kesintisi). `netten: true` ise verilen tutar nettir, brüte çevrilir.
 * Oran yüzde olarak ya da tür adıyla ('kira', 'serbest-meslek') verilir.
 */
export function stopajHesapla(tutar: number, oran: number | StopajTuru, netten = false): StopajSonucu {
  const o = typeof oran === 'number' ? oran : STOPAJ_TURLERI[oran].oran;
  if (!(o >= 0 && o < 100)) throw new RangeError('Oran 0-100 arasında olmalı');
  const brut = netten ? kurus(tutar / (1 - o / 100)) : kurus(tutar);
  const stopaj = kurus((brut * o) / 100);
  return { brut, oran: o, stopaj, net: kurus(brut - stopaj) };
}

export interface SmmSonucu extends StopajSonucu {
  kdvOrani: number;
  kdv: number;
  /** Müşteriden tahsil edilecek: net + KDV. */
  tahsilEdilecek: number;
}

/**
 * Serbest meslek makbuzu. Brüt ücretten %20 stopaj kesilir, brüt üzerinden KDV hesaplanır.
 * Karşı taraf stopaj yükümlüsü değilse (`stopajli: false`) stopaj kesilmez.
 */
export function serbestMeslekMakbuzu(
  tutar: number,
  s: { netten?: boolean; kdvOrani?: number; stopajli?: boolean } = {},
): SmmSonucu {
  const stopajOrani = s.stopajli === false ? 0 : 20;
  const kdvOrani = s.kdvOrani ?? 20;
  const st = stopajHesapla(tutar, stopajOrani, s.netten ?? false);
  const kdv = kurus((st.brut * kdvOrani) / 100);
  return { ...st, kdvOrani, kdv, tahsilEdilecek: kurus(st.net + kdv) };
}

// ---------------------------------------------------------------- Damga vergisi

export interface DamgaSonucu {
  tur: DamgaTuru;
  aciklama: string;
  matrah: number;
  /** Binde cinsinden, ör. 9.48 */
  oranBinde: number;
  vergi: number;
  azamiUygulandi: boolean;
  /** Taraf sayısı kadar nüsha için ödenecek toplam (her nüsha ayrı vergilenir). */
  nushaSayisi: number;
  toplam: number;
  kaynak?: string;
}

/**
 * Damga vergisi (488 s.K. (1) sayılı tablo). Kira sözleşmesinde matrah, sözleşme süresinin
 * toplam kira bedelidir (`kiraAy` verilirse aylık kira × ay).
 */
export function damgaVergisi(
  tutar: number,
  tur: DamgaTuru = 'sozlesme',
  s: { yil?: number; nusha?: number; kiraAy?: number } = {},
): DamgaSonucu {
  const yil = s.yil ?? 2026;
  const d = DAMGA_ORANLARI[tur];
  const matrah = kurus(tur === 'kira' && s.kiraAy ? tutar * s.kiraAy : tutar);
  let vergi = kurus(matrah * d.oran);
  let azamiUygulandi = false;
  let kaynak: string | undefined;
  if (tur !== 'ucret') {
    const az = yilVerisi(DAMGA_AZAMI, yil, 'Damga vergisi azami tutarı');
    kaynak = az.kaynak;
    if (vergi > az.tutar) {
      vergi = az.tutar;
      azamiUygulandi = true;
    }
  }
  const nusha = Math.max(1, Math.floor(s.nusha ?? 1));
  return {
    tur,
    aciklama: d.ad,
    matrah,
    oranBinde: Math.round(d.oran * 100000) / 100,
    vergi,
    azamiUygulandi,
    nushaSayisi: nusha,
    toplam: kurus(vergi * nusha),
    ...(kaynak ? { kaynak } : {}),
  };
}

// ---------------------------------------------------------------- Vergi daireleri

export interface VergiDairesi {
  kod: string;
  ad: string;
  plaka: number;
  il: string;
}

const IL_ADI = new Map(IL_VERISI.map(([p, ad]) => [p, ad]));

function vd([kod, ad]: readonly [string, string]): VergiDairesi {
  const plaka = Number(kod.slice(0, 3));
  return { kod, ad, plaka, il: IL_ADI.get(plaka) ?? '' };
}

/** Bir ilin vergi daireleri (plaka ya da il adı). */
export function vergiDaireleri(il: number | string): VergiDairesi[] {
  const plaka =
    typeof il === 'number' || /^\d+$/.test(il)
      ? Number(il)
      : IL_VERISI.find(([, ad]) => aramaMetni(ad) === aramaMetni(il))?.[0];
  if (!plaka) throw new RangeError(`İl bulunamadı: ${il}`);
  return VERGI_DAIRELERI.filter(([k]) => Number(k.slice(0, 3)) === plaka).map(vd);
}

/** Vergi dairesini 6 haneli koduna ya da adına göre arar ("kadıköy", "büyük mükellefler"). */
export function vergiDairesiAra(sorgu: string, enFazla = 20): VergiDairesi[] {
  const s = sorgu.trim();
  if (/^\d{6}$/.test(s)) {
    const k = VERGI_DAIRELERI.find(([kod]) => kod === s);
    return k ? [vd(k)] : [];
  }
  const q = aramaMetni(s.replace(/vergi dairesi( müdürlüğü)?/i, ''));
  if (!q) return [];
  return VERGI_DAIRELERI.filter(([, ad]) => aramaMetni(ad).includes(q))
    .slice(0, enFazla)
    .map(vd);
}
