/**
 * Takvim ve süre: tatiller ve iş günü (tatiller paketinden), vade, yasal süre,
 * yaş ve tarih farkı. Tarihler her zaman "YYYY-AA-GG" metni, İstanbul saatiyle.
 */
import { bugun, gunHali, gunBilgisi, isGunuMu, sonrakiIsGunu } from 'tatiller';
import type { IsGunuSecenekleri, TarihGirdisi } from 'tatiller';

export {
  DESTEKLENEN_YILLAR,
  ayOzeti,
  bayramlar,
  bugun,
  gunBilgisi,
  gunHali,
  gununTatilleri,
  haftaninGunu,
  ics,
  isGunleri,
  isGunuEkle,
  isGunuMu,
  isGunuSay,
  kopruler,
  oncekiIsGunu,
  oncekiTatil,
  sonrakiIsGunu,
  sonrakiTatil,
  tatilAraligi,
  tatilBul,
  tatilMi,
  tatiller,
} from 'tatiller';
export type {
  AyOzeti,
  Bayram,
  GunBilgisi,
  IcsSecenekleri,
  IsGunuSecenekleri,
  Kategori,
  Kopru,
  KopruSecenekleri,
  TarihGirdisi,
  Tatil,
  TatilSecenekleri,
  YarimGun,
} from 'tatiller';

export type SureBirimi = 'gun' | 'hafta' | 'ay' | 'yil';

interface Ymd {
  y: number;
  m: number;
  d: number;
}

function ayir(tarih: string): Ymd {
  const [y, m, d] = tarih.split('-').map(Number) as [number, number, number];
  return { y, m, d };
}

