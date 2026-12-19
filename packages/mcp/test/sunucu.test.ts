import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, describe, expect, it } from 'vitest';
import type { FetchFn } from '@kadirify/tr-kit';
import { MODULLER, modulleriOku, sunucuOlustur, type Modul } from '../src/index.js';

let kapat: (() => Promise<void>) | undefined;

const XML = `<Tarih_Date Tarih="18.12.2026" Date="12/18/2026" Bulten_No="2026/239"><Currency Kod="USD"><Unit>1</Unit><Isim>ABD DOLARI</Isim><ForexBuying>51.2318</ForexBuying><ForexSelling>51.3241</ForexSelling><BanknoteBuying>51.1959</BanknoteBuying><BanknoteSelling>51.4011</BanknoteSelling></Currency></Tarih_Date>`;
const sahteFetch: FetchFn = async (url) => {
  const var_ = url.endsWith('/18122026.xml');
  return { ok: var_, status: var_ ? 200 : 404, text: async () => (var_ ? XML : '') };
};

async function baglan(moduller?: Modul[]): Promise<Client> {
  const sunucu = sunucuOlustur({ ...(moduller ? { moduller } : {}), fetch: sahteFetch });
  const [a, b] = InMemoryTransport.createLinkedPair();
  const istemci = new Client({ name: 'test', version: '0' });
  await Promise.all([sunucu.connect(a), istemci.connect(b)]);
  kapat = async () => {
    await istemci.close();
    await sunucu.close();
  };
  return istemci;
}

afterEach(async () => {
  await kapat?.();
  kapat = undefined;
});

async function cagir(istemci: Client, name: string, args: Record<string, unknown>) {
  const r = await istemci.callTool({ name, arguments: args });
  return r as { isError?: boolean; structuredContent?: Record<string, unknown>; content: { type: string; text: string }[] };
}

describe('sunucu', () => {
  it('58 araç, hepsi salt okunur ve açıklamalı; yalnız kur araçları internete çıkar', async () => {
    const c = await baglan();
    const { tools } = await c.listTools();
    expect(tools).toHaveLength(58);
    expect(new Set(tools.map((t) => t.name)).size).toBe(58);
    for (const t of tools) {
      expect(t.description?.length).toBeGreaterThan(30);
      expect(t.annotations?.readOnlyHint).toBe(true);
      expect(t.annotations?.openWorldHint).toBe(['tcmb_kur', 'doviz_cevir'].includes(t.name));
      expect(t.name).toMatch(/^[a-z_]+$/);
    }
  });

  it('modül seçimi araç listesini daraltır', async () => {
    const c = await baglan(['kimlik']);
    const { tools } = await c.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(['arac_bul', 'kimlik_no_tanimla', 'tckn_dogrula', 'test_kimlik_no_uret', 'vkn_dogrula']);
  });

  it('modulleriOku', () => {
    expect(modulleriOku(undefined)).toEqual([...MODULLER]);
    expect(modulleriOku(' Kimlik , banka,kimlik')).toEqual(['kimlik', 'banka']);
    expect(modulleriOku('hepsi')).toEqual([...MODULLER]);
    expect(() => modulleriOku('kimlik,uzay')).toThrow(/uzay/);
  });
});

