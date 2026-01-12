/**
 * 国际化工具
 */
export const i18n = {
  /**
   * 获取翻译文本
   * @param {string} key - 消息 key
   * @param {string[]} substitutions - 替换参数
   */
  get(key, substitutions = []) {
    return chrome.i18n.getMessage(key, substitutions) || key;
  },

  /**
   * 获取当前语言
   */
  getLocale() {
    return chrome.i18n.getUILanguage();
  },

  /**
   * 检查是否为中文环境
   */
  isChinese() {
    const locale = this.getLocale();
    return locale.startsWith('zh');
  },

  /**
   * 批量翻译 DOM 元素
   * 查找所有带有 data-i18n 属性的元素并翻译
   */
  translatePage() {
    // 翻译文本内容
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      el.textContent = this.get(key);
    });

    // 翻译 placeholder
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      el.placeholder = this.get(key);
    });

    // 翻译 title
    document.querySelectorAll('[data-i18n-title]').forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      el.title = this.get(key);
    });
  }
};

/**
 * 语言名称映射 (用于显示)
 */
export const LANGUAGE_NAMES = {
  'zh-CN': {
    'auto': '自动检测',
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
  },
  'en': {
    'auto': 'Auto Detect',
    'zh-CN': 'Chinese (Simplified)',
    'zh-TW': 'Chinese (Traditional)',
    'en': 'English',
    'ja': 'Japanese',
    'ko': 'Korean',
    'fr': 'French',
    'de': 'German',
    'es': 'Spanish',
    'pt': 'Portuguese',
    'ru': 'Russian',
    'ar': 'Arabic',
    'th': 'Thai',
    'vi': 'Vietnamese'
  }
};

/**
 * 获取语言名称
 * @param {string} code - 语言代码
 * @param {string} locale - 显示语言 (默认使用当前环境)
 */
export function getLanguageName(code, locale) {
  const lang = locale || (i18n.isChinese() ? 'zh-CN' : 'en');
  const names = LANGUAGE_NAMES[lang] || LANGUAGE_NAMES['en'];
  return names[code] || code;
}

/**
 * 格式化时间
 * @param {number} timestamp - 时间戳
 */
export function formatTime(timestamp) {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now - date;

  // 1分钟内
  if (diff < 60000) {
    return i18n.isChinese() ? '刚刚' : 'Just now';
  }

  // 1小时内
  if (diff < 3600000) {
    const minutes = Math.floor(diff / 60000);
    return i18n.isChinese() ? `${minutes}分钟前` : `${minutes}m ago`;
  }

  // 今天
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString(i18n.getLocale(), {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  // 昨天
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return i18n.isChinese() ? '昨天' : 'Yesterday';
  }

  // 7天内
  if (diff < 7 * 24 * 3600000) {
    const days = Math.floor(diff / (24 * 3600000));
    return i18n.isChinese() ? `${days}天前` : `${days}d ago`;
  }

  // 其他
  return date.toLocaleDateString(i18n.getLocale(), {
    month: 'short',
    day: 'numeric'
  });
}

/**
 * 格式化数字
 * @param {number} num - 数字
 */
export function formatNumber(num) {
  if (num < 1000) return num.toString();
  if (num < 10000) return (num / 1000).toFixed(1) + 'k';
  return (num / 10000).toFixed(1) + 'w';
}
