import { MESSAGE_TYPES, ERROR_CODES, ERROR_MESSAGES } from '../utils/constants.js';
import { storage, history, favorites, cache } from '../utils/storage.js';
import { DeepSeekAPI, TranslateError } from '../api/deepseek.js';

// API 客户端实例
let apiClient = null;

/**
 * 初始化 API 客户端
 */
async function initApiClient() {
  const settings = await storage.getSettings();
  apiClient = new DeepSeekAPI(
    settings.apiKey,
    settings.apiBaseUrl,
    settings.model
  );
  return apiClient;
}

/**
 * 获取或创建 API 客户端
 */
async function getApiClient() {
  if (!apiClient) {
    await initApiClient();
  }
  return apiClient;
}

/**
 * 更新 API 客户端配置
 */
async function updateApiClient(settings) {
  const client = await getApiClient();
  if (settings.apiKey !== undefined) {
    client.setApiKey(settings.apiKey);
  }
  if (settings.apiBaseUrl !== undefined) {
    client.setBaseUrl(settings.apiBaseUrl);
  }
  if (settings.model !== undefined) {
    client.setModel(settings.model);
  }
}

// ========== 消息处理 ==========

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const { type, data } = message;

  // 异步处理
  handleMessage(type, data, sender)
    .then(response => sendResponse(response))
    .catch(error => {
      console.error('Message handler error:', error);
      sendResponse({
        error: error.message,
        code: error.code || ERROR_CODES.UNKNOWN_ERROR
      });
    });

  return true; // 保持消息通道开放
});

/**
 * 统一消息处理
 */
async function handleMessage(type, data, sender) {
  switch (type) {
    // ========== 翻译 ==========
    case MESSAGE_TYPES.TRANSLATE:
      return handleTranslate(data);

    case MESSAGE_TYPES.TRANSLATE_STREAM:
      return handleTranslateStream(data, sender.tab?.id);

    // ========== 设置 ==========
    case MESSAGE_TYPES.GET_SETTINGS:
      return storage.getSettings();

    case MESSAGE_TYPES.SAVE_SETTINGS:
      const saved = await storage.saveSettings(data);
      await updateApiClient(data);
      return saved;

    // ========== 历史 ==========
    case MESSAGE_TYPES.ADD_HISTORY:
      return history.add(data);

    case MESSAGE_TYPES.GET_HISTORY:
      return history.getList(data.page, data.pageSize);

    case MESSAGE_TYPES.CLEAR_HISTORY:
      await history.clear();
      return { success: true };

    // ========== 收藏 ==========
    case MESSAGE_TYPES.ADD_FAVORITE:
      return favorites.add(data);

    case MESSAGE_TYPES.REMOVE_FAVORITE:
      await favorites.delete(data.id);
      return { success: true };

    case MESSAGE_TYPES.GET_FAVORITES:
      return favorites.getList();

    case MESSAGE_TYPES.CHECK_FAVORITE:
      return { isFavorited: await favorites.isFavorited(data.sourceText, data.targetLang) };

    default:
      throw new Error(`Unknown message type: ${type}`);
  }
}

/**
 * 处理普通翻译请求
 */
async function handleTranslate(data) {
  const { text, targetLang, sourceLang } = data;
  const settings = await storage.getSettings();

  // 检查缓存
  const cached = await cache.get(text, targetLang);
  if (cached) {
    return { result: cached, fromCache: true };
  }

  const client = await getApiClient();

  if (!client.apiKey) {
    throw new TranslateError(ERROR_CODES.NO_API_KEY, ERROR_MESSAGES[ERROR_CODES.NO_API_KEY]);
  }

  const result = await client.translate(text, targetLang, {
    style: settings.translateStyle,
    customPrompt: settings.customPrompt
  });

  // 保存缓存
  await cache.set(text, targetLang, result);

  // 添加历史记录
  await history.add({
    sourceText: text,
    resultText: result,
    sourceLang,
    targetLang
  });

  return { result };
}

/**
 * 处理流式翻译请求
 */
