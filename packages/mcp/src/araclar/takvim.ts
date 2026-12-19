import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  ayOzeti,
  bayramlar,
  bugun,
  gunBilgisi,
  gunFarki,
  isGunleri,
  isGunuEkle,
  isGunuMu,
  isGunuSay,
  kopruler,
  oncekiIsGunu,
  oncekiTatil,
  sonrakiIsGunu,
  sonrakiTatil,
  sureEkle,
  tatiller,
  vadeHesapla,
  yasalSureHesapla,
  yasHesapla,
} from '@kadirify/tr-kit';
import type { IsGunuSecenekleri } from '@kadirify/tr-kit';
import { z } from 'zod';
import { aracKaydet, tarihSemasi, yilSemasi } from '../arac.js';

const birim = z.enum(['gun', 'hafta', 'ay', 'yil']).default('gun').describe('Süre birimi: gun, hafta, ay, yil.');

const isGunuAyar = {
  cumartesi_calisilir: z.boolean().default(false).describe('Cumartesi iş günü sayılsın mı?'),
  arife: z
    .enum(['isGunu', 'tatil'])
    .default('isGunu')
    .describe('Arifeler ve 28 Ekim (yarım gün) iş günü mü, tatil mi sayılsın? Varsayılan iş günü.'),
  idari_izin: z.boolean().default(false).describe('Kamu çalışanlarına verilen idari izinler de tatil sayılsın mı?'),
};

function isGunuSecenekleri(a: { cumartesi_calisilir: boolean; arife: 'isGunu' | 'tatil'; idari_izin: boolean }): IsGunuSecenekleri {
  return { haftaSonu: a.cumartesi_calisilir ? [0] : [6, 0], yarimGun: a.arife, idariIzin: a.idari_izin };
}

