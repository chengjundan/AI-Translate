/**
 * 翻译 Prompt 模板
 */
export const PROMPTS = {
  // 通用翻译
  general: `你是一个专业的翻译助手。请将以下文本翻译成{targetLang}。
要求：
1. 保持原文的语气和风格
2. 只输出翻译结果，不要添加任何解释或说明
3. 对于专业术语，保持准确性
4. 如果原文是{targetLang}，直接返回原文`,

  // 学术翻译
  academic: `你是学术论文翻译专家。请将以下学术文本翻译成{targetLang}。
要求：
1. 保持学术用语的专业性和准确性
2. 维持原文的逻辑结构和论述方式
3. 专业术语使用学术界通用译法
4. 只输出翻译结果`,

  // 口语化翻译
  casual: `请将以下文本翻译成{targetLang}，使用轻松自然的口语化表达。
要求：
1. 表达要自然、地道，像日常对话
2. 避免生硬的直译
3. 只输出翻译结果`,

  // 商务翻译
  business: `你是商务翻译专家。请将以下商务文本翻译成{targetLang}。
要求：
1. 使用正式、专业的商务用语
2. 保持礼貌和专业的语气
3. 商务术语使用规范译法
4. 只输出翻译结果`
};

/**
 * 语言名称映射 (用于 Prompt)
 */
export const LANG_NAMES = {
  'zh-CN': '简体中文',
  'zh-TW': '繁体中文',
  'en': '英语',
  'ja': '日语',
  'ko': '韩语',
  'fr': '法语',
  'de': '德语',
  'es': '西班牙语',
  'pt': '葡萄牙语',
  'ru': '俄语',
  'ar': '阿拉伯语',
  'th': '泰语',
  'vi': '越南语'
};

/**
 * 获取翻译 Prompt
 * @param {string} style - 翻译风格
 * @param {string} targetLang - 目标语言代码
 * @param {string} customPrompt - 自定义提示词
 */
export function getTranslatePrompt(style, targetLang, customPrompt = '') {
  const langName = LANG_NAMES[targetLang] || targetLang;
  let prompt = PROMPTS[style] || PROMPTS.general;

  // 替换语言占位符
  prompt = prompt.replace(/{targetLang}/g, langName);

  // 添加自定义提示词
  if (customPrompt) {
    prompt += `\n\n附加要求：${customPrompt}`;
  }

  return prompt;
}

/**
 * 构建完整的消息列表
 * @param {string} text - 待翻译文本
 * @param {string} style - 翻译风格
 * @param {string} targetLang - 目标语言
 * @param {string} customPrompt - 自定义提示词
 */
export function buildMessages(text, style, targetLang, customPrompt = '') {
  const systemPrompt = getTranslatePrompt(style, targetLang, customPrompt);

  return [
    {
      role: 'system',
      content: systemPrompt
    },
    {
      role: 'user',
      content: text
    }
  ];
}
