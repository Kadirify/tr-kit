# @kadirify/tr-kit

Türkiye'de iş yaparken gereken hesaplar ve doğrulamalar, tek pakette: kimlik ve IBAN doğrulama, KDV ve gelir vergisi, brütten nete maaş, kıdem tazminatı, faiz, iş günü, il/ilçe, vergi daireleri, TCMB kuru, Türkçe metin. TypeScript, ESM + CJS, Node ≥20 ve tarayıcıda çalışır.

```bash
npm install @kadirify/tr-kit
```

```ts
import { tcknDogrula, vknDogrula, ibanDogrula, tutarYaziyla, vadeHesapla, slugUret } from '@kadirify/tr-kit';

tcknDogrula('10000000146');            // { gecerli: true, tur: 'tckn', ... }
vknDogrula('8790017566').gecerli;      // true
ibanDogrula('TR33 0006 1005 1978 6457 8413 26').gecerli; // true
tutarYaziyla('1.250,75');              // 'Bin İki Yüz Elli Türk Lirası Yetmiş Beş Kuruş'
vadeHesapla('2027-04-13', 10);         // vade: '2027-04-26', neden: 'Ulusal Egemenlik ve Çocuk Bayramı'
slugUret("Çağrı Şahin'in Yazıları!"); // 'cagri-sahinin-yazilari'
```

## Modüller

| Modül | Fonksiyonlar |
|---|---|
| **Kimlik** | `tcknDogrula`, `yknDogrula`, `vknDogrula`, `kimlikNoTanimla`, `tcknKontrolHaneleri`, `vknKontrolHanesi`, `tcknTestUret`, `yknTestUret`, `vknTestUret` |
| **Banka** | [`iban-tr`](https://www.npmjs.com/package/iban-tr)'nin tamamı, ek olarak `bankaAra`, `bankaListesi`, `kartDogrula`, `luhnGecerliMi` |
| **Para** | [`tutar-yaziyla`](https://www.npmjs.com/package/tutar-yaziyla)'nın tamamı, ek olarak `sayiBicimle`, `kisaGoster`, `tutarKontrol` |
| **Takvim** | [`tatiller`](https://www.npmjs.com/package/tatiller)'in tamamı, ek olarak `vadeHesapla`, `yasalSureHesapla`, `yasHesapla`, `gunEkle`, `ayEkle`, `sureEkle`, `gunFarki` |
| **Metin** | `buyukHarf`, `kucukHarf`, `baslikHarf`, `cumleHarf`, `harfCevir`, `asciiCevir`, `slugUret`, `turkceSirala`, `turkceKarsilastir` |
| **Adres** | `iller`, `ilBul`, `ilceler`, `ilceAra`, `telefonCoz` (81 il, 973 ilçe, plaka, alan kodu, bölge) |
| **Vergi** | `kdvHesapla`, `kdvTevkifat`, `TEVKIFAT_KODLARI`, `gelirVergisi`, `kumulatifGelirVergisi`, `stopajHesapla`, `serbestMeslekMakbuzu`, `damgaVergisi`, `vergiDaireleri`, `vergiDairesiAra` |
| **Maaş** | `bruttenNete`, `nettenBrute`, `asgariUcret`, `kidemTazminati`, `ihbarSuresi`, `ihbarTazminati`, `yillikIzin` |
| **Faiz** | `faizHesapla` (yasal / ticari, dönemlere bölünmüş), `gecikmeZammi` |
| **Ticaret** | `mersisDogrula`, `ettnDogrula`, `ettnUret`, `faturaNoDogrula`, `plakaDogrula` |
| **Kur** | `tcmbKur`, `dovizCevir`, `tcmbXmlCoz` (internet gerekir, `fetch` verilebilir) |

Yıla göre değişen oranlar (`GELIR_VERGISI`, `BORDRO`, `KIDEM_TAVANI`, `YASAL_FAIZ`, `GECIKME_ZAMMI`...) kaynaklarıyla dışa açıktır. Verisi olmayan yıl için fonksiyonlar `RangeError` fırlatır. Vergi, maaş ve faiz sonuçları bilgi amaçlıdır.

Kimlik, vergi numarası, IBAN ve kart için yalnızca algoritma kontrolü yapılır. `*TestUret` fonksiyonları yalnızca yazılım testi içindir.

Bu fonksiyonlar yapay zeka ajanları için [`@kadirify/tr-kit-mcp`](../mcp) sunucusuyla da kullanılabilir.

## Lisans

MIT
