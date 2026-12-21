# tr-kit

**Türkiye'de iş yaparken gereken hesaplar ve doğrulamalar: yapay zeka ajanları için MCP sunucusu ve TypeScript kütüphanesi.**

[![npm](https://img.shields.io/npm/v/@kadirify/tr-kit-mcp?label=npm%20%40kadirify%2Ftr-kit-mcp)](https://www.npmjs.com/package/@kadirify/tr-kit-mcp)
[![npm](https://img.shields.io/npm/v/@kadirify/tr-kit?label=npm%20%40kadirify%2Ftr-kit)](https://www.npmjs.com/package/@kadirify/tr-kit)
[![CI](https://github.com/Kadirify/tr-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/Kadirify/tr-kit/actions/workflows/ci.yml)
[![MCP Registry](https://img.shields.io/badge/MCP%20Registry-io.github.Kadirify%2Ftr--kit--mcp-blue)](https://registry.modelcontextprotocol.io/v0/servers?search=io.github.Kadirify/tr-kit-mcp)
[![Lisans: MIT](https://img.shields.io/badge/lisans-MIT-green)](LICENSE)

[![Kadirify/tr-kit MCP server](https://glama.ai/mcp/servers/Kadirify/tr-kit/badges/card.svg)](https://glama.ai/mcp/servers/Kadirify/tr-kit)

Dil modelleri Türk vergi, bordro ve takvim hesaplarında sık yanılır: kümülatif gelir vergisini, kıdem tavanını, bayram tatilini, tevkifat oranını bilmez ya da yanlış hatırlar. tr-kit bu hesapları **58 araç** olarak Claude, Cursor, VS Code ve diğer MCP istemcilerine açar. Araçlar deterministiktir, resmi rakamlarla test edilmiştir ve TCMB kuru dışında internetsiz çalışır.

## Kurulum

[![Cursor'a ekle](https://cursor.com/deeplink/mcp-install-dark.svg)](https://cursor.com/en/install-mcp?name=tr-kit&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsIkBrYWRpcmlmeS90ci1raXQtbWNwIl19)
[![VS Code'a ekle](https://img.shields.io/badge/VS_Code-Sunucuyu_ekle-0098FF?logo=visualstudiocode&logoColor=white)](https://insiders.vscode.dev/redirect/mcp/install?name=tr-kit&config=%7B%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22%40kadirify/tr-kit-mcp%22%5D%7D)

**Claude Code**

```bash
claude mcp add -s user tr-kit -- npx -y @kadirify/tr-kit-mcp
```

**Claude Desktop**: `Settings → Developer → Edit Config`, ardından:

```json
{
  "mcpServers": {
    "tr-kit": { "command": "npx", "args": ["-y", "@kadirify/tr-kit-mcp"] }
  }
}
```

Node.js 20 veya üstü gerekir. Ayrıntılar ve modül seçimi: [packages/mcp](packages/mcp).

## Neler sorabilirsiniz

Aşağıdaki cevaplar, sunucuya bağlı Claude'un gerçek çıktılarından kısaltılmıştır.

> **80.000 TL brüt maaşım var. 2026 Ocak ayında elime net ne geçer?**
> `brutten_nete` → **61.654,83 TL.** SGK %14 + işsizlik %1, gelir vergisi 10.200 TL'den asgari ücret istisnası (4.211,33 TL) düşülür, damga vergisi 356,50 TL. Gelir vergisi kümülatif olduğu için net maaş yıl içinde düşer.

> **15.03.2018'de girdim, 30.09.2026'da çıkıyorum, brüt maaşım 90.000 TL. Kıdem tazminatım?**
> `kidem_tazminati` → **624.954,21 TL net.** 8 yıl 6 ay 15 gün; maaş tavanın üstünde olduğu için fesih tarihindeki tavan (73.729,87 TL) esas alındı, yalnız damga vergisi kesildi.

> **100.000 TL + KDV temizlik hizmeti faturası kesiyorum. Tevkifat ne kadar?**
> `tevkifat_kodlari` + `kdv_tevkifat` → Kod 612, oran 9/10. Tevkif edilen KDV **18.000 TL**, karşı taraf size **102.000 TL** öder.

> **15 Nisan 2027'den itibaren 30 gün vadeli ödeme hangi güne denk gelir?**
> `vade_hesapla` → 15 Mayıs 2027 Cumartesi ve Kurban Bayramı arifesi, 16-19 Mayıs bayram: vade **20 Mayıs 2027 Perşembe.**

> **10.000 TL vergi borcumun vadesi 31 Ekim 2026'ydı, 15 Aralık'ta ödersem gecikme zammı?**
> `gecikme_zammi` → Vade Cumartesi'ye denk geldiği için son gün 2 Kasım (VUK m.18). 27 Kasım'daki oran değişikliğiyle iki dönem: **498,67 TL.**

> **2027 yılında brüt asgari ücret ne kadar?**
> `asgari_ucret` → 2027 verisi henüz yok; araç tahmin yürütmez, hata verir. Claude rakam uydurmadan 2026 tutarlarını verdi.

## Modüller

| Modül | Ne yapar |
|---|---|
| **Kimlik** | TCKN, VKN, yabancı kimlik no doğrulama; test numarası üretimi |
| **Banka** | IBAN doğrulama ve maskeleme, banka arama (EFT kodu), kart numarası (Luhn) |
| **Para** | Tutarı yazıyla yazma ve geri okuma (çek, fatura), rakam-yazı tutarlılığı, Türkçe sayı biçimi |
| **Vergi** | KDV, tevkifat (601-627), gelir vergisi dilimleri, stopaj, serbest meslek makbuzu, damga vergisi, 860 vergi dairesi |
| **Maaş / SGK** | Brütten nete, netten brüte, asgari ücret, kıdem ve ihbar tazminatı, yıllık izin |
| **Faiz** | Yasal ve ticari temerrüt faizi (dönemlere bölünmüş), gecikme zammı |
| **Takvim** | Resmi tatiller ve bayramlar (2010-2035), iş günü, köprü günleri, vade, yasal süre, yaş |
| **Adres** | 81 il, 973 ilçe, plaka ve alan kodu, telefon numarası |
| **Ticaret** | MERSİS, e-Fatura ETTN ve fatura numarası, araç plakası |
| **Kur** | TCMB gösterge kurları, döviz çevirme |
| **Metin** | Türkçe büyük/küçük harf (i/İ, ı/I), slug, ASCII, Türk alfabesiyle sıralama |

Bütün araçların listesi: [packages/mcp](packages/mcp#araçlar-58). Hangi aracı kullanacağını bilemeyen ajanlar için `arac_bul` meta aracı vardır.

## Kütüphane olarak

Aynı fonksiyonlar MCP olmadan da kullanılabilir (Node ve tarayıcı, ESM + CJS):

```bash
npm install @kadirify/tr-kit
```

```ts
import { bruttenNete, kidemTazminati, vadeHesapla } from '@kadirify/tr-kit';

bruttenNete(80_000, 2026).aylar[0].net;                         // 61654.83
kidemTazminati('2018-03-15', '2026-09-30', 90_000).netTazminat; // 624954.21
vadeHesapla('2027-04-15', 30).vade;                             // '2027-05-20'
```

Ayrıntılar: [packages/tr-kit](packages/tr-kit).

## Veriler ve doğruluk

- Yıla göre değişen oranlar (gelir vergisi, asgari ücret, SGK, kıdem tavanı, damga, faiz, gecikme zammı) kaynaklarıyla [`veri/oranlar.ts`](packages/tr-kit/src/veri/oranlar.ts) dosyasında durur; her araç sonucu dayandığı yılı ve kaynağı taşır.
- Verisi olmayan yıl için araçlar **tahmin yürütmez, hata verir.**
- İl, ilçe ve vergi dairesi listeleri GİB referans verisinden alınmıştır.
- 82 birim ve uçtan uca test; 2026 asgari ücret neti ve işveren maliyeti gibi değerler resmi rakamlarla birebir karşılaştırılır.
- Vergi, maaş, faiz ve yasal süre sonuçları **bilgi amaçlıdır**.

## Glama

tr-kit [Glama MCP dizininde](https://glama.ai/mcp/servers/Kadirify/tr-kit) de listelenir. Orada araçları ve kalite puanını inceleyebilir, sunucuyu kurmadan [MCP Inspector](https://glama.ai/mcp/inspector) ile çevrimiçi deneyebilirsiniz.

---

## English

**tr-kit** is an MCP server and TypeScript library for Turkey-specific calculations and validations that LLMs routinely get wrong: Turkish payroll (gross-to-net with cumulative income tax and minimum-wage exemption), severance pay caps, VAT and VAT withholding codes, stamp duty, statutory and commercial default interest, late-payment surcharges, public holidays and business days (2010-2035), due dates and legal deadlines, national ID / tax ID / IBAN validation, 81 provinces and 973 districts, 860 tax offices, Central Bank (TCMB) exchange rates, and Turkish-aware text casing and sorting.

- **58 tools**, deterministic, tested against official figures, offline except exchange rates.
- Year-dependent rates carry their legal source; unsupported years return an error instead of a guess.
- Install: `npx -y @kadirify/tr-kit-mcp` (Node 20+). Listed in the official [MCP Registry](https://registry.modelcontextprotocol.io/v0/servers?search=io.github.Kadirify/tr-kit-mcp) as `io.github.Kadirify/tr-kit-mcp`.
- Tool names and outputs are Turkish; every tool description also has an English summary.

## Geliştirme

```bash
npm install
npm run build
npm test
```

## Lisans

MIT
