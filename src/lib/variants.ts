import { cache } from "react";
import { rpc } from "@/lib/arc";
import { vitrinKonagi } from "@/lib/konak";

/**
 * Ürün varyantları.
 *
 * Sepet ürün slug’ı yerine varyant SKU’su taşımalı; aksi hâlde
 * müşteri "L" seçse bile sipariş stokta olan herhangi bir
 * varyanta bağlanıyor ve yanlış beden gönderiliyor.
 */
export type Variant = {
  sku: string;
  title: string;
  color: string | null;
  size: string | null;
  price: number;
  compare_at_price: number | null;
  stock: number;
  available: boolean;
};

/*
  OKUNAMADI, "VARYANT YOK" DEĞİL (17.10.2026).

  Burada `rpcOrEmpty` kullanılıyordu: ArvoARC'a giden çağrı hata
  verdiğinde boş liste dönüyor, ürün sayfası bunu "bu ürünün seçeneği
  yok" diye okuyordu. Sonuç, düzeltilmiş bir hatanın sessizce geri
  gelmesiydi:

    - seçenek listesi boş → renk/beden sorulmuyor,
    - seçili varyant yok → sepete SKU yazılmıyor,
    - ödeme adımında SKU yerine slug gidiyor,
    - ArvoARC slug'ı gördüğünde stokta olan HERHANGİ bir varyanta
      bağlıyor (arc_create_order: `order by (v.stock > 0) desc`).

  Yani müşteri rujun hangi tonunu aldığını seçmemiş sayılıyor ve
  kutudan başka ton çıkıyordu. Üstelik karttaki fiyat varyantların
  EN DÜŞÜĞÜ (min(v.price)); ödenen tutar da farklı olabiliyordu.

  BOŞ LİSTE DE ARIZADIR: hem ürün hem katalog fonksiyonu varyant
  tablosuna INNER JOIN ile bağlanıyor, yani sayfası açılabilen her
  ürünün en az bir varyantı var. Boş sonuç geldiyse okuma eksiktir.

  Bu yüzden çağıran taraf iki hâli ayırt edebiliyor; ürün sayfası
  okunamadığında sepete eklemeyi kapatıp durumu söylüyor.
*/
export type VaryantSonucu = {
  varyantlar: Variant[];
  /** Okuma başarısız ya da boş döndü: seçenekler bilinmiyor. */
  okunamadi: boolean;
};

export const getProductVariants = cache(
  async (slug: string): Promise<VaryantSonucu> => {
    let rows: Variant[];
    try {
      rows = await rpc<Variant>(
        "arc_storefront_variants",
        { p_host: await vitrinKonagi(), p_slug: slug },
        /* Ürün sayfasıyla aynı pencere: rota 60 saniye saklanıyor,
           bu çağrıyı tazelemek çelişki üretiyor ve sayfayı hiç
           çizdirmiyordu (lib/products.ts'teki uzun not). */
        { revalidate: 60, tags: ["storefront-variants"] },
      );
    } catch (error) {
      console.error(error);
      return { varyantlar: [], okunamadi: true };
    }

    if (rows.length === 0) {
      /*
        YAYINDA OLMAYAN ÜRÜN DE BURAYA DÜŞÜYOR; eskiden her biri arıza
        diye günlüğe yazılıyordu (30.11.2026, canlı hata listesinden
        ölçüldü). Vercel'in hata listesindeki beş kümenin BEŞİ de
        yayında olmayan bir adresti: iki taslak ürün
        (arc_products.status = 'draft'), hiç var olmayan bir slug
        (sonunda boşluk taşıyan bir adres) ve `/urun/null`. Üçünde de
        sayfa 404 veriyor — ama hata listesi "varyant dönmedi" diyordu
        ve dokuz kullanıcı/dokuz olay olarak sayılıyordu.

        Bedeli görünmez ama gerçek: GERÇEK bir varyant arızası
        (yayındaki bir ürünün satın alma kutusunun kapanması) bu
        gürültünün içinde ayırt edilemez. Herkesin yok saymayı
        öğrendiği bir uyarı, hiç olmayan uyarıdan kötüdür.

        Ürün okuması bu çağrıyla AYNI `Promise.all` içinde döndüğü için
        burada "ürün yayında mı" bilinmiyor. O yüzden karar çağırana
        geçti: ürün sayfası `notFound()` engelinden SONRA yazıyor
        (components/urun-sayfasi.tsx), yani yalnızca yayındaki ürün
        için. Boş sonucun arıza sayılması DEĞİŞMEDİ — `okunamadi`
        yine true ve satın alma kutusu yine kapanıyor.
      */
      return { varyantlar: [], okunamadi: true };
    }

    return {
      varyantlar: rows.map((row) => ({
        ...row,
        // Tutarlar kuruş olarak gelir.
        price: Number(row.price) / 100,
        compare_at_price: row.compare_at_price
          ? Number(row.compare_at_price) / 100
          : null,
      })),
      okunamadi: false,
    };
  },
);
