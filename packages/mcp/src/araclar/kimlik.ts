import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  kimlikNoTanimla,
  tcknDogrula,
  tcknTestUret,
  vknDogrula,
  vknTestUret,
  yknTestUret,
} from '@kadirify/tr-kit';
import { z } from 'zod';
import { aracKaydet } from '../arac.js';

const numara = z.string().min(1).max(40).describe('Numara; boşluk ve tire olabilir. Number, separators allowed.');

export function kimlikAraclari(s: McpServer): void {
  aracKaydet(s, 'kimlik', {
    ad: 'tckn_dogrula',
    baslik: 'TC kimlik no doğrula',
    aciklama:
      'T.C. kimlik numarasını algoritmayla doğrular (11 hane, 10. ve 11. hane kuralları) ve hangi kuralın bozulduğunu söyler. ' +
      'Kişinin gerçekten var olup olmadığını SORGULAMAZ. / Validates a Turkish national ID number (TCKN) checksum.',
    girdi: { numara },
    calistir: ({ numara }) => {
      const r = tcknDogrula(numara);
      return { veri: { ...r }, ozet: r.gecerli ? 'Geçerli TC kimlik numarası.' : `Geçersiz: ${r.hata?.mesaj}` };
    },
  });

  aracKaydet(s, 'kimlik', {
    ad: 'vkn_dogrula',
    baslik: 'Vergi kimlik no doğrula',
    aciklama:
      '10 haneli vergi kimlik numarasını (VKN, tüzel kişiler) algoritmayla doğrular. Şahısların vergi numarası TCKN\'dir. ' +
      'GİB kaydını SORGULAMAZ. / Validates a 10-digit Turkish tax ID (VKN) checksum.',
    girdi: { numara },
    calistir: ({ numara }) => {
      const r = vknDogrula(numara);
      return { veri: { ...r }, ozet: r.gecerli ? 'Geçerli vergi kimlik numarası.' : `Geçersiz: ${r.hata?.mesaj}` };
    },
  });

  aracKaydet(s, 'kimlik', {
    ad: 'kimlik_no_tanimla',
    baslik: 'Kimlik/vergi numarası türünü bul',
    aciklama:
      'Bir numaranın TCKN, yabancı kimlik no (YKN, 99 ile başlar) ya da VKN olduğunu bulur ve doğrular. ' +
      'Türü bilinmeyen numaralar için bunu kullanın. / Detects whether a number is TCKN, YKN or VKN and validates it.',
    girdi: { numara },
    calistir: ({ numara }) => {
      const r = kimlikNoTanimla(numara);
      return { veri: { ...r }, ozet: r.aciklama };
    },
  });

  aracKaydet(
    s,
    'kimlik',
    {
      ad: 'test_kimlik_no_uret',
      baslik: 'Test kimlik/vergi numarası üret',
      aciklama:
        'Yazılım testi için algoritmaya uyan TCKN, YKN ya da VKN üretir. Üretilen numaraların gerçek kişilere ait olup olmadığı bilinmez; ' +
        'yalnızca test verisi olarak kullanılmalıdır. / Generates checksum-valid TEST IDs for software testing.',
      girdi: {
        tur: z.enum(['tckn', 'ykn', 'vkn']).default('tckn').describe('Numara türü.'),
        adet: z.number().int().min(1).max(50).default(1).describe('Kaç tane (1-50).'),
      },
      calistir: ({ tur, adet }) => {
        const uret = tur === 'vkn' ? vknTestUret : tur === 'ykn' ? yknTestUret : tcknTestUret;
        const numaralar = Array.from({ length: adet }, () => uret());
        return { veri: { tur, numaralar, uyari: 'Yalnızca test verisi.' } };
      },
    },
    { tekrarlanabilir: false },
  );
}
