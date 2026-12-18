/**
 * Maaş ve SGK: brütten nete, netten brüte, işveren maliyeti, asgari ücret,
 * kıdem ve ihbar tazminatı, yıllık izin.
 *
 * Bordro mantığı: SGK işçi payı (%14) ve işsizlik (%1) prime esas kazanç tavanıyla
 * sınırlı; gelir vergisi kümülatif matrahla; asgari ücrete isabet eden gelir ve
 * damga vergisi istisna (GVK m.23/18, DVK 2/15). Engellilik indirimi, BES, özel
 * sağlık sigortası, yemek/yol yardımı gibi kalemler dahil değildir.
 */
import { gelirVergisi } from './vergi';
import { kurus } from './ortak';
import { gunFarki, gunHali, yasHesapla } from './takvim';
import type { TarihGirdisi } from './takvim';
import { BORDRO, KIDEM_TAVANI, KIDEM_TAVANI_SON, donemDegeri, yilVerisi } from './veri/oranlar';
import type { BordroParametreleri } from './veri/oranlar';

export type { BordroParametreleri };

export interface MaasSecenekleri {
  /** İşveren SGK teşvik indirimi, puan (ör. 5 imalat, 2 diğer). Varsayılan 0. */
  tesvikPuani?: number;
}

export interface BordroAyi {
  ay: number;
  brut: number;
  sgkMatrahi: number;
  sgkIsci: number;
  issizlikIsci: number;
  gelirVergisiMatrahi: number;
  kumulatifMatrah: number;
  gelirVergisi: number;
  gelirVergisiIstisnasi: number;
  odenecekGelirVergisi: number;
  damgaVergisi: number;
  damgaIstisnasi: number;
  odenecekDamgaVergisi: number;
  net: number;
  sgkIsveren: number;
  issizlikIsveren: number;
  isverenMaliyeti: number;
}

export interface BordroSonucu {
  yil: number;
  aylar: BordroAyi[];
  yillik: { brut: number; net: number; isverenMaliyeti: number; gelirVergisi: number; sgkIsci: number };
  parametreler: BordroParametreleri;
  uyarilar: string[];
}

function bordroAyi(
  ay: number,
  brut: number,
  oncekiMatrah: number,
  oncekiAsgariMatrah: number,
  yil: number,
  p: BordroParametreleri,
  tesvik: number,
): { satir: BordroAyi; matrah: number; asgariMatrah: number } {
  const sgkMatrahi = Math.min(Math.max(brut, 0), p.sgkTavan);
  const sgkIsci = kurus(sgkMatrahi * p.sgkIsci);
  const issizlikIsci = kurus(sgkMatrahi * p.issizlikIsci);
  const gvMatrah = kurus(brut - sgkIsci - issizlikIsci);
  const gv = kurus(gelirVergisi(oncekiMatrah + gvMatrah, yil).vergi - gelirVergisi(oncekiMatrah, yil).vergi);
  const asgariMatrah = kurus(p.asgariBrut * (1 - p.sgkIsci - p.issizlikIsci));
  const istisna = kurus(
    gelirVergisi(oncekiAsgariMatrah + asgariMatrah, yil).vergi - gelirVergisi(oncekiAsgariMatrah, yil).vergi,
  );
  const odenecekGv = kurus(Math.max(0, gv - istisna));
  const damga = kurus(brut * p.damgaUcret);
  const damgaIstisnasi = kurus(Math.min(damga, p.asgariBrut * p.damgaUcret));
  const odenecekDamga = kurus(damga - damgaIstisnasi);
  const net = kurus(brut - sgkIsci - issizlikIsci - odenecekGv - odenecekDamga);
  const sgkIsveren = kurus(sgkMatrahi * Math.max(0, p.sgkIsveren - tesvik / 100));
  const issizlikIsveren = kurus(sgkMatrahi * p.issizlikIsveren);
  return {
    satir: {
      ay,
      brut: kurus(brut),
      sgkMatrahi: kurus(sgkMatrahi),
      sgkIsci,
      issizlikIsci,
      gelirVergisiMatrahi: gvMatrah,
      kumulatifMatrah: kurus(oncekiMatrah + gvMatrah),
      gelirVergisi: gv,
      gelirVergisiIstisnasi: kurus(Math.min(istisna, gv)),
      odenecekGelirVergisi: odenecekGv,
      damgaVergisi: damga,
      damgaIstisnasi,
      odenecekDamgaVergisi: odenecekDamga,
      net,
      sgkIsveren,
      issizlikIsveren,
      isverenMaliyeti: kurus(brut + sgkIsveren + issizlikIsveren),
    },
    matrah: oncekiMatrah + gvMatrah,
    asgariMatrah: oncekiAsgariMatrah + asgariMatrah,
  };
}

/**
 * Brütten nete yıllık bordro. `brut` tek sayıysa 12 ay aynı; dizi verilirse ay ay.
 */