function birlestir({ y, m, d }: Ymd): string {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function aydakiGun(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function gunNumarasi(tarih: string): number {
  const { y, m, d } = ayir(tarih);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** Takvim günü ekler (negatif olabilir). */
export function gunEkle(tarih: TarihGirdisi, gun: number): string {
  const t = new Date((gunNumarasi(gunHali(tarih)) + gun) * 86_400_000);
  return birlestir({ y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() });
}

/**
 * Ay ekler. Hedef ayda o gün yoksa ayın son günü alınır:
 * 31 Ocak + 1 ay = 28/29 Şubat.
 */
export function ayEkle(tarih: TarihGirdisi, ay: number): string {
  const { y, m, d } = ayir(gunHali(tarih));
  const toplam = y * 12 + (m - 1) + ay;
  const ny = Math.floor(toplam / 12);
  const nm = (toplam % 12) + 1;
  return birlestir({ y: ny, m: nm, d: Math.min(d, aydakiGun(ny, nm)) });
}

/** Süre ekler: gün, hafta, ay ya da yıl. */
export function sureEkle(tarih: TarihGirdisi, miktar: number, birim: SureBirimi): string {
  switch (birim) {
    case 'gun':
      return gunEkle(tarih, miktar);
    case 'hafta':
      return gunEkle(tarih, miktar * 7);
    case 'ay':
      return ayEkle(tarih, miktar);
    case 'yil':
      return ayEkle(tarih, miktar * 12);
  }
}

/** İki tarih arasındaki takvim günü farkı (bitis - baslangic). */
export function gunFarki(baslangic: TarihGirdisi, bitis: TarihGirdisi): number {
  return gunNumarasi(gunHali(bitis)) - gunNumarasi(gunHali(baslangic));
}

export interface YasSonucu {
  yil: number;
  ay: number;
  gun: number;
  /** Toplam gün. */
  toplamGun: number;
  /** Bir sonraki doğum günü. */
  sonrakiDogumGunu: string;
  /** Bir sonraki doğum gününe kalan gün. */
  dogumGununeKalan: number;
}

/**
 * Yaş ya da iki tarih arasındaki süre: yıl, ay, gün.
 */
export function yasHesapla(dogum: TarihGirdisi, tarih: TarihGirdisi = bugun()): YasSonucu {
  const d = gunHali(dogum);
  const t = gunHali(tarih);
  if (gunFarki(d, t) < 0) throw new RangeError('Doğum tarihi, hesaplanan tarihten sonra olamaz');
  const a = ayir(d);
  const b = ayir(t);
  let yil = b.y - a.y;
  let ay = b.m - a.m;
  let gun = b.d - a.d;
  if (gun < 0) {
    ay -= 1;
    const oncekiAy = b.m === 1 ? 12 : b.m - 1;
    const oncekiAyYili = b.m === 1 ? b.y - 1 : b.y;
    gun += aydakiGun(oncekiAyYili, oncekiAy);
  }
  if (ay < 0) {
    yil -= 1;
    ay += 12;
  }
  const sonraki = ayEkle(d, yil * 12) === t ? t : ayEkle(d, (yil + 1) * 12);
  return {
    yil,
    ay,
    gun,
    toplamGun: gunFarki(d, t),
    sonrakiDogumGunu: sonraki,
    dogumGununeKalan: gunFarki(t, sonraki),
  };
}

export interface VadeSecenekleri extends IsGunuSecenekleri {
  /**
   * Vade iş günü değilse ne yapılsın?
   * 'sonraki' (varsayılan): ilk iş gününe kaydır. 'onceki': önceki iş gününe çek. 'kaydirma': olduğu gibi bırak.
   */
  kaydir?: 'sonraki' | 'onceki' | 'kaydirma';
}

export interface VadeSonucu {
  /** Kaydırılmadan önceki takvim tarihi. */
  takvimTarihi: string;
  /** Kaydırmadan sonraki ödeme günü. */
  vade: string;
  kaydirildi: boolean;
  /** Kaydırma nedeni: "Cumartesi", "Kurban Bayramı 2. Gün" gibi. */
  neden?: string;
  gunAdi: string;
  /** Kaydırırken atlanan, iş günü olmayan günler ve nedenleri. */
  atlananGunler?: AtlananGun[];
}

export interface AtlananGun {
  tarih: string;
  neden: string;
}

/** Günün neden iş günü olmadığı: "Cumartesi, Kurban Bayramı Arifesi" gibi. */
function isGunuDegilNedeni(tarih: string): string {
  const b = gunBilgisi(tarih);
  const parcalar = [...(b.haftaSonu ? [b.gunAdi] : []), ...b.tatiller.map((t) => t.ad)];
  return parcalar.length ? parcalar.join(', ') : `${b.gunAdi} (kuruma özel kapalı gün)`;
}

/** [bas, bit) aralığındaki iş günü olmayan günler. */
function atlananGunler(bas: string, bit: string, s: IsGunuSecenekleri = {}): AtlananGun[] {
  const liste: AtlananGun[] = [];
  for (let t = bas; t < bit; t = gunEkle(t, 1)) {
    if (!isGunuMu(t, s)) liste.push({ tarih: t, neden: isGunuDegilNedeni(t) });
  }
  return liste;
}

function oncekiIsGunuDahil(tarih: string, s: IsGunuSecenekleri): string {
  let t = tarih;
  while (!isGunuMu(t, s)) t = gunEkle(t, -1);
  return t;
}

/**
 * Ödeme vadesi: başlangıca süre ekler, sonuç tatile ya da hafta sonuna
 * denk gelirse iş gününe kaydırır.
 *
 * vadeHesapla('2027-01-15', 30) // 30 gün sonrası, gerekirse sonraki iş günü
 */
export function vadeHesapla(
  baslangic: TarihGirdisi,
  miktar: number,
  birim: SureBirimi = 'gun',
  s: VadeSecenekleri = {},
): VadeSonucu {
  const takvim = sureEkle(baslangic, miktar, birim);
  const kaydir = s.kaydir ?? 'sonraki';
  if (kaydir === 'kaydirma' || isGunuMu(takvim, s)) {
    return { takvimTarihi: takvim, vade: takvim, kaydirildi: false, gunAdi: gunBilgisi(takvim).gunAdi };
  }
  const vade = kaydir === 'sonraki' ? sonrakiIsGunu(takvim, s) : oncekiIsGunuDahil(takvim, s);
  return {
    takvimTarihi: takvim,
    vade,
    kaydirildi: true,
    neden: isGunuDegilNedeni(takvim),
    gunAdi: gunBilgisi(vade).gunAdi,
    atlananGunler: kaydir === 'sonraki' ? atlananGunler(takvim, vade, s) : atlananGunler(gunEkle(vade, 1), gunEkle(takvim, 1), s),
  };
}

export interface YasalSureSonucu {
  /** Sürenin başladığı gün (tebliğ, öğrenme vb.). */
  baslangic: string;
  /** Kaydırmadan önceki son gün. */
  takvimSonGunu: string;
  /** Son gün tatile denk geliyorsa sonraki ilk iş günü. */
  sonGun: string;
  uzadi: boolean;
  neden?: string;
  gunAdi: string;
  atlananGunler?: AtlananGun[];
  uyarilar: string[];
}

/**
 * Yasal süre hesabı (HMK m. 92-93 mantığı): gün olarak belirlenen sürelerde
 * başlangıç günü sayılmaz; hafta, ay, yıl sürelerinde başlangıç gününe karşılık
 * gelen günde biter. Son gün hafta sonu ya da resmi tatilse süre ilk iş gününe uzar.
 *
 * Adli tatil (20 Temmuz - 31 Ağustos) ve özel kanunlardaki istisnalar hesaba
 * katılmaz; sonuç bilgi amaçlıdır.
 */
export function yasalSureHesapla(
  baslangic: TarihGirdisi,
  miktar: number,
  birim: SureBirimi = 'gun',
): YasalSureSonucu {
  const b = gunHali(baslangic);
  const takvim = sureEkle(b, miktar, birim);
  const uyarilar = [
    'Adli tatil (20 Temmuz - 31 Ağustos) ve özel kanun istisnaları hesaba katılmadı.',
    'Bilgi amaçlıdır; hak kaybı riski olan durumlarda bir hukukçuya danışın.',
  ];
  const { m, d } = ayir(takvim);
  const adliTatilde = (m === 7 && d >= 20) || m === 8;
  if (adliTatilde) uyarilar.unshift(`Son gün (${takvim}) adli tatile denk geliyor; dava türüne göre süre 1 Eylül'den itibaren uzayabilir.`);
  if (isGunuMu(takvim)) {
    return { baslangic: b, takvimSonGunu: takvim, sonGun: takvim, uzadi: false, gunAdi: gunBilgisi(takvim).gunAdi, uyarilar };
  }
  const son = sonrakiIsGunu(takvim);
  return {
    baslangic: b,
    takvimSonGunu: takvim,
    sonGun: son,
    uzadi: true,
    neden: isGunuDegilNedeni(takvim),
    gunAdi: gunBilgisi(son).gunAdi,
    atlananGunler: atlananGunler(takvim, son),
    uyarilar,
  };
}