export function takvimAraclari(s: McpServer): void {
  aracKaydet(s, 'takvim', {
    ad: 'tatiller',
    baslik: 'Resmi tatiller',
    aciklama:
      'Bir yılın Türkiye resmi tatillerini (ulusal, genel, Ramazan ve Kurban bayramları, arifeler) tarih sırasıyla listeler. ' +
      'Bayram tarihleri Diyanet verisidir. / Lists Turkish public holidays for a year.',
    girdi: {
      yil: yilSemasi,
      idari_izin: z.boolean().default(false).describe('Kamu idari izinlerini de ekle.'),
    },
    calistir: ({ yil, idari_izin }) => {
      const liste = tatiller(yil, { idariIzin: idari_izin });
      return { veri: { yil, adet: liste.length, tatiller: liste } };
    },
  });

  aracKaydet(s, 'takvim', {
    ad: 'bayramlar',
    baslik: 'Ramazan ve Kurban bayramları',
    aciklama: 'Yılın Ramazan ve Kurban bayramlarını arife, başlangıç, bitiş ve günleriyle verir. / Religious holidays of a year.',
    girdi: { yil: yilSemasi },
    calistir: ({ yil }) => ({ veri: { yil, bayramlar: bayramlar(yil) } }),
  });

  aracKaydet(s, 'takvim', {
    ad: 'gun_bilgisi',
    baslik: 'Gün bilgisi',
    aciklama:
      'Bir günün adı, hafta sonu olup olmadığı, tatilleri ve iş günü olup olmadığı. "29 Ekim\'de banka açık mı?" gibi sorular için. ' +
      'Tarih verilmezse bugün (İstanbul saati). / Info about a date: weekday, holiday, business day.',
    girdi: { tarih: tarihSemasi.optional() },
    calistir: ({ tarih }) => {
      const t = tarih ?? bugun();
      const b = gunBilgisi(t);
      return { veri: { ...b, isGunu: isGunuMu(t) } };
    },
  });

  aracKaydet(s, 'takvim', {
    ad: 'siradaki_tatil',
    baslik: 'Sonraki / önceki tatil',
    aciklama: 'Verilen tarihten sonraki (ya da önceki) ilk resmi tatili ve kaç gün kaldığını verir. / Next or previous holiday.',
    girdi: {
      tarih: tarihSemasi.optional(),
      yon: z.enum(['sonraki', 'onceki']).default('sonraki'),
      tam_gun: z.boolean().default(false).describe('Yalnızca tam gün tatiller (arifeleri atla).'),
    },
    calistir: ({ tarih, yon, tam_gun }) => {
      const t = tarih ?? bugun();
      const secenek = tam_gun ? { filtre: (x: { yarimGun: unknown }) => !x.yarimGun } : {};
      const tatil = yon === 'sonraki' ? sonrakiTatil(t, secenek) : oncekiTatil(t, secenek);
      return {
        veri: { tarih: t, tatil: tatil ?? null, gunFarki: tatil ? gunFarki(t, tatil.tarih) : null },
        ozet: tatil ? `${tatil.ad}: ${tatil.tarih}` : 'Bulunamadı.',
      };
    },
  });

  aracKaydet(s, 'takvim', {
    ad: 'is_gunu_hesapla',
    baslik: 'İş günü hesapla',
    aciklama:
      'İş günü hesapları (hafta sonu ve resmi tatiller hariç). islem: ' +
      '"say" iki tarih arasındaki iş günü sayısı (başlangıç hariç, bitiş dahil); ' +
      '"ekle" tarihe N iş günü ekler (negatif geri gider); "sonraki"/"onceki" ilk iş günü; ' +
      '"mu" gün iş günü mü; "listele" aralıktaki iş günleri. / Business day calculations.',
    girdi: {
      islem: z.enum(['say', 'ekle', 'sonraki', 'onceki', 'mu', 'listele']),
      tarih: tarihSemasi.describe('Başlangıç tarihi, YYYY-AA-GG.'),
      bitis: tarihSemasi.optional().describe('"say" ve "listele" için bitiş tarihi.'),
      gun: z.number().int().min(-3650).max(3650).optional().describe('"ekle" için iş günü sayısı.'),
      ...isGunuAyar,
    },
    calistir: (a) => {
      const sc = isGunuSecenekleri(a);
      switch (a.islem) {
        case 'say': {
          if (!a.bitis) throw new Error('"say" için bitis gerekli');
          const n = isGunuSay(a.tarih, a.bitis, sc);
          return { veri: { baslangic: a.tarih, bitis: a.bitis, isGunu: n }, ozet: `${n} iş günü.` };
        }
        case 'ekle': {
          if (a.gun === undefined) throw new Error('"ekle" için gun gerekli');
          const t = isGunuEkle(a.tarih, a.gun, sc);
          return { veri: { baslangic: a.tarih, gun: a.gun, sonuc: t, gunAdi: gunBilgisi(t).gunAdi }, ozet: t };
        }
        case 'sonraki':
        case 'onceki': {
          const t = a.islem === 'sonraki' ? sonrakiIsGunu(a.tarih, sc) : oncekiIsGunu(a.tarih, sc);
          return { veri: { tarih: a.tarih, sonuc: t, gunAdi: gunBilgisi(t).gunAdi }, ozet: t };
        }
        case 'mu': {
          const mu = isGunuMu(a.tarih, sc);
          return { veri: { ...gunBilgisi(a.tarih), isGunu: mu }, ozet: mu ? 'İş günü.' : 'İş günü değil.' };
        }
        case 'listele': {
          if (!a.bitis) throw new Error('"listele" için bitis gerekli');
          if (gunFarki(a.tarih, a.bitis) > 400) throw new Error('Aralık en fazla 400 gün olabilir');
          const liste = isGunleri(a.tarih, a.bitis, sc);
          return { veri: { adet: liste.length, gunler: liste } };
        }
      }
    },
  });

  aracKaydet(s, 'takvim', {
    ad: 'ay_ozeti',
    baslik: 'Ay çalışma özeti',
    aciklama:
      'Bir ayın takvim günü, tam ve yarım iş günü, tatil ve hafta sonu sayıları; bordro ve puantaj için. / Monthly working-day summary for payroll.',
    girdi: { yil: yilSemasi, ay: z.number().int().min(1).max(12), ...isGunuAyar },
    calistir: (a) => ({ veri: { ...ayOzeti(a.yil, a.ay, isGunuSecenekleri(a)) } }),
  });

  aracKaydet(s, 'takvim', {
    ad: 'kopru_gunleri',
    baslik: 'Köprü günleri',
    aciklama:
      'Yılda birkaç gün izin alarak tatili uzatma fırsatlarını listeler: hangi günler izin alınmalı, toplam kaç gün tatil olur. ' +
      '/ Bridge-day opportunities to extend holidays.',
    girdi: {
      yil: yilSemasi,
      en_fazla_izin: z.number().min(0.5).max(5).default(2).describe('En fazla kaç gün izin (yarım gün 0,5).'),
    },
    calistir: ({ yil, en_fazla_izin }) => {
      const liste = kopruler(yil, { enFazlaIzin: en_fazla_izin });
      return { veri: { yil, adet: liste.length, kopruler: liste } };
    },
  });

  aracKaydet(s, 'takvim', {
    ad: 'vade_hesapla',
    baslik: 'Ödeme vadesi hesapla',
    aciklama:
      'Başlangıç tarihine süre (gün/hafta/ay/yıl) ekler; sonuç hafta sonu ya da resmi tatile denk gelirse iş gününe kaydırır ve nedenini söyler. ' +
      'Fatura, çek, sözleşme vadeleri için. / Payment due date, shifted to a business day.',
    girdi: {
      baslangic: tarihSemasi,
      miktar: z.number().int().min(-3650).max(3650),
      birim,
      kaydir: z
        .enum(['sonraki', 'onceki', 'kaydirma'])
        .default('sonraki')
        .describe('Tatile denk gelirse: sonraki iş günü, önceki iş günü ya da kaydırma.'),
      cumartesi_calisilir: isGunuAyar.cumartesi_calisilir,
    },
    calistir: ({ baslangic, miktar, birim, kaydir, cumartesi_calisilir }) => {
      const r = vadeHesapla(baslangic, miktar, birim, { kaydir, haftaSonu: cumartesi_calisilir ? [0] : [6, 0] });
      return {
        veri: { ...r },
        ozet: r.kaydirildi
          ? `Vade ${r.vade} (${r.gunAdi}). ${r.takvimTarihi} iş günü değil (${r.neden}); atlanan günler: ${r.atlananGunler?.map((g) => `${g.tarih} ${g.neden}`).join('; ')}.`
          : `Vade ${r.vade} (${r.gunAdi}).`,
      };
    },
  });

  aracKaydet(s, 'takvim', {
    ad: 'yasal_sure_hesapla',
    baslik: 'Yasal süre hesapla',
    aciklama:
      'Tebliğ ya da öğrenme tarihinden itibaren yasal sürenin (ör. 7 gün, 2 hafta, 1 ay) son gününü HMK m.92-93 mantığıyla hesaplar: ' +
      'gün sürelerinde başlangıç günü sayılmaz, son gün tatilse ilk iş gününe uzar. Adli tatil ve özel istisnalar hesaba katılmaz; bilgi amaçlıdır. ' +
      '/ Legal deadline calculation (Turkish civil procedure rules), informational.',
    girdi: { baslangic: tarihSemasi, miktar: z.number().int().min(1).max(3650), birim },
    calistir: ({ baslangic, miktar, birim }) => {
      const r = yasalSureHesapla(baslangic, miktar, birim);
      return {
        veri: { ...r },
        ozet: `Son gün: ${r.sonGun} (${r.gunAdi})${r.uzadi ? `; ${r.takvimSonGunu} iş günü olmadığı için uzadı (${r.atlananGunler?.map((g) => `${g.tarih} ${g.neden}`).join('; ')})` : ''}.`,
      };
    },
  });

  aracKaydet(s, 'takvim', {
    ad: 'yas_hesapla',
    baslik: 'Yaş / süre hesapla',
    aciklama:
      'Doğum tarihinden yaşı yıl-ay-gün olarak, toplam günü ve sonraki doğum gününe kalan günü verir. Tarih verilmezse bugün. ' +
      'Kıdem gibi iki tarih arası süreler için de kullanılabilir. / Age or elapsed time in years, months, days.',
    girdi: { dogum: tarihSemasi.describe('Doğum ya da başlangıç tarihi.'), tarih: tarihSemasi.optional() },
    calistir: ({ dogum, tarih }) => {
      const r = yasHesapla(dogum, tarih ?? bugun());
      return { veri: { ...r }, ozet: `${r.yil} yıl ${r.ay} ay ${r.gun} gün.` };
    },
  });

  aracKaydet(s, 'takvim', {
    ad: 'tarih_hesapla',
    baslik: 'Tarih ekle / fark',
    aciklama:
      'Takvim günü hesabı (tatiller dikkate alınmaz): islem "ekle" tarihe gün/hafta/ay/yıl ekler (31 Ocak + 1 ay = 28/29 Şubat); ' +
      '"fark" iki tarih arasındaki gün sayısını verir. / Calendar date add/diff.',
    girdi: {
      islem: z.enum(['ekle', 'fark']),
      tarih: tarihSemasi,
      miktar: z.number().int().min(-36500).max(36500).optional(),
      birim,
      bitis: tarihSemasi.optional(),
    },
    calistir: ({ islem, tarih, miktar, birim, bitis }) => {
      if (islem === 'ekle') {
        if (miktar === undefined) throw new Error('"ekle" için miktar gerekli');
        const t = sureEkle(tarih, miktar, birim);
        return { veri: { sonuc: t, gunAdi: gunBilgisi(t).gunAdi }, ozet: t };
      }
      if (!bitis) throw new Error('"fark" için bitis gerekli');
      const g = gunFarki(tarih, bitis);
      return { veri: { gun: g }, ozet: `${g} gün.` };
    },
  });
}