export function bruttenNete(brut: number | readonly number[], yil: number, s: MaasSecenekleri = {}): BordroSonucu {
  const p = yilVerisi(BORDRO, yil, 'Bordro parametreleri');
  const aylik = typeof brut === 'number' ? Array<number>(12).fill(brut) : [...brut];
  if (!aylik.length || aylik.length > 12) throw new RangeError('1-12 aylık brüt bekleniyor');
  const uyarilar: string[] = [];
  if (aylik.some((b) => b < p.asgariBrut)) uyarilar.push(`Brüt ücret ${yil} asgari ücretinin (${p.asgariBrut} TL) altında.`);
  if (aylik.some((b) => b > p.sgkTavan)) uyarilar.push(`SGK primi tavanla (${p.sgkTavan} TL) sınırlandı.`);
  uyarilar.push('Engellilik indirimi, BES, yan ödemeler ve devreden SGK matrahı hesaba katılmadı. Bilgi amaçlıdır.');
  const tesvik = s.tesvikPuani ?? 0;
  let matrah = 0;
  let asgariMatrah = 0;
  const aylar: BordroAyi[] = [];
  aylik.forEach((b, i) => {
    const r = bordroAyi(i + 1, b, matrah, asgariMatrah, yil, p, tesvik);
    aylar.push(r.satir);
    matrah = r.matrah;
    asgariMatrah = r.asgariMatrah;
  });
  const topla = (f: (a: BordroAyi) => number) => kurus(aylar.reduce((t, a) => t + f(a), 0));
  return {
    yil,
    aylar,
    yillik: {
      brut: topla((a) => a.brut),
      net: topla((a) => a.net),
      isverenMaliyeti: topla((a) => a.isverenMaliyeti),
      gelirVergisi: topla((a) => a.odenecekGelirVergisi),
      sgkIsci: topla((a) => a.sgkIsci + a.issizlikIsci),
    },
    parametreler: p,
    uyarilar,
  };
}

export interface NettenBruteSonucu {
  yil: number;
  ay: number;
  net: number;
  brut: number;
  bordro: BordroAyi;
}

/**
 * Netten brüte: yıl boyunca aynı brütü alan çalışanın `ay`. ayında eline `net` geçmesi
 * için gereken brüt. Kümülatif vergi nedeniyle aynı net için brüt aydan aya artar.
 */
export function nettenBrute(net: number, yil: number, ay = 1, s: MaasSecenekleri = {}): NettenBruteSonucu {
  if (!(ay >= 1 && ay <= 12)) throw new RangeError('Ay 1-12 arasında olmalı');
  if (!(net > 0)) throw new RangeError('Net tutar pozitif olmalı');
  const ayNeti = (b: number) => bruttenNete(Array<number>(ay).fill(b), yil, s).aylar[ay - 1]!.net;
  let alt = net;
  let ust = net * 3;
  while (ayNeti(ust) < net) ust *= 2;
  for (let i = 0; i < 80 && ust - alt > 0.001; i++) {
    const orta = (alt + ust) / 2;
    if (ayNeti(orta) < net) alt = orta;
    else ust = orta;
  }
  // Kuruşa yuvarlayınca net hedefin altına düşmesin.
  let brut = kurus(ust);
  while (ayNeti(brut) < net) brut = kurus(brut + 0.01);
  const b = bruttenNete(Array<number>(ay).fill(brut), yil, s);
  return { yil, ay, net, brut, bordro: b.aylar[ay - 1]! };
}

export interface AsgariUcretSonucu {
  yil: number;
  brut: number;
  net: number;
  sgkIsci: number;
  issizlikIsci: number;
  isverenMaliyeti: number;
  isverenMaliyetiTesvikli: number;
  kaynak: string;
}

export function asgariUcret(yil: number): AsgariUcretSonucu {
  const p = yilVerisi(BORDRO, yil, 'Asgari ücret');
  const isveren = (tesvik: number) => kurus(p.asgariBrut * (1 + p.sgkIsveren - tesvik / 100 + p.issizlikIsveren));
  return {
    yil,
    brut: p.asgariBrut,
    net: p.asgariNet,
    sgkIsci: kurus(p.asgariBrut * p.sgkIsci),
    issizlikIsci: kurus(p.asgariBrut * p.issizlikIsci),
    isverenMaliyeti: isveren(0),
    isverenMaliyetiTesvikli: isveren(5),
    kaynak: p.kaynak,
  };
}

// ---------------------------------------------------------------- Kıdem, ihbar, izin

export interface KidemSonucu {
  giris: string;
  cikis: string;
  sure: { yil: number; ay: number; gun: number; toplamGun: number };
  /** Hesaba esas aylık brüt (giydirilmiş) ücret. */
  brutUcret: number;
  tavan: number;
  tavanUygulandi: boolean;
  esasUcret: number;
  brutTazminat: number;
  damgaVergisi: number;
  netTazminat: number;
  hakVar: boolean;
  uyarilar: string[];
}

/**
 * Kıdem tazminatı (1475 s.K. m.14): her tam yıl için 30 günlük brüt ücret, artan süre
 * orantılı. Tavan fesih tarihindeki tavandır. Yalnızca damga vergisi kesilir.
 * `brutUcret` giydirilmiş ücret olmalıdır (düzenli yemek, yol, ikramiye vb. dahil).
 */
