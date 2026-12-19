import { describe, expect, it } from 'vitest';
import {
  asciiCevir,
  ayEkle,
  bankaAra,
  bankaListesi,
  buyukHarf,
  harfCevir,
  kartDogrula,
  kisaGoster,
  kucukHarf,
  sayiBicimle,
  slugUret,
  turkceSirala,
  tutarKontrol,
  vadeHesapla,
  yasalSureHesapla,
  yasHesapla,
} from '../src';

describe('banka', () => {
  it('ad, EFT kodu ve IBAN ile arar', () => {
    expect(bankaAra('garanti')[0]?.eftKodu).toBe('0062');
    expect(bankaAra('0062')[0]?.kisaAd).toBe('Garanti BBVA');
    expect(bankaAra('ziraat').length).toBeGreaterThan(1);
    expect(bankaAra('')).toEqual([]);
  });

  it('listeyi türe göre süzer', () => {
    const { bankalar } = bankaListesi('katilim');
    expect(bankalar.length).toBeGreaterThan(0);
    expect(bankalar.every((b) => b.tur === 'katilim')).toBe(true);
  });
});

describe('kartDogrula', () => {
  it('Luhn ve marka', () => {
    expect(kartDogrula('4111 1111 1111 1111')).toMatchObject({ gecerli: true, marka: 'visa' });
    expect(kartDogrula('5555555555554444').marka).toBe('mastercard');
    expect(kartDogrula('2221000000000009').marka).toBe('mastercard');
    expect(kartDogrula('378282246310005').marka).toBe('amex');
    expect(kartDogrula('4111111111111112').hata?.kod).toBe('luhn');
  });

  it('açık numarayı hiçbir alanda döndürmez', () => {
    const s = kartDogrula('4111111111111111');
    expect(JSON.stringify(s)).not.toContain('4111111111111111');
    expect(s.maskeli).toBe('4111 11** **** 1111');
  });
});

describe('para', () => {
  it('Türkçe sayı biçimi', () => {
    expect(sayiBicimle(1234567.891)).toBe('1.234.567,89');
    expect(sayiBicimle(5, { hane: 2 })).toBe('5,00');
    expect(sayiBicimle(1250, { para: 'TL' })).toBe('₺1.250,00');
  });

  it('kısa gösterim', () => {
    expect(kisaGoster(1_250_000)).toBe('1,25 milyon');
    expect(kisaGoster(3400)).toBe('3,4 bin');
    expect(kisaGoster(-2_500_000_000)).toBe('-2,5 milyar');
    expect(kisaGoster(999)).toBe('999');
  });

  it('rakam ve yazı tutarlılığı', () => {
    expect(tutarKontrol('1.250,75', 'Bin İki Yüz Elli Türk Lirası Yetmiş Beş Kuruş').eslesiyor).toBe(true);
    expect(tutarKontrol(1000, '#YalnızBinTürkLirasıdır#').eslesiyor).toBe(true);
    expect(tutarKontrol(1250, 'bin iki yüz')).toMatchObject({ eslesiyor: false, fark: 50 });
  });
});

