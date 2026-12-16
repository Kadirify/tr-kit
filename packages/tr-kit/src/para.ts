/**
 * Para ve sayı: tutarı yazıyla yazma ve geri okuma (tutar-yaziyla paketinden),
 * Türkçe sayı biçimi ve yazıyla tutar ile rakamın tutarlılık kontrolü.
 */
import { tutarAyir, yazidanTutar } from 'tutar-yaziyla';
import type { SayiGirdisi, TutarSecenekleri } from 'tutar-yaziyla';

export {
  PARALAR,
  SINIR,
  siraSayisi,
  tutarAyir,
  tutarYaziyla,
  yazidanBigInt,
  yazidanSayiya,
  yazidanTutar,
  yaziyla,
} from 'tutar-yaziyla';
export type {
  Harf,
  ParaBirimi,
  ParaKodu,
  SayiGirdisi,
  TutarParcalari,
  TutarSecenekleri,
  YaziSecenekleri,
  YazimSecenekleri,
} from 'tutar-yaziyla';

export interface BicimSecenekleri {
  /** Ondalık hane sayısı. Verilmezse en fazla 2, sondaki sıfırlar atılır. */
  hane?: number;
  /** Para birimi kodu verilirse sembolle yazılır: "₺1.250,00". */
  para?: string;
}

/** Türkçe sayı biçimi: 1234567.891 -> "1.234.567,89". */
export function sayiBicimle(sayi: number, s: BicimSecenekleri = {}): string {
  if (!Number.isFinite(sayi)) throw new RangeError('Sonlu bir sayı bekleniyor');
  const secenek: Intl.NumberFormatOptions =
    s.hane === undefined
      ? { minimumFractionDigits: 0, maximumFractionDigits: 2 }
      : { minimumFractionDigits: s.hane, maximumFractionDigits: s.hane };
  if (s.para) {
    secenek.style = 'currency';
    secenek.currency = s.para.toUpperCase() === 'TL' ? 'TRY' : s.para.toUpperCase();
    if (s.hane === undefined) secenek.minimumFractionDigits = 2;
  }
  return new Intl.NumberFormat('tr-TR', secenek).format(sayi);
}

const KISA = [
  { esik: 1e12, ad: 'trilyon' },
  { esik: 1e9, ad: 'milyar' },
  { esik: 1e6, ad: 'milyon' },
  { esik: 1e3, ad: 'bin' },
] as const;

/** Okunur kısa gösterim: 1250000 -> "1,25 milyon", 3400 -> "3,4 bin". */
export function kisaGoster(sayi: number, hane = 2): string {
  const mutlak = Math.abs(sayi);
  for (const k of KISA) {
    if (mutlak >= k.esik) {
      const deger = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: hane }).format(sayi / k.esik);
      return `${deger} ${k.ad}`;
    }
  }
  return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: hane }).format(sayi);
}

export interface TutarKontrolSonucu {
  eslesiyor: boolean;
  /** Rakamla yazılan tutar, alt birime yuvarlanmış. */
  rakam: number;
  /** Yazıdan okunan tutar. */
  yazi: number;
  /** rakam - yazi */
  fark: number;
}

/**
 * Çek, senet ya da faturada rakamla ve yazıyla yazılmış tutarlar aynı mı?
 *
 * tutarKontrol('1.250,75', 'Bin İki Yüz Elli Türk Lirası Yetmiş Beş Kuruş') // eslesiyor: true
 */
export function tutarKontrol(rakam: SayiGirdisi, yazi: string, s: TutarSecenekleri = {}): TutarKontrolSonucu {
  const p = tutarAyir(rakam, s);
  const r = (p.eksi ? -1 : 1) * (Number(p.ana) + p.alt / 100);
  const y = yazidanTutar(yazi, { esnek: true });
  const fark = Math.round((r - y) * 100) / 100;
  return { eslesiyor: fark === 0, rakam: r, yazi: y, fark };
}
