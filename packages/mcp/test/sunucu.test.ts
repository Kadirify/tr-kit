import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, describe, expect, it } from 'vitest';
import { MODULLER, modulleriOku, sunucuOlustur, type Modul } from '../src/index.js';

let kapat: (() => Promise<void>) | undefined;

async function baglan(moduller?: Modul[]): Promise<Client> {
  const sunucu = sunucuOlustur(moduller ? { moduller } : {});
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
  it('31 araç, hepsi salt okunur ve açıklamalı', async () => {
    const c = await baglan();
    const { tools } = await c.listTools();
    expect(tools).toHaveLength(31);
    for (const t of tools) {
      expect(t.description?.length).toBeGreaterThan(30);
      expect(t.annotations?.readOnlyHint).toBe(true);
      expect(t.annotations?.openWorldHint).toBe(false);
      expect(t.name).toMatch(/^[a-z_]+$/);
    }
  });

  it('modül seçimi araç listesini daraltır', async () => {
    const c = await baglan(['kimlik']);
    const { tools } = await c.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(['kimlik_no_tanimla', 'tckn_dogrula', 'test_kimlik_no_uret', 'vkn_dogrula']);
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
