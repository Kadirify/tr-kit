/**
 * TCMB gösterge döviz kurları (internet gerektirir).
 *
 * TCMB kurları iş günlerinde 15.30'da yayımlar. Hafta sonu ve tatil günleri için
 * dosya yoktur; bu durumda önceki ilk yayım gününün kuru döner ve bu söylenir.
 */
import { gunEkle, gunHali, bugun } from './takvim';
import type { TarihGirdisi } from './takvim';
import { kurus } from './ortak';

export interface Kur {
  kod: string;
  ad: string;
  birim: number;
  dovizAlis: number | null;
  dovizSatis: number | null;
  efektifAlis: number | null;
  efektifSatis: number | null;
}

export interface KurSonucu {
  /** İstenen tarih. */
  istenen: string;
  /** Kurların yayımlandığı gün (tatilse önceki iş günü). */
  yayimTarihi: string;
  /** TCMB bülten numarası. */
  bulten?: string;
  kurlar: Kur[];
  kaynak: string;
  uyari?: string;
}

export type FetchFn = (url: string) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

function sayi(s: string | undefined): number | null {
  if (!s || !s.trim()) return null;
  const n = Number(s.trim());
  return Number.isFinite(n) ? n : null;
}

function alan(blok: string, etiket: string): string | undefined {
  return new RegExp(`<${etiket}>([^<]*)</${etiket}>`).exec(blok)?.[1];
}

/** TCMB XML'ini çözümler. */
export function tcmbXmlCoz(xml: string): { tarih?: string; bulten?: string; kurlar: Kur[] } {
  const kok = /<Tarih_Date[^>]*Tarih="(\d{2})\.(\d{2})\.(\d{4})"[^>]*Bulten_No="([^"]*)"/.exec(xml);
  const kurlar: Kur[] = [];
  for (const m of xml.matchAll(/<Currency[^>]*Kod="([A-Z]{3})"[^>]*>([\s\S]*?)<\/Currency>/g)) {
    const blok = m[2]!;
    kurlar.push({
      kod: m[1]!,
      ad: (alan(blok, 'Isim') ?? '').trim(),
      birim: Number(alan(blok, 'Unit') ?? 1) || 1,
      dovizAlis: sayi(alan(blok, 'ForexBuying')),
      dovizSatis: sayi(alan(blok, 'ForexSelling')),
      efektifAlis: sayi(alan(blok, 'BanknoteBuying')),
      efektifSatis: sayi(alan(blok, 'BanknoteSelling')),
    });
  }
  return { ...(kok ? { tarih: `${kok[3]}-${kok[2]}-${kok[1]}`, bulten: kok[4] } : {}), kurlar };
}

function adres(tarih: string): string {
  const [y, a, g] = tarih.split('-');
  return `https://www.tcmb.gov.tr/kurlar/${y}${a}/${g}${a}${y}.xml`;
}

/**
 * Verilen gün (varsayılan bugün) için TCMB kurlarını getirir. O gün yayım yoksa
 * en fazla 10 gün geriye gider. `kodlar` verilirse yalnız o dövizler döner.
 */
export async function tcmbKur(
  tarih?: TarihGirdisi,
  s: { kodlar?: readonly string[]; fetch?: FetchFn } = {},
): Promise<KurSonucu> {
  const f: FetchFn = s.fetch ?? ((u) => globalThis.fetch(u));
  const istenen = tarih ? gunHali(tarih) : bugun();
  let t = istenen;
  for (let i = 0; i <= 10; i++) {
    const r = await f(adres(t));
    if (r.ok) {
      const c = tcmbXmlCoz(await r.text());
      const istenenKodlar = s.kodlar?.map((k) => k.toUpperCase());
      const kurlar = istenenKodlar ? c.kurlar.filter((k) => istenenKodlar.includes(k.kod)) : c.kurlar;
      return {
        istenen,
        yayimTarihi: c.tarih ?? t,
        ...(c.bulten ? { bulten: c.bulten } : {}),
        kurlar,
        kaynak: adres(t),
        ...(t !== istenen ? { uyari: `${istenen} için yayım yok (hafta sonu, tatil ya da henüz 15.30 olmadı); ${t} kuru verildi.` } : {}),
      };
    }
    if (r.status !== 404) throw new Error(`TCMB yanıt vermedi (HTTP ${r.status})`);
    t = gunEkle(t, -1);
  }
  throw new Error(`${istenen} ve önceki 10 gün için TCMB kuru bulunamadı`);
}

export interface DovizCevirSonucu {
  tutar: number;
  kaynakPara: string;
  hedefPara: string;
  kur: number;
  sonuc: number;
  kurTuru: 'dovizAlis' | 'dovizSatis' | 'efektifAlis' | 'efektifSatis';
  yayimTarihi: string;
  uyari?: string;
}

/**
 * TCMB kuruyla çevirme (döviz ↔ TL ya da döviz ↔ döviz TL üzerinden).
 * Faturada genellikle döviz alış kuru kullanılır (VUK m.280).
 */
export async function dovizCevir(
  tutar: number,
  kaynakPara: string,
  hedefPara = 'TRY',
  s: { tarih?: TarihGirdisi; kurTuru?: DovizCevirSonucu['kurTuru']; fetch?: FetchFn } = {},
): Promise<DovizCevirSonucu> {
  const kp = kaynakPara.toUpperCase().replace(/^TL$/, 'TRY');
  const hp = hedefPara.toUpperCase().replace(/^TL$/, 'TRY');
  const kurTuru = s.kurTuru ?? 'dovizAlis';
  const k = await tcmbKur(s.tarih, { kodlar: [kp, hp].filter((x) => x !== 'TRY'), ...(s.fetch ? { fetch: s.fetch } : {}) });
  const tlDegeri = (kod: string): number => {
    if (kod === 'TRY') return 1;
    const x = k.kurlar.find((y) => y.kod === kod);
    const deger = x?.[kurTuru];
    if (!x || deger == null) throw new RangeError(`${kod} için ${kurTuru} kuru yok`);
    return deger / x.birim;
  };
  const kur = tlDegeri(kp) / tlDegeri(hp);
  return {
    tutar,
    kaynakPara: kp,
    hedefPara: hp,
    kur: Math.round(kur * 1e6) / 1e6,
    sonuc: kurus(tutar * kur),
    kurTuru,
    yayimTarihi: k.yayimTarihi,
    ...(k.uyari ? { uyari: k.uyari } : {}),
  };
}