describe('araçlar', () => {
  it('tckn_dogrula yapılandırılmış sonuç ve özet döner', async () => {
    const c = await baglan();
    const r = await cagir(c, 'tckn_dogrula', { numara: '10000000147' });
    expect(r.structuredContent).toMatchObject({ gecerli: false, hata: { kod: 'on-birinci-hane' } });
    expect(r.content[0]?.text).toMatch(/^Geçersiz: 11\. hane 6 olmalı/);
  });

  it('iban_dogrula bankayı bulur', async () => {
    const c = await baglan();
    const iban = (await cagir(c, 'test_iban_uret', { banka: '0062' })).structuredContent?.ibanlar as string[];
    const r = await cagir(c, 'iban_dogrula', { iban: iban[0] });
    expect(r.structuredContent).toMatchObject({ gecerli: true, banka: { kisaAd: 'Garanti BBVA' } });
    expect(r.structuredContent?.maskeli).toContain('*');
  });

  it('kart_dogrula açık numarayı hiçbir çıktıda döndürmez', async () => {
    const c = await baglan();
    const r = await cagir(c, 'kart_dogrula', { numara: '4111111111111111' });
    expect(JSON.stringify(r)).not.toContain('4111111111111111');
    expect(r.structuredContent).toMatchObject({ gecerli: true, marka: 'visa' });
  });

  it('tutar_yaziyla bigint taşımadan JSON döner', async () => {
    const c = await baglan();
    const r = await cagir(c, 'tutar_yaziyla', { tutar: '1.250,75', yalniz: true });
    expect(r.structuredContent).toMatchObject({ ana: '1250', alt: 75 });
    expect(r.content[0]?.text).toContain('Yalnız');
  });

  it('tutar_kontrol farkı bulur', async () => {
    const c = await baglan();
    const r = await cagir(c, 'tutar_kontrol', { rakam: 1250, yazi: 'bin iki yüz' });
    expect(r.structuredContent).toMatchObject({ eslesiyor: false, fark: 50 });
  });

  it('is_gunu_hesapla: say ve ekle tutarlı', async () => {
    const c = await baglan();
    const e = await cagir(c, 'is_gunu_hesapla', { islem: 'ekle', tarih: '2027-04-20', gun: 5 });
    const sonuc = e.structuredContent?.sonuc as string;
    const s = await cagir(c, 'is_gunu_hesapla', { islem: 'say', tarih: '2027-04-20', bitis: sonuc });
    expect(s.structuredContent?.isGunu).toBe(5);
  });

  it('eksik parametrede anlaşılır hata döner', async () => {
    const c = await baglan();
    const r = await cagir(c, 'is_gunu_hesapla', { islem: 'say', tarih: '2027-04-20' });
    expect(r.isError).toBe(true);
    expect(r.content[0]?.text).toContain('bitis gerekli');
  });

  it('geçersiz tarih biçimini şema reddeder', async () => {
    const c = await baglan();
    const r = await cagir(c, 'gun_bilgisi', { tarih: '20.04.2027' });
    expect(r.isError).toBe(true);
  });

  it('desteklenmeyen yıl şemada reddedilir', async () => {
    const c = await baglan();
    const r = await cagir(c, 'tatiller', { yil: 2050 });
    expect(r.isError).toBe(true);
  });

  it('yasal_sure_hesapla uyarıları taşır', async () => {
    const c = await baglan();
    const r = await cagir(c, 'yasal_sure_hesapla', { baslangic: '2027-04-09', miktar: 14 });
    expect(r.structuredContent).toMatchObject({ sonGun: '2027-04-26', uzadi: true });
    expect((r.structuredContent?.uyarilar as string[]).length).toBeGreaterThan(0);
  });

  it('metin araçları', async () => {
    const c = await baglan();
    expect((await cagir(c, 'harf_cevir', { metin: 'istanbul', bicim: 'buyuk' })).structuredContent?.sonuc).toBe('İSTANBUL');
    expect((await cagir(c, 'turkce_sirala', { liste: ['şu', 'su', 'çay', 'cam'] })).structuredContent?.sonuc).toEqual([
      'cam', 'çay', 'su', 'şu',
    ]);
  });
});

describe('kaynaklar ve prompt', () => {
  it('banka listesi ve tatil takvimi okunur', async () => {
    const c = await baglan();
    const bankalar = await c.readResource({ uri: 'tr-kit://bankalar' });
    expect(JSON.parse((bankalar.contents[0] as { text: string }).text).bankalar.length).toBeGreaterThan(30);
    const t = await c.readResource({ uri: 'tr-kit://tatiller/2027' });
    expect(JSON.parse((t.contents[0] as { text: string }).text)[0].tarih).toBe('2027-01-01');
    const ics = await c.readResource({ uri: 'tr-kit://takvim/2027.ics' });
    expect((ics.contents[0] as { text: string }).text).toContain('BEGIN:VCALENDAR');
  });

  it('fatura_kontrol prompt\'u belgeyi içerir', async () => {
    const c = await baglan();
    const p = await c.getPrompt({ name: 'fatura_kontrol', arguments: { belge: 'VKN: 8790017566' } });
    expect((p.messages[0]?.content as { text: string }).text).toContain('8790017566');
  });
});

