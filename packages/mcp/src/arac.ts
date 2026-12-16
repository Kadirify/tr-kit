import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';

export const MODULLER = ['kimlik', 'banka', 'para', 'takvim', 'metin'] as const;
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
  calistir: (girdi: z.infer<z.ZodObject<S>>) => AracCiktisi;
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

/**
 * Bir aracı sunucuya kaydeder. Bütün araçlar saf hesaplama yapar: dış dünyaya
 * dokunmaz, veri değiştirmez, aynı girdiye aynı cevabı verir (test üreticileri hariç).
 */
export function aracKaydet<S extends Sema>(
  sunucu: McpServer,
  tanim: AracTanimi<S>,
  secenek: { tekrarlanabilir?: boolean } = {},
): void {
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
        idempotentHint: secenek.tekrarlanabilir ?? true,
        openWorldHint: false,
      },
    },
    // SDK'nın şema çıkarımı genel tiplerle tam çalışmıyor; girdiyi zod zaten doğruladı.
    ((girdi: z.infer<z.ZodObject<S>>) => {
      try {
        return sonucYap(tanim.calistir(girdi));
      } catch (e) {
        return hataYap(e);
      }
    }) as never,
  );
}

/** Ortak şemalar. */
export const tarihSemasi = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tarih YYYY-AA-GG biçiminde olmalı')
  .describe('Tarih, YYYY-AA-GG (ör. 2027-01-15). Date / ISO date.');

export const yilSemasi = z.number().int().min(2010).max(2035).describe('Yıl (2010-2035). Year.');