export function kidemTazminati(giris: TarihGirdisi, cikis: TarihGirdisi, brutUcret: number): KidemSonucu {
  const g = gunHali(giris);
  const c = gunHali(cikis);
  if (gunFarki(g, c) < 0) throw new RangeError('Çıkış tarihi girişten önce olamaz');
  if (c > KIDEM_TAVANI_SON) throw new RangeError(`Kıdem tavanı verisi ${KIDEM_TAVANI_SON} tarihine kadar var`);
  const tavanKaydi = donemDegeri(KIDEM_TAVANI, c, 'Kıdem tazminatı tavanı');
  const y = yasHesapla(g, c);
  const uyarilar = ['Fesih nedeni hak kazanmaya uygun varsayıldı (ör. haklı neden olmadan işveren feshi, emeklilik).'];
  const hakVar = y.yil >= 1;
  if (!hakVar) uyarilar.unshift('Çalışma süresi 1 yıldan az; kıdem tazminatı hakkı doğmaz.');
  const esas = Math.min(brutUcret, tavanKaydi.deger);
  const yilKesri = y.yil + y.ay / 12 + y.gun / 365;
  const brut = hakVar ? kurus(esas * yilKesri) : 0;
  const damga = kurus(brut * 0.00759);
  return {
    giris: g,
    cikis: c,
    sure: { yil: y.yil, ay: y.ay, gun: y.gun, toplamGun: y.toplamGun },
    brutUcret: kurus(brutUcret),
    tavan: tavanKaydi.deger,
    tavanUygulandi: brutUcret > tavanKaydi.deger,
    esasUcret: kurus(esas),
    brutTazminat: brut,
    damgaVergisi: damga,
    netTazminat: kurus(brut - damga),
    hakVar,
    uyarilar,
  };
}

/** İhbar süresi (4857 s.K. m.17), hafta. */
export function ihbarSuresi(giris: TarihGirdisi, cikis: TarihGirdisi): { hafta: number; gun: number; kidemAy: number } {
  const y = yasHesapla(gunHali(giris), gunHali(cikis));
  const ay = y.yil * 12 + y.ay + y.gun / 30;
  const hafta = ay < 6 ? 2 : ay < 18 ? 4 : ay < 36 ? 6 : 8;
  return { hafta, gun: hafta * 7, kidemAy: Math.round(ay * 100) / 100 };
}

export interface IhbarSonucu {
  hafta: number;
  gun: number;
  brutTazminat: number;
  gelirVergisi: number;
  damgaVergisi: number;
  netTazminat: number;
  uyarilar: string[];
}

/**
 * İhbar tazminatı: ihbar süresi × günlük brüt (giydirilmiş) ücret. Gelir ve damga vergisi
 * kesilir; gelir vergisi, yıl içinde o ana kadarki kümülatif matrah üzerine eklenerek hesaplanır.
 */
export function ihbarTazminati(
  giris: TarihGirdisi,
  cikis: TarihGirdisi,
  brutUcret: number,
  s: { kumulatifMatrah?: number } = {},
): IhbarSonucu {
  const c = gunHali(cikis);
  const { hafta, gun } = ihbarSuresi(giris, c);
  const brut = kurus((brutUcret / 30) * gun);
  const yil = Number(c.slice(0, 4));
  const onceki = s.kumulatifMatrah ?? 0;
  const gv = kurus(gelirVergisi(onceki + brut, yil).vergi - gelirVergisi(onceki, yil).vergi);
  const damga = kurus(brut * 0.00759);
  return {
    hafta,
    gun,
    brutTazminat: brut,
    gelirVergisi: gv,
    damgaVergisi: damga,
    netTazminat: kurus(brut - gv - damga),
    uyarilar: [
      s.kumulatifMatrah === undefined
        ? 'Kümülatif gelir vergisi matrahı verilmedi, 0 kabul edildi; gerçek vergi daha yüksek olabilir.'
        : 'Gelir vergisi verilen kümülatif matrah üzerinden hesaplandı.',
    ],
  };
}

/**
 * Yıllık ücretli izin (4857 s.K. m.53): 1-5 yıl 14 gün, 5-15 yıl 20 gün, 15 yıl ve üzeri 26 gün.
 * 18 yaş ve altı ile 50 yaş ve üzeri çalışanlara en az 20 gün.
 */
export function yillikIzin(
  giris: TarihGirdisi,
  tarih: TarihGirdisi,
  dogum?: TarihGirdisi,
): { kidemYil: number; gun: number; yasNedeniyle20: boolean } {
  const k = yasHesapla(gunHali(giris), gunHali(tarih)).yil;
  let gun = k < 1 ? 0 : k <= 5 ? 14 : k < 15 ? 20 : 26;
  let yasNedeniyle20 = false;
  if (dogum && gun > 0 && gun < 20) {
    const yas = yasHesapla(gunHali(dogum), gunHali(tarih)).yil;
    if (yas <= 18 || yas >= 50) {
      gun = 20;
      yasNedeniyle20 = true;
    }
  }
  return { kidemYil: k, gun, yasNedeniyle20 };
}
