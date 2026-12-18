import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { bugun } from '@kadirify/tr-kit';
import { z } from 'zod';

export const MODULLER = [
  'kimlik',
  'banka',
  'para',
  'takvim',
  'metin',
  'adres',
  'vergi',
  'maas',
  'faiz',
  'ticaret',
  'kur',
] as const;
export type Modul = (typeof MODULLER)[number];

export interface AracCiktisi {
  /** Yapılandırılmış sonuç (structuredContent). Düz nesne olmalı. */
  veri: Record<string, unknown>;
  /** İnsan için tek satırlık özet; metin çıktısının başına konur. */
  ozet?: string;
}

type Sema = z.ZodRawShape;

export interface AracTanimi<S extends Sema> {
  ad: string;
  baslik: string;
  aciklama: string;
  girdi: S;
  calistir: (girdi: z.infer<z.ZodObject<S>>) => AracCiktisi | Promise<AracCiktisi>;
}

export interface KatalogKaydi {
  ad: string;
  baslik: string;
  aciklama: string;
  modul: Modul | 'meta';
}

const KATALOG = new WeakMap<McpServer, KatalogKaydi[]>();

/** Sunucuya kaydedilmiş araçların listesi (arac_bul için). */
export function katalog(sunucu: McpServer): KatalogKaydi[] {
  let k = KATALOG.get(sunucu);
  if (!k) {
    k = [];
    KATALOG.set(sunucu, k);
  }
  return k;
}

/** bigint gibi JSON'a çevrilemeyen değerleri metne çevirir. */
function jsonHali(deger: unknown): unknown {
  return JSON.parse(JSON.stringify(deger, (_, v: unknown) => (typeof v === 'bigint' ? v.toString() : v)));
}

export function sonucYap({ veri, ozet }: AracCiktisi): CallToolResult {
  const temiz = jsonHali(veri) as Record<string, unknown>;
  const json = JSON.stringify(temiz, null, 2);
  return {
    content: [{ type: 'text', text: ozet ? `${ozet}\n\n${json}` : json }],
    structuredContent: temiz,
  };
}

export function hataYap(hata: unknown): CallToolResult {
  const mesaj = hata instanceof Error ? hata.message : String(hata);
  return { content: [{ type: 'text', text: `Hata: ${mesaj}` }], isError: true };
}

export interface KayitSecenekleri {
  /** Aynı girdiye aynı cevap (test üreticileri ve canlı veri hariç). */
  tekrarlanabilir?: boolean;
  /** İnternete çıkıyor mu (TCMB kuru gibi). */
  internet?: boolean;
}

/**
 * Bir aracı sunucuya kaydeder. Araçlar veri değiştirmez; çoğu internetsiz ve deterministiktir.
 */
export function aracKaydet<S extends Sema>(
  sunucu: McpServer,
  modul: Modul,
  tanim: AracTanimi<S>,
  secenek: KayitSecenekleri = {},
): void {
  katalog(sunucu).push({ ad: tanim.ad, baslik: tanim.baslik, aciklama: tanim.aciklama, modul });
  sunucu.registerTool(
    tanim.ad,
    {
      title: tanim.baslik,
      description: tanim.aciklama,
      inputSchema: tanim.girdi,
      annotations: {
        title: tanim.baslik,
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: (secenek.tekrarlanabilir ?? true) && !secenek.internet,
        openWorldHint: secenek.internet ?? false,
      },
    },
    // SDK'nın şema çıkarımı genel tiplerle tam çalışmıyor; girdiyi zod zaten doğruladı.
    (async (girdi: z.infer<z.ZodObject<S>>) => {
      try {
        return sonucYap(await tanim.calistir(girdi));
      } catch (e) {
        return hataYap(e);
      }
    }) as never,
  );
}

/** Modüle bağlı olmayan meta araç (arac_bul). */
export function aracKaydetMeta<S extends Sema>(sunucu: McpServer, tanim: AracTanimi<S>): void {
  aracKaydet(sunucu, 'meta' as Modul, tanim);
  const k = katalog(sunucu);
  k.pop();
}

/** Ortak şemalar. */
export const tarihSemasi = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tarih YYYY-AA-GG biçiminde olmalı')
  .describe('Tarih, YYYY-AA-GG (ör. 2027-01-15). Date / ISO date.');

export const yilSemasi = z.number().int().min(2010).max(2035).describe('Yıl (2010-2035). Year.');

/** Vergi/bordro yılı; verilmezse bu yıl (İstanbul). Veri olmayan yıl için araç hata döner. */
export const vergiYiliSemasi = z
  .number()
  .int()
  .min(2025)
  .max(2035)
  .optional()
  .describe('Yıl. Verilmezse bu yıl. Veri olan yıllar: 2025, 2026.');

export function vergiYili(yil: number | undefined): number {
  return yil ?? Number(bugun().slice(0, 4));
}
