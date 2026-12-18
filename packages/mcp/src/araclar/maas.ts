import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  asgariUcret,
  bruttenNete,
  ihbarTazminati,
  kidemTazminati,
  nettenBrute,
  yillikIzin,
} from '@kadirify/tr-kit';
import { z } from 'zod';
import { aracKaydet, tarihSemasi, vergiYili, vergiYiliSemasi } from '../arac.js';

const ucret = z.number().positive().max(1e9);
const tesvik = z
  .number()
  .min(0)
  .max(10)
  .default(0)
  .describe('İşveren SGK teşvik indirimi, puan (ör. imalatta 5, diğer sektörlerde 2). Bilinmiyorsa 0.');
const bilgi = 'Bilgi amaçlıdır; engellilik indirimi, BES ve yan ödemeler dahil değildir.';

export function maasAraclari(s: McpServer): void {
  aracKaydet(s, 'maas', {
    ad: 'brutten_nete',
    baslik: 'Brütten nete maaş',
    aciklama:
      'Aylık brüt maaştan ay ay net maaşı, SGK, gelir vergisi (kümülatif), damga vergisi, asgari ücret istisnası ve işveren maliyetini hesaplar. ' +
      `Gelir vergisi dilimi yükseldikçe net maaş yıl içinde düşer. ${bilgi} / Turkish gross-to-net payroll.`,
    girdi: {
      brut: ucret.describe('Aylık brüt maaş (TL).'),
      yil: vergiYiliSemasi,
      tesvik_puani: tesvik,
      ay: z.number().int().min(1).max(12).optional().describe('Yalnız bu ayın ayrıntısı (verilmezse 12 ay).'),
    },
    calistir: ({ brut, yil, tesvik_puani, ay }) => {
      const r = bruttenNete(brut, vergiYili(yil), { tesvikPuani: tesvik_puani });
      const aylar = ay ? [r.aylar[ay - 1]!] : r.aylar;
      const ilk = r.aylar[0]!;
      return {
        veri: { yil: r.yil, yillik: r.yillik, aylar, uyarilar: r.uyarilar, kaynak: r.parametreler.kaynak },
        ozet: ay
          ? `${ay}. ay net ${aylar[0]!.net} TL, işveren maliyeti ${aylar[0]!.isverenMaliyeti} TL.`
          : `Ocak net ${ilk.net} TL, Aralık net ${r.aylar[11]!.net} TL; yıllık net ${r.yillik.net} TL.`,
      };
    },
  });

  aracKaydet(s, 'maas', {
    ad: 'netten_brute',
    baslik: 'Netten brüte maaş',
    aciklama:
      'Çalışanın eline belirli bir net geçmesi için gereken brüt maaşı bulur (verilen ay için; kümülatif vergi nedeniyle ilerleyen aylarda gereken brüt artar). ' +
      `${bilgi} / Net-to-gross salary.`,
    girdi: {
      net: ucret.describe('Hedef aylık net (TL).'),
      yil: vergiYiliSemasi,
      ay: z.number().int().min(1).max(12).default(1),
      tesvik_puani: tesvik,
    },
    calistir: ({ net, yil, ay, tesvik_puani }) => {
      const r = nettenBrute(net, vergiYili(yil), ay, { tesvikPuani: tesvik_puani });
      return { veri: { ...r }, ozet: `${r.ay}. ayda ${net} TL net için brüt ${r.brut} TL; işveren maliyeti ${r.bordro.isverenMaliyeti} TL.` };
    },
  });

  aracKaydet(s, 'maas', {
    ad: 'asgari_ucret',
    baslik: 'Asgari ücret',
    aciklama: 'Yılın brüt ve net asgari ücreti, SGK kesintileri ve işveren maliyeti (teşviksiz ve 5 puan teşvikli). / Turkish minimum wage.',
    girdi: { yil: vergiYiliSemasi },
    calistir: ({ yil }) => {
      const r = asgariUcret(vergiYili(yil));
      return { veri: { ...r }, ozet: `${r.yil}: brüt ${r.brut} TL, net ${r.net} TL.` };
    },
  });

  aracKaydet(s, 'maas', {
    ad: 'kidem_tazminati',
    baslik: 'Kıdem tazminatı',
    aciklama:
      'Kıdem tazminatını hesaplar: her yıl için 30 günlük brüt (giydirilmiş) ücret, fesih tarihindeki tavanla sınırlı; yalnız damga vergisi kesilir. ' +
      '1 yıldan az çalışmada hak doğmaz. Fesih nedeninin hak kazandırdığı varsayılır. Bilgi amaçlıdır. / Turkish severance pay.',
    girdi: {
      giris: tarihSemasi.describe('İşe giriş tarihi.'),
      cikis: tarihSemasi.describe('İşten çıkış (fesih) tarihi.'),
      brut_ucret: ucret.describe('Son aylık brüt giydirilmiş ücret (düzenli yan ödemeler dahil).'),
    },
    calistir: ({ giris, cikis, brut_ucret }) => {
      const r = kidemTazminati(giris, cikis, brut_ucret);
      return {
        veri: { ...r },
        ozet: r.hakVar
          ? `Net kıdem tazminatı ${r.netTazminat} TL (brüt ${r.brutTazminat} TL${r.tavanUygulandi ? ', tavan uygulandı' : ''}).`
          : 'Kıdem tazminatı hakkı yok (1 yıldan az).',
      };
    },
  });

  aracKaydet(s, 'maas', {
    ad: 'ihbar_tazminati',
    baslik: 'İhbar süresi ve tazminatı',
    aciklama:
      'İhbar süresini (2-8 hafta, 4857 s.K. m.17) ve ihbar tazminatını hesaplar; gelir ve damga vergisi kesilir. ' +
      'Yıl içindeki kümülatif gelir vergisi matrahı verilirse vergi daha doğru olur. Bilgi amaçlıdır. / Notice period and pay in lieu.',
    girdi: {
      giris: tarihSemasi,
      cikis: tarihSemasi,
      brut_ucret: ucret.describe('Aylık brüt giydirilmiş ücret.'),
      kumulatif_matrah: z.number().min(0).optional().describe('O yıl çıkışa kadarki kümülatif gelir vergisi matrahı.'),
    },
    calistir: ({ giris, cikis, brut_ucret, kumulatif_matrah }) => {
      const r = ihbarTazminati(giris, cikis, brut_ucret, { kumulatifMatrah: kumulatif_matrah });
      return { veri: { ...r }, ozet: `İhbar süresi ${r.hafta} hafta; net ihbar tazminatı ${r.netTazminat} TL.` };
    },
  });

  aracKaydet(s, 'maas', {
    ad: 'yillik_izin',
    baslik: 'Yıllık izin hakkı',
    aciklama:
      'Kıdeme göre yıllık ücretli izin günü (4857 s.K. m.53): 1-5 yıl 14, 5-15 yıl 20, 15+ yıl 26 gün; 18 yaş ve altı ile 50 yaş ve üzerine en az 20 gün. / Annual leave entitlement.',
    girdi: {
      giris: tarihSemasi,
      tarih: tarihSemasi.optional().describe('Hesap tarihi (verilmezse bugün).'),
      dogum: tarihSemasi.optional().describe('Doğum tarihi (yaş kuralı için).'),
    },
    calistir: ({ giris, tarih, dogum }) => {
      const r = yillikIzin(giris, tarih ?? new Date().toISOString().slice(0, 10), dogum);
      return { veri: { ...r }, ozet: `${r.kidemYil} yıl kıdem: ${r.gun} gün yıllık izin.` };
    },
  });
}
