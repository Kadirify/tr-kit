/**
 * Ticaret: MERSİS numarası, e-Fatura ETTN ve fatura numarası, araç plakası.
 */
import { vknDogrula } from './kimlik';
import { IL_VERISI } from './veri/iller';

export interface MersisSonucu {
  gecerli: boolean;
  numara: string;
  /** 2-11. haneler, genellikle şirketin VKN'si. */
  vkn?: string;
  vknGecerli?: boolean;
  aciklama: string;
}

/**
 * MERSİS numarası biçim kontrolü: 16 hane, 0 ile başlar, 2-11. haneler VKN'dir.
 * Resmi bir kontrol hanesi algoritması yayımlanmadığından yalnızca biçim ve içindeki VKN kontrol edilir.
 */
export function mersisDogrula(girdi: string): MersisSonucu {
  const n = String(girdi ?? '').replace(/[\s-]/g, '');
  if (!/^\d{16}$/.test(n)) return { gecerli: false, numara: n, aciklama: `16 haneli rakam olmalı, ${n.length} karakter girildi.` };
  if (n[0] !== '0') return { gecerli: false, numara: n, aciklama: 'MERSİS numarası 0 ile başlar.' };
  const vkn = n.slice(1, 11);
  const vknGecerli = vknDogrula(vkn).gecerli;
  return {
    gecerli: true,
    numara: n,
    vkn,
    vknGecerli,
    aciklama: vknGecerli ? 'Biçim geçerli; içindeki VKN de geçerli.' : 'Biçim geçerli, ancak 2-11. hanelerdeki VKN algoritmaya uymuyor.',
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** e-Fatura/e-Arşiv ETTN (UUID) biçim kontrolü. */
export function ettnDogrula(girdi: string): { gecerli: boolean; ettn: string; surum?: number } {
  const e = String(girdi ?? '').trim();
  if (!UUID.test(e)) return { gecerli: false, ettn: e };
  return { gecerli: true, ettn: e.toUpperCase(), surum: parseInt(e[14]!, 16) };
}

/** Yeni ETTN (UUID v4, büyük harf). */
export function ettnUret(): string {
  return globalThis.crypto.randomUUID().toUpperCase();
}

export interface FaturaNoSonucu {
  gecerli: boolean;
  numara: string;
  seri?: string;
  yil?: number;
  sira?: number;
  aciklama: string;
}

/** e-Fatura/e-Arşiv numarası: 3 karakter seri + 4 hane yıl + 9 hane sıra = 16 karakter (ör. ABC2027000000001). */
export function faturaNoDogrula(girdi: string, s: { buYil?: number } = {}): FaturaNoSonucu {
  const n = String(girdi ?? '').trim().toUpperCase();
  const m = /^([A-Z0-9]{3})(\d{4})(\d{9})$/.exec(n);
  if (!m) return { gecerli: false, numara: n, aciklama: '16 karakter olmalı: 3 harf/rakam seri + 4 hane yıl + 9 hane sıra numarası.' };
  const yil = Number(m[2]);
  const sira = Number(m[3]);
  if (sira === 0) return { gecerli: false, numara: n, aciklama: 'Sıra numarası 000000001\'den başlar.' };
  const buYil = s.buYil ?? new Date().getFullYear();
  if (yil < 2010 || yil > buYil + 1) return { gecerli: false, numara: n, seri: m[1], yil, sira, aciklama: `Yıl kısmı (${yil}) olağan dışı.` };
  return { gecerli: true, numara: n, seri: m[1], yil, sira, aciklama: 'Biçim geçerli.' };
}

export interface PlakaSonucu {
  gecerli: boolean;
  plaka: string;
  /** Okunur biçim: 34 ABC 123 */
  bicimli?: string;
  il?: string;
  ilKodu?: number;
  harfler?: string;
  rakamlar?: string;
  aciklama: string;
}

/**
 * Türk sivil araç plakası: il kodu (01-81) + 1-3 harf + 2-5 rakam.
 * Geçerli kalıplar: 1 harf + 4-5 rakam, 2 harf + 3-4 rakam, 3 harf + 2-3 rakam.
 * Türkçe karakterli harfler (Ç, Ğ, İ, Ö, Ş, Ü) kullanılmaz.
 */
export function plakaDogrula(girdi: string): PlakaSonucu {
  const p = String(girdi ?? '').replace(/[\s-]/g, '').toUpperCase();
  const m = /^(\d{2})([A-Z]{1,3})(\d{2,5})$/.exec(p);
  if (!m) return { gecerli: false, plaka: p, aciklama: 'Biçim: il kodu + 1-3 harf + 2-5 rakam (ör. 34 ABC 123).' };
  const [, kod, harf, rakam] = m as unknown as [string, string, string, string];
  const ilKodu = Number(kod);
  const il = IL_VERISI[ilKodu - 1]?.[1];
  const temel = { plaka: p, bicimli: `${kod} ${harf} ${rakam}`, ilKodu, harfler: harf, rakamlar: rakam };
  if (!il) return { gecerli: false, ...temel, aciklama: `Geçersiz il kodu: ${kod} (01-81 olmalı).` };
  const uygun =
    (harf.length === 1 && rakam.length >= 4 && rakam.length <= 5) ||
    (harf.length === 2 && rakam.length >= 3 && rakam.length <= 4) ||
    (harf.length === 3 && rakam.length >= 2 && rakam.length <= 3);
  if (!uygun) {
    return { gecerli: false, ...temel, il, aciklama: `${harf.length} harfle ${rakam.length} rakam kullanılmaz.` };
  }
  return { gecerli: true, ...temel, il, aciklama: `${il} plakası.` };
}
