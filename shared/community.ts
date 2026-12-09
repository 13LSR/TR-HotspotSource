/** Publisher categories describe the account, not the topic of each post. */
export const COMMUNITY_POST_LIMIT = 240
export const communitySections = {
  models: { label: "模型", groups: { us: "美国", china: "中国", other: "其他" } },
  products: { label: "产品", groups: { agents: "AI 编程/Agent", multimodal: "多模态", audio: "音频/音乐", ecosystem: "模型平台/生态" } },
} as const
export type CommunitySection = keyof typeof communitySections
export type CommunityGroup = keyof typeof communitySections.models.groups | keyof typeof communitySections.products.groups
export interface CommunityPublisher {
  name: string
  section: CommunitySection
  group: CommunityGroup
  handles: string[]
  note?: string
}
const group = (section: CommunitySection, category: CommunityGroup, entries: [string, string, string?][]): CommunityPublisher[] => entries.map(([name, handles, note]) => ({ name, section, group: category, handles: handles.split(" ").filter(Boolean), ...(note ? { note } : {}) }))

export const communityPublishers: CommunityPublisher[] = [
  ...group("models", "us", [
    ["OpenAI", "OpenAI"],
    ["Anthropic / Claude", "AnthropicAI claudeai"],
    ["Google DeepMind", "GoogleDeepMind"],
    ["Meta AI / Llama", "AIatMeta"],
    ["xAI / Grok", "SpaceXAI grok"],
    ["Microsoft AI / Phi", "MicrosoftAI"],
    ["NVIDIA", "NVIDIAAI nvidia"],
    ["Ai2", "allen_ai"],
    ["Amazon Nova", "AWSCloud"],
    ["Perplexity", "perplexity_ai"],
    ["IBM Granite", "IBMResearch"],
    ["Salesforce", "SalesforceDevs"],
    ["Snowflake", "SnowflakeDB"],
    ["Liquid AI", "LiquidAI"],
    ["Nous Research", "NousResearch"],
    ["Cerebras", "Cerebras"],
    ["Prime Intellect", "PrimeIntellect"],
    ["Inception", "_inception_ai"],
    ["Stability AI", "StabilityAI"],
    ["Black Forest Labs", "bfl_ai"],
  ]),
  ...group("models", "china", [
    ["Qwen", "Alibaba_Qwen"],
    ["DeepSeek", "deepseek_ai"],
    ["Z.ai / GLM", "Zai_org"],
    ["Kimi", "Kimi_Moonshot"],
    ["MiniMax", "MiniMax_AI"],
    ["腾讯混元", "TencentHunyuan"],
    ["字节 Seed", "ByteDanceSeed"],
    ["阶跃星辰", "StepFun_ai"],
    ["百川", "BaichuanAI"],
    ["01.AI", "01AI_Yi"],
    ["小米 MiMo", "XiaomiMiMo"],
    ["InternLM", "intern_lm"],
    ["百度文心", "Baidu_Inc"],
    ["华为盘古", "HuaweiCloud1"],
    ["讯飞星火", "iflytek1999", "讯飞企业官方账号"],
    ["商汤日日新", "SenseTimeGroup"],
    ["美团 LongCat", "Meituan_LongCat"],
    ["快手 Kolors", "Kwai_Kolors"],
    ["OpenBMB / MiniCPM", "OpenBMB"],
    ["OpenGVLab / InternVL", "opengvlab"],
    ["BAAI", "BAAIBeijing"],
    ["Ant Ling", "AntLingAGI"],
    ["Wan", "Alibaba_Wan"],
    ["Skywork", "Skywork_ai"],
  ]),
  ...group("models", "other", [
    ["Mistral AI", "MistralAI"],
    ["Cohere Labs", "cohere"],
  ]),
  ...group("products", "agents", [
    ["Claude Code", "claudeai"],
    ["OpenAI Codex", "OpenAI"],
    ["Cursor", "cursor_ai"],
    ["GitHub Copilot", "GitHubCopilot"],
    ["Cognition / Devin", "cognition_labs"],
    ["Replit", "Replit"],
    ["Manus", "ManusAI"],
  ]),
  ...group("products", "multimodal", [
    ["Runway", "runwayml"],
    ["Stability AI", "StabilityAI"],
    ["Black Forest Labs / FLUX", "bfl_ai"],
    ["Midjourney", "midjourney"],
    ["Ideogram", "ideogram_ai"],
    ["Luma", "LumaLabsAI"],
    ["Pika", "pika_labs"],
    ["Adobe Firefly", "AdobeFirefly"],
    ["Kling", "Kling_ai"],
    ["Vidu", "ViduAI_official"],
    ["Wan", "Alibaba_Wan"],
  ]),
  ...group("products", "audio", [
    ["ElevenLabs", "ElevenLabs"],
    ["Suno", "suno_ai_"],
  ]),
  ...group("products", "ecosystem", [
    ["Hugging Face", "huggingface"],
    ["OpenRouter", "OpenRouter"],
    ["Together AI", "togethercompute"],
    ["Snowflake Cortex", "SnowflakeDB"],
    ["Salesforce AI", "SalesforceDevs"],
  ]),
]

export const communityAccounts = [...new Map(communityPublishers.flatMap(publisher => publisher.handles).map(handle => [handle.toLowerCase(), handle])).values()]

export function publishersForHandle(handle?: string) {
  return handle ? communityPublishers.filter(publisher => publisher.handles.some(account => account.toLowerCase() === handle.toLowerCase())) : []
}

/** Old D1 snapshots can still contain this retired presentation message. */
export function communityPublicMessage(message?: string) {
  return message && !/^本次有\s*\d+\s*条结果未能取得正文/.test(message) ? message : undefined
}
