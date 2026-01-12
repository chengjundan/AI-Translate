import { MESSAGE_TYPES } from './constants.js';

/**
 * 消息通信封装
 */
export const message = {
  /**
   * 发送消息到 Background
   */
  async send(type, data = {}) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ type, data }, (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (response && response.error) {
          reject(new Error(response.error));
          return;
        }
        resolve(response);
      });
    });
  },

  /**
   * 发送消息到指定 Tab
   */
  async sendToTab(tabId, type, data = {}) {
    return new Promise((resolve, reject) => {
      chrome.tabs.sendMessage(tabId, { type, data }, (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve(response);
      });
    });
  },

  /**
   * 发送消息到当前 Tab
   */
  async sendToCurrentTab(type, data = {}) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      return this.sendToTab(tab.id, type, data);
    }
    throw new Error('No active tab found');
  },

  /**
   * 监听消息
   */
  onMessage(callback) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      const result = callback(message, sender);

      // 如果返回 Promise，则异步响应
      if (result instanceof Promise) {
        result
          .then(response => sendResponse(response))
          .catch(error => sendResponse({ error: error.message }));
        return true; // 保持消息通道开放
      }

      // 同步响应
      if (result !== undefined) {
        sendResponse(result);
      }

      return false;
    });
  },

  // ========== 快捷方法 ==========

  /**
   * 请求翻译
   */
  async translate(text, targetLang, sourceLang = 'auto') {
    return this.send(MESSAGE_TYPES.TRANSLATE, { text, targetLang, sourceLang });
  },

  /**
   * 请求流式翻译
   */
  async translateStream(text, targetLang, sourceLang = 'auto') {
    return this.send(MESSAGE_TYPES.TRANSLATE_STREAM, { text, targetLang, sourceLang });
  },

  /**
   * 获取设置
   */
  async getSettings() {
    return this.send(MESSAGE_TYPES.GET_SETTINGS);
  },

  /**
   * 保存设置
   */
  async saveSettings(settings) {
    return this.send(MESSAGE_TYPES.SAVE_SETTINGS, settings);
  },

  /**
   * 添加到历史
   */
  async addHistory(record) {
    return this.send(MESSAGE_TYPES.ADD_HISTORY, record);
  },

  /**
   * 获取历史
   */
  async getHistory(page, pageSize) {
    return this.send(MESSAGE_TYPES.GET_HISTORY, { page, pageSize });
  },

  /**
   * 添加收藏
   */
  async addFavorite(record) {
    return this.send(MESSAGE_TYPES.ADD_FAVORITE, record);
  },

  /**
   * 移除收藏
   */
  async removeFavorite(id) {
    return this.send(MESSAGE_TYPES.REMOVE_FAVORITE, { id });
  },

  /**
   * 获取收藏列表
   */
  async getFavorites() {
    return this.send(MESSAGE_TYPES.GET_FAVORITES);
  },

  /**
   * 检查是否已收藏
   */
  async checkFavorite(sourceText, targetLang) {
    return this.send(MESSAGE_TYPES.CHECK_FAVORITE, { sourceText, targetLang });
  }
};

/**
 * 流式翻译监听器
 * 用于处理流式翻译的分块数据
 */
export class StreamListener {
  constructor() {
    this.listeners = new Map();
    this.setupListener();
  }

  setupListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      const { type, data } = message;

      switch (type) {
        case MESSAGE_TYPES.TRANSLATE_STREAM_CHUNK:
          this.emit('chunk', data);
          break;
        case MESSAGE_TYPES.TRANSLATE_STREAM_END:
          this.emit('end', data);
          break;
        case MESSAGE_TYPES.TRANSLATE_STREAM_ERROR:
          this.emit('error', data);
          break;
      }

      sendResponse({ received: true });
      return false;
    });
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
  }

  off(event, callback) {
    if (this.listeners.has(event)) {
      const callbacks = this.listeners.get(event);
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  emit(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(callback => callback(data));
    }
  }

  clear() {
    this.listeners.clear();
  }
}

// 全局流式监听器实例
export const streamListener = new StreamListener();
