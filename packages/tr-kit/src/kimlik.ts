/**
 * Kimlik ve vergi numaraları: TCKN, YKN (yabancı kimlik), VKN.
 *
 * Sadece algoritma kontrolü yapılır. Numaranın gerçekten bir kişiye ya da
 * şirkete ait olup olmadığını söylemez; bunun için NVİ ya da GİB sorgusu gerekir.
 */

export type KimlikTuru = 'tckn' | 'ykn' | 'vkn';

export type KimlikHataKodu =
  | 'bos'
  | 'karakter'
  | 'uzunluk'
  | 'ilk-hane'
  | 'onuncu-hane'
  | 'on-birinci-hane'
  | 'kontrol-hanesi'
  | 'ykn-oneki';

export interface KimlikHatasi {
  kod: KimlikHataKodu;
  mesaj: string;
}

export interface KimlikSonucu {
  gecerli: boolean;
  tur: KimlikTuru;
  /** Boşluk ve ayırıcılardan temizlenmiş numara. */
  numara: string;
  hata?: KimlikHatasi;
}

/** Boşluk, tire, nokta gibi ayırıcıları atar. */
export function numaraTemizle(girdi: string): string {
  return String(girdi ?? '').replace(/[\s\-._/]/g, '');
}

function hane(s: string, i: number): number {
  return s.charCodeAt(i) - 48;
}

function sonuc(tur: KimlikTuru, numara: string, hata?: KimlikHatasi): KimlikSonucu {
  return hata ? { gecerli: false, tur, numara, hata } : { gecerli: true, tur, numara };
}

/** İlk 9 haneden TCKN'nin 10. ve 11. hanelerini hesaplar. */
export function tcknKontrolHaneleri(ilkDokuz: string): string {
  if (!/^\d{9}$/.test(ilkDokuz)) throw new RangeError('9 haneli rakam bekleniyor');
  let tek = 0;
  let cift = 0;
  for (let i = 0; i < 9; i++) {
    if (i % 2 === 0) tek += hane(ilkDokuz, i);
    else cift += hane(ilkDokuz, i);
  }
  const onuncu = (((tek * 7 - cift) % 10) + 10) % 10;
  let toplam = onuncu;
  for (let i = 0; i < 9; i++) toplam += hane(ilkDokuz, i);
  const onBirinci = toplam % 10;
  return `${onuncu}${onBirinci}`;
}

function onBirHaneliKontrol(tur: 'tckn' | 'ykn', girdi: string): KimlikSonucu {
  const n = numaraTemizle(girdi);
  if (!n) return sonuc(tur, n, { kod: 'bos', mesaj: 'Numara boş.' });
  if (!/^\d+$/.test(n)) return sonuc(tur, n, { kod: 'karakter', mesaj: 'Numara sadece rakamlardan oluşmalı.' });
  if (n.length !== 11) return sonuc(tur, n, { kod: 'uzunluk', mesaj: `11 hane olmalı, ${n.length} hane girildi.` });
  if (n[0] === '0') return sonuc(tur, n, { kod: 'ilk-hane', mesaj: 'İlk hane 0 olamaz.' });
  if (tur === 'ykn' && !n.startsWith('99')) {
    return sonuc(tur, n, { kod: 'ykn-oneki', mesaj: 'Yabancı kimlik numarası 99 ile başlar.' });
  }
  const beklenen = tcknKontrolHaneleri(n.slice(0, 9));
  if (n[9] !== beklenen[0]) {
    return sonuc(tur, n, { kod: 'onuncu-hane', mesaj: `10. hane ${beklenen[0]} olmalı, ${n[9]} girildi.` });
  }
  if (n[10] !== beklenen[1]) {
    return sonuc(tur, n, { kod: 'on-birinci-hane', mesaj: `11. hane ${beklenen[1]} olmalı, ${n[10]} girildi.` });
  }
  return sonuc(tur, n);
}

/**
 * T.C. kimlik numarası algoritma kontrolü.
 *
 * Kurallar: 11 hane, ilk hane 0 değil; 10. hane = ((1,3,5,7,9. haneler) * 7 -
 * (2,4,6,8. haneler)) mod 10; 11. hane = ilk 10 hanenin toplamı mod 10.
 */
export function tcknDogrula(girdi: string): KimlikSonucu {
  return onBirHaneliKontrol('tckn', girdi);
}

export function tcknGecerliMi(girdi: string): boolean {
  return tcknDogrula(girdi).gecerli;
}

/** Yabancı kimlik numarası (99 ile başlar, TCKN ile aynı algoritma). */
export function yknDogrula(girdi: string): KimlikSonucu {
  return onBirHaneliKontrol('ykn', girdi);
}

/** İlk 9 haneden VKN'nin 10. (kontrol) hanesini hesaplar. */
export function vknKontrolHanesi(ilkDokuz: string): string {
  if (!/^\d{9}$/.test(ilkDokuz)) throw new RangeError('9 haneli rakam bekleniyor');
  let toplam = 0;
  for (let i = 0; i < 9; i++) {
    const t = (hane(ilkDokuz, i) + 9 - i) % 10;
    let v = (t * 2 ** (9 - i)) % 9;
    if (t !== 0 && v === 0) v = 9;
    toplam += v;
  }
  return String((10 - (toplam % 10)) % 10);
}

