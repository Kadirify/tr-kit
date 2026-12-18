# @kadirify/tr-kit-mcp

Türkiye'de iş yaparken gereken hesapları ve doğrulamaları yapay zeka ajanlarına (Claude, Cursor, VS Code ve diğer MCP istemcileri) açan MCP sunucusu.

**58 araç, TCMB kuru dışında internetsiz.** Araçlar deterministiktir ve resmi rakamlarla test edilmiştir. Ajan vergi, maaş, tutar ya da tarih hesabını kafadan yapmak yerine bu araçları çağırır.

> "80.000 TL brüt maaşın 2026'da ay ay neti ne olur?"
> "2018'den beri çalışıyorum, 90 bin brütle bugün çıksam kıdem tazminatım ne kadar?"
> "Bu IBAN hangi bankanın, geçerli mi?"
> "100.000 TL temizlik hizmeti faturasında tevkifat ne kadar?"
> "Kadıköy vergi dairesinin kodu ne?"
> "15 Ocak'tan itibaren 30 günlük vade hangi güne denk geliyor?"

## Kurulum

### Claude Desktop

`claude_desktop_config.json` dosyasına ekleyin:

```json
{
  "mcpServers": {
    "tr-kit": {
      "command": "npx",
      "args": ["-y", "@kadirify/tr-kit-mcp"]
    }
  }
}
```

### Claude Code

```bash
claude mcp add tr-kit -- npx -y @kadirify/tr-kit-mcp
```

### Cursor / VS Code

Aynı `command` ve `args` değerleriyle MCP ayarlarına ekleyin.

### Sadece bazı modüller

Araç sayısını azaltmak için `TR_MODULLER` ortam değişkenini kullanın:

```json
"env": { "TR_MODULLER": "vergi,maas,takvim" }
```

Modüller: `kimlik`, `banka`, `para`, `takvim`, `metin`, `adres`, `vergi`, `maas`, `faiz`, `ticaret`, `kur`. Hangi modül seçilirse seçilsin `arac_bul` açıktır. İnternetsiz çalışmak için `kur` modülünü dışarıda bırakın.

## Araçlar (58)

| Modül | Araçlar |
|---|---|
| **kimlik** | `tckn_dogrula`, `vkn_dogrula`, `kimlik_no_tanimla`, `test_kimlik_no_uret` |
| **banka** | `iban_dogrula`, `iban_bicimle`, `banka_ara`, `banka_listesi`, `kart_dogrula`, `test_iban_uret` |
| **para** | `tutar_yaziyla`, `yazidan_tutar`, `tutar_kontrol`, `sayi_yaziyla`, `yazidan_sayi`, `sayi_bicimle` |
| **takvim** | `tatiller`, `bayramlar`, `gun_bilgisi`, `siradaki_tatil`, `is_gunu_hesapla`, `ay_ozeti`, `kopru_gunleri`, `vade_hesapla`, `yasal_sure_hesapla`, `yas_hesapla`, `tarih_hesapla` |
| **metin** | `harf_cevir`, `slug_uret`, `ascii_cevir`, `turkce_sirala` |
| **adres** | `il_bilgisi`, `ilceler`, `ilce_ara`, `telefon_coz` |
| **vergi** | `kdv_hesapla`, `kdv_tevkifat`, `tevkifat_kodlari`, `gelir_vergisi`, `stopaj_hesapla`, `serbest_meslek_makbuzu`, `damga_vergisi`, `vergi_dairesi_ara` |
| **maas** | `brutten_nete`, `netten_brute`, `asgari_ucret`, `kidem_tazminati`, `ihbar_tazminati`, `yillik_izin` |
| **faiz** | `faiz_hesapla`, `gecikme_zammi` |
| **ticaret** | `mersis_dogrula`, `ettn`, `fatura_no_dogrula`, `plaka_dogrula` |
| **kur** (internet) | `tcmb_kur`, `doviz_cevir` |
| meta | `arac_bul` |

## Veriler ve güncellik

| Veri | Kapsam | Kaynak |
|---|---|---|
| Gelir vergisi tarifesi, asgari ücret, SGK oranları ve tavanı | 2025, 2026 | GVK m.103, Asgari Ücret Tespit Komisyonu, 5510 s.K. |
| Kıdem tazminatı tavanı | 2025-01 → 2026-12 | Memur maaş katsayıları |
| Damga vergisi oranları ve azami tutar | 2026 | 488 s.K., DV Genel Tebliği Seri 71 |
| KDV tevkifat kodları (601-627), tevkifat sınırı | 2026 | KDV GUT I/C-2.1.3 |
| Yasal faiz, avans faizi, gecikme zammı | dönemlere göre | 3095 s.K., 6183 s.K. m.51 |
| 81 il, 973 ilçe, 860 vergi dairesi | Aralık 2026 | GİB referans verisi |
| Resmi tatiller | 2010-2035 | 2429 s.K., Diyanet |

Veri olmayan bir yıl istenirse araç **tahmin yürütmez, hata verir** (ör. 2027 asgari ücreti açıklanınca eklenecek). Her sonuç dayandığı yılı ve kaynağı taşır. Son kontrol: 21 Aralık 2026.

**Kaynaklar:** `tr-kit://bankalar`, `tr-kit://tatiller/{yil}` (JSON), `tr-kit://takvim/{yil}.ics`
**Prompt:** `fatura_kontrol`: bir fatura ya da dekont metnindeki numaraları ve tutarları araçlarla kontrol ettirir.

## Neden başka bir Türkiye MCP'si?

Diğer Türkiye MCP sunucuları canlı veri sunuyor (deprem, hava durumu, mevzuat). **tr-kit hesaplama ve doğrulama yapar**: kümülatif gelir vergisiyle bordro, kıdem tavanı, dönemlere bölünmüş faiz, tevkifat, TCKN/VKN/IBAN algoritmaları, tutarın yazıyla yazılması, iş günü ve yasal süre. Bunlar dil modellerinin en sık yanıldığı işlerdir.

## Sınırlar

- Kimlik, vergi numarası, IBAN ve kart için **yalnızca algoritma kontrolü** yapılır; kişinin, şirketin ya da hesabın gerçekten var olduğu sorgulanmaz.
- `kart_dogrula` numaranın açık halini hiçbir çıktıda döndürmez.
- `test_*` araçlarının ürettiği numaralar yalnızca yazılım testi içindir.
- `yasal_sure_hesapla` adli tatili ve özel kanun istisnalarını hesaba katmaz.
- Bordro hesabında engellilik indirimi, BES, yan ödemeler ve devreden SGK matrahı yoktur. SGK teşvik puanını siz verirsiniz.
- `kidem_tazminati` fesih nedeninin hak kazandırdığını varsayar.
- Vergi, maaş, faiz ve yasal süre sonuçları **bilgi amaçlıdır**; kesin işlem öncesinde mali müşavir ya da hukukçuya danışın.

## Geliştirme

```bash
npm install
npm run build
npm test
npm run inspect -w @kadirify/tr-kit-mcp   # MCP Inspector ile dene
```

Araçların arkasındaki fonksiyonlar [`@kadirify/tr-kit`](../tr-kit) paketindedir ve ayrıca kullanılabilir.

## Lisans

MIT
