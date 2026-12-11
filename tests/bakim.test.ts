import { test } from "node:test";
import assert from "node:assert/strict";
import { bakimdaMi, bakimYaniti } from "@/lib/bakim";

const uretim = (BAKIM_MODU?: string) => ({ NODE_ENV: "production", BAKIM_MODU });

test("BAKIM_MODU boş ya da kapalıyken hiçbir adres kapanmaz", () => {
  for (const d of [undefined, "", "0", "false"]) {
    assert.equal(bakimdaMi("arvoculture.com", uretim(d)), false);
  }
});

test("1 bütün adresleri kapatır", () => {
  assert.equal(bakimdaMi("arvoculture.com", uretim("1")), true);
  assert.equal(bakimdaMi("deneme.shop.arvo-os.com", uretim(" TRUE ")), true);
});

test("adres listesi yalnızca o mağazayı kapatır, diğerleri açık kalır", () => {
  /* 11.12.2026: `1` ile ArvoCulture'la birlikte *.shop.arvo-os.com da kapandı. */
  const o = uretim("arvoculture.com");
  assert.equal(bakimdaMi("arvoculture.com", o), true);
  assert.equal(bakimdaMi("www.arvoculture.com", o), true);
  assert.equal(bakimdaMi("deneme.shop.arvo-os.com", o), false);
  assert.equal(bakimdaMi("arvo-culture-site-arvo-os.vercel.app", o), false);
  assert.equal(bakimdaMi("b.com", uretim("a.com, B.com")), true);
});

test("geliştirme sunucusu bakımda da açık kalır", () => {
  /* `vercel env pull` üretimin BAKIM_MODU'sunu yerele indirebilir. */
  assert.equal(bakimdaMi("localhost", { NODE_ENV: "development", BAKIM_MODU: "1" }), false);
});

test("bakım yanıtı 503, dizine eklenmez, önbelleğe girmez", async () => {
  const y = bakimYaniti();
  assert.equal(y.status, 503);
  assert.equal(y.headers.get("retry-after"), "3600");
  assert.equal(y.headers.get("cache-control"), "no-store");
  assert.equal(y.headers.get("x-robots-tag"), "noindex");
  assert.match(await y.text(), /bakımdayız/i);
});
