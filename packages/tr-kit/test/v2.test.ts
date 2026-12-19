import { describe, expect, it } from 'vitest';
import {
  asgariUcret,
  bruttenNete,
  damgaVergisi,
  dovizCevir,
  ettnDogrula,
  ettnUret,
  faizHesapla,
  faturaNoDogrula,
  gecikmeZammi,
  gelirVergisi,
  ihbarSuresi,
  ilBul,
  ilceAra,
  ilceler,
  iller,
  kdvHesapla,
  kdvTevkifat,
  kidemTazminati,
  mersisDogrula,
  nettenBrute,
  plakaDogrula,
  serbestMeslekMakbuzu,
  stopajHesapla,
  tcmbKur,
  tcmbXmlCoz,
  telefonCoz,
  vergiDaireleri,
  vergiDairesiAra,
  yillikIzin,
  type FetchFn,
} from '../src';

describe('adres', () => {
  it('81 il, 973 ilçe, 7 bölge', () => {
    const liste = iller();
    expect(liste).toHaveLength(81);
    expect(liste.reduce((t, i) => t + i.ilceSayisi, 0)).toBe(973);
    expect(new Set(liste.map((i) => i.bolge)).size).toBe(7);
    expect(liste.filter((i) => i.buyuksehir)).toHaveLength(30);
  });

  it('il plaka, ad ve alan koduyla bulunur', () => {
    expect(ilBul(34)?.ad).toBe('İstanbul');
    expect(ilBul('06')?.ad).toBe('Ankara');
    expect(ilBul('sanliurfa')?.plaka).toBe(63);
    expect(ilBul('ŞANLIURFA')?.plaka).toBe(63);
    expect(ilBul('0216')?.ad).toBe('İstanbul');
    expect(ilBul('332')?.ad).toBe('Konya');
    expect(ilBul('uzay')).toBeUndefined();
  });

  it('İstanbul 39 ilçe, kaldırılan ilçe yok, güncel adlar', () => {
    const ist = ilceler('İstanbul');
    expect(ist).toHaveLength(39);
    expect(ist).not.toContain('Eminönü');
    expect(ist).toContain('Eyüpsultan');
    expect(ilceAra('Kadıköy')[0]).toEqual({ ilce: 'Kadıköy', il: 'İstanbul', plaka: 34 });
  });

  it('telefon', () => {
    expect(telefonCoz('0532 123 45 67')).toMatchObject({ gecerli: true, tur: 'mobil', e164: '+905321234567' });
    expect(telefonCoz('+90 (312) 555 12 12')).toMatchObject({ tur: 'sabit', il: 'Ankara', bicimli: '0312 555 12 12' });
    expect(telefonCoz('0850 222 00 00').tur).toBe('ulusal');
    expect(telefonCoz('444 1 234').tur).toBe('kisa-numara');
    expect(telefonCoz('0999 123 45 67').gecerli).toBe(false);
    expect(telefonCoz('0532 123').gecerli).toBe(false);
  });
});

