import { describe, expect, it } from "vitest"
import { parseGithubTrending } from "./adapter"

function row(path = "/owner/project", stars = "11,234", daily = "1,023 stars today") {
  return `<article class="Box-row"><h2><a href="${path}">Owner / Project</a></h2><p>Build tools\n  &amp; apps</p><div><a href="${path}/stargazers"><svg></svg> ${stars}</a><span>Built by <a href="/someone-else"><img src="https://example.com/contributor.png"></a></span><span><svg></svg> ${daily}</span></div></article>`
}

function page(content: string) {
  return `<main><div class="Box">${content}</div></main>`
}

describe("gitHub daily Trending", () => {
  it("extracts exact star counts, readable description and the repository owner avatar", () => {
    const [item] = parseGithubTrending(page(row()))
    expect(item).toMatchObject({
      id: "/owner/project",
      title: "owner/project",
      url: "https://github.com/owner/project",
      extra: {
        hover: "Build tools & apps",
        github: { owner: "owner", name: "project", avatar: "https://github.com/owner.png?size=64", stars: 11234, dailyStars: 1023 },
      },
    })
    expect(item.pubDate).toBeUndefined()
  })
  it("preserves upstream ranking and removes duplicate repository links", () => {
    const items = parseGithubTrending(page(row("/org/low", "5", "1 star today") + row("/org/high") + row("/org/low")))
    expect(items.map(item => item.id)).toEqual(["/org/low", "/org/high"])
    expect(items[0].extra?.github?.dailyStars).toBe(1)
  })
  it("preserves genuine zero and distinguishes missing or malformed values", () => {
    expect(parseGithubTrending(page(row("/org/zero", "0", "0 stars today")))[0].extra?.github).toMatchObject({ stars: 0, dailyStars: 0 })
    for (const [stars, daily] of [["", ""], ["unknown", "unavailable stars today"], ["1,23", "1,23 stars today"]]) {
      expect(parseGithubTrending(page(row("/org/missing", stars, daily)))[0].extra?.github).toMatchObject({ stars: null, dailyStars: null })
    }
  })
  it("never reports weekly or monthly gains as daily gains", () => {
    for (const period of ["this week", "this month"]) {
      expect(parseGithubTrending(page(row("/org/project", "20", `10 stars ${period}`)))[0].extra?.github?.dailyStars).toBeNull()
    }
  })
  it("rejects empty/challenge pages and invalid repository paths to retain old cache", () => {
    for (const html of ["", "<html>Verify you are human</html>", page(row("//evil.example/repo")), page(row("javascript:alert(1)")), page(row("/org/repo/issues"))]) {
      expect(() => parseGithubTrending(html)).toThrow("no recognizable repositories")
    }
  })
})
