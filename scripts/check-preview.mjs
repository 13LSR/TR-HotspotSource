import assert from "node:assert/strict"
import process from "node:process"

const base = new URL(process.argv[2] || "http://localhost:8788")
const page = await fetch(base)
assert.equal(page.status, 200, "Homepage must return HTTP 200")
const html = await page.text()
const assets = [...html.matchAll(/(?:src|href)="([^"\s]+\.(?:js|css))"/g)]
  .map(([, path]) => new URL(path, base))
  .filter(url => url.origin === base.origin)
assert.ok(assets.length > 0, "Homepage must reference application JS/CSS")
for (const url of assets) {
  const response = await fetch(url)
  const type = response.headers.get("content-type") || ""
  assert.equal(response.status, 200, `${url.pathname}: HTTP ${response.status}`)
  assert.match(type, url.pathname.endsWith(".js") ? /(?:javascript|ecmascript)/i : /text\/css/i, `${url.pathname}: expected JS/CSS, received ${type}; an HTML fallback causes a blank page`)
  assert.ok((await response.text()).length > 0, `${url.pathname}: empty asset`)
  console.log(`OK ${url.pathname} (${type})`)
}
console.log("Preview homepage and application assets are reachable.")