describe('vergi', () => {
  it('KDV ekleme ve ayırma', () => {
    expect(kdvHesapla(1000, 20)).toEqual({ matrah: 1000, oran: 20, kdv: 200, toplam: 1200 });
    expect(kdvHesapla(1200, 20, true)).toEqual({ matrah: 1000, oran: 20, kdv: 200, toplam: 1200 });
    expect(kdvHesapla(110, 10, true).matrah).toBe(100);
    expect(() => kdvHesapla(100, 120)).toThrow(RangeError);
  });

  it('tevkifat: oran ve kodla aynı sonuç', () => {
    const a = kdvTevkifat(100_000, 20, '9/10');
    expect(a).toMatchObject({ kdv: 20_000, tevkifEdilenKdv: 18_000, saticiyaKdv: 2000, odenecek: 102_000 });
    expect(kdvTevkifat(100_000, 20, '606')).toEqual(a);
    expect(kdvTevkifat(100_000, 20, '601').tevkifat).toBe('4/10');
    expect(kdvTevkifat(5000, 20, '5/10', 2026).uyari).toContain('12000');
    expect(() => kdvTevkifat(100, 20, '999')).toThrow();
  });

  it('gelir vergisi 2026 ücret tarifesi', () => {
    // 190.000 × %15 + 210.000 × %20 + 100.000 × %27 = 28.500 + 42.000 + 27.000
    expect(gelirVergisi(500_000, 2026).vergi).toBe(97_500);
    // 1.500.000'a kadar: 28.500 + 42.000 + 1.100.000 × %27 = 367.500
    expect(gelirVergisi(1_500_000, 2026, 'ucret').vergi).toBe(367_500);
    // Ücret dışı: 3. dilim 1.000.000'da biter
    expect(gelirVergisi(1_500_000, 2026, 'ucretDisi').vergi).toBe(28_500 + 42_000 + 162_000 + 175_000);
    expect(gelirVergisi(100_000, 2025).vergi).toBe(15_000);
    expect(() => gelirVergisi(100, 2031)).toThrow(/2031/);
  });

  it('stopaj ve serbest meslek makbuzu', () => {
    expect(stopajHesapla(16_000, 'kira', true)).toEqual({ brut: 20_000, oran: 20, stopaj: 4000, net: 16_000 });
    expect(serbestMeslekMakbuzu(10_000)).toMatchObject({ stopaj: 2000, net: 8000, kdv: 2000, tahsilEdilecek: 10_000 });
    expect(serbestMeslekMakbuzu(10_000, { stopajli: false })).toMatchObject({ stopaj: 0, tahsilEdilecek: 12_000 });
  });

  it('damga vergisi, azami tutar ve nüsha', () => {
    expect(damgaVergisi(1_000_000).vergi).toBe(9480);
    expect(damgaVergisi(1_000_000, 'sozlesme', { nusha: 2 }).toplam).toBe(18_960);
    expect(damgaVergisi(20_000, 'kira', { kiraAy: 12 })).toMatchObject({ matrah: 240_000, vergi: 453.6 });
    const buyuk = damgaVergisi(1e13);
    expect(buyuk).toMatchObject({ vergi: 29_115_961.1, azamiUygulandi: true });
  });

  it('vergi daireleri', () => {
    expect(vergiDairesiAra('034272')[0]).toMatchObject({ ad: 'Kadıköy Vergi Dairesi Müdürlüğü', il: 'İstanbul' });
    expect(vergiDairesiAra('kadıköy vergi dairesi')[0]?.kod).toBe('034272');
    expect(vergiDaireleri(34).length).toBeGreaterThan(30);
    expect(vergiDaireleri('Ankara').every((v) => v.plaka === 6)).toBe(true);
  });
});

describe('maaş', () => {
  it('2026 asgari ücret resmi tutarlarla aynı', () => {
    expect(asgariUcret(2026)).toMatchObject({
      brut: 33_030,
      net: 28_075.5,
      sgkIsci: 4624.2,
      issizlikIsci: 330.3,
      isverenMaliyeti: 40_874.63,
      isverenMaliyetiTesvikli: 39_223.13,
    });
  });

  it('asgari ücretli her ay resmi neti alır, vergi ödemez', () => {
    const b = bruttenNete(33_030, 2026);
    for (const a of b.aylar) {
      expect(a.net).toBe(28_075.5);
      expect(a.odenecekGelirVergisi).toBe(0);
      expect(a.odenecekDamgaVergisi).toBe(0);
    }
  });

  it('asgari ücret istisnası ve SGK tavanı', () => {
    const b = bruttenNete(80_000, 2026);
    const ocak = b.aylar[0]!;
    expect(ocak.gelirVergisi).toBe(10_200); // 68.000 × %15
    expect(ocak.gelirVergisiIstisnasi).toBe(4211.33); // 28.075,50 × %15
    expect(ocak.damgaIstisnasi).toBe(250.7); // 33.030 × binde 7,59
    expect(ocak.net).toBe(61_654.83);
    // Dilim atladıkça net düşer
    expect(b.aylar[11]!.net).toBeLessThan(ocak.net);
    const tavan = bruttenNete(400_000, 2026).aylar[0]!;
    expect(tavan.sgkMatrahi).toBe(297_270);
  });

  it('netten brüte, brütten nete ile tutarlı', () => {
    for (const ay of [1, 6, 12]) {
      const r = nettenBrute(50_000, 2026, ay);
      expect(r.bordro.net).toBeGreaterThanOrEqual(50_000);
      expect(r.bordro.net - 50_000).toBeLessThan(0.02);
    }
    expect(nettenBrute(50_000, 2026, 12).brut).toBeGreaterThan(nettenBrute(50_000, 2026, 1).brut);
  });

  it('kıdem tazminatı tavanı fesih tarihine göre', () => {
    const r = kidemTazminati('2018-03-15', '2026-09-30', 90_000);
    expect(r).toMatchObject({ tavan: 73_729.87, tavanUygulandi: true, sure: { yil: 8, ay: 6, gun: 15 } });
    expect(kidemTazminati('2018-03-15', '2026-03-15', 50_000)).toMatchObject({ tavan: 64_948.77, brutTazminat: 400_000 });
    expect(kidemTazminati('2026-01-01', '2026-06-30', 50_000)).toMatchObject({ hakVar: false, brutTazminat: 0 });
    expect(() => kidemTazminati('2020-01-01', '2027-02-01', 50_000)).toThrow(/2026-12-31/);
  });

  it('ihbar süresi ve yıllık izin', () => {
    expect(ihbarSuresi('2026-01-01', '2026-05-01').hafta).toBe(2);
    expect(ihbarSuresi('2025-01-01', '2026-01-01').hafta).toBe(4);
    expect(ihbarSuresi('2024-01-01', '2026-01-01').hafta).toBe(6);
    expect(ihbarSuresi('2020-01-01', '2026-01-01').hafta).toBe(8);
    expect(yillikIzin('2025-06-01', '2026-01-01').gun).toBe(0);
    expect(yillikIzin('2023-01-01', '2026-01-01').gun).toBe(14);
    expect(yillikIzin('2015-01-01', '2026-01-01').gun).toBe(20);
    expect(yillikIzin('2005-01-01', '2026-01-01').gun).toBe(26);
    expect(yillikIzin('2023-01-01', '2026-01-01', '1970-01-01')).toMatchObject({ gun: 20, yasNedeniyle20: true });
  });
});

