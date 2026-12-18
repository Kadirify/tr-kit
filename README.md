# tr-kit

Türkiye'de iş yaparken gereken hesaplar ve doğrulamalar: TCKN, VKN, IBAN, KDV ve tevkifat, gelir vergisi, brütten nete maaş, kıdem ve ihbar tazminatı, yasal faiz, gecikme zammı, iş günü, vade, il/ilçe, vergi daireleri, TCMB kuru ve Türkçe metin.

| Paket | Ne |
|---|---|
| [`@kadirify/tr-kit`](packages/tr-kit) | Fonksiyon kütüphanesi (npm, Node ve tarayıcı) |
| [`@kadirify/tr-kit-mcp`](packages/mcp) | Aynı fonksiyonları Claude, Cursor ve diğer yapay zeka ajanlarına açan MCP sunucusu (58 araç) |

```bash
claude mcp add tr-kit -- npx -y @kadirify/tr-kit-mcp
```

## Modüller

Kimlik · Banka · Para · Takvim · Metin · Adres · Vergi · Maaş/SGK · Faiz · Ticaret · TCMB kuru

Ayrıntılar ve veri kaynakları: [`packages/mcp`](packages/mcp#veriler-ve-güncellik).

## Geliştirme

```bash
npm install
npm run build
npm test
```

## Lisans

MIT
