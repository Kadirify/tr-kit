/** Kuruşa yuvarlar (yarım yukarı). */
export function kurus(x: number): number {
  return Math.round((x + Math.sign(x) * Number.EPSILON) * 100) / 100;
}

/** Arama için sadeleştirir: küçük harf, Türkçe karakterler ASCII, fazla boşluk yok. */
export function aramaMetni(s: string): string {
  return s
    .replace(/I/g, 'ı')
    .replace(/İ/g, 'i')
    .toLowerCase()
    .replace(/[çğıöşüâîû]/g, (h) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' })[h] ?? h)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function tarihMetni(t: string | Date | undefined): string {
  if (t === undefined) return new Date().toISOString().slice(0, 10);
  if (t instanceof Date) return t.toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) throw new RangeError('Tarih YYYY-AA-GG biçiminde olmalı');
  return t;
}
