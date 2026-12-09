import type { NewsItem } from "./types"
import { communitySections, publishersForHandle } from "./community"

export const communityTopicSections = {
  models: { label: "模型", groups: { ...communitySections.models.groups } },
  products: { label: "产品", groups: { ...communitySections.products.groups, general: "其他产品/服务" } },
  updates: { label: "其他动态", groups: { general: "其它", mixed: "模型与产品综合发布" } },
} as const
export type CommunityTopicSection = keyof typeof communityTopicSections
export interface CommunityTopic {
  section: CommunityTopicSection
  groups: string[]
}

// Account names and linked URLs describe provenance, not the topic of a post.
const productSignals: [string, RegExp][] = [
  ["agents", /\b(?:Claude Code|Codex(?: app)?|GitHub Copilot|Cursor|Devin|Replit(?: Agent)?|Agentforce(?: Coworker)?|security Teammates|Manus|Hermes Agent|ElevenAgents|Perplexity Computer|Weekly Analyst|Agent Fabric|Agentic Cloud|agent(?:ic)? (?:workflow|platform|tool|assistant)|coding (?:agent|assistant)|developer toolkit)\b|编程助手|智能体平台|智能体工作流|Agent\s*(?:工具|平台|产品)/i],
  ["multimodal", /\b(?:Firefly|Ideogram|Pika API Club|Dream Machine|Comfy(?:UI| Router)|video (?:editor|generator)|image (?:editor|generator)|Made (?:in|with) Luma)\b|视频生成工具|图像编辑器|多模态应用/i],
  ["audio", /\b(?:Suno|ElevenReader|music (?:generator|studio)|voice studio|text.to.speech (?:app|tool))\b|音乐生成工具|语音应用|配音工具/i],
  ["ecosystem", /\b(?:Baidu AI Cloud|Mistral Apps|Google AI Studio|Pika API Club|Vera Rubin|GB300 NVL72|Agentic Cloud|cloud (?:portfolio|platform|service)|OpenRouter|Together (?:AI|API)|Snowflake Cortex|API (?:endpoint|platform|service)|inference (?:service|platform)|developer (?:platform|console)|model marketplace)\b|云服务|云平台|模型平台|开发者平台|推理服务/i],
  ["general", /\b(?:AINOTE(?: 2)?|Cerebras WSE|product (?:portfolio|suite)|desktop app|mobile app|web app|subscription plan|new (?:app|tool|service|SDK)|developer toolkit)\b|产品组合|产品套件|桌面应用|移动应用|订阅套餐|新(?:工具|应用|服务)/i],
]
// Families are topic evidence, never an account-based default. Keep versionless
// names too: pricing, access and retirement posts often omit a version number.
const modelName = /\b(?:GPT[- ]\d[\w.-]*|Claude (?:Opus|Sonnet|Haiku)(?:[- ]\d[\w.-]*)?|Claude[- ]\d[\w.-]*|Qwen[\w.-]*|DeepSeek[\w.-]*|GLM[- ]?\d[\w.-]*|Llama[\w.-]*|MiniCPM[\w.-]*|InternLM[\w.-]*|InternVL[\w.-]*|MiMo[\w.-]*|Ling[- ]\d[\w.-]*|FLUX[\w.-]*|Gemini(?! App\b)[\w.-]*|Gemma[\w.-]*|MiniMax[- ]M\d[\w.-]*|Step[- ]?\d[\w.-]*|Vidu S\d[\w.-]*|S3-(?:Avatar|Editing)|Hy4(?: flash)?|Nano Banana[- ]?\d[\w.-]*|Hy3D(?: PolyGen)?|Hunyuan[\w.-]*|Grok[- ]?\d[\w.-]*|Phi[- ]?\d[\w.-]*|OLMo[\w.-]*|Nemotron[\w.-]*|Ministral[\w.-]*|Mistral (?:Large|Small|Medium|Multimodal Embed)|Granite[- ]?\d[\w.-]*|Amazon Nova|Stable Diffusion|Kolors|Kling (?:Image|Video)[- ]?\d[\w.-]*)\b|混元(?:3D|图像|视频)?|盘古大?模型|文心大?模型/i
const modelEvidence = /\b(?:our (?:(?:smallest|largest|most|more|efficient|capable|fastest|fast|compact|powerful|open-source)[, ]+){0,6}model|new (?:[\w-]+ ){0,3}models?|model (?:weights|architecture)|(?:open|releasing|released|download|publish(?:ing|ed)?) (?:the |our )?weights|(?:pretrained|foundation|frontier|reasoning|language|embedding|decision|diffusion|3D(?: generation)?|image generation|video generation|text.to.speech|speech.to.text) models?|(?:model|LLM) (?:release|benchmark|training))\b|(?:发布|开源|推出).{0,30}(?:大模型|模型权重)|模型(?:权重|架构|评测|训练)|(?:语言|推理|基础|嵌入|扩散|三维生成|3D生成|图像生成|视频生成|语音合成)模型/i
const release = /\b(?:introduc(?:ing|e)|announc(?:e|ed|ing)|launch(?:ed|ing)?|releas(?:e|ed|ing)|unveil(?:ed|ing)?|now available|is (?:live|here)|roll(?:ing)? out|updat(?:e|ed|ing)|upgrad(?:e|ed|ing)|improv(?:e|ed|ing)|new version|pricing|price|API access|deprecat(?:e|ed|ion)|retir(?:e|ed|ing)|available via)\b|发布|推出|上线|开源|更新|升级|增强|新版|价格|降价|开放|下线|弃用/i
const productRelease = /\b(?:introduc(?:ing|e)|launch(?:ed|ing)?|releas(?:e|ed|ing)|unveil(?:ed|ing)?|roll(?:ing)? out|updat(?:e|ed|ing)|upgrad(?:e|ed|ing))\b[^.!?\r\n]{1,90}\b(?:app|toolkit|portfolio|platform|SDK|service|product|Claude Code|Codex|Copilot|Cursor|Hermes Agent)\b|(?:发布|推出|上线|更新|升级)[^。！？\r\n]{0,60}(?:应用|工具|产品|平台|服务)/i
const event = /\b(?:register|save your spot|join us|webinar|talks? at|(?:at|by) our booth|lineup of talks|caught up with|joint statement|conference|summit|bookstores?|behind.the.scenes)\b|报名|直播预告|联合声明|峰会|研讨会/i
// Using an existing model in a product is not a release of that model.
const integration = /\b(?:powered by|built (?:on|with)|uses?|using|integrat(?:e|es|ed|ing)|adds? support for|now (?:available )?(?:in|on)|(?:use|explore) [^.!?\r\n]{1,60} (?:in|on))\b|接入|搭载|基于.{0,30}(?:构建|打造)/i

