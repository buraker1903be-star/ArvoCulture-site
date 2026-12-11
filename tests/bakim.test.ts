import { test } from "node:test";
import assert from "node:assert/strict";
import { bakimdaMi, bakimYaniti } from "@/lib/bakim";

test("bakım kipi yalnızca BAKIM_MODU açıkken devrede", () => {
  assert.equal(bakimdaMi({ NODE_ENV: "production" }), false);
  assert.equal(bakimdaMi({ NODE_ENV: "production", BAKIM_MODU: "" }), false);
  assert.equal(bakimdaMi({ NODE_ENV: "production", BAKIM_MODU: "0" }), false);
  assert.equal(bakimdaMi({ NODE_ENV: "production", BAKIM_MODU: "1" }), true);
  assert.equal(bakimdaMi({ NODE_ENV: "production", BAKIM_MODU: " TRUE " }), true);
});

test("geliştirme sunucusu bakımda da açık kalır", () => {
  /* `vercel env pull` üretimin BAKIM_MODU'sunu yerele indirebilir. */
  assert.equal(bakimdaMi({ NODE_ENV: "development", BAKIM_MODU: "1" }), false);
});

test("bakım yanıtı 503, dizine eklenmez, önbelleğe girmez", async () => {
  const y = bakimYaniti();
  assert.equal(y.status, 503);
  assert.equal(y.headers.get("retry-after"), "3600");
  assert.equal(y.headers.get("cache-control"), "no-store");
  assert.equal(y.headers.get("x-robots-tag"), "noindex");
  assert.match(await y.text(), /bakımdayız/i);
});
