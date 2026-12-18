import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ettnDogrula, ettnUret, faturaNoDogrula, mersisDogrula, plakaDogrula } from '@kadirify/tr-kit';
import { z } from 'zod';
import { aracKaydet } from '../arac.js';

export function ticaretAraclari(s: McpServer): void {
  aracKaydet(s, 'ticaret', {
    ad: 'mersis_dogrula',
    baslik: 'MERSİS numarası kontrolü',
    aciklama:
      'MERSİS numarasının biçimini (16 hane, 0 ile başlar) ve içindeki VKN\'yi (2-11. haneler) kontrol eder. Kaydı SORGULAMAZ. / Validates a Turkish MERSIS company number format.',
    girdi: { numara: z.string().min(1).max(30) },
    calistir: ({ numara }) => {
      const r = mersisDogrula(numara);
      return { veri: { ...r }, ozet: r.aciklama };
    },
  });

  aracKaydet(
    s,
    'ticaret',
    {
      ad: 'ettn',
      baslik: 'e-Fatura ETTN doğrula / üret',
      aciklama: 'e-Fatura/e-Arşiv ETTN (UUID) biçimini doğrular ya da yeni ETTN üretir. / Validates or generates an e-invoice UUID (ETTN).',
      girdi: {
        islem: z.enum(['dogrula', 'uret']),
        ettn: z.string().max(50).optional().describe('"dogrula" için ETTN.'),
      },
      calistir: ({ islem, ettn }) => {
        if (islem === 'uret') {
          const yeni = ettnUret();
          return { veri: { ettn: yeni }, ozet: yeni };
        }
        if (!ettn) throw new Error('"dogrula" için ettn gerekli');
        const r = ettnDogrula(ettn);
        return { veri: { ...r }, ozet: r.gecerli ? 'Geçerli ETTN.' : 'Geçersiz ETTN biçimi.' };
      },
    },
    { tekrarlanabilir: false },
  );

  aracKaydet(s, 'ticaret', {
    ad: 'fatura_no_dogrula',
    baslik: 'e-Fatura numarası kontrolü',
    aciklama:
      'e-Fatura/e-Arşiv fatura numarasının biçimini kontrol eder: 3 karakter seri + 4 hane yıl + 9 hane sıra (ör. ABC2027000000001). / Validates e-invoice number format.',
    girdi: { numara: z.string().min(1).max(30) },
    calistir: ({ numara }) => {
      const r = faturaNoDogrula(numara);
      return { veri: { ...r }, ozet: r.aciklama };
    },
  });

  aracKaydet(s, 'ticaret', {
    ad: 'plaka_dogrula',
    baslik: 'Araç plakası kontrolü',
    aciklama:
      'Türk araç plakasının biçimini (il kodu + 1-3 harf + 2-5 rakam) doğrular, ili bulur ve okunur biçimde yazar (34 ABC 123). Ruhsat/sahip SORGULAMAZ. / Validates a Turkish licence plate.',
    girdi: { plaka: z.string().min(1).max(20) },
    calistir: ({ plaka }) => {
      const r = plakaDogrula(plaka);
      return { veri: { ...r }, ozet: `${r.gecerli ? 'Geçerli' : 'Geçersiz'}: ${r.aciklama}` };
    },
  });
}
