#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { AD, SURUM, modulleriOku, sunucuOlustur } from './index.js';

async function main(): Promise<void> {
  const arg = process.argv.slice(2);
  if (arg.includes('--version') || arg.includes('-v')) {
    process.stdout.write(`${SURUM}\n`);
    return;
  }
  if (arg.includes('--help') || arg.includes('-h')) {
    process.stdout.write(
      `${AD} ${SURUM}\n\nTürkiye hesap ve doğrulama araçları için MCP sunucusu (stdio).\n\n` +
        'Ortam değişkenleri:\n  TR_MODULLER   Açılacak modüller, virgülle: kimlik,banka,para,takvim,metin,adres,vergi,maas,faiz,ticaret,kur (varsayılan: hepsi)\n',
    );
    return;
  }
  const moduller = modulleriOku(process.env.TR_MODULLER);
  const sunucu = sunucuOlustur({ moduller });
  await sunucu.connect(new StdioServerTransport());
  // stdout MCP protokolüne ayrılmış; bilgi mesajları stderr'e.
  process.stderr.write(`${AD} ${SURUM} hazır (${moduller.join(', ')})\n`);
}

main().catch((e: unknown) => {
  process.stderr.write(`${AD} başlatılamadı: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
});