describe('takvim', () => {
  it('ay ekleme ayın son gününe sığdırır', () => {
    expect(ayEkle('2027-01-31', 1)).toBe('2027-02-28');
    expect(ayEkle('2028-01-31', 1)).toBe('2028-02-29');
    expect(ayEkle('2027-11-15', 3)).toBe('2028-02-15');
  });

  it('vade hafta sonuna denk gelince kayar', () => {
    expect(vadeHesapla('2027-01-01', 30)).toMatchObject({
      takvimTarihi: '2027-01-31',
      vade: '2027-02-01',
      kaydirildi: true,
      neden: 'Pazar',
    });
    expect(vadeHesapla('2027-01-01', 30, 'gun', { kaydir: 'onceki' }).vade).toBe('2027-01-29');
    expect(vadeHesapla('2027-01-01', 30, 'gun', { kaydir: 'kaydirma' }).vade).toBe('2027-01-31');
  });

  it('vade resmi tatile denk gelince tatilin adını verir', () => {
    // 2027-04-23 Cuma, Ulusal Egemenlik ve Çocuk Bayramı
    const s = vadeHesapla('2027-04-13', 10);
    expect(s.takvimTarihi).toBe('2027-04-23');
    expect(s.vade).toBe('2027-04-26');
    expect(s.neden).toContain('Egemenlik');
  });

  it('vade birden fazla tatil gününü atlarsa hepsini nedenleriyle listeler', () => {
    // 2027-05-15 Cumartesi ve Kurban Bayramı arifesi; 16-19 Mayıs bayram.
    const s = vadeHesapla('2027-04-15', 30);
    expect(s).toMatchObject({ takvimTarihi: '2027-05-15', vade: '2027-05-20', neden: 'Cumartesi, Kurban Bayramı Arifesi' });
    expect(s.atlananGunler?.map((g) => g.tarih)).toEqual(['2027-05-15', '2027-05-16', '2027-05-17', '2027-05-18', '2027-05-19']);
    expect(s.atlananGunler?.[2]?.neden).toContain('Kurban Bayramı');
  });

  it('yasal süre: başlangıç günü sayılmaz, tatilde uzar', () => {
    expect(yasalSureHesapla('2027-03-01', 2, 'hafta')).toMatchObject({ sonGun: '2027-03-15', uzadi: false });
    // 2027-04-09 + 14 gün = 2027-04-23 (tatil, Cuma) -> 26 Nisan Pazartesi
    expect(yasalSureHesapla('2027-04-09', 14)).toMatchObject({ takvimSonGunu: '2027-04-23', sonGun: '2027-04-26', uzadi: true });
  });

  it('yasal süre adli tatile denk gelirse uyarır', () => {
    const s = yasalSureHesapla('2027-07-20', 14);
    expect(s.uyarilar[0]).toContain('adli tatil');
  });

  it('yaş', () => {
    expect(yasHesapla('1990-05-20', '2027-01-10')).toMatchObject({ yil: 36, ay: 7, gun: 21, sonrakiDogumGunu: '2027-05-20' });
    expect(yasHesapla('1990-05-20', '2027-05-20')).toMatchObject({ yil: 37, ay: 0, gun: 0, dogumGununeKalan: 0 });
    expect(() => yasHesapla('2030-01-01', '2027-01-01')).toThrow(RangeError);
  });
});

describe('metin', () => {
  it('i/İ ve ı/I doğru çevrilir', () => {
    expect(buyukHarf('istanbul ışık')).toBe('İSTANBUL IŞIK');
    expect(kucukHarf('IŞIK İZMİR')).toBe('ışık izmir');
    expect(harfCevir('ılık İZMİR akşamı', 'baslik')).toBe('Ilık İzmir Akşamı');
    expect(harfCevir('İSTANBUL ÇOK GÜZEL', 'cumle')).toBe('İstanbul çok güzel');
  });

  it('ascii ve slug', () => {
    expect(asciiCevir('Çağrı Şahin Öğüt İı')).toBe('Cagri Sahin Ogut Ii');
    expect(slugUret("Çağrı Şahin'in Yazıları!")).toBe('cagri-sahinin-yazilari');
    expect(slugUret('Bir iki üç dört beş', { enFazla: 10 })).toBe('bir-iki-uc');
    expect(slugUret('a b', { ayirici: '_' })).toBe('a_b');
  });

  it('Türk alfabesine göre sıralar', () => {
    expect(turkceSirala(['şeker', 'su', 'çay', 'cam', 'iğne', 'ılık', 'öz', 'ot', 'Ümit', 'ucuz'])).toEqual([
      'cam', 'çay', 'ılık', 'iğne', 'ot', 'öz', 'su', 'şeker', 'ucuz', 'Ümit',
    ]);
  });
});