async function handleTranslateStream(data, tabId) {
  const { text, targetLang, sourceLang } = data;
  const settings = await storage.getSettings();

  // 检查缓存
  const cached = await cache.get(text, targetLang);
  if (cached) {
    // 直接返回缓存结果
    if (tabId) {
      chrome.tabs.sendMessage(tabId, {
        type: MESSAGE_TYPES.TRANSLATE_STREAM_END,
        data: { result: cached, fromCache: true }
      });
    }
    return { result: cached, fromCache: true };
  }

  const client = await getApiClient();

  if (!client.apiKey) {
    throw new TranslateError(ERROR_CODES.NO_API_KEY, ERROR_MESSAGES[ERROR_CODES.NO_API_KEY]);
  }

  try {
    const result = await client.translateStream(
      text,
      targetLang,
      (chunk, fullText) => {
        // 发送分块数据到 Tab
        if (tabId) {
          chrome.tabs.sendMessage(tabId, {
            type: MESSAGE_TYPES.TRANSLATE_STREAM_CHUNK,
            data: { chunk, fullText }
          });
        }
      },
      {
        style: settings.translateStyle,
        customPrompt: settings.customPrompt
      }
    );

    // 保存缓存
    await cache.set(text, targetLang, result);

    // 添加历史记录
    await history.add({
      sourceText: text,
      resultText: result,
      sourceLang,
      targetLang
    });

    // 发送完成消息
    if (tabId) {
      chrome.tabs.sendMessage(tabId, {
        type: MESSAGE_TYPES.TRANSLATE_STREAM_END,
        data: { result }
      });
    }

    return { result };
  } catch (error) {
    // 发送错误消息
    if (tabId) {
      chrome.tabs.sendMessage(tabId, {
        type: MESSAGE_TYPES.TRANSLATE_STREAM_ERROR,
        data: { error: error.message, code: error.code }
      });
    }
    throw error;
  }
}

// ========== 右键菜单 ==========

chrome.runtime.onInstalled.addListener(() => {
  // 创建右键菜单 - 翻译选中文本
  chrome.contextMenus.create({
    id: 'translate-selection',
    title: '使用 AI-Translate 翻译',
    contexts: ['selection']
  });

  // 创建右键菜单 - 翻译整个页面
  chrome.contextMenus.create({
    id: 'translate-page',
    title: '翻译整个页面',
    contexts: ['page']
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'translate-selection' && info.selectionText) {
    // 发送翻译请求到 Content Script
    chrome.tabs.sendMessage(tab.id, {
      type: MESSAGE_TYPES.SHORTCUT_TRANSLATE,
      data: { text: info.selectionText }
    });
  } else if (info.menuItemId === 'translate-page') {
    // 发送整页翻译请求到 Content Script
    chrome.tabs.sendMessage(tab.id, {
      type: MESSAGE_TYPES.SHORTCUT_PAGE_TRANSLATE
    });
  }
});

// ========== 快捷键命令 ==========

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab) return;

  switch (command) {
    case 'translate-selection':
      chrome.tabs.sendMessage(tab.id, {
        type: MESSAGE_TYPES.SHORTCUT_TRANSLATE
      });
      break;

    case 'translate-page':
      chrome.tabs.sendMessage(tab.id, {
        type: MESSAGE_TYPES.SHORTCUT_PAGE_TRANSLATE
      });
      break;
  }
});

// ========== 扩展安装/更新 ==========

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    // 首次安装，打开设置页面
    chrome.runtime.openOptionsPage();
  } else if (details.reason === 'update') {
    // 更新时清理过期历史
    const list = await history.getList();
    if (Array.isArray(list)) {
      const cleaned = history.cleanExpired(list);
      await storage.setLocal({ history: cleaned });
    }
  }

  // 初始化 API 客户端
  await initApiClient();
});

// ========== 定时清理 ==========

// 每天清理一次过期历史
chrome.alarms.create('cleanHistory', { periodInMinutes: 1440 });

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'cleanHistory') {
    const list = await history.getList();
    if (Array.isArray(list)) {
      const cleaned = history.cleanExpired(list);
      await storage.setLocal({ history: cleaned });
    }
  }
});

console.log('AI-Translate background service worker initialized');
