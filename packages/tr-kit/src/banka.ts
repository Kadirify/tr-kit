/**
 * Banka ve ödeme: IBAN (iban-tr paketinden), banka arama ve kart numarası kontrolü.
 */
import { BANKALAR, LISTE_TARIHI, bankaBul as ibanTrBankaBul } from 'iban-tr';
import type { Banka, KurumTuru } from 'iban-tr';
import { asciiCevir, kucukHarf } from './metin';

export {
  BANKALAR,
  IBAN_UZUNLUGU,
  LISTE_TARIHI,
  ibanBicimle,
  ibanDogrula,
  ibanGecerliMi,
  ibanMaskele,
  ibanParcala,
  ibanTemizle,
  ibanUret,
} from 'iban-tr';
export type {
  Banka,
  DogrulamaSonucu as IbanDogrulamaSonucu,
  HataKodu as IbanHataKodu,
  IbanParcalari,
  KurumTuru,
  MaskeSecenekleri,
} from 'iban-tr';

function aramaHali(s: string): string {
  return asciiCevir(kucukHarf(s)).replace(/[^a-z0-9]+/g, ' ').trim();
}

/**
 * Banka arar: IBAN, IBAN banka kodu ('00062'), EFT kodu ('0062') ya da ad
 * ('garanti', 'ziraat'). Ad ile aramada birden fazla sonuç dönebilir.
 */
export function bankaAra(sorgu: string): Banka[] {
  const q = String(sorgu ?? '').trim();
  if (!q) return [];
  const kodla = ibanTrBankaBul(q);
  if (kodla) return [kodla];
  if (/^[\d\s]+$/.test(q)) return [];
  const aranan = aramaHali(q);
  return BANKALAR.filter(
    (b) => aramaHali(b.ad).includes(aranan) || aramaHali(b.kisaAd).includes(aranan),
  );
}

/** Banka listesi, istenirse kurum türüne göre süzülmüş. */
export function bankaListesi(tur?: KurumTuru): { tarih: string; bankalar: Banka[] } {
  return { tarih: LISTE_TARIHI, bankalar: tur ? BANKALAR.filter((b) => b.tur === tur) : [...BANKALAR] };
}

export type KartMarkasi = 'visa' | 'mastercard' | 'troy' | 'amex' | 'bilinmiyor';

export interface KartSonucu {
  gecerli: boolean;
  /** Sadece ilk 6 ve son 4 hane açık: 4543 60** **** 1234 */
  maskeli: string;
  marka: KartMarkasi;
  uzunluk: number;
  hata?: { kod: 'bos' | 'karakter' | 'uzunluk' | 'luhn'; mesaj: string };
}

/** Luhn (mod 10) kontrolü. */
export function luhnGecerliMi(rakamlar: string): boolean {
  if (!/^\d+$/.test(rakamlar)) return false;
  let toplam = 0;
  let ikiKat = false;
  for (let i = rakamlar.length - 1; i >= 0; i--) {
    let d = rakamlar.charCodeAt(i) - 48;
    if (ikiKat) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    toplam += d;
    ikiKat = !ikiKat;
  }
  return toplam % 10 === 0;
}

function kartMarkasi(n: string): KartMarkasi {
  if (n.startsWith('9792')) return 'troy';
  if (/^3[47]/.test(n)) return 'amex';
  if (n.startsWith('4')) return 'visa';
  const ilk2 = Number(n.slice(0, 2));
  const ilk4 = Number(n.slice(0, 4));
  if ((ilk2 >= 51 && ilk2 <= 55) || (ilk4 >= 2221 && ilk4 <= 2720)) return 'mastercard';
  return 'bilinmiyor';
}

function kartMaskele(n: string): string {
  if (n.length < 10) return '*'.repeat(n.length);
  const acik = n.slice(0, 6) + '*'.repeat(n.length - 10) + n.slice(-4);
  return acik.replace(/(.{4})/g, '$1 ').trim();
}

/**
 * Kart numarasının biçimini ve Luhn kontrol hanesini doğrular, markayı bulur.
 * Numaranın açık hali sonuçta yer almaz, sadece maskeli hali döner.
 * Kartın gerçekten var olduğunu ya da aktif olduğunu söylemez.
 */
export function kartDogrula(girdi: string): KartSonucu {
  const n = String(girdi ?? '').replace(/[\s-]/g, '');
  const temel = { maskeli: kartMaskele(n.replace(/\D/g, '')), marka: kartMarkasi(n), uzunluk: n.length };
  if (!n) return { gecerli: false, ...temel, hata: { kod: 'bos', mesaj: 'Kart numarası boş.' } };
  if (!/^\d+$/.test(n)) {
    return { gecerli: false, ...temel, hata: { kod: 'karakter', mesaj: 'Kart numarası sadece rakam içermeli.' } };
  }
  if (n.length < 12 || n.length > 19) {
    return { gecerli: false, ...temel, hata: { kod: 'uzunluk', mesaj: `12-19 hane olmalı, ${n.length} hane girildi.` } };
  }
  if (!luhnGecerliMi(n)) {
    return { gecerli: false, ...temel, hata: { kod: 'luhn', mesaj: 'Kontrol hanesi (Luhn) tutmuyor.' } };
  }
  return { gecerli: true, ...temel };
}