// Product handles can carry the only explicit destination in a feature rollout.
// Keep only known product identities; organizational mentions are not topic evidence.
const productMentions: Record<string, string> = {
  geminiapp: "Gemini App",
  googleaistudio: "Google AI Studio",
  flowbygoogle: "Google Flow",
}
// Topic evidence also includes actual usage and capabilities, even without a launch.
const modelDiscussion = /\b(?:open(?:-weight| source)?|small|large|language|foundation) models?\s+(?:can|let|enable|allow|support)\b/i
const productUsage = /\b(?:tokens?|requests?|users?|usage)\b[^.!?\r\n]{1,50}\b(?:on|in|through)\b|\b(?:teaming up|partnering|partnership)\b/i
const lumaEntry = /\b(?:get start(?:ed)?|try|create|generate)\b[^.!?\r\n]{1,50}\b(?:in|with|on) Luma\b/i
const imageSurface = /\b(?:Runway|Firefly|ChatGPT|Gemini App|Google Flow|Google AI Studio)\b/i
const imageFeatures = /\b(?:images?|designs?|characters?|edits?|exports?|backgrounds?|SVG|HEX color)\b/i
const featureDelivery = /\b(?:built|brings?|can now|now (?:in beta|generally available|available)|roll(?:ing)? out)\b/i

