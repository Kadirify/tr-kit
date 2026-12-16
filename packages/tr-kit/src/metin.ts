/**
 * Türkçe metin işlemleri: i/İ ve ı/I'yı doğru çeviren harf dönüşümleri,
 * slug, ASCII'ye çevirme ve Türk alfabesine göre sıralama.
 */

export type HarfBicimi = 'buyuk' | 'kucuk' | 'baslik' | 'cumle';

/** "istanbul" -> "İSTANBUL" (JavaScript'in varsayılanı "ISTANBUL" verir). */
export function buyukHarf(metin: string): string {
  return metin.toLocaleUpperCase('tr-TR');
}

/** "IŞIK" -> "ışık" (JavaScript'in varsayılanı "işik" verir). */
export function kucukHarf(metin: string): string {
  return metin.toLocaleLowerCase('tr-TR');
}

/** Her kelimenin ilk harfi büyük: "ılık İZMİR akşamı" -> "Ilık İzmir Akşamı". */
export function baslikHarf(metin: string): string {
  return kucukHarf(metin).replace(/(^|[\s\-'’("“])(\p{L})/gu, (_, on: string, h: string) => on + buyukHarf(h));
}

/** Sadece cümlenin ilk harfi büyük. */
export function cumleHarf(metin: string): string {
  const k = kucukHarf(metin);
  return k.replace(/\p{L}/u, (h) => buyukHarf(h));
}

export function harfCevir(metin: string, bicim: HarfBicimi): string {
  switch (bicim) {
    case 'buyuk':
      return buyukHarf(metin);
    case 'kucuk':
      return kucukHarf(metin);
    case 'baslik':
      return baslikHarf(metin);
    case 'cumle':
      return cumleHarf(metin);
  }
}

const ASCII: Record<string, string> = {
  ç: 'c', Ç: 'C', ğ: 'g', Ğ: 'G', ı: 'i', İ: 'I', ö: 'o', Ö: 'O', ş: 's', Ş: 'S', ü: 'u', Ü: 'U',
  â: 'a', Â: 'A', î: 'i', Î: 'I', û: 'u', Û: 'U',
};

/** Türkçe karakterleri ASCII karşılığına çevirir: "Çağrı Şahin" -> "Cagri Sahin". */
export function asciiCevir(metin: string): string {
  return metin.replace(/[çÇğĞıİöÖşŞüÜâÂîÎûÛ]/g, (h) => ASCII[h] ?? h);
}

export interface SlugSecenekleri {
  /** Ayırıcı, varsayılan "-". */
  ayirici?: string;
  /** En fazla uzunluk; kelime ortasından kesmez. */
  enFazla?: number;
}

/** URL'ye uygun kısa ad: "Çağrı Şahin'in Yazıları!" -> "cagri-sahinin-yazilari". */
export function slugUret(metin: string, s: SlugSecenekleri = {}): string {
  const ayirici = s.ayirici ?? '-';
  let sonuc = asciiCevir(kucukHarf(metin))
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ayirici)
    .split(ayirici)
    .filter(Boolean)
    .join(ayirici);
  if (s.enFazla && sonuc.length > s.enFazla) {
    const kesik = sonuc.slice(0, s.enFazla);
    const sinirda = sonuc.startsWith(ayirici, s.enFazla);
    const son = kesik.lastIndexOf(ayirici);
    sonuc = sinirda || son <= 0 ? kesik : kesik.slice(0, son);
  }
  return sonuc;
}

const SIRALAYICI = new Intl.Collator('tr-TR', { sensitivity: 'base', numeric: true });

/** Türk alfabesine göre karşılaştırma (ç, ğ, ı, ö, ş, ü doğru yerde). Array.sort için. */
export function turkceKarsilastir(a: string, b: string): number {
  return SIRALAYICI.compare(a, b);
}

/** Listenin Türk alfabesine göre sıralanmış kopyası. */
export function turkceSirala(liste: readonly string[], ters = false): string[] {
  const kopya = [...liste].sort(turkceKarsilastir);
  return ters ? kopya.reverse() : kopya;
}
