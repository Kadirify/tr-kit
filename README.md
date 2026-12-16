# tr-kit

Türkiye'de iş yaparken gereken hesaplar ve doğrulamalar: TCKN, VKN, IBAN, kart, tutarın yazıyla yazılması, iş günü, vade, yasal süre ve Türkçe metin. İnternetsiz ve deterministik.

| Paket | Ne |
|---|---|
| [`@kadirify/tr-kit`](packages/tr-kit) | Fonksiyon kütüphanesi (npm, Node ve tarayıcı) |
| [`@kadirify/tr-kit-mcp`](packages/mcp) | Aynı fonksiyonları Claude, Cursor ve diğer yapay zeka ajanlarına açan MCP sunucusu (31 araç) |

```bash
claude mcp add tr-kit -- npx -y @kadirify/tr-kit-mcp
```

## Yol haritası

- **v0.1**: Kimlik, Banka, Para, Takvim, Metin
- **v0.2**: Vergi (KDV, tevkifat, stopaj, damga), vergi daireleri, il/ilçe/plaka/telefon
- **v0.3**: Maaş ve SGK (brüt-net, işveren maliyeti), kıdem/ihbar, yasal faiz
- **v0.4**: TCMB kuru, ticaret (MERSİS, ETTN), araç (plaka, MTV), `arac_bul`

## Geliştirme

```bash
npm install
npm run build
npm test
```

## Lisans

MIT