describe('faiz', () => {
  it('yasal faiz oran değişiminde bölünür', () => {
    const r = faizHesapla(100_000, '2026-01-01', '2026-12-31');
    expect(r.donemler.map((d) => d.oran)).toEqual([24, 31]);
    expect(r.donemler[0]!.gun + r.donemler[1]!.gun).toBe(r.gun);
    // 100.000 × %24 × 211/365 + 100.000 × %31 × 153/365
    expect(r.faiz).toBe(26_868.49);
  });

  it('veri olmayan dönemde ticari faiz hata verir', () => {
    expect(() => faizHesapla(100, '2025-06-01', '2026-01-10', 'ticari')).toThrow(RangeError);
    expect(faizHesapla(100_000, '2026-01-01', '2026-02-01', 'ticari').faiz).toBe(kurus2(100_000 * 0.3975 * 31 / 365));
  });

  it('gecikme zammı: 27 Kasım 2026 oran değişimi', () => {
    const r = gecikmeZammi(10_000, '2026-10-30', '2026-12-15');
    expect(r.donemler.map((d) => [d.aylikOran, d.gun])).toEqual([[3.7, 27], [3.2, 19]]);
    expect(r.gecikmeZammi).toBe(535.67);
  });

  it('gecikme zammı: hafta sonuna denk gelen vade ilk iş gününe kayar (VUK m.18)', () => {
    // 31.10.2026 Cumartesi -> son ödeme 02.11.2026 Pazartesi, gecikme 03.11'den başlar.
    const r = gecikmeZammi(10_000, '2026-10-31', '2026-12-15');
    expect(r.sonOdemeGunu).toBe('2026-11-02');
    expect(r.donemler.map((d) => [d.aylikOran, d.gun])).toEqual([[3.7, 24], [3.2, 19]]);
    expect(r.gecikmeZammi).toBe(498.67);
    expect(r.uyarilar[0]).toContain('Cumartesi');
    expect(gecikmeZammi(10_000, '2026-10-31', '2026-12-15', { vadeKaydir: false }).gun).toBe(45);
    expect(gecikmeZammi(10_000, '2026-10-31', '2026-11-02').gecikmeZammi).toBe(0);
    expect(gecikmeZammi(10_000, '2026-12-15', '2026-12-15').gecikmeZammi).toBe(0);
  });
});

function kurus2(x: number) {
  return Math.round(x * 100) / 100;
}

