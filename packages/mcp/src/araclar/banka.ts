import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  LISTE_TARIHI,
  bankaAra,
  bankaListesi,
  ibanBicimle,
  ibanDogrula,
  ibanMaskele,
  ibanParcala,
  ibanUret,
  kartDogrula,
} from '@kadirify/tr-kit';
import { z } from 'zod';
import { aracKaydet } from '../arac.js';

const iban = z.string().min(1).max(60).describe('IBAN; boşluklu ya da boşluksuz. Turkish IBAN.');

export function bankaAraclari(s: McpServer): void {
  aracKaydet(s, 'banka', {
    ad: 'iban_dogrula',
    baslik: 'IBAN doğrula',
    aciklama:
      'Türk IBAN\'ını doğrular (uzunluk, ülke, kontrol haneleri), bankasını bulur, biçimli ve maskeli halini ve parçalarını döner. ' +
      'Hesabın var olduğunu SORGULAMAZ. / Validates a Turkish IBAN and identifies the bank.',
    girdi: { iban },
    calistir: ({ iban }) => {
      const r = ibanDogrula(iban);
      const uzunlukTamam = r.iban.length === 26;
      const veri = {
        ...r,
        ...(uzunlukTamam ? { bicimli: ibanBicimle(r.iban), maskeli: ibanMaskele(r.iban), parcalar: ibanParcala(r.iban) } : {}),
        bankaListesiTarihi: LISTE_TARIHI,
      };
      const ozet = r.gecerli
        ? `Geçerli IBAN${r.banka ? ` — ${r.banka.ad}` : ''}.${r.uyari ? ` ${r.uyari}` : ''}`
        : `Geçersiz IBAN: ${r.hata?.mesaj}`;
      return { veri, ozet };
    },
  });

  aracKaydet(s, 'banka', {
    ad: 'iban_bicimle',
    baslik: 'IBAN biçimle / maskele',
    aciklama:
      'IBAN\'ı 4\'erli gruplar halinde yazar ya da paylaşım için maskeler (TR33 **** ... **13 26). / Formats or masks an IBAN.',
    girdi: {
      iban,
      maskele: z.boolean().default(false).describe('Maskelensin mi?'),
      son: z.number().int().min(0).max(10).optional().describe('Maskede sonda açık kalacak karakter sayısı (varsayılan 4).'),
    },
    calistir: ({ iban, maskele, son }) => {
      const sonuc = maskele ? ibanMaskele(iban, son === undefined ? {} : { son }) : ibanBicimle(iban);
      return { veri: { sonuc }, ozet: sonuc };
    },
  });

  aracKaydet(s, 'banka', {
    ad: 'banka_ara',
    baslik: 'Banka ara',
    aciklama:
      'Bankayı adına (ör. "garanti", "ziraat katılım"), EFT koduna (0062), IBAN banka koduna (00062) ya da IBAN\'a göre bulur. ' +
      'Ad, kısa ad, EFT kodu ve kurum türü döner. / Finds Turkish banks by name, EFT code or IBAN.',
    girdi: { sorgu: z.string().min(1).max(80).describe('Banka adı, kodu ya da IBAN.') },
    calistir: ({ sorgu }) => {
      const bankalar = bankaAra(sorgu);
      return {
        veri: { bankalar, adet: bankalar.length, listeTarihi: LISTE_TARIHI },
        ozet: bankalar.length ? `${bankalar.length} sonuç.` : 'Eşleşen banka bulunamadı.',
      };
    },
  });

  aracKaydet(s, 'banka', {
    ad: 'banka_listesi',
    baslik: 'Banka listesi',
    aciklama:
      'Türkiye\'deki bankaların ve ödeme kuruluşlarının EFT kodlarıyla listesi; istenirse türe göre süzülür. / Lists Turkish banks with EFT codes.',
    girdi: {
      tur: z
        .enum(['banka', 'katilim', 'kalkinma-yatirim', 'elektronik-para', 'diger'])
        .optional()
        .describe('Kurum türü: banka (mevduat), katilim, kalkinma-yatirim, elektronik-para, diger.'),
    },
    calistir: ({ tur }) => {
      const r = bankaListesi(tur);
      return { veri: { listeTarihi: r.tarih, adet: r.bankalar.length, bankalar: r.bankalar } };
    },
  });

  aracKaydet(s, 'banka', {
    ad: 'kart_dogrula',
    baslik: 'Kart numarası kontrolü',
    aciklama:
      'Kredi/banka kartı numarasının biçimini ve Luhn kontrol hanesini doğrular, markayı (Visa, Mastercard, Troy, Amex) bulur. ' +
      'Numaranın açık hali çıktıda yer almaz, yalnızca maskeli hali döner. Kartın var/aktif olduğunu SORGULAMAZ. ' +
      '/ Checks card number format and Luhn digit; output is masked.',
    girdi: { numara: z.string().min(1).max(40).describe('Kart numarası.') },
    calistir: ({ numara }) => {
      const r = kartDogrula(numara);
      return { veri: { ...r }, ozet: r.gecerli ? `Biçim geçerli (${r.marka}).` : `Geçersiz: ${r.hata?.mesaj}` };
    },
  });

  aracKaydet(
    s,
    'banka',
    {
      ad: 'test_iban_uret',
      baslik: 'Test IBAN üret',
      aciklama:
        'Yazılım testi için kontrol hanesi doğru IBAN üretir; gerçek bir hesaba karşılık gelmez. / Generates checksum-valid TEST IBANs.',
      girdi: {
        banka: z.string().max(10).optional().describe('EFT ya da IBAN banka kodu (ör. 0062). Verilmezse rastgele banka.'),
        adet: z.number().int().min(1).max(50).default(1),
      },
      calistir: ({ banka, adet }) => {
        const ibanlar = Array.from({ length: adet }, () => ibanBicimle(ibanUret(banka ? { banka } : {})));
        return { veri: { ibanlar, uyari: 'Yalnızca test verisi.' } };
      },
    },
    { tekrarlanabilir: false },
  );
}