describe('v0.2+ araçları', () => {
  it('arac_bul konuya göre doğru aracı önerir', async () => {
    const c = await baglan();
    const bul = async (q: string) => ((await cagir(c, 'arac_bul', { sorgu: q })).structuredContent?.sonuc as { ad: string }[]).map((x) => x.ad);
    expect((await bul('brüt maaş net'))[0]).toBe('brutten_nete');
    expect(await bul('vergi dairesi')).toContain('vergi_dairesi_ara');
    expect((await bul('kıdem tazminatı'))[0]).toBe('kidem_tazminati');
    expect(await bul('iban')).toContain('iban_dogrula');
    const hepsi = await cagir(c, 'arac_bul', {});
    expect(Object.keys(hepsi.structuredContent?.moduller as object)).toEqual([...MODULLER]);
  });

  it('brutten_nete ve asgari_ucret', async () => {
    const c = await baglan();
    const a = await cagir(c, 'asgari_ucret', { yil: 2026 });
    expect(a.structuredContent).toMatchObject({ brut: 33030, net: 28075.5 });
    const b = await cagir(c, 'brutten_nete', { brut: 33030, yil: 2026, ay: 3 });
    expect((b.structuredContent?.aylar as { net: number }[])[0]!.net).toBe(28075.5);
  });

  it('veri olmayan yıl açık hata verir', async () => {
    const c = await baglan();
    const r = await cagir(c, 'gelir_vergisi', { matrah: 100000, yil: 2030 });
    expect(r.isError).toBe(true);
    expect(r.content[0]?.text).toContain('2030');
  });

  it('kdv_tevkifat, vergi_dairesi_ara, il_bilgisi, telefon_coz', async () => {
    const c = await baglan();
    expect((await cagir(c, 'kdv_tevkifat', { matrah: 100000, tevkifat: '606', yil: 2026 })).structuredContent).toMatchObject({ tevkifEdilenKdv: 18000 });
    expect(((await cagir(c, 'vergi_dairesi_ara', { sorgu: 'kadıköy' })).structuredContent?.daireler as { kod: string }[])[0]!.kod).toBe('034272');
    expect((await cagir(c, 'il_bilgisi', { sorgu: '0312' })).structuredContent).toMatchObject({ ad: 'Ankara', bolgeAdi: 'İç Anadolu' });
    expect((await cagir(c, 'telefon_coz', { numara: '0216 555 12 12' })).structuredContent).toMatchObject({ il: 'İstanbul' });
  });

  it('kidem_tazminati, faiz_hesapla, gecikme_zammi, plaka_dogrula', async () => {
    const c = await baglan();
    expect((await cagir(c, 'kidem_tazminati', { giris: '2018-03-15', cikis: '2026-03-15', brut_ucret: 50000 })).structuredContent).toMatchObject({ brutTazminat: 400000 });
    expect((await cagir(c, 'faiz_hesapla', { anapara: 100000, baslangic: '2026-01-01', bitis: '2026-12-31' })).structuredContent).toMatchObject({ faiz: 26868.49 });
    expect((await cagir(c, 'gecikme_zammi', { anapara: 10000, vade: '2026-10-31', odeme: '2026-12-15' })).structuredContent).toMatchObject({ sonOdemeGunu: '2026-11-02', gecikmeZammi: 498.67 });
    expect((await cagir(c, 'plaka_dogrula', { plaka: '34abc123' })).structuredContent).toMatchObject({ bicimli: '34 ABC 123' });
  });

  it('tcmb_kur ve doviz_cevir (sahte TCMB)', async () => {
    const c = await baglan();
    const k = await cagir(c, 'tcmb_kur', { tarih: '2026-12-20' });
    expect(k.structuredContent).toMatchObject({ yayimTarihi: '2026-12-18' });
    expect(k.content[0]?.text).toContain('USD alış 51.2318');
    const d = await cagir(c, 'doviz_cevir', { tutar: 1000, kaynak: 'USD', tarih: '2026-12-18' });
    expect(d.structuredContent).toMatchObject({ sonuc: 51231.8, hedefPara: 'TRY' });
  });
});
