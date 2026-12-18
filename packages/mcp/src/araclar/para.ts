import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  kisaGoster,
  sayiBicimle,
  siraSayisi,
  tutarAyir,
  tutarKontrol,
  tutarYaziyla,
  yazidanSayiya,
  yazidanTutar,
  yaziyla,
} from '@kadirify/tr-kit';
import { z } from 'zod';
import { aracKaydet } from '../arac.js';

const sayi = z
  .union([z.string().max(60), z.number()])
  .describe('Sayı ya da tutar. Metin olarak "1.250,75", "₺1.250,75" veya "1250.75" kabul edilir.');
const harf = z
  .enum(['baslik', 'kucuk', 'buyuk', 'cumle'])
  .optional()
  .describe('Harf biçimi: baslik (Bin İki Yüz), kucuk, buyuk (BİN İKİ YÜZ), cumle (Bin iki yüz).');

export function paraAraclari(s: McpServer): void {
  aracKaydet(s, 'para', {
    ad: 'tutar_yaziyla',
    baslik: 'Tutarı yazıyla yaz',
    aciklama:
      'Para tutarını Türkçe yazıya çevirir; fatura, çek, senet, makbuz için. "Yalnız ...dır" kalıbı, bitişik yazım ve #çerçeve# desteklenir. ' +
      'Kayan nokta hatası yoktur. / Converts a money amount to Turkish words (for invoices, cheques).',
    girdi: {
      tutar: sayi,
      para: z.enum(['TRY', 'USD', 'EUR', 'GBP', 'CHF', 'JPY']).default('TRY').describe('Para birimi.'),
      harf,
      yalniz: z.boolean().optional().describe('Faturadaki "Yalnız ... Türk Lirasıdır" kalıbı.'),
      bitisik: z.boolean().optional().describe('Kelimeler bitişik (çek/senette araya ekleme yapılamasın diye).'),
      cerceve: z.string().max(5).optional().describe('Başa ve sona konacak işaret, ör. "#".'),
      sifir_kurus: z.boolean().optional().describe('Kuruş sıfırsa da "Sıfır Kuruş" yazılsın.'),
    },
    calistir: ({ tutar, para, harf, yalniz, bitisik, cerceve, sifir_kurus }) => {
      const secenek = { para, harf, yalniz, bitisik, cerceve, sifirKurus: sifir_kurus };
      const yazi = tutarYaziyla(tutar, secenek);
      const p = tutarAyir(tutar, secenek);
      return { veri: { yazi, ana: p.ana.toString(), alt: p.alt, eksi: p.eksi, para }, ozet: yazi };
    },
  });

  aracKaydet(s, 'para', {
    ad: 'yazidan_tutar',
    baslik: 'Yazıyla tutarı rakama çevir',
    aciklama:
      'Yazıyla yazılmış tutarı rakama çevirir: "Bin İki Yüz Elli Türk Lirası Yetmiş Beş Kuruş" -> 1250.75. ' +
      'Bitişik, çerçeveli, "Yalnız ...dır" kalıplı ve Türkçe karaktersiz metinleri okur. / Parses a Turkish written amount.',
    girdi: { metin: z.string().min(1).max(500) },
    calistir: ({ metin }) => {
      const tutar = yazidanTutar(metin, { esnek: true });
      return { veri: { tutar, bicimli: sayiBicimle(tutar, { hane: 2 }) }, ozet: sayiBicimle(tutar, { hane: 2 }) };
    },
  });

  aracKaydet(s, 'para', {
    ad: 'tutar_kontrol',
    baslik: 'Rakam ve yazı tutarı eşleşiyor mu',
    aciklama:
      'Fatura, çek ya da senetteki rakamla yazılmış tutar ile yazıyla yazılmış tutarın aynı olup olmadığını kontrol eder, farkı söyler. ' +
      '/ Checks that the numeric and written amounts on a document match.',
    girdi: {
      rakam: sayi,
      yazi: z.string().min(1).max(500).describe('Yazıyla tutar.'),
    },
    calistir: ({ rakam, yazi }) => {
      const r = tutarKontrol(rakam, yazi);
      return {
        veri: { ...r },
        ozet: r.eslesiyor ? 'Tutarlar eşleşiyor.' : `Eşleşmiyor: rakam ${r.rakam}, yazı ${r.yazi}, fark ${r.fark}.`,
      };
    },
  });

  aracKaydet(s, 'para', {
    ad: 'sayi_yaziyla',
    baslik: 'Sayıyı yazıyla yaz',
    aciklama:
      'Sayıyı (para birimi olmadan) Türkçe yazıya çevirir: 1250 -> "bin iki yüz elli", 3,05 -> "üç virgül sıfır beş". ' +
      'sira=true ise sıra sayısı: 23 -> "yirmi üçüncü". / Number to Turkish words, or ordinal.',
    girdi: {
      sayi,
      sira: z.boolean().default(false).describe('Sıra sayısı olarak yaz (birinci, ikinci...).'),
      harf,
    },
    calistir: ({ sayi, sira, harf }) => {
      const yazi = sira ? siraSayisi(sayi, { harf: harf ?? 'kucuk' }) : yaziyla(sayi, { harf: harf ?? 'kucuk' });
      return { veri: { yazi }, ozet: yazi };
    },
  });

  aracKaydet(s, 'para', {
    ad: 'yazidan_sayi',
    baslik: 'Yazıyla sayıyı rakama çevir',
    aciklama: 'Yazıyla sayıyı rakama çevirir: "bin iki yüz elli" -> 1250. / Parses Turkish number words.',
    girdi: { metin: z.string().min(1).max(500) },
    calistir: ({ metin }) => {
      const s2 = yazidanSayiya(metin, { esnek: true });
      return { veri: { sayi: s2 }, ozet: String(s2) };
    },
  });

  aracKaydet(s, 'para', {
    ad: 'sayi_bicimle',
    baslik: 'Sayıyı Türkçe biçimle',
    aciklama:
      'Sayıyı Türkçe biçimde yazar: 1234567.89 -> "1.234.567,89"; para birimiyle "₺1.250,00"; kısa gösterim "1,25 milyon". ' +
      '/ Formats a number in Turkish locale.',
    girdi: {
      sayi: z.number().describe('Sayı.'),
      hane: z.number().int().min(0).max(8).optional().describe('Ondalık hane sayısı.'),
      para: z.string().max(4).optional().describe('Para birimi kodu: TRY, TL, USD, EUR...'),
      kisa: z.boolean().default(false).describe('Kısa gösterim (bin, milyon, milyar).'),
    },
    calistir: ({ sayi, hane, para, kisa }) => {
      const sonuc = kisa ? kisaGoster(sayi, hane ?? 2) : sayiBicimle(sayi, { hane, para });
      return { veri: { sonuc }, ozet: sonuc };
    },
  });
}
