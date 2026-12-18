import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { BOLGE_ADLARI, ilBul, ilceAra, ilceler, iller, telefonCoz } from '@kadirify/tr-kit';
import { z } from 'zod';
import { aracKaydet } from '../arac.js';

const bolge = z
  .enum(['marmara', 'ege', 'akdeniz', 'ic-anadolu', 'karadeniz', 'dogu-anadolu', 'guneydogu-anadolu'])
  .optional()
  .describe('Coğrafi bölge.');

export function adresAraclari(s: McpServer): void {
  aracKaydet(s, 'adres', {
    ad: 'il_bilgisi',
    baslik: 'İl bilgisi / il listesi',
    aciklama:
      'İli plaka kodundan (34), adından ("sanliurfa") ya da sabit hat alan kodundan (0312) bulur: plaka, alan kodları, bölge, büyükşehir, ilçe sayısı. ' +
      'Sorgu verilmezse 81 il (istenirse bölgeye göre). / Turkish province by plate code, name or phone area code.',
    girdi: { sorgu: z.string().max(40).optional().describe('Plaka, il adı ya da alan kodu.'), bolge },
    calistir: ({ sorgu, bolge }) => {
      if (sorgu) {
        const il = ilBul(sorgu);
        if (!il) throw new Error(`İl bulunamadı: ${sorgu}`);
        return { veri: { ...il, bolgeAdi: BOLGE_ADLARI[il.bolge] }, ozet: `${il.plakaKodu} ${il.ad} (${BOLGE_ADLARI[il.bolge]}).` };
      }
      const liste = iller(bolge);
      return { veri: { adet: liste.length, iller: liste } };
    },
  });

  aracKaydet(s, 'adres', {
    ad: 'ilceler',
    baslik: 'İlçe listesi',
    aciklama: 'Bir ilin ilçelerini Türk alfabesine göre listeler (973 ilçe, GİB verisi). / Districts of a province.',
    girdi: { il: z.string().min(1).max(40).describe('İl adı ya da plaka kodu.') },
    calistir: ({ il }) => {
      const bulunan = ilBul(il);
      const liste = ilceler(il);
      return { veri: { il: bulunan?.ad, adet: liste.length, ilceler: liste } };
    },
  });

  aracKaydet(s, 'adres', {
    ad: 'ilce_ara',
    baslik: 'İlçe ara',
    aciklama: 'İlçe adına göre hangi ilde olduğunu bulur ("Kadıköy" → İstanbul). / Finds which province a district belongs to.',
    girdi: { ilce: z.string().min(2).max(60) },
    calistir: ({ ilce }) => {
      const sonuc = ilceAra(ilce);
      return { veri: { adet: sonuc.length, sonuc }, ozet: sonuc.length ? sonuc.slice(0, 5).map((x) => `${x.ilce}/${x.il}`).join(', ') : 'Bulunamadı.' };
    },
  });

  aracKaydet(s, 'adres', {
    ad: 'telefon_coz',
    baslik: 'Telefon numarası çözümle',
    aciklama:
      'Türkiye telefon numarasını doğrular ve türünü bulur: mobil, sabit hat (hangi il), 0800, 0850, 0900, 444; E.164 (+90...) ve okunur biçim döner. ' +
      'Numara taşıma nedeniyle mobil operatör söylenmez. / Parses and validates a Turkish phone number.',
    girdi: { numara: z.string().min(3).max(30) },
    calistir: ({ numara }) => {
      const r = telefonCoz(numara);
      return { veri: { ...r }, ozet: `${r.gecerli ? 'Geçerli' : 'Geçersiz'}: ${r.aciklama}${r.bicimli ? ` ${r.bicimli}` : ''}` };
    },
  });
}