/**
 * Vergi kimlik numarası (10 hane, tüzel kişiler) algoritma kontrolü.
 * Şahıslar için vergi numarası olarak TCKN kullanılır; onu `tcknDogrula` ile kontrol edin.
 */
export function vknDogrula(girdi: string): KimlikSonucu {
  const n = numaraTemizle(girdi);
  if (!n) return sonuc('vkn', n, { kod: 'bos', mesaj: 'Numara boş.' });
  if (!/^\d+$/.test(n)) return sonuc('vkn', n, { kod: 'karakter', mesaj: 'Numara sadece rakamlardan oluşmalı.' });
  if (n.length !== 10) return sonuc('vkn', n, { kod: 'uzunluk', mesaj: `10 hane olmalı, ${n.length} hane girildi.` });
  const beklenen = vknKontrolHanesi(n.slice(0, 9));
  if (n[9] !== beklenen) {
    return sonuc('vkn', n, { kod: 'kontrol-hanesi', mesaj: `Son hane ${beklenen} olmalı, ${n[9]} girildi.` });
  }
  return sonuc('vkn', n);
}

export function vknGecerliMi(girdi: string): boolean {
  return vknDogrula(girdi).gecerli;
}

export interface KimlikTanimSonucu {
  /** Uzunluğa ve öneke göre tahmin edilen tür. Belirlenemezse undefined. */
  tur?: KimlikTuru;
  gecerli: boolean;
  numara: string;
  aciklama: string;
  hata?: KimlikHatasi;
}

const TUR_ADI: Record<KimlikTuru, string> = {
  tckn: 'T.C. kimlik numarası',
  ykn: 'yabancı kimlik numarası',
  vkn: 'vergi kimlik numarası',
};

/**
 * Numaranın TCKN, YKN ya da VKN olduğunu bulur ve doğrular.
 * 10 hane: VKN. 11 hane ve 99 ile başlıyor: YKN. Diğer 11 hane: TCKN.
 */
export function kimlikNoTanimla(girdi: string): KimlikTanimSonucu {
  const n = numaraTemizle(girdi);
  if (!/^\d+$/.test(n)) {
    return { gecerli: false, numara: n, aciklama: 'Numara sadece rakamlardan oluşmalı.' };
  }
  let s: KimlikSonucu;
  if (n.length === 10) s = vknDogrula(n);
  else if (n.length === 11 && n.startsWith('99')) s = yknDogrula(n);
  else if (n.length === 11) s = tcknDogrula(n);
  else {
    return {
      gecerli: false,
      numara: n,
      aciklama: `${n.length} hane: ne TCKN/YKN (11 hane) ne VKN (10 hane).`,
    };
  }
  const ad = TUR_ADI[s.tur];
  return {
    tur: s.tur,
    gecerli: s.gecerli,
    numara: n,
    aciklama: s.gecerli ? `Geçerli ${ad}.` : `Geçersiz ${ad}: ${s.hata?.mesaj}`,
    ...(s.hata ? { hata: s.hata } : {}),
  };
}

export interface TestUretSecenekleri {
  /** Varsayılan Math.random. Testlerde sabit sonuç için verin. */
  rastgele?: () => number;
}

function rastgeleHaneler(adet: number, ilkSifirOlmasin: boolean, r: () => number): string {
  let s = '';
  for (let i = 0; i < adet; i++) {
    const alt = i === 0 && ilkSifirOlmasin ? 1 : 0;
    s += String(alt + Math.floor(r() * (10 - alt)));
  }
  return s;
}

/**
 * Algoritmaya uyan TEST amaçlı TCKN üretir. Gerçek bir kişiye ait olup
 * olmadığı bilinmez; yazılım testi dışında kullanmayın.
 */
export function tcknTestUret(s: TestUretSecenekleri = {}): string {
  const r = s.rastgele ?? Math.random;
  let ilk = rastgeleHaneler(9, true, r);
  // 99 öneki yabancı kimliğe ayrıldığı için TCKN üretirken kullanma.
  if (ilk.startsWith('99')) ilk = `98${ilk.slice(2)}`;
  return ilk + tcknKontrolHaneleri(ilk);
}

/** TEST amaçlı yabancı kimlik numarası (99 ile başlar). */
export function yknTestUret(s: TestUretSecenekleri = {}): string {
  const r = s.rastgele ?? Math.random;
  const ilk = `99${rastgeleHaneler(7, false, r)}`;
  return ilk + tcknKontrolHaneleri(ilk);
}

/** TEST amaçlı VKN üretir. */
export function vknTestUret(s: TestUretSecenekleri = {}): string {
  const r = s.rastgele ?? Math.random;
  const ilk = rastgeleHaneler(9, false, r);
  return ilk + vknKontrolHanesi(ilk);
}
