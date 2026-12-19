/**
 * Faiz ve gecikme: kanuni (yasal) faiz, ticari temerrüt (avans) faizi, 6183 gecikme zammı.
 * Oran değişen dönemlerde süre dönemlere bölünerek hesaplanır. Basit faizdir.
 */
import { kurus } from './ortak';
import { gunBilgisi, gunEkle, gunFarki, gunHali, isGunuMu, sonrakiIsGunu } from './takvim';
import type { TarihGirdisi } from './takvim';
import { AVANS_FAIZI, GECIKME_ZAMMI, YASAL_FAIZ, donemDegeri, type Donem } from './veri/oranlar';

export type FaizTuru = 'yasal' | 'ticari';

export interface FaizDonemi {
  baslangic: string;
  bitis: string;
  gun: number;
  /** Yıllık oran (yüzde). */
  oran: number;
  faiz: number;
}

export interface FaizSonucu {
  tur: FaizTuru;
  anapara: number;
  baslangic: string;
  bitis: string;
  gun: number;
  faiz: number;
  toplam: number;
  donemler: FaizDonemi[];
  uyarilar: string[];
}

function donemlereBol<T>(
  liste: readonly Donem<T>[],
  bas: string,
  bit: string,
  ad: string,
): { bas: string; bit: string; deger: T }[] {
  const sonuc: { bas: string; bit: string; deger: T }[] = [];
  let simdi = bas;
  while (gunFarki(simdi, bit) > 0) {
    const d = donemDegeri(liste, simdi, ad);
    const sonraki = liste.find((x) => x.baslangic > simdi);
    const bitis = sonraki && sonraki.baslangic < bit ? sonraki.baslangic : bit;
    sonuc.push({ bas: simdi, bit: bitis, deger: d.deger });
    simdi = bitis;
  }
  return sonuc;
}

/**
 * Temerrüt faizi: başlangıç (temerrüt) tarihinden bitiş (ödeme) tarihine kadar, yıl 365 gün.
 * 'yasal': 3095 s.K. m.1. 'ticari': 3095 s.K. m.2/2 avans faizi (sözleşmede oran yoksa).
 */
export function faizHesapla(
  anapara: number,
  baslangic: TarihGirdisi,
  bitis: TarihGirdisi,
  tur: FaizTuru = 'yasal',
): FaizSonucu {
  const b = gunHali(baslangic);
  const e = gunHali(bitis);
  if (gunFarki(b, e) < 0) throw new RangeError('Bitiş başlangıçtan önce olamaz');
  const liste = tur === 'yasal' ? YASAL_FAIZ : AVANS_FAIZI;
  const parcalar = donemlereBol(liste, b, e, tur === 'yasal' ? 'Yasal faiz' : 'Avans faizi');
  const donemler = parcalar.map((p) => {
    const gun = gunFarki(p.bas, p.bit);
    return {
      baslangic: p.bas,
      bitis: p.bit,
      gun,
      oran: Math.round(p.deger * 10000) / 100,
      faiz: kurus((anapara * p.deger * gun) / 365),
    };
  });
  const faiz = kurus(donemler.reduce((t, d) => t + d.faiz, 0));
  const uyarilar = ['Basit faiz, yıl 365 gün. Sözleşmede kararlaştırılmış oran varsa o uygulanır.'];
  if (tur === 'ticari') uyarilar.push('Avans faizi oranları her yıl TCMB\'nin 31 Aralık oranına göre güncellenir; mevcut veri dışındaki dönemler hesaplanamaz.');
  return { tur, anapara: kurus(anapara), baslangic: b, bitis: e, gun: gunFarki(b, e), faiz, toplam: kurus(anapara + faiz), donemler, uyarilar };
}

export interface GecikmeZammiSonucu {
  anapara: number;
  vade: string;
  /** Vade tatile denk geldiyse kaydırılmış son ödeme günü (VUK m.18). */
  sonOdemeGunu: string;
  odeme: string;
  gun: number;
  gecikmeZammi: number;
  toplam: number;
  donemler: { baslangic: string; bitis: string; gun: number; aylikOran: number; tutar: number }[];
  uyarilar: string[];
}

/**
 * Kamu alacağı gecikme zammı (6183 s.K. m.51): vadeden sonra her ay için aylık oran,
 * ay kesirleri için günlük (oran/30). Oran değişen dönemlerde ayrı hesaplanır.
 * Vade hafta sonu ya da resmi tatile denk gelirse son ödeme günü ilk iş gününe kayar
 * (VUK m.18); `vadeKaydir: false` ile kapatılabilir.
 */
export function gecikmeZammi(
  anapara: number,
  vade: TarihGirdisi,
  odeme: TarihGirdisi,
  s: { vadeKaydir?: boolean } = {},
): GecikmeZammiSonucu {
  const v = gunHali(vade);
  const o = gunHali(odeme);
  if (gunFarki(v, o) < 0) throw new RangeError('Ödeme tarihi vadeden önce olamaz');
  const uyarilar: string[] = [];
  let son = v;
  if (s.vadeKaydir !== false && !isGunuMu(v)) {
    son = sonrakiIsGunu(v);
    const b = gunBilgisi(v);
    const neden = [...(b.haftaSonu ? [b.gunAdi] : []), ...b.tatiller.map((t) => t.ad)].join(', ');
    uyarilar.push(`Vade (${v}) iş günü değil (${neden}); son ödeme günü ${son} kabul edildi (VUK m.18).`);
  }
  // Son ödeme günü dahil değil: gecikme ertesi gün başlar.
  const gecikmeGunu = Math.max(0, gunFarki(son, o));
  const parcalar = gecikmeGunu === 0 ? [] : donemlereBol(GECIKME_ZAMMI, gunEkle(son, 1), gunEkle(o, 1), 'Gecikme zammı');
  const donemler = parcalar.map((p) => {
    const gun = gunFarki(p.bas, p.bit);
    return {
      baslangic: p.bas,
      bitis: gunEkle(p.bit, -1),
      gun,
      aylikOran: Math.round(p.deger * 10000) / 100,
      tutar: kurus((anapara * p.deger * gun) / 30),
    };
  });
  const gz = kurus(donemler.reduce((t, d) => t + d.tutar, 0));
  uyarilar.push('Ay kesirleri günlük (aylık oran / 30) hesaplandı. Bilgi amaçlıdır; kesin tutar için ilgili kurumdan teyit edin.');
  return {
    anapara: kurus(anapara),
    vade: v,
    sonOdemeGunu: son,
    odeme: o,
    gun: gecikmeGunu,
    gecikmeZammi: gz,
    toplam: kurus(anapara + gz),
    donemler,
    uyarilar,
  };
}
