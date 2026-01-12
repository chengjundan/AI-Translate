// API 配置
export const API_CONFIG = {
  BASE_URL: 'https://api.deepseek.com',
  CHAT_ENDPOINT: '/chat/completions',
  DEFAULT_MODEL: 'deepseek-chat',
  MODELS: ['deepseek-chat', 'deepseek-reasoner']
};

// 支持的语言列表
export const LANGUAGES = [
  { code: 'auto', name: '自动检测', nameEn: 'Auto Detect' },
  { code: 'zh-CN', name: '简体中文', nameEn: 'Chinese (Simplified)' },
  { code: 'zh-TW', name: '繁体中文', nameEn: 'Chinese (Traditional)' },
  { code: 'en', name: '英语', nameEn: 'English' },
  { code: 'ja', name: '日语', nameEn: 'Japanese' },
  { code: 'ko', name: '韩语', nameEn: 'Korean' },
  { code: 'fr', name: '法语', nameEn: 'French' },
  { code: 'de', name: '德语', nameEn: 'German' },
  { code: 'es', name: '西班牙语', nameEn: 'Spanish' },
  { code: 'pt', name: '葡萄牙语', nameEn: 'Portuguese' },
  { code: 'ru', name: '俄语', nameEn: 'Russian' },
  { code: 'ar', name: '阿拉伯语', nameEn: 'Arabic' },
  { code: 'th', name: '泰语', nameEn: 'Thai' },
  { code: 'vi', name: '越南语', nameEn: 'Vietnamese' }
];

// 翻译风格
export const TRANSLATE_STYLES = [
  { code: 'general', name: '通用', description: '适合日常翻译' },
  { code: 'academic', name: '学术', description: '适合论文、专业文档' },
  { code: 'casual', name: '口语化', description: '轻松自然的表达' },
  { code: 'business', name: '商务', description: '正式的商务用语' }
];

// 默认设置
export const DEFAULT_SETTINGS = {
  // API 配置
  apiKey: '',
  apiBaseUrl: API_CONFIG.BASE_URL,
  model: API_CONFIG.DEFAULT_MODEL,

  // 翻译设置
  defaultSourceLang: 'auto',
  defaultTargetLang: 'zh-CN',
  translateStyle: 'general',
  enableSelection: true,
  enableContextMenu: true,

  // 快捷键
  translateShortcut: 'Alt+T',
  pageTranslateShortcut: 'Alt+P',

  // 外观
  theme: 'system', // light | dark | system

  // 自定义提示词
  customPrompt: ''
};

// 错误码
export const ERROR_CODES = {
  NO_API_KEY: 'NO_API_KEY',
  INVALID_API_KEY: 'INVALID_API_KEY',
  RATE_LIMITED: 'RATE_LIMITED',
  NETWORK_ERROR: 'NETWORK_ERROR',
  SERVER_ERROR: 'SERVER_ERROR',
  TEXT_TOO_LONG: 'TEXT_TOO_LONG',
  UNKNOWN_ERROR: 'UNKNOWN_ERROR'
};

// 错误消息
export const ERROR_MESSAGES = {
  [ERROR_CODES.NO_API_KEY]: '请先在设置中配置 API Key',
  [ERROR_CODES.INVALID_API_KEY]: 'API Key 无效，请检查配置',
  [ERROR_CODES.RATE_LIMITED]: '请求频率过高，请稍后再试',
  [ERROR_CODES.NETWORK_ERROR]: '网络连接失败，请检查网络',
  [ERROR_CODES.SERVER_ERROR]: '服务器错误，请稍后重试',
  [ERROR_CODES.TEXT_TOO_LONG]: '文本过长，请分段翻译',
  [ERROR_CODES.UNKNOWN_ERROR]: '翻译失败，请重试'
};

// 消息类型
export const MESSAGE_TYPES = {
  // 翻译相关
  TRANSLATE: 'TRANSLATE',
  TRANSLATE_STREAM: 'TRANSLATE_STREAM',
  TRANSLATE_STREAM_CHUNK: 'TRANSLATE_STREAM_CHUNK',
  TRANSLATE_STREAM_END: 'TRANSLATE_STREAM_END',
  TRANSLATE_STREAM_ERROR: 'TRANSLATE_STREAM_ERROR',

  // 设置相关
  GET_SETTINGS: 'GET_SETTINGS',
  SAVE_SETTINGS: 'SAVE_SETTINGS',

  // 历史相关
  ADD_HISTORY: 'ADD_HISTORY',
  GET_HISTORY: 'GET_HISTORY',
  CLEAR_HISTORY: 'CLEAR_HISTORY',

  // 收藏相关
  ADD_FAVORITE: 'ADD_FAVORITE',
  REMOVE_FAVORITE: 'REMOVE_FAVORITE',
  GET_FAVORITES: 'GET_FAVORITES',
  CHECK_FAVORITE: 'CHECK_FAVORITE',

  // 页面翻译
  TRANSLATE_PAGE: 'TRANSLATE_PAGE',
  RESTORE_PAGE: 'RESTORE_PAGE',

  // 快捷键
  SHORTCUT_TRANSLATE: 'SHORTCUT_TRANSLATE',
  SHORTCUT_PAGE_TRANSLATE: 'SHORTCUT_PAGE_TRANSLATE'
};

// 存储 Key
export const STORAGE_KEYS = {
  SETTINGS: 'settings',
  HISTORY: 'history',
  FAVORITES: 'favorites',
  CACHE: 'translateCache'
};

// 历史记录配置
export const HISTORY_CONFIG = {
  MAX_DAYS: 7, // 保留7天
  MAX_ITEMS: 500 // 最多500条
};

// 文本限制
export const TEXT_LIMITS = {
  MAX_SELECTION: 5000, // 划词最大字符
  MAX_INPUT: 10000, // 输入最大字符
  MAX_PAGE_BATCH: 2000 // 整页翻译每批字符
};
