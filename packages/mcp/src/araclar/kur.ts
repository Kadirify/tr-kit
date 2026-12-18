import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { dovizCevir, tcmbKur, type FetchFn } from '@kadirify/tr-kit';
import { z } from 'zod';
import { aracKaydet, tarihSemasi } from '../arac.js';

const para = z.string().regex(/^[A-Za-z]{2,3}$/).describe('Para birimi kodu: USD, EUR, GBP, TRY (TL)...');

export function kurAraclari(s: McpServer, fetch?: FetchFn): void {
  const f = fetch ? { fetch } : {};

  aracKaydet(
    s,
    'kur',
    {
      ad: 'tcmb_kur',
      baslik: 'TCMB döviz kurları',
      aciklama:
        'TCMB gösterge kurlarını getirir (döviz/efektif alış-satış). İNTERNET GEREKİR. Hafta sonu, tatil ya da 15.30 öncesi için önceki yayım gününün kuru döner ve bu belirtilir. ' +
        '/ Central Bank of Turkey exchange rates.',
      girdi: {
        tarih: tarihSemasi.optional().describe('Tarih (verilmezse bugün).'),
        kodlar: z.array(para).max(30).optional().describe('Yalnız bu dövizler (ör. ["USD","EUR"]).'),
      },
      calistir: async ({ tarih, kodlar }) => {
        const r = await tcmbKur(tarih, { ...(kodlar ? { kodlar } : {}), ...f });
        const usd = r.kurlar.find((k) => k.kod === 'USD');
        return {
          veri: { ...r },
          ozet: `${r.yayimTarihi} TCMB kurları${usd ? ` (USD alış ${usd.dovizAlis})` : ''}.${r.uyari ? ` ${r.uyari}` : ''}`,
        };
      },
    },
    { internet: true },
  );

  aracKaydet(
    s,
    'kur',
    {
      ad: 'doviz_cevir',
      baslik: 'TCMB kuruyla döviz çevir',
      aciklama:
        'Tutarı TCMB kuruyla çevirir (döviz↔TL ya da döviz↔döviz). Faturada genellikle döviz alış kuru kullanılır. İNTERNET GEREKİR. ' +
        'Sonucu yazıyla yazmak için ardından tutar_yaziyla kullanın. / Currency conversion at CBRT rate.',
      girdi: {
        tutar: z.number().min(0).max(1e15),
        kaynak: para,
        hedef: para.default('TRY'),
        tarih: tarihSemasi.optional(),
        kur_turu: z.enum(['dovizAlis', 'dovizSatis', 'efektifAlis', 'efektifSatis']).default('dovizAlis'),
      },
      calistir: async ({ tutar, kaynak, hedef, tarih, kur_turu }) => {
        const r = await dovizCevir(tutar, kaynak, hedef, { ...(tarih ? { tarih } : {}), kurTuru: kur_turu, ...f });
        return {
          veri: { ...r },
          ozet: `${tutar} ${r.kaynakPara} = ${r.sonuc} ${r.hedefPara} (kur ${r.kur}, ${r.yayimTarihi}).${r.uyari ? ` ${r.uyari}` : ''}`,
        };
      },
    },
    { internet: true },
  );
}
