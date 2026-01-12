import { message } from '../utils/message.js';
import { storage, history, favorites, cache } from '../utils/storage.js';
import { MESSAGE_TYPES, DEFAULT_SETTINGS } from '../utils/constants.js';
import { DeepSeekAPI } from '../api/deepseek.js';

// DOM 元素
const elements = {
  // API 配置
  apiKey: document.getElementById('apiKey'),
  toggleApiKey: document.getElementById('toggleApiKey'),
  apiBaseUrl: document.getElementById('apiBaseUrl'),
  testApi: document.getElementById('testApi'),
  testResult: document.getElementById('testResult'),

  // 翻译设置
  defaultTargetLang: document.getElementById('defaultTargetLang'),
  translateStyle: document.getElementById('translateStyle'),
  enableSelection: document.getElementById('enableSelection'),
  enableContextMenu: document.getElementById('enableContextMenu'),
  customPrompt: document.getElementById('customPrompt'),

  // 外观
  themeRadios: document.querySelectorAll('input[name="theme"]'),
  modelRadios: document.querySelectorAll('input[name="model"]'),

  // 数据管理
  historyCount: document.getElementById('historyCount'),
  favoritesCount: document.getElementById('favoritesCount'),
  exportData: document.getElementById('exportData'),
  importData: document.getElementById('importData'),
  importFile: document.getElementById('importFile'),
  clearHistory: document.getElementById('clearHistory'),
  clearFavorites: document.getElementById('clearFavorites'),
  clearCache: document.getElementById('clearCache'),

  // 导航
  navLinks: document.querySelectorAll('.nav-link'),
  sections: document.querySelectorAll('.section'),

  // 保存
  saveBtn: document.getElementById('saveBtn'),
  saveStatus: document.getElementById('saveStatus')
};

// ========== 初始化 ==========

async function init() {
  // 加载设置
  await loadSettings();

  // 加载统计
  await loadStats();

  // 绑定事件
  bindEvents();

  // 应用主题
  applyTheme();

  // 处理 URL hash
  handleHash();
}

/**
 * 加载设置
 */
async function loadSettings() {
  const settings = await storage.getSettings();

  // API 配置
  elements.apiKey.value = settings.apiKey || '';
  elements.apiBaseUrl.value = settings.apiBaseUrl || DEFAULT_SETTINGS.apiBaseUrl;

  // 模型
  elements.modelRadios.forEach(radio => {
    radio.checked = radio.value === settings.model;
  });

  // 翻译设置
  elements.defaultTargetLang.value = settings.defaultTargetLang || 'zh-CN';
  elements.translateStyle.value = settings.translateStyle || 'general';
  elements.enableSelection.checked = settings.enableSelection !== false;
  elements.enableContextMenu.checked = settings.enableContextMenu !== false;
  elements.customPrompt.value = settings.customPrompt || '';

  // 主题
  elements.themeRadios.forEach(radio => {
    radio.checked = radio.value === (settings.theme || 'system');
  });
}

/**
 * 加载统计数据
 */
async function loadStats() {
  try {
    const historyList = await history.getList();
    const favoritesList = await favorites.getList();

    elements.historyCount.textContent = Array.isArray(historyList) ? historyList.length : 0;
    elements.favoritesCount.textContent = favoritesList.length;
  } catch (error) {
    console.error('Load stats error:', error);
  }
}

// ========== 事件绑定 ==========

function bindEvents() {
  // 显示/隐藏 API Key
  elements.toggleApiKey.addEventListener('click', () => {
    const type = elements.apiKey.type;
    elements.apiKey.type = type === 'password' ? 'text' : 'password';
  });

  // 测试 API
  elements.testApi.addEventListener('click', testApiConnection);

  // 导航切换
  elements.navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const section = link.dataset.section;
      switchSection(section);
      history.pushState(null, '', `#${section}`);
    });
  });

  // 主题切换
  elements.themeRadios.forEach(radio => {
    radio.addEventListener('change', () => {
      applyTheme(radio.value);
    });
  });

  // 数据操作
  elements.exportData.addEventListener('click', handleExportData);
  elements.importData.addEventListener('click', () => elements.importFile.click());
  elements.importFile.addEventListener('change', handleImportData);
  elements.clearHistory.addEventListener('click', handleClearHistory);
  elements.clearFavorites.addEventListener('click', handleClearFavorites);
  elements.clearCache.addEventListener('click', handleClearCache);

  // 保存设置
  elements.saveBtn.addEventListener('click', saveSettings);

  // 监听输入变化
  const inputs = document.querySelectorAll('input, select, textarea');
  inputs.forEach(input => {
    input.addEventListener('change', () => {
      elements.saveStatus.textContent = '有未保存的更改';
      elements.saveStatus.style.color = 'var(--warning-color)';
    });
  });
}

// ========== 功能函数 ==========

/**
 * 切换 Section
 */
function switchSection(sectionId) {
  // 更新导航
  elements.navLinks.forEach(link => {
    link.classList.toggle('active', link.dataset.section === sectionId);
  });

  // 更新内容
  elements.sections.forEach(section => {
    section.classList.toggle('active', section.id === sectionId);
  });
}

/**
 * 处理 URL hash
 */
function handleHash() {
  const hash = window.location.hash.slice(1);
  if (hash) {
    switchSection(hash);
  }
}

/**
 * 测试 API 连接
 */
