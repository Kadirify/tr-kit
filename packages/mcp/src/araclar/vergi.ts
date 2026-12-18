import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  DAMGA_ORANLARI,
  TEVKIFAT_KODLARI,
  VERGI_DAIRELERI_TARIHI,
  damgaVergisi,
  gelirVergisi,
  kdvHesapla,
  kdvTevkifat,
  serbestMeslekMakbuzu,
  stopajHesapla,
  tevkifatKoduBul,
  vergiDaireleri,
  vergiDairesiAra,
} from '@kadirify/tr-kit';
import { z } from 'zod';
import { aracKaydet, vergiYili, vergiYiliSemasi } from '../arac.js';

const tutar = z.number().min(0).max(1e15).describe('Tutar (TL).');
const kdvOrani = z.number().min(0).max(100).default(20).describe('KDV oranı, yüzde: 0, 1, 10, 20.');
const bilgi = 'Sonuç bilgi amaçlıdır.';

export function vergiAraclari(s: McpServer): void {
  aracKaydet(s, 'vergi', {
    ad: 'kdv_hesapla',
    baslik: 'KDV hesapla',
    aciklama:
      'KDV ekler ya da KDV dahil tutardan ayırır; matrah, KDV ve toplamı kuruşa yuvarlı verir. / Adds or extracts Turkish VAT (KDV).',
    girdi: { tutar, oran: kdvOrani, dahil: z.boolean().default(false).describe('Tutar KDV dahil mi?') },
    calistir: ({ tutar, oran, dahil }) => {
      const r = kdvHesapla(tutar, oran, dahil);
      return { veri: { ...r }, ozet: `Matrah ${r.matrah}, KDV ${r.kdv}, toplam ${r.toplam}.` };
    },
  });

  aracKaydet(s, 'vergi', {
    ad: 'kdv_tevkifat',
    baslik: 'KDV tevkifatı hesapla',
    aciklama:
      'Tevkifatlı faturada alıcının ödeyeceği (tevkif edilen) ve satıcıya ödenecek KDV\'yi hesaplar. Tevkifat "9/10" gibi oran ya da e-Fatura kodu ("606") olarak verilir; ' +
      'iş türünü bilmiyorsanız önce tevkifat_kodlari ile arayın. / Turkish VAT withholding calculation.',
    girdi: {
      matrah: tutar.describe('KDV hariç tutar.'),
      kdv_orani: kdvOrani,
      tevkifat: z.string().min(3).max(10).describe('Oran ("9/10") ya da kod ("606").'),
      yil: vergiYiliSemasi,
    },
    calistir: ({ matrah, kdv_orani, tevkifat, yil }) => {
      const r = kdvTevkifat(matrah, kdv_orani, tevkifat, vergiYili(yil));
      return { veri: { ...r }, ozet: `Tevkif edilen KDV ${r.tevkifEdilenKdv}, satıcıya ödenecek ${r.odenecek}.${r.uyari ? ` ${r.uyari}` : ''}` };
    },
  });

  aracKaydet(s, 'vergi', {
    ad: 'tevkifat_kodlari',
    baslik: 'KDV tevkifat kodları',
    aciklama: 'e-Fatura KDV tevkifat kodlarını ve oranlarını listeler ya da iş türüne/koda göre arar ("temizlik", "işgücü", "606"). / VAT withholding codes.',
    girdi: { sorgu: z.string().max(60).optional() },
    calistir: ({ sorgu }) => {
      const liste = sorgu ? tevkifatKoduBul(sorgu) : [...TEVKIFAT_KODLARI];
      return { veri: { adet: liste.length, kodlar: liste, kaynak: 'KDV GUT I/C-2.1.3, son kontrol Kasım 2026' } };
    },
  });

  aracKaydet(s, 'vergi', {
    ad: 'gelir_vergisi',
    baslik: 'Gelir vergisi (tarife)',
    aciklama:
      'Yıllık matrah için gelir vergisini dilim dilim hesaplar (GVK m.103). Ücret ve ücret dışı gelirlerde 3. dilim farklıdır. Ortalama ve marjinal oranı verir. ' +
      `${bilgi} / Turkish income tax by brackets.`,
    girdi: {
      matrah: tutar.describe('Yıllık vergi matrahı (TL).'),
      yil: vergiYiliSemasi,
      tur: z.enum(['ucret', 'ucretDisi']).default('ucret').describe('Ücret geliri mi, diğer (kira, serbest meslek, ticari) mi?'),
    },
    calistir: ({ matrah, yil, tur }) => {
      const r = gelirVergisi(matrah, vergiYili(yil), tur);
      return { veri: { ...r }, ozet: `Vergi ${r.vergi} TL (ortalama %${(r.ortalamaOran * 100).toFixed(2)}, marjinal %${r.marjinalOran * 100}).` };
    },
  });

  aracKaydet(s, 'vergi', {
    ad: 'stopaj_hesapla',
    baslik: 'Stopaj hesapla',
    aciklama:
      'Gelir vergisi stopajını hesaplar; brütten nete ya da netten brüte. Tür: serbest-meslek (%20), kira (%20, gerçek kişiden işyeri kirası), ' +
      'yillara-yaygin-insaat (%5) ya da özel oran. / Withholding tax gross/net.',
    girdi: {
      tutar,
      tur: z.enum(['serbest-meslek', 'kira', 'yillara-yaygin-insaat']).optional(),
      oran: z.number().min(0).max(99).optional().describe('Özel oran, yüzde (tür yerine).'),
      netten: z.boolean().default(false).describe('Tutar net mi? (net kira gibi)'),
    },
    calistir: ({ tutar, tur, oran, netten }) => {
      const o = oran ?? tur;
      if (o === undefined) throw new Error('tur ya da oran gerekli');
      const r = stopajHesapla(tutar, o, netten);
      return { veri: { ...r }, ozet: `Brüt ${r.brut}, stopaj ${r.stopaj}, net ${r.net}.` };
    },
  });

  aracKaydet(s, 'vergi', {
    ad: 'serbest_meslek_makbuzu',
    baslik: 'Serbest meslek makbuzu',
    aciklama:
      'Serbest meslek makbuzu tutarları: brüt, %20 stopaj, net, KDV ve müşteriden tahsil edilecek tutar. Netten brüte de çevirir. ' +
      'Karşı taraf stopaj yükümlüsü değilse (bireysel müşteri) stopajli=false. / Freelancer receipt (SMM) amounts.',
    girdi: {
      tutar,
      netten: z.boolean().default(false),
      kdv_orani: kdvOrani,
      stopajli: z.boolean().default(true).describe('Karşı taraf stopaj kesiyor mu (şirket/kurum)?'),
    },
    calistir: ({ tutar, netten, kdv_orani, stopajli }) => {
      const r = serbestMeslekMakbuzu(tutar, { netten, kdvOrani: kdv_orani, stopajli });
      return { veri: { ...r }, ozet: `Brüt ${r.brut}, stopaj ${r.stopaj}, net ${r.net}, KDV ${r.kdv}, tahsil edilecek ${r.tahsilEdilecek}.` };
    },
  });

  aracKaydet(s, 'vergi', {
    ad: 'damga_vergisi',
    baslik: 'Damga vergisi',
    aciklama:
      `Damga vergisini hesaplar. Türler: ${Object.entries(DAMGA_ORANLARI)
        .map(([k, v]) => `${k} (binde ${Math.round(v.oran * 100000) / 100})`)
        .join(', ')}. Azami tutar ve nüsha sayısı uygulanır; kira için aylık kira ve ay sayısı verilebilir. ${bilgi} / Stamp duty.`,
    girdi: {
      tutar: tutar.describe('Sözleşme bedeli (kirada aylık kira, kira_ay ile).'),
      tur: z.enum(['sozlesme', 'kira', 'ihale', 'ucret', 'makbuz']).default('sozlesme'),
      nusha: z.number().int().min(1).max(20).default(1).describe('İmzalı nüsha sayısı (her nüsha ayrı vergilenir).'),
      kira_ay: z.number().int().min(1).max(600).optional().describe('Kira sözleşmesinin süresi (ay).'),
      yil: vergiYiliSemasi,
    },
    calistir: ({ tutar, tur, nusha, kira_ay, yil }) => {
      const r = damgaVergisi(tutar, tur, { nusha, kiraAy: kira_ay, yil: vergiYili(yil) });
      return { veri: { ...r }, ozet: `Damga vergisi ${r.toplam} TL${r.azamiUygulandi ? ' (azami tutar uygulandı)' : ''}.` };
    },
  });

  aracKaydet(s, 'vergi', {
    ad: 'vergi_dairesi_ara',
    baslik: 'Vergi dairesi ara',
    aciklama:
      'Vergi dairesini adına ya da 6 haneli koduna göre arar, ya da bir ilin bütün vergi dairelerini listeler (860 daire, GİB verisi). / Turkish tax offices.',
    girdi: {
      sorgu: z.string().max(60).optional().describe('Daire adı ya da kodu ("kadıköy", "034272").'),
      il: z.string().max(40).optional().describe('İl adı ya da plaka (bütün daireleri listelemek için).'),
    },
    calistir: ({ sorgu, il }) => {
      if (!sorgu && !il) throw new Error('sorgu ya da il gerekli');
      let liste = sorgu ? vergiDairesiAra(sorgu, 50) : vergiDaireleri(il!);
      if (sorgu && il) {
        const ilinkiler = new Set(vergiDaireleri(il).map((x) => x.kod));
        liste = liste.filter((x) => ilinkiler.has(x.kod));
      }
      return {
        veri: { adet: liste.length, daireler: liste, veriTarihi: VERGI_DAIRELERI_TARIHI },
        ozet: liste.length ? liste.slice(0, 5).map((x) => `${x.kod} ${x.ad}`).join('; ') : 'Bulunamadı.',
      };
    },
  });
}
