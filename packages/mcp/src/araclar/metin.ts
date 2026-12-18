import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { asciiCevir, harfCevir, slugUret, turkceSirala } from '@kadirify/tr-kit';
import { z } from 'zod';
import { aracKaydet } from '../arac.js';

const metin = z.string().max(20_000);

export function metinAraclari(s: McpServer): void {
  aracKaydet(s, 'metin', {
    ad: 'harf_cevir',
    baslik: 'Türkçe büyük/küçük harf',
    aciklama:
      'Türkçe kurallarla harf dönüşümü: i→İ, ı→I doğru çevrilir ("istanbul" → "İSTANBUL", "IŞIK" → "ışık"). ' +
      'bicim: buyuk, kucuk, baslik (her kelime büyük), cumle. / Turkish-aware case conversion.',
    girdi: { metin, bicim: z.enum(['buyuk', 'kucuk', 'baslik', 'cumle']) },
    calistir: ({ metin, bicim }) => {
      const sonuc = harfCevir(metin, bicim);
      return { veri: { sonuc }, ozet: sonuc };
    },
  });

  aracKaydet(s, 'metin', {
    ad: 'slug_uret',
    baslik: 'Slug üret',
    aciklama: 'Metinden URL/dosya adı için kısa ad üretir: "Çağrı Şahin\'in Yazıları!" → "cagri-sahinin-yazilari". / URL slug from Turkish text.',
    girdi: {
      metin: metin.min(1),
      ayirici: z.string().min(1).max(3).optional().describe('Ayırıcı, varsayılan "-".'),
      en_fazla: z.number().int().min(1).max(500).optional().describe('En fazla uzunluk (kelime ortasından kesmez).'),
    },
    calistir: ({ metin, ayirici, en_fazla }) => {
      const sonuc = slugUret(metin, { ayirici, enFazla: en_fazla });
      return { veri: { sonuc }, ozet: sonuc };
    },
  });

  aracKaydet(s, 'metin', {
    ad: 'ascii_cevir',
    baslik: 'Türkçe karakterleri ASCII\'ye çevir',
    aciklama: 'ç, ğ, ı, İ, ö, ş, ü ve şapkalı harfleri ASCII karşılığına çevirir, büyük/küçük harfi korur. / Transliterates Turkish letters to ASCII.',
    girdi: { metin },
    calistir: ({ metin }) => {
      const sonuc = asciiCevir(metin);
      return { veri: { sonuc }, ozet: sonuc };
    },
  });

  aracKaydet(s, 'metin', {
    ad: 'turkce_sirala',
    baslik: 'Türk alfabesine göre sırala',
    aciklama: 'Listeyi Türk alfabesine göre sıralar (c, ç, ... ı, i, ... o, ö, ... s, ş, ... u, ü); sayılar doğal sırada. / Sorts a list in Turkish alphabetical order.',
    girdi: {
      liste: z.array(z.string().max(1000)).min(1).max(5000),
      ters: z.boolean().default(false).describe('Z\'den A\'ya.'),
    },
    calistir: ({ liste, ters }) => ({ veri: { sonuc: turkceSirala(liste, ters) } }),
  });
}
