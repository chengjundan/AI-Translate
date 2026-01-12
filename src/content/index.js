import { MESSAGE_TYPES, TEXT_LIMITS } from '../utils/constants.js';
import { TranslateTooltip } from './tooltip.js';

// 全局变量
let tooltip = null;
let settings = null;
let selectionTimeout = null;

/**
 * 初始化 Content Script
 */
async function init() {
  // 获取设置
  settings = await getSettings();

  // 创建翻译弹窗
  tooltip = new TranslateTooltip();

  // 如果启用划词翻译，初始化
  if (settings.enableSelection) {
    initSelectionTranslate();
  }

  // 监听消息
  chrome.runtime.onMessage.addListener(handleMessage);

  // 监听设置变化
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.settings) {
      settings = { ...settings, ...changes.settings.newValue };

      // 更新主题
      if (tooltip) {
        tooltip.setTheme(settings.theme);
      }
    }
  });

  console.log('AI-Translate content script initialized');
}

/**
 * 获取设置
 */
async function getSettings() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: MESSAGE_TYPES.GET_SETTINGS }, (response) => {
      resolve(response || {});
    });
  });
}

/**
 * 初始化划词翻译
 */
function initSelectionTranslate() {
  // 监听鼠标抬起事件
  document.addEventListener('mouseup', handleMouseUp);

  // 监听鼠标按下事件（关闭弹窗）
  document.addEventListener('mousedown', handleMouseDown);

  // 监听键盘事件
  document.addEventListener('keydown', handleKeyDown);
}

/**
 * 处理鼠标抬起
 */
function handleMouseUp(e) {
  // 忽略在弹窗内的点击
  if (tooltip && tooltip.element && tooltip.element.contains(e.target)) {
    return;
  }

  // 清除之前的定时器
  clearTimeout(selectionTimeout);

  // 延迟检测选中文本（等待选择完成）
  selectionTimeout = setTimeout(() => {
    const selection = window.getSelection();
    const text = selection.toString().trim();

    // 检查文本长度
    if (text && text.length > 0 && text.length <= TEXT_LIMITS.MAX_SELECTION) {
      // 获取选中位置
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();

      // 显示翻译弹窗
      showTranslateTooltip(text, {
        x: rect.left + rect.width / 2 + window.scrollX,
        y: rect.bottom + window.scrollY + 10
      });
    }
  }, 300);
}

/**
 * 处理鼠标按下
 */
function handleMouseDown(e) {
  // 如果点击在弹窗外部，关闭弹窗
  if (tooltip && tooltip.element && !tooltip.element.contains(e.target)) {
    // 如果弹窗没有被固定，则关闭
    if (!tooltip.isPinned) {
      tooltip.hide();
    }
  }
}

/**
 * 处理键盘事件
 */
function handleKeyDown(e) {
  // ESC 关闭弹窗
  if (e.key === 'Escape' && tooltip) {
    tooltip.hide();
  }
}

/**
 * 显示翻译弹窗
 */
async function showTranslateTooltip(text, position) {
  if (!tooltip) {
    tooltip = new TranslateTooltip();
  }

  // 显示弹窗
  tooltip.show(text, position);
  tooltip.setLoading(true);

  try {
    // 请求翻译
    const response = await chrome.runtime.sendMessage({
      type: MESSAGE_TYPES.TRANSLATE_STREAM,
      data: {
        text,
        targetLang: settings.defaultTargetLang || 'zh-CN',
        sourceLang: 'auto'
      }
    });

    // 如果是缓存结果，直接显示
    if (response && response.fromCache) {
      tooltip.setResult(response.result);
      tooltip.setLoading(false);
    }
  } catch (error) {
    tooltip.setError(error.message || '翻译失败');
    tooltip.setLoading(false);
  }
}

/**
 * 处理来自 Background 的消息
 */
function handleMessage(message, sender, sendResponse) {
  const { type, data } = message;

  switch (type) {
    // 流式翻译分块
    case MESSAGE_TYPES.TRANSLATE_STREAM_CHUNK:
      if (tooltip) {
        tooltip.appendResult(data.chunk);
      }
      break;

    // 流式翻译完成
    case MESSAGE_TYPES.TRANSLATE_STREAM_END:
      if (tooltip) {
        tooltip.setResult(data.result);
        tooltip.setLoading(false);
      }
      break;

    // 流式翻译错误
    case MESSAGE_TYPES.TRANSLATE_STREAM_ERROR:
      if (tooltip) {
        tooltip.setError(data.error || '翻译失败');
        tooltip.setLoading(false);
      }
      break;

    // 快捷键翻译
    case MESSAGE_TYPES.SHORTCUT_TRANSLATE:
      handleShortcutTranslate(data);
      break;

    // 整页翻译
    case MESSAGE_TYPES.SHORTCUT_PAGE_TRANSLATE:
      handlePageTranslate();
      break;
  }

  sendResponse({ received: true });
  return false;
}

/**
 * 处理快捷键翻译
 */
function handleShortcutTranslate(data) {
  let text = data?.text;

  // 如果没有传入文本，获取当前选中的文本
  if (!text) {
    const selection = window.getSelection();
    text = selection.toString().trim();
  }

  if (!text) {
    return;
  }

  // 获取位置（使用选中位置或屏幕中央）
  let position = { x: window.innerWidth / 2, y: 100 };

  const selection = window.getSelection();
  if (selection.rangeCount > 0) {
    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    position = {
      x: rect.left + rect.width / 2 + window.scrollX,
      y: rect.bottom + window.scrollY + 10
    };
  }

  showTranslateTooltip(text, position);
}

/**
 * 处理整页翻译
 */
async function handlePageTranslate() {
  // 动态导入整页翻译模块
  const { pageTranslator } = await import('./pageTranslate.js');
  pageTranslator.toggle(settings.defaultTargetLang || 'zh-CN');
}

// 初始化
init();
