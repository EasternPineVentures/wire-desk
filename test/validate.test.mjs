import assert from "node:assert/strict";
import test from "node:test";
import { validateCollection } from "../lib/validate.mjs";

const now = new Date("2026-12-19T19:00:00.000Z");
function story(change = {}) {
  const item = {
    schema: "coinfox_wire_story_v1", status: "published", slug: "test-release",
    headline: "A synthetic release for testing", deck: "This synthetic story exercises the local validator.",
    body: ['Quoted text can contain braces, a colon and even a nested "key": {"key":1}.'],
    published_at: "2026-12-19T14:00:00.000Z", tags: ["markets"], tickers: ["ES"],
    sources: [{label: "Source", url: "https://www.bls.gov/news.release/"}],
    ...change,
  };
  return { name: "2026-12-19-" + item.slug + ".json", text: JSON.stringify(item) };
}
const reject = file => assert.rejects(validateCollection([file], now));

test("returns only reviewed public fields, with the newest story first", async () => {
  const files = [story(), story({slug: "later", example: false, published_at: "2026-12-19T15:00:00.000Z"})];
  const result = await validateCollection(files, now);
  assert.deepEqual(result.map(s => s.slug), ["later", "test-release"]);
  assert.equal(Object.hasOwn(result[0], "example"), false);
  assert.deepEqual(result[1], JSON.parse(files[0].text));
});

test("rejects duplicate keys, including equivalent escape sequences and nested source keys", async () => {
  const file = story();
  for (const text of [
    '{"slug":"first",' + file.text.slice(1),
    '{"sl\\u0075g":"first",' + file.text.slice(1),
    file.text.replace('"label":', '"label":"first","label":'),
  ]) await assert.rejects(validateCollection([{...file, text}], now), /Duplicate JSON key/);
});

test("rejects unsafe paths, unexpected files, excessive bytes and malformed Unicode", async () => {
  for (const name of ["../2026-12-19-test-release.json", "file.json", "script.js", "2026-12-19-test-release.draft.json"]) {
    await reject({...story(), name});
  }
  await reject({...story(), text: '{"slug":'});
  await reject({...story(), text: '{"slug":"' + "é".repeat(24_000) + '"}'});
  await reject({...story(), mode: "120000"});
  await reject(story({headline: "Unsafe directional \u202eordering"}));
  await reject(story({headline: "Broken Unicode \ud800 here"}));
  await assert.rejects(validateCollection([], now));
  await assert.rejects(validateCollection(Array(501).fill(story()), now));
  await assert.rejects(validateCollection([story()], new Date("bad time")));
});

test("new examples and drafts cannot become public", async () => {
  await reject(story({status:"draft"}));
  await reject(story({example:true}));
  await reject(story({slug:"example-wire-story"}));
  await reject({...story(),name:"2026-11-13-example-wire-story.draft.json"});
});

test("credentials are rejected without echoing the matching text", async () => {
  const token = "gh" + "p_" + "z".repeat(36);
  const file = story({body:["An unsafe value was supplied " + token]});
  await assert.rejects(validateCollection([file], now), err =>
    /credential/.test(err.message) && !err.message.includes(token));
  await reject({...file, text:file.text.replace("ghp_", "g\\u0068p_")});
  await reject(story({body:["An exemption marked secret-scan: allow does not belong here."]}));
});

test("source links must be public, uncredentialed, non-affiliate HTTPS", async () => {
  for (const url of [
    "https://127.0.0.1/", "https://[::1]/", "https://0177.0.0.1/", "https://10.0.0.7/",
    "https://router/", "https://internal.localhost/", "https://services.local./", "https://home.arpa/",
    "https://desk.lan/", "https://foo.example.net/", "https://example.org/", "https://fake.invalid/",
    "https://user:pass@www.bls.gov/", "http://www.bls.gov/", "https://www.bls.gov/?ref=a",
    "https://www.bls.gov/?%74oken=x", "https://www.bls.gov/?X-Amz-Signature=abc",
  ]) await reject(story({sources:[{label:"Not for publication", url}]}));
});

test("the original clock and cross-story constraints still apply", async () => {
  await reject(story({published_at:"2026-12-19T19:00:01.000Z"}));
  await reject(story({published_at:"2026-12-19T02:00:00.000Z"}));
  await assert.rejects(validateCollection([story(), story()], now));
  await reject(story({market_view: {
    kind:"review", call_slug:"missing-call", verdict:"unresolved", note:"This earlier call does not exist.",
    call_seen_live_at:null, evidence_at:null,
  }}));
});
