import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { faizHesapla, gecikmeZammi } from '@kadirify/tr-kit';
import { z } from 'zod';
import { aracKaydet, tarihSemasi } from '../arac.js';

const anapara = z.number().positive().max(1e15).describe('Anapara (TL).');

export function faizAraclari(s: McpServer): void {
  aracKaydet(s, 'faiz', {
    ad: 'faiz_hesapla',
    baslik: 'Yasal / ticari temerrüt faizi',
    aciklama:
      'Temerrüt faizini hesaplar; oran değişen dönemleri ayrı ayrı hesaplar. tur "yasal": 3095 s.K. m.1 kanuni faiz (2024-06-01\'den %24, 2026-07-31\'den %31). ' +
      'tur "ticari": avans faizi (2026: %39,75), sözleşmede oran yoksa ticari işlerde. Basit faiz, yıl 365 gün. Bilgi amaçlıdır. / Statutory default interest.',
    girdi: {
      anapara,
      baslangic: tarihSemasi.describe('Temerrüt (faiz başlangıç) tarihi.'),
      bitis: tarihSemasi.describe('Ödeme / hesap tarihi.'),
      tur: z.enum(['yasal', 'ticari']).default('yasal'),
    },
    calistir: ({ anapara, baslangic, bitis, tur }) => {
      const r = faizHesapla(anapara, baslangic, bitis, tur);
      return { veri: { ...r }, ozet: `${r.gun} gün faiz ${r.faiz} TL, toplam ${r.toplam} TL.` };
    },
  });

  aracKaydet(s, 'faiz', {
    ad: 'gecikme_zammi',
    baslik: 'Gecikme zammı (kamu alacağı)',
    aciklama:
      'Vergi ve SGK gibi kamu alacakları için 6183 s.K. m.51 gecikme zammını hesaplar (aylık %3,2, 27.11.2026\'dan; öncesi %3,7 ve %4,5). ' +
      'Ay kesirleri günlük hesaplanır. Vade hafta sonu/tatile denk gelirse ilk iş gününe kaydırılır (VUK m.18). Bilgi amaçlıdır. / Late payment surcharge on public receivables.',
    girdi: {
      anapara,
      vade: tarihSemasi.describe('Son ödeme (vade) tarihi.'),
      odeme: tarihSemasi.describe('Ödeme tarihi.'),
      vade_kaydir: z.boolean().default(true).describe('Tatile denk gelen vade ilk iş gününe kaysın mı?'),
    },
    calistir: ({ anapara, vade, odeme, vade_kaydir }) => {
      const r = gecikmeZammi(anapara, vade, odeme, { vadeKaydir: vade_kaydir });
      return { veri: { ...r }, ozet: `${r.gun} gün gecikme: ${r.gecikmeZammi} TL gecikme zammı, toplam ${r.toplam} TL.${r.sonOdemeGunu !== r.vade ? ` Vade ${r.sonOdemeGunu} tarihine kaydırıldı.` : ''}` };
    },
  });
}
