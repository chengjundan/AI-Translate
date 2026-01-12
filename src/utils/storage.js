import { DEFAULT_SETTINGS, STORAGE_KEYS, HISTORY_CONFIG } from './constants.js';

/**
 * Chrome Storage 封装
 */
export const storage = {
  /**
   * 获取同步存储数据
   */
  async getSync(keys) {
    return new Promise((resolve) => {
      chrome.storage.sync.get(keys, (result) => {
        resolve(result);
      });
    });
  },

  /**
   * 设置同步存储数据
   */
  async setSync(data) {
    return new Promise((resolve) => {
      chrome.storage.sync.set(data, () => {
        resolve();
      });
    });
  },

  /**
   * 获取本地存储数据
   */
  async getLocal(keys) {
    return new Promise((resolve) => {
      chrome.storage.local.get(keys, (result) => {
        resolve(result);
      });
    });
  },

  /**
   * 设置本地存储数据
   */
  async setLocal(data) {
    return new Promise((resolve) => {
      chrome.storage.local.set(data, () => {
        resolve();
      });
    });
  },

  /**
   * 删除本地存储数据
   */
  async removeLocal(keys) {
    return new Promise((resolve) => {
      chrome.storage.local.remove(keys, () => {
        resolve();
      });
    });
  },

  // ========== 设置相关 ==========

  /**
   * 获取所有设置
   */
  async getSettings() {
    const { [STORAGE_KEYS.SETTINGS]: settings } = await this.getSync([STORAGE_KEYS.SETTINGS]);
    return { ...DEFAULT_SETTINGS, ...settings };
  },

  /**
   * 保存设置
   */
  async saveSettings(settings) {
    const current = await this.getSettings();
    const merged = { ...current, ...settings };
    await this.setSync({ [STORAGE_KEYS.SETTINGS]: merged });
    return merged;
  },

  /**
   * 获取 API Key
   */
  async getApiKey() {
    const settings = await this.getSettings();
    return settings.apiKey;
  },

  /**
   * 保存 API Key
   */
  async saveApiKey(apiKey) {
    await this.saveSettings({ apiKey });
  }
};

/**
 * 翻译历史管理
 */
export const history = {
  /**
   * 添加历史记录
   */
  async add(record) {
    const { [STORAGE_KEYS.HISTORY]: list = [] } = await storage.getLocal([STORAGE_KEYS.HISTORY]);

    const newRecord = {
      id: this.generateId(),
      ...record,
      timestamp: Date.now()
    };

    // 添加到开头
    list.unshift(newRecord);

    // 清理过期记录
    const cleaned = this.cleanExpired(list);

    // 限制数量
    const limited = cleaned.slice(0, HISTORY_CONFIG.MAX_ITEMS);

    await storage.setLocal({ [STORAGE_KEYS.HISTORY]: limited });
    return newRecord;
  },

  /**
   * 获取历史列表
   */
  async getList(page = 1, pageSize = 20) {
    const { [STORAGE_KEYS.HISTORY]: list = [] } = await storage.getLocal([STORAGE_KEYS.HISTORY]);

    if (page && pageSize) {
      const start = (page - 1) * pageSize;
      return {
        items: list.slice(start, start + pageSize),
        total: list.length,
        page,
        pageSize
      };
    }

    return list;
  },

  /**
   * 搜索历史
   */
  async search(keyword) {
    const list = await this.getList();
    const lower = keyword.toLowerCase();
    return list.filter(item =>
      item.sourceText.toLowerCase().includes(lower) ||
      item.resultText.toLowerCase().includes(lower)
    );
  },

  /**
   * 删除单条记录
   */
  async delete(id) {
    const list = await this.getList();
    const filtered = list.filter(item => item.id !== id);
    await storage.setLocal({ [STORAGE_KEYS.HISTORY]: filtered });
  },

  /**
   * 清除所有历史
   */
  async clear() {
    await storage.removeLocal([STORAGE_KEYS.HISTORY]);
  },

  /**
   * 清理过期记录 (7天前)
   */
  cleanExpired(list) {
    const expireTime = Date.now() - (HISTORY_CONFIG.MAX_DAYS * 24 * 60 * 60 * 1000);
    return list.filter(item => item.timestamp > expireTime);
  },

  /**
   * 生成唯一ID
   */
  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
  }
};

/**
 * 收藏管理
 */
