/**
 * İl, ilçe, plaka kodu, telefon alan kodu ve telefon numarası.
 */
import { aramaMetni } from './ortak';
import { ILCELER } from './veri/ilceler';
import { IL_VERISI, type Bolge } from './veri/iller';

export type { Bolge };

export interface Il {
  plaka: number;
  /** "34" biçiminde iki haneli plaka kodu. */
  plakaKodu: string;
  ad: string;
  /** Sabit hat alan kodları; İstanbul için iki tane (212 Avrupa, 216 Anadolu). */
  alanKodlari: string[];
  bolge: Bolge;
  buyuksehir: boolean;
  ilceSayisi: number;
}

export const BOLGE_ADLARI: Readonly<Record<Bolge, string>> = {
  marmara: 'Marmara',
  ege: 'Ege',
  akdeniz: 'Akdeniz',
  'ic-anadolu': 'İç Anadolu',
  karadeniz: 'Karadeniz',
  'dogu-anadolu': 'Doğu Anadolu',
  'guneydogu-anadolu': 'Güneydoğu Anadolu',
};

const ILLER: readonly Il[] = IL_VERISI.map(([plaka, ad, alan, bolge, bs]) => ({
  plaka,
  plakaKodu: String(plaka).padStart(2, '0'),
  ad,
  alanKodlari: [...alan],
  bolge,
  buyuksehir: bs,
  ilceSayisi: ILCELER[plaka]?.length ?? 0,
}));

/** 81 il, plaka sırasıyla; istenirse bölgeye göre süzülür. */
export function iller(bolge?: Bolge): Il[] {
  return ILLER.filter((i) => !bolge || i.bolge === bolge).map((i) => ({ ...i, alanKodlari: [...i.alanKodlari] }));
}

/**
 * İli plaka kodundan (34, "06"), adından ("istanbul", "Şanlıurfa", "sanliurfa")
 * ya da sabit hat alan kodundan ("0312", "216") bulur.
 */
export function ilBul(sorgu: string | number): Il | undefined {
  const s = String(sorgu).trim();
  if (/^\d{1,2}$/.test(s)) return ILLER[Number(s) - 1];
  const rakam = s.replace(/\D/g, '').replace(/^0/, '');
  if (/^[\d\s()+-]+$/.test(s) && rakam.length === 3) return ILLER.find((i) => i.alanKodlari.includes(rakam));
  const q = aramaMetni(s);
  return ILLER.find((i) => aramaMetni(i.ad) === q) ?? ILLER.find((i) => aramaMetni(i.ad).startsWith(q));
}

/** İlin ilçeleri, Türk alfabesine göre sıralı. */
export function ilceler(il: string | number): string[] {
  const bulunan = ilBul(il);
  if (!bulunan) throw new RangeError(`İl bulunamadı: ${il}`);
  return [...(ILCELER[bulunan.plaka] ?? [])];
}

export interface IlceSonucu {
  ilce: string;
  il: string;
  plaka: number;
}

/** İlçe adına göre arar (bütün illerde). "merkez" gibi genel adlar çok sonuç döner. */
export function ilceAra(sorgu: string, enFazla = 20): IlceSonucu[] {
  const q = aramaMetni(sorgu);
  if (!q) return [];
  const tam: IlceSonucu[] = [];
  const kismi: IlceSonucu[] = [];
  for (const il of ILLER) {
    for (const ilce of ILCELER[il.plaka] ?? []) {
      const a = aramaMetni(ilce);
      if (a === q) tam.push({ ilce, il: il.ad, plaka: il.plaka });
      else if (a.includes(q)) kismi.push({ ilce, il: il.ad, plaka: il.plaka });
    }
  }
  return [...tam, ...kismi].slice(0, enFazla);
}

export type TelefonTuru = 'mobil' | 'sabit' | 'ucretsiz' | 'ulusal' | 'katma-degerli' | 'kisa-numara' | 'bilinmiyor';

export interface TelefonSonucu {
  gecerli: boolean;
  tur: TelefonTuru;
  /** 10 haneli ulusal numara: 5321234567 */
  ulusal?: string;
  /** E.164: +905321234567 */
  e164?: string;
  /** Okunur biçim: 0532 123 45 67 */
  bicimli?: string;
  /** Sabit hatlar için il. */
  il?: string;
  aciklama: string;
}

/**
 * Türkiye telefon numarasını çözümler: mobil, sabit hat (ili ile), 0800, 0850,
 * 0900, 444 numaraları. Numara taşıma nedeniyle mobil operatör söylenmez.
 */
export function telefonCoz(girdi: string): TelefonSonucu {
  const temiz = String(girdi ?? '').replace(/[\s().-]/g, '');
  if (/^\d{3}$/.test(temiz)) {
    return { gecerli: true, tur: 'kisa-numara', aciklama: 'Kısa numara (ör. 112 acil).' };
  }
  const n = temiz.replace(/^\+90/, '').replace(/^0090/, '').replace(/^0/, '');
  if (/^444\d{4}$/.test(n)) {
    return { gecerli: true, tur: 'kisa-numara', bicimli: `444 ${n.slice(3, 5)} ${n.slice(5)}`, aciklama: 'Tek numara (444) hattı.' };
  }
  if (!/^\d+$/.test(n)) return { gecerli: false, tur: 'bilinmiyor', aciklama: 'Numara rakam içermeli.' };
  if (n.length !== 10) return { gecerli: false, tur: 'bilinmiyor', aciklama: `Alan koduyla birlikte 10 hane olmalı, ${n.length} hane var.` };
  const onEk = n.slice(0, 3);
  const temel = {
    ulusal: n,
    e164: `+90${n}`,
    bicimli: `0${onEk} ${n.slice(3, 6)} ${n.slice(6, 8)} ${n.slice(8)}`,
  };
  if (n.startsWith('5')) {
    const gecerli = /^5[0-6]\d$/.test(onEk);
    return { gecerli, tur: 'mobil', ...temel, aciklama: gecerli ? 'Mobil numara.' : 'Tanımsız mobil önek.' };
  }
  if (onEk === '800') return { gecerli: true, tur: 'ucretsiz', ...temel, aciklama: 'Ücretsiz hat (0800).' };
  if (onEk === '850') return { gecerli: true, tur: 'ulusal', ...temel, aciklama: 'Ulusal numara (0850).' };
  if (onEk === '900') return { gecerli: true, tur: 'katma-degerli', ...temel, aciklama: 'Katma değerli hat (0900), ücretli olabilir.' };
  const il = ILLER.find((i) => i.alanKodlari.includes(onEk));
  if (il) return { gecerli: true, tur: 'sabit', ...temel, il: il.ad, aciklama: `${il.ad} sabit hat.` };
  return { gecerli: false, tur: 'bilinmiyor', ...temel, aciklama: `Tanımsız alan kodu: ${onEk}.` };
}
