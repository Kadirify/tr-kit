import { describe, expect, it } from 'vitest';
import {
  kimlikNoTanimla,
  tcknDogrula,
  tcknTestUret,
  vknDogrula,
  vknTestUret,
  yknDogrula,
  yknTestUret,
} from '../src';

describe('tcknDogrula', () => {
  it('geçerli numarayı kabul eder, ayırıcıları temizler', () => {
    expect(tcknDogrula('10000000146')).toEqual({ gecerli: true, tur: 'tckn', numara: '10000000146' });
    expect(tcknDogrula('100 000 001 46').gecerli).toBe(true);
  });

  it.each([
    ['', 'bos'],
    ['1000000014a', 'karakter'],
    ['1000000014', 'uzunluk'],
    ['01000000146', 'ilk-hane'],
    ['10000000156', 'onuncu-hane'],
    ['10000000147', 'on-birinci-hane'],
  ])('%s -> %s', (girdi, kod) => {
    const s = tcknDogrula(girdi);
    expect(s.gecerli).toBe(false);
    expect(s.hata?.kod).toBe(kod);
  });
});

describe('vknDogrula', () => {
  // Kamuya açık şirket vergi numaraları (bankalar).
  it.each(['8790017566', '4810058590', '0150015264'])('%s geçerli', (v) => {
    expect(vknDogrula(v).gecerli).toBe(true);
  });

  it('kontrol hanesi yanlışsa beklenen haneyi söyler', () => {
    const s = vknDogrula('8790017567');
    expect(s.hata?.kod).toBe('kontrol-hanesi');
    expect(s.hata?.mesaj).toContain('6');
  });

  it('uzunluk hatası', () => {
    expect(vknDogrula('123').hata?.kod).toBe('uzunluk');
  });
});

describe('yknDogrula', () => {
  it('99 ile başlamayanı reddeder', () => {
    expect(yknDogrula('10000000146').hata?.kod).toBe('ykn-oneki');
  });
});

describe('kimlikNoTanimla', () => {
  it('türü uzunluk ve önekten bulur', () => {
    expect(kimlikNoTanimla('10000000146').tur).toBe('tckn');
    expect(kimlikNoTanimla('8790017566').tur).toBe('vkn');
    expect(kimlikNoTanimla(yknTestUret()).tur).toBe('ykn');
    expect(kimlikNoTanimla('12345').tur).toBeUndefined();
  });
});

describe('test numarası üretimi', () => {
  it('üretilen numaralar kendi doğrulamasından geçer', () => {
    for (let i = 0; i < 500; i++) {
      const t = tcknTestUret();
      expect(tcknDogrula(t).gecerli).toBe(true);
      expect(t.startsWith('99')).toBe(false);
      expect(yknDogrula(yknTestUret()).gecerli).toBe(true);
      expect(vknDogrula(vknTestUret()).gecerli).toBe(true);
    }
  });

  it('sabit rastgele kaynakla tekrar üretilebilir', () => {
    const r = () => 0.5;
    expect(tcknTestUret({ rastgele: r })).toBe(tcknTestUret({ rastgele: r }));
  });
});
