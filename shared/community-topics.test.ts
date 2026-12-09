import { describe, expect, it } from "vitest"
import cachedPosts from "./fixtures/community-topics-cache.json"
import type { NewsItem } from "./types"
import { classifyCommunityPost, communityTopicMatches, communityTopics } from "./community-topics"

function post(title: string, handle = "HuaweiCloud1"): NewsItem {
  return { id: "post-1", url: "https://x.com/example/status/1", title, extra: { community: { name: handle, handle, likes: 0, reposts: 0 } } }
}
const huawei = post("Huawei Cloud LatAm Spark 2026 has kicked off in Cancun, Mexico. At the summit, Huawei Cloud unveiled its Agentic Cloud portfolio, alongside a 1+4+N model and the \"Huawei Cloud LatAm - Agent Partner Program\" aimed at accelerating agentic AI adoption across Latin America.")

describe("community post topic filters", () => {
  it("puts the cached Huawei Agentic Cloud announcement in products, not models", () => {
    const topic = communityTopics([huawei]).get(huawei.id as string)
    expect(communityTopicMatches(topic, "models", "china")).toBe(false)
    expect(communityTopicMatches(topic, "products", "agents")).toBe(true)
    expect(communityTopicMatches(topic, "products", "ecosystem")).toBe(true)
  })

  it("recognizes the cached Hy3D PolyGen release, including its Studio and API access links", () => {
    const item = post("Hy3D PolyGen 3.0 is live, in Pro and flash.\n\nImage or high-poly in, artist-grade low-poly out:\n🔹 4K spatial precision\n🔹 Up to 60K faces, user-defined\n🔹 Native quads, auto part splitting\n🔹 As fast as 15s\n\nTry it in Tencent Hy 3D Studio or API 👇\nAPI：https://t.co/4UN2qnxdM6 \nTencent Hy 3D Studio：https://t.co/sXm3ETTM6a", "TencentHunyuan")
    expect(classifyCommunityPost(item)).toEqual({ section: "models", groups: ["china"] })
  })

  it.each([
    ["Open models let developers fine-tune and run locally. Join us for a webinar.", "NVIDIAAI", "models", "us"],
    ["Join us for a webinar about open models. Register now.", "NVIDIAAI", "updates", "general"],
    ["Get started in Luma today.", "unlisted", "products", "multimodal"],
    ["Get started today.", "LumaLabsAI", "updates", "general"],
    ["Tokens on OpenRouter doubled this year. Save your spot for our webinar.", "OpenRouter", "products", "ecosystem"],
    ["Meet Helios, our smallest, most efficient model yet.", "OpenAI", "models", "us"],
    ["We changed our business model to support the community.", "OpenAI", "updates", "general"],
    ["We reviewed our hiring model with the team.", "OpenAI", "updates", "general"],
    ["Image edits are rolling out in @GeminiApp.", "GoogleDeepMind", "products", "multimodal"],
    ["Thanks @GeminiApp and @OpenAI!", "GoogleDeepMind", "updates", "general"],
    ["Join us for a webinar. Replit now supports private workspaces.", "Replit", "products", "agents"],
    ["Join us for a webinar about Replit. Register now.", "Replit", "updates", "general"],
    ["Introducing Hy3D PolyGen 3.0. Access it through our API platform.", "TencentHunyuan", "models", "china"],
    ["Introducing our new desktop app powered by Hy3D PolyGen 3.0, a new 3D generation model.", "TencentHunyuan", "products", "general"],
    ["Introducing MeshCraft 1.0, a 3D generation model with open weights.", "TencentHunyuan", "models", "china"],
    ["Introducing our new image generation model.", "bfl_ai", "models", "us"],
    ["Introducing a new speech-to-text model.", "OpenAI", "models", "us"],
    ["Gemma pricing has improved. API access is now available.", "GoogleDeepMind", "models", "us"],
    ["OLMo has been upgraded with improved reasoning.", "allen_ai", "models", "us"],
    ["Phi-4 is deprecated. Migrate before retirement.", "MicrosoftAI", "models", "us"],
    ["Join us for a webinar about Hy3D PolyGen 3.0.", "TencentHunyuan", "updates", "general"],
    ["Introducing a new desktop app using the Gemini language model.", "GoogleDeepMind", "products", "general"],
    ["Introducing our cloud platform. It uses the new Hy3D model for mesh generation.", "TencentHunyuan", "products", "ecosystem"],
    ["Hy3D PolyGen 3.0 现已上线，支持 Pro 和 flash 版本。可通过 Studio 和 API 体验。", "TencentHunyuan", "models", "china"],
    ["Introducing Codex app, our new desktop app.", "OpenAI", "products", "agents"],
    ["Weekly Analyst uses a LoRA-adapted MiniCPM-V 4.7 1B to draft briefs locally. Try the demo and get the adapter from the model card.", "OpenBMB", "products", "agents"],
    ["Introducing LingDT-Decision-Fast-1.0, our new open-source decision model built on Ling-3.0-tiny. Built for AI agents.", "AntLingAGI", "models", "china"],
    ["Introducing MiniMax M4. Access it today.", "MiniMax_AI", "models", "china"],
    ["Introducing Mistral Multimodal Embed, our new Forged model for visual search.", "MistralAI", "models", "other"],
    ["Introducing GPT-5. New model weights and benchmarks.", "OpenAI", "models", "us"],
    ["Vidu S3 is live. Two models: S3-Avatar and S3-Editing.", "ViduAI_official", "models", "other"],
    ["With ElevenAgents, automate insurance callbacks.", "ElevenLabs", "products", "agents"],
    ["Explore Kling Image 4.0 on Comfy Router.", "Kling_ai", "products", "multimodal"],
    ["Create a track in Suno music studio.", "suno_ai_", "products", "audio"],
    ["Joint statement from OpenAI and Anthropic on recent advances in cryptography", "OpenAI", "updates", "general"],
    ["Join us for an OpenRouter livestream. Save your spot!", "OpenRouter", "updates", "general"],
    ["Don't just catch up on AWS re:Invent. Register free today.", "AWSCloud", "updates", "general"],
    ["Try it now: https://example.com/new-model/GPT-5 @OpenAI", "runwayml", "updates", "general"],
    ["Introducing a new foundation model. Launching a desktop app too.", "OpenAI", "updates", "mixed"],
    ["我们推出新的智能体平台和云服务。", "HuaweiCloud1", "products", "ecosystem"],
    ["发布新一代语言模型和模型权重。", "deepseek_ai", "models", "china"],
  ])("classifies %s", (title, handle, section, group) => {
    const topic = classifyCommunityPost(post(title, handle))
    expect(topic.section).toBe(section)
    expect(topic.groups).toContain(group)
  })

  it("keeps classification stable when the displayed text is translated", () => {
    const topics = communityTopics([huawei])
    const translated = { ...huawei, title: "华为模型发布" }
    expect([translated].filter(item => communityTopicMatches(topics.get(String(item.id)), "products"))).toHaveLength(1)
    expect([translated].filter(item => communityTopicMatches(topics.get(String(item.id)), "models"))).toHaveLength(0)
  })

  it("does not infer a topic from an author's registry categories", () => {
    for (const handle of ["OpenAI", "HuaweiCloud1", "unknown"]) {
      expect(classifyCommunityPost(post("Thank you!", handle))).toEqual({ section: "updates", groups: ["general"] })
    }
  })
})

// Public post text only; no database state, credentials or translation data.
describe("reviewed community cache batch (54 posts)", () => {
  it.each(cachedPosts)("$id @$handle: $reason", ({ text, handle, expected }) => {
    expect(classifyCommunityPost(post(text, handle))).toEqual(expected)
  })
})
