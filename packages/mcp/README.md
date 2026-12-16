# @kadirify/tr-kit-mcp

Türkiye'de iş yaparken gereken hesapları ve doğrulamaları yapay zeka ajanlarına (Claude, Cursor, VS Code ve diğer MCP istemcileri) açan MCP sunucusu.

**İnternetsiz çalışır.** Bütün araçlar deterministiktir ve testlerle doğrulanmıştır. Ajan tutar, tarih ya da iş günü hesabını kafadan yapmak yerine bu araçları çağırır.

> "15 Ocak'tan itibaren 30 günlük vade hangi güne denk geliyor?"
> "Bu IBAN hangi bankanın, geçerli mi?"
> "12.450,75 TL'yi çek için yazıyla yaz."
> "2027'de hangi köprü günlerinde izin almalıyım?"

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
"env": { "TR_MODULLER": "kimlik,banka" }
```

## Araçlar (31)

| Modül | Araçlar |
|---|---|
| **kimlik** | `tckn_dogrula`, `vkn_dogrula`, `kimlik_no_tanimla`, `test_kimlik_no_uret` |
| **banka** | `iban_dogrula`, `iban_bicimle`, `banka_ara`, `banka_listesi`, `kart_dogrula`, `test_iban_uret` |
| **para** | `tutar_yaziyla`, `yazidan_tutar`, `tutar_kontrol`, `sayi_yaziyla`, `yazidan_sayi`, `sayi_bicimle` |
| **takvim** | `tatiller`, `bayramlar`, `gun_bilgisi`, `siradaki_tatil`, `is_gunu_hesapla`, `ay_ozeti`, `kopru_gunleri`, `vade_hesapla`, `yasal_sure_hesapla`, `yas_hesapla`, `tarih_hesapla` |
| **metin** | `harf_cevir`, `slug_uret`, `ascii_cevir`, `turkce_sirala` |

**Kaynaklar:** `tr-kit://bankalar`, `tr-kit://tatiller/{yil}` (JSON), `tr-kit://takvim/{yil}.ics`
**Prompt:** `fatura_kontrol`: bir fatura ya da dekont metnindeki numaraları ve tutarları araçlarla kontrol ettirir.

## Neden başka bir Türkiye MCP'si?

Diğer Türkiye MCP sunucuları canlı veri sunuyor (kur, deprem, hava durumu). **tr-kit hesaplama ve doğrulama yapar**: TCKN, VKN ve IBAN algoritmaları, tutarın yazıyla yazılması, iş günü, vade ve yasal süre hesabı, Türkçe harf kuralları. Bunlar dil modellerinin en sık yanıldığı işlerdir.

## Sınırlar

- Kimlik, vergi numarası, IBAN ve kart için **yalnızca algoritma kontrolü** yapılır; kişinin, şirketin ya da hesabın gerçekten var olduğu sorgulanmaz.
- `kart_dogrula` numaranın açık halini hiçbir çıktıda döndürmez.
- `test_*` araçlarının ürettiği numaralar yalnızca yazılım testi içindir.
- `yasal_sure_hesapla` adli tatili ve özel kanun istisnalarını hesaba katmaz; bilgi amaçlıdır.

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
