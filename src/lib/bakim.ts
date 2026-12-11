/*
  BAKIM KİPİ: SİTE KAPALI, YALNIZCA GELİŞTİRME SUNUCUSU AÇIK.

  Açmak için dağıtımın ortamına `BAKIM_MODU` yazılır (biçimi
  aşağıda) (Vercel →
  Production ortam değişkeni, ardından yeniden dağıtım). Proxy o
  zaman sayfa, API ve dosya ayırt etmeden HER isteğe 503 ve aşağıdaki
  sade sayfayı döner.

  NEDEN 503 (ve 404/403 değil): arama motorları 503'ü "geçici" okur
  ve dizindeki sayfaları silmez; `Retry-After` ne zaman yeniden
  bakacaklarını söyler. 200 ile bir bakım sayfası dönmek, 3.400 ürün
  sayfasının içeriğini "Bakımdayız" ile değiştirmek demek olurdu.

  NEDEN `next dev` HİÇ KAPANMIYOR: bakım, geliştirme sunucusunda
  çalışmaya devam etmek için açılıyor. `vercel env pull` üretim
  değişkenlerini yerel `.env`'e indirebilir; o durumda yerel sunucu
  da kendini kapatırdı.

  API de kapanıyor: vitrinde ödeme geri çağrısı YOK (PayTR'ın
  bildirimi ArvoARC'a gidiyor), yani yarım kalan bir ödemenin
  onayını kaçırmıyoruz.

  Sayfa kendi içinde duruyor (satır içi stil, dış dosya yok) ve
  marka adı YAZMIYOR: vitrin çok mağazalı, aynı dağıtım başka bir
  mağazaya da hizmet edebilir.
*/

/*
  `BAKIM_MODU` iki biçim alır:
  - `1` / `true` / `evet`: dağıtımın hizmet verdiği BÜTÜN adresler kapanır;
  - adres listesi (`arvoculture.com,ornek.com`): yalnızca o adresler.
  Liste neden var: aynı üretim dağıtımı `*.shop.arvo-os.com` altındaki
  başka mağazalara da hizmet ediyor. 11.12.2026'da yalnızca
  ArvoCulture bakıma alınmak istendi; `1` diğer mağazaları da
  kapattı.

  Karşılaştırma İSTEĞİN gerçek adresiyle yapılır, `VITRIN_KONAGI`
  ile değil: o sabitleme tanımlıyken her istek aynı mağazaya
  çözülür ve liste anlamsızlaşırdı. `www.` öneki düşürülür ki
  `arvoculture.com` yazmak `www.arvoculture.com`'u da kapatsın.
*/
const wwwsuz = (k: string) => k.trim().toLowerCase().replace(/^www\./, "");

export function bakimdaMi(
  konak: string,
  ortam: { BAKIM_MODU?: string; NODE_ENV?: string } = process.env,
): boolean {
  if (ortam.NODE_ENV === "development") return false;
  const deger = (ortam.BAKIM_MODU ?? "").trim().toLowerCase();
  if (!deger || deger === "0" || deger === "false" || deger === "hayir") return false;
  if (deger === "1" || deger === "true" || deger === "evet") return true;
  const liste = deger.split(",").map(wwwsuz).filter(Boolean);
  return liste.includes(wwwsuz(konak));
}

export const BAKIM_SAYFASI = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Bakımdayız</title>
<style>
  html,body{height:100%;margin:0}
  body{display:flex;align-items:center;justify-content:center;
    font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
    background:#faf9f7;color:#1c1b1a;padding:24px;box-sizing:border-box}
  main{max-width:28rem;text-align:center}
  h1{font-size:1.5rem;font-weight:600;margin:0 0 .75rem}
  p{margin:0;line-height:1.6;color:#57534e}
  @media (prefers-color-scheme:dark){
    body{background:#1c1b1a;color:#f5f5f4} p{color:#a8a29e}}
</style>
</head>
<body>
<main>
  <h1>Kısa bir bakımdayız</h1>
  <p>Sitemizi yeniliyoruz. Kısa süre içinde yeniden açık olacağız; anlayışınız için teşekkür ederiz.</p>
</main>
</body>
</html>`;

export function bakimYaniti(): Response {
  return new Response(BAKIM_SAYFASI, {
    status: 503,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "retry-after": "3600",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}