/** Local evidence rules: determine the post's event before assigning its region. */
export function classifyCommunityPost(item: Pick<NewsItem, "title" | "extra">): CommunityTopic {
  const text = item.title.replace(/https?:\/\/\S+|@(\w+)/g, (_, handle: string | undefined) => handle ? (productMentions[handle.toLowerCase()] ?? " ") : " ")
  // Keep decimals in model versions intact. A later app/API access link must not
  // override a model launch in the opening sentence, nor imply a second launch.
  const statements = text.split(/(?:[!?。！？]|\.(?=\s|$)|\r?\n)+/).filter(part => part.trim())
  const namedModel = modelName.test(text)
  const hasEvent = event.test(text)
  const productLaunch = statements.some(part => productRelease.test(part))
  const deliveredFeature = featureDelivery.test(text)
  // A standalone speculative question does not describe a shipped capability.
  if (/^\s*(?:can|could|would)\b[^.!?\r\n]+\?\s*$/i.test(text) && !release.test(text)) {
    return { section: "updates", groups: ["general"] }
  }
  const discussedModel = statements.some(part => modelDiscussion.test(part) && !event.test(part))
  const signals = new Set(productSignals.filter(([, signal]) => signal.test(text)).map(([key]) => key))
  if (lumaEntry.test(text)) signals.add("multimodal")
  if (imageSurface.test(text) && imageFeatures.test(text) && (deliveredFeature || integration.test(text))) signals.add("multimodal")
  if (/\bagents?\b/i.test(text) && deliveredFeature && /\b(?:memory|routines?|skills?|context)\b/i.test(text)) signals.add("agents")
  if (/\bwith [^.!?\r\n]{1,60} in Claude\b/i.test(text) && /\bcan now\b/i.test(text)) signals.add("agents")
  if (/\bapp\b/i.test(text) && /\bfree credits\b/i.test(text) && /\busers\b/i.test(text)) signals.add("general")
  const groups = productSignals.map(([key]) => key).filter(key => signals.has(key) && (signals.size === 1 || key !== "general"))
  const productDemo = statements.some(part => productSignals.some(([, signal]) => signal.test(part))
    && /\b(?:lets? you|enables? you|can now|supports?|turns? (?!what\b)[^.!?\r\n]+ into)\b/i.test(part))
  const product = groups.length > 0 && (!hasEvent || productLaunch || productDemo || statements.some(part => productUsage.test(part) && !event.test(part) && productSignals.some(([, signal]) => signal.test(part))))
  const model = statements.some((part) => {
    const explicitModel = modelEvidence.test(part)
    const modelUpdate = modelName.test(part) && release.test(part)
    return (explicitModel || modelUpdate)
      && !productRelease.test(part)
      && !(product && integration.test(part))
      // An event agenda can mention models in later lines. Require an actual
      // release outside the event invitation before promoting that post.
      && (!hasEvent || (!event.test(part) && release.test(part)))
  })
  if (model && product && productLaunch) return { section: "updates", groups: ["mixed"] }
  if (model || (discussedModel && !product) || (namedModel && !product && !hasEvent)) {
    const region = publishersForHandle(item.extra?.community?.handle).find(p => p.section === "models")?.group
    return { section: "models", groups: [region || "other"] }
  }
  if (product) return { section: "products", groups }
  return { section: "updates", groups: ["general"] }
}

/** Always classify originals; translated wording must never move a post between tabs. */
export function communityTopics(items: NewsItem[]) {
  return new Map(items.map(item => [String(item.id), classifyCommunityPost(item)]))
}

export function communityTopicMatches(topic: CommunityTopic | undefined, section: CommunityTopicSection, group = "all") {
  return topic?.section === section && (group === "all" || topic.groups.includes(group))
}
