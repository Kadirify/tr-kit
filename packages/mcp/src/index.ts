import { McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import { BANKALAR, DESTEKLENEN_YILLAR, LISTE_TARIHI, ics, tatiller } from '@kadirify/tr-kit';
import { z } from 'zod';
import { MODULLER, type Modul } from './arac.js';
import { bankaAraclari } from './araclar/banka.js';
import { kimlikAraclari } from './araclar/kimlik.js';
import { metinAraclari } from './araclar/metin.js';
import { paraAraclari } from './araclar/para.js';
import { takvimAraclari } from './araclar/takvim.js';

export { MODULLER };
export type { Modul };

export const AD = 'tr-kit-mcp';
export const SURUM = '0.1.0';

const KAYITLAR: Record<Modul, (s: McpServer) => void> = {
  kimlik: kimlikAraclari,
  banka: bankaAraclari,
  para: paraAraclari,
  takvim: takvimAraclari,
  metin: metinAraclari,
};

/**
 * "kimlik,banka" gibi bir metni modül listesine çevirir. Boşsa hepsi.
 * Bilinmeyen modül adında hata verir.
 */
export function modulleriOku(metin: string | undefined): Modul[] {
  const parcalar = (metin ?? '')
    .split(',')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  if (!parcalar.length || parcalar.includes('hepsi')) return [...MODULLER];
  const bilinmeyen = parcalar.filter((p) => !(MODULLER as readonly string[]).includes(p));
  if (bilinmeyen.length) {
    throw new Error(`Bilinmeyen modül: ${bilinmeyen.join(', ')}. Geçerli: ${MODULLER.join(', ')}`);
  }
  return [...new Set(parcalar)] as Modul[];
}

const TALIMAT = `Türkiye'ye özel hesap ve doğrulama araçları. Hepsi internetsiz ve deterministik çalışır.
- Kimlik/vergi numarası, IBAN, kart: yalnızca algoritma kontrolü yapılır; kişinin, şirketin ya da hesabın gerçekten var olduğu sorgulanmaz.
- Tarihler YYYY-AA-GG biçiminde ve İstanbul saatine göredir.
- Tutar, tarih ya da iş günü hesabını kafadan yapmak yerine bu araçları kullanın; sonuçlar testle doğrulanmıştır.
- Yasal süre sonuçları bilgi amaçlıdır.`;

export interface SunucuSecenekleri {
  /** Açılacak modüller. Varsayılan: hepsi. */
  moduller?: readonly Modul[];
}

export function sunucuOlustur(secenek: SunucuSecenekleri = {}): McpServer {
  const sunucu = new McpServer({ name: AD, version: SURUM }, { instructions: TALIMAT });
  const moduller = secenek.moduller ?? MODULLER;
  for (const m of moduller) KAYITLAR[m](sunucu);

  if (moduller.includes('banka')) {
    sunucu.registerResource(
      'bankalar',
      'tr-kit://bankalar',
      {
        title: 'Banka listesi',
        description: `Türkiye'deki bankalar ve EFT kodları (liste tarihi ${LISTE_TARIHI}).`,
        mimeType: 'application/json',
      },
      (uri) => ({
        contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify({ tarih: LISTE_TARIHI, bankalar: BANKALAR }, null, 2) }],
      }),
    );
  }

  if (moduller.includes('takvim')) {
    const yillar = Array.from({ length: DESTEKLENEN_YILLAR.son - DESTEKLENEN_YILLAR.ilk + 1 }, (_, i) => DESTEKLENEN_YILLAR.ilk + i);
    const yilOku = (v: string | string[] | undefined): number => {
      const y = Number(Array.isArray(v) ? v[0] : v);
      if (!Number.isInteger(y) || y < DESTEKLENEN_YILLAR.ilk || y > DESTEKLENEN_YILLAR.son) {
        throw new Error(`Yıl ${DESTEKLENEN_YILLAR.ilk}-${DESTEKLENEN_YILLAR.son} arasında olmalı`);
      }
      return y;
    };
    const tamamla = { yil: (deger: string) => yillar.map(String).filter((y) => y.startsWith(deger)) };

    sunucu.registerResource(
      'tatil-takvimi',
      new ResourceTemplate('tr-kit://tatiller/{yil}', { list: undefined, complete: tamamla }),
      { title: 'Yıllık tatil takvimi (JSON)', description: 'Bir yılın resmi tatilleri.', mimeType: 'application/json' },
      (uri, { yil }) => {
        const y = yilOku(yil);
        return { contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify(tatiller(y), null, 2) }] };
      },
    );

    sunucu.registerResource(
      'tatil-takvimi-ics',
      new ResourceTemplate('tr-kit://takvim/{yil}.ics', { list: undefined, complete: tamamla }),
      {
        title: 'Yıllık tatil takvimi (.ics)',
        description: 'Google Takvim, Outlook ve Apple Takvim\'e aktarılabilir iCalendar dosyası.',
        mimeType: 'text/calendar',
      },
      (uri, { yil }) => {
        const y = yilOku(yil);
        return { contents: [{ uri: uri.href, mimeType: 'text/calendar', text: ics(y) }] };
      },
    );
  }

  if (moduller.includes('banka') && moduller.includes('para') && moduller.includes('kimlik')) {
    sunucu.registerPrompt(
      'fatura_kontrol',
      {
        title: 'Faturayı / ödeme belgesini kontrol et',
        description: 'Bir fatura, çek ya da dekont metnindeki VKN/TCKN, IBAN ve tutarları araçlarla kontrol ettirir.',
        argsSchema: { belge: z.string().describe('Belgenin metni') },
      },
      ({ belge }) => ({
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text:
                'Aşağıdaki belgeyi kontrol et. Kafadan hesap yapma, tr-kit araçlarını kullan:\n' +
                '1. Vergi/kimlik numaralarını kimlik_no_tanimla ile doğrula.\n' +
                '2. IBAN\'ları iban_dogrula ile doğrula, bankayı belgede yazan bankayla karşılaştır.\n' +
                '3. Rakamla ve yazıyla yazılmış tutar varsa tutar_kontrol ile karşılaştır.\n' +
                '4. Vade tarihi varsa gun_bilgisi ile iş günü olup olmadığına bak.\n' +
                'Sonunda bulduğun sorunları madde madde, sorun yoksa "Sorun bulunmadı" diye yaz.\n\n' +
                `---\n${belge}`,
            },
          },
        ],
      }),
    );
  }

  return sunucu;
}