async function testApiConnection() {
  const apiKey = elements.apiKey.value.trim();
  const baseUrl = elements.apiBaseUrl.value.trim() || DEFAULT_SETTINGS.apiBaseUrl;

  if (!apiKey) {
    elements.testResult.textContent = '请输入 API Key';
    elements.testResult.className = 'test-result error';
    return;
  }

  elements.testApi.disabled = true;
  elements.testResult.textContent = '测试中...';
  elements.testResult.className = 'test-result';

  try {
    const api = new DeepSeekAPI(apiKey, baseUrl);
    const isValid = await api.validateApiKey();

    if (isValid) {
      elements.testResult.textContent = '连接成功！';
      elements.testResult.className = 'test-result success';
    } else {
      elements.testResult.textContent = 'API Key 无效';
      elements.testResult.className = 'test-result error';
    }
  } catch (error) {
    elements.testResult.textContent = '连接失败: ' + error.message;
    elements.testResult.className = 'test-result error';
  } finally {
    elements.testApi.disabled = false;
  }
}

/**
 * 保存设置
 */
async function saveSettings() {
  const settings = {
    // API 配置
    apiKey: elements.apiKey.value.trim(),
    apiBaseUrl: elements.apiBaseUrl.value.trim() || DEFAULT_SETTINGS.apiBaseUrl,
    model: document.querySelector('input[name="model"]:checked')?.value || 'deepseek-chat',

    // 翻译设置
    defaultTargetLang: elements.defaultTargetLang.value,
    translateStyle: elements.translateStyle.value,
    enableSelection: elements.enableSelection.checked,
    enableContextMenu: elements.enableContextMenu.checked,
    customPrompt: elements.customPrompt.value.trim(),

    // 外观
    theme: document.querySelector('input[name="theme"]:checked')?.value || 'system'
  };

  try {
    await message.saveSettings(settings);

    elements.saveStatus.textContent = '设置已保存';
    elements.saveStatus.style.color = 'var(--success-color)';

    setTimeout(() => {
      elements.saveStatus.textContent = '';
    }, 3000);
  } catch (error) {
    elements.saveStatus.textContent = '保存失败: ' + error.message;
    elements.saveStatus.style.color = 'var(--error-color)';
  }
}

/**
 * 应用主题
 */
function applyTheme(theme) {
  if (!theme) {
    theme = document.querySelector('input[name="theme"]:checked')?.value || 'system';
  }

  if (theme === 'system') {
    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  } else {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

/**
 * 导出数据
 */
async function handleExportData() {
  try {
    const historyList = await history.getList();
    const favoritesList = await favorites.getList();
    const settings = await storage.getSettings();

    const data = {
      version: '1.0.0',
      exportTime: new Date().toISOString(),
      settings: {
        ...settings,
        apiKey: '' // 不导出 API Key
      },
      history: Array.isArray(historyList) ? historyList : [],
      favorites: favoritesList
    };

    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-translate-backup-${Date.now()}.json`;
    a.click();

    URL.revokeObjectURL(url);
    showToast('导出成功');
  } catch (error) {
    showToast('导出失败: ' + error.message, 'error');
  }
}

/**
 * 导入数据
 */
async function handleImportData(e) {
  const file = e.target.files[0];
  if (!file) return;

  try {
    const text = await file.text();
    const data = JSON.parse(text);

    if (!data.version) {
      throw new Error('无效的备份文件');
    }

    // 导入收藏
    if (data.favorites && Array.isArray(data.favorites)) {
      await storage.setLocal({ favorites: data.favorites });
    }

    // 导入历史
    if (data.history && Array.isArray(data.history)) {
      await storage.setLocal({ history: data.history });
    }

    // 导入设置（不包括 API Key）
    if (data.settings) {
      const currentSettings = await storage.getSettings();
      await storage.saveSettings({
        ...data.settings,
        apiKey: currentSettings.apiKey // 保留当前 API Key
      });
    }

    await loadStats();
    await loadSettings();

    showToast('导入成功');
  } catch (error) {
    showToast('导入失败: ' + error.message, 'error');
  }

  // 清空 input
  e.target.value = '';
}

/**
 * 清空历史
 */
async function handleClearHistory() {
  if (!confirm('确定要清空所有翻译历史吗？此操作不可恢复。')) {
    return;
  }

  try {
    await history.clear();
    await loadStats();
    showToast('历史已清空');
  } catch (error) {
    showToast('清空失败: ' + error.message, 'error');
  }
}

/**
 * 清空收藏
 */
async function handleClearFavorites() {
  if (!confirm('确定要清空所有收藏吗？此操作不可恢复。')) {
    return;
  }

  try {
    await favorites.clear();
    await loadStats();
    showToast('收藏已清空');
  } catch (error) {
    showToast('清空失败: ' + error.message, 'error');
  }
}

/**
 * 清除缓存
 */
async function handleClearCache() {
  try {
    await cache.clear();
    showToast('缓存已清除');
  } catch (error) {
    showToast('清除失败: ' + error.message, 'error');
  }
}

/**
 * 显示 Toast
 */
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  toast.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 12px 20px;
    background-color: var(--bg-color);
    border: 1px solid var(--border-color);
    border-left: 3px solid ${type === 'error' ? 'var(--error-color)' : 'var(--success-color)'};
    border-radius: var(--radius);
    box-shadow: var(--shadow-lg);
    z-index: 10000;
    animation: slideIn 0.3s ease;
  `;

  document.body.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3000);
}

// 监听系统主题变化
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  const theme = document.querySelector('input[name="theme"]:checked')?.value;
  if (theme === 'system') {
    applyTheme('system');
  }
});

// 初始化
init();