export const favorites = {
  /**
   * 添加收藏
   */
  async add(record) {
    const list = await this.getList();

    // 检查是否已存在
    const exists = list.some(item =>
      item.sourceText === record.sourceText &&
      item.targetLang === record.targetLang
    );

    if (exists) {
      return null;
    }

    const newRecord = {
      id: history.generateId(),
      ...record,
      timestamp: Date.now(),
      note: '',
      tags: []
    };

    list.unshift(newRecord);
    await storage.setLocal({ [STORAGE_KEYS.FAVORITES]: list });
    return newRecord;
  },

  /**
   * 获取收藏列表
   */
  async getList() {
    const { [STORAGE_KEYS.FAVORITES]: list = [] } = await storage.getLocal([STORAGE_KEYS.FAVORITES]);
    return list;
  },

  /**
   * 检查是否已收藏
   */
  async isFavorited(sourceText, targetLang) {
    const list = await this.getList();
    return list.some(item =>
      item.sourceText === sourceText &&
      item.targetLang === targetLang
    );
  },

  /**
   * 获取收藏记录
   */
  async get(id) {
    const list = await this.getList();
    return list.find(item => item.id === id);
  },

  /**
   * 更新备注
   */
  async updateNote(id, note) {
    const list = await this.getList();
    const item = list.find(item => item.id === id);
    if (item) {
      item.note = note;
      await storage.setLocal({ [STORAGE_KEYS.FAVORITES]: list });
    }
    return item;
  },

  /**
   * 更新标签
   */
  async updateTags(id, tags) {
    const list = await this.getList();
    const item = list.find(item => item.id === id);
    if (item) {
      item.tags = tags;
      await storage.setLocal({ [STORAGE_KEYS.FAVORITES]: list });
    }
    return item;
  },

  /**
   * 删除收藏
   */
  async delete(id) {
    const list = await this.getList();
    const filtered = list.filter(item => item.id !== id);
    await storage.setLocal({ [STORAGE_KEYS.FAVORITES]: filtered });
  },

  /**
   * 清除所有收藏
   */
  async clear() {
    await storage.removeLocal([STORAGE_KEYS.FAVORITES]);
  },

  /**
   * 导出收藏 (JSON格式)
   */
  async export() {
    const list = await this.getList();
    return JSON.stringify(list, null, 2);
  },

  /**
   * 导入收藏
   */
  async import(jsonStr) {
    try {
      const data = JSON.parse(jsonStr);
      if (!Array.isArray(data)) {
        throw new Error('Invalid format');
      }
      const list = await this.getList();
      const merged = [...data, ...list];
      // 去重
      const unique = merged.filter((item, index, self) =>
        index === self.findIndex(t =>
          t.sourceText === item.sourceText &&
          t.targetLang === item.targetLang
        )
      );
      await storage.setLocal({ [STORAGE_KEYS.FAVORITES]: unique });
      return unique.length;
    } catch (e) {
      throw new Error('导入失败：数据格式错误');
    }
  }
};

/**
 * 翻译缓存
 */
export const cache = {
  /**
   * 获取缓存
   */
  async get(text, targetLang) {
    const { [STORAGE_KEYS.CACHE]: cacheData = {} } = await storage.getLocal([STORAGE_KEYS.CACHE]);
    const key = this.generateKey(text, targetLang);
    const item = cacheData[key];

    // 检查是否过期 (1小时)
    if (item && Date.now() - item.timestamp < 3600000) {
      return item.result;
    }

    return null;
  },

  /**
   * 设置缓存
   */
  async set(text, targetLang, result) {
    const { [STORAGE_KEYS.CACHE]: cacheData = {} } = await storage.getLocal([STORAGE_KEYS.CACHE]);
    const key = this.generateKey(text, targetLang);

    cacheData[key] = {
      result,
      timestamp: Date.now()
    };

    // 限制缓存数量 (最多100条)
    const keys = Object.keys(cacheData);
    if (keys.length > 100) {
      // 删除最旧的
      const sortedKeys = keys.sort((a, b) =>
        cacheData[a].timestamp - cacheData[b].timestamp
      );
      sortedKeys.slice(0, keys.length - 100).forEach(k => {
        delete cacheData[k];
      });
    }

    await storage.setLocal({ [STORAGE_KEYS.CACHE]: cacheData });
  },

  /**
   * 清除缓存
   */
  async clear() {
    await storage.removeLocal([STORAGE_KEYS.CACHE]);
  },

  /**
   * 生成缓存key
   */
  generateKey(text, targetLang) {
    return `${targetLang}:${text.substring(0, 100)}`;
  }
};