describe('ticaret', () => {
  it('MERSİS', () => {
    expect(mersisDogrula('0879001756600015')).toMatchObject({ gecerli: true, vkn: '8790017566', vknGecerli: true });
    expect(mersisDogrula('1879001756600015').gecerli).toBe(false);
    expect(mersisDogrula('123').gecerli).toBe(false);
  });

  it('ETTN ve fatura numarası', () => {
    const e = ettnUret();
    expect(ettnDogrula(e)).toMatchObject({ gecerli: true, surum: 4 });
    expect(ettnDogrula('abc').gecerli).toBe(false);
    expect(faturaNoDogrula('ABC2026000000001', { buYil: 2026 })).toMatchObject({ gecerli: true, seri: 'ABC', yil: 2026, sira: 1 });
    expect(faturaNoDogrula('ABC2026000000000', { buYil: 2026 }).gecerli).toBe(false);
    expect(faturaNoDogrula('AB2026000000001').gecerli).toBe(false);
  });

  it('plaka', () => {
    expect(plakaDogrula('34abc123')).toMatchObject({ gecerli: true, bicimli: '34 ABC 123', il: 'İstanbul' });
    expect(plakaDogrula('06 A 1234').gecerli).toBe(true);
    expect(plakaDogrula('06 AB 12345').gecerli).toBe(false);
    expect(plakaDogrula('82 AB 123').gecerli).toBe(false);
  });
});

const ORNEK_XML = `<?xml version="1.0" encoding="UTF-8"?>
<Tarih_Date Tarih="18.12.2026" Date="12/18/2026" Bulten_No="2026/239">
  <Currency CrossOrder="0" Kod="USD" CurrencyCode="USD">
    <Unit>1</Unit><Isim>ABD DOLARI</Isim><CurrencyName>US DOLLAR</CurrencyName>
    <ForexBuying>51.2318</ForexBuying><ForexSelling>51.3241</ForexSelling>
    <BanknoteBuying>51.1959</BanknoteBuying><BanknoteSelling>51.4011</BanknoteSelling>
  </Currency>
  <Currency CrossOrder="9" Kod="EUR" CurrencyCode="EUR">
    <Unit>1</Unit><Isim>EURO</Isim><CurrencyName>EURO</CurrencyName>
    <ForexBuying>54.9333</ForexBuying><ForexSelling>55.0322</ForexSelling>
    <BanknoteBuying>54.8948</BanknoteBuying><BanknoteSelling>55.1148</BanknoteSelling>
  </Currency>
  <Currency CrossOrder="13" Kod="JPY" CurrencyCode="JPY">
    <Unit>100</Unit><Isim>JAPON YENİ</Isim><CurrencyName>JAPENESE YEN</CurrencyName>
    <ForexBuying>32.5</ForexBuying><ForexSelling>32.7</ForexSelling>
    <BanknoteBuying></BanknoteBuying><BanknoteSelling></BanknoteSelling>
  </Currency>
</Tarih_Date>`;

/** Sadece 18 Aralık 2026 dosyası var; diğer günler 404. */
const sahteFetch: FetchFn = async (url) => {
  const var_ = url.endsWith('/202612/18122026.xml');
  return { ok: var_, status: var_ ? 200 : 404, text: async () => (var_ ? ORNEK_XML : '') };
};

describe('TCMB kuru', () => {
  it('XML çözümler, boş alanlar null', () => {
    const c = tcmbXmlCoz(ORNEK_XML);
    expect(c.tarih).toBe('2026-12-18');
    expect(c.bulten).toBe('2026/239');
    expect(c.kurlar.find((k) => k.kod === 'JPY')).toMatchObject({ birim: 100, efektifAlis: null });
  });

  it('hafta sonu için önceki iş gününe gider ve söyler', async () => {
    const r = await tcmbKur('2026-12-20', { fetch: sahteFetch, kodlar: ['usd'] });
    expect(r.yayimTarihi).toBe('2026-12-18');
    expect(r.kurlar).toHaveLength(1);
    expect(r.uyari).toContain('2026-12-18');
  });

  it('döviz çevirme, birim ve çapraz kur', async () => {
    expect(await dovizCevir(1000, 'USD', 'TL', { tarih: '2026-12-18', fetch: sahteFetch })).toMatchObject({ sonuc: 51_231.8, kur: 51.2318 });
    expect((await dovizCevir(10_000, 'JPY', 'TRY', { tarih: '2026-12-18', fetch: sahteFetch })).sonuc).toBe(3250);
    const capraz = await dovizCevir(100, 'EUR', 'USD', { tarih: '2026-12-18', fetch: sahteFetch });
    expect(capraz.kur).toBeCloseTo(54.9333 / 51.2318, 5);
  });

  it('sunucu hatasında anlaşılır hata', async () => {
    const bozuk: FetchFn = async () => ({ ok: false, status: 500, text: async () => '' });
    await expect(tcmbKur('2026-12-18', { fetch: bozuk })).rejects.toThrow(/HTTP 500/);
  });
});
