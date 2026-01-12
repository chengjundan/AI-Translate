import { message, streamListener } from '../utils/message.js';
import { MESSAGE_TYPES, LANGUAGES } from '../utils/constants.js';
import { formatTime } from '../utils/i18n.js';

// DOM 元素
const elements = {
  // 输入
  sourceText: document.getElementById('sourceText'),
  charCount: document.getElementById('charCount'),
  btnClear: document.getElementById('btnClear'),
  sourceLang: document.getElementById('sourceLang'),
  targetLang: document.getElementById('targetLang'),
  btnSwap: document.getElementById('btnSwap'),
  btnTranslate: document.getElementById('btnTranslate'),

  // 结果
  resultSection: document.getElementById('resultSection'),
  resultText: document.getElementById('resultText'),
  typingCursor: document.getElementById('typingCursor'),
  btnSpeak: document.getElementById('btnSpeak'),
  btnCopy: document.getElementById('btnCopy'),
  btnFavorite: document.getElementById('btnFavorite'),

  // 提示
  apiKeyNotice: document.getElementById('apiKeyNotice'),
  btnGoSettings: document.getElementById('btnGoSettings'),

  // 面板
  panelTranslate: document.getElementById('panelTranslate'),
  panelHistory: document.getElementById('panelHistory'),
  panelFavorites: document.getElementById('panelFavorites'),
  historyList: document.getElementById('historyList'),
  favoritesList: document.getElementById('favoritesList'),
  btnClearHistory: document.getElementById('btnClearHistory'),
  btnExportFavorites: document.getElementById('btnExportFavorites'),

  // 导航
  navItems: document.querySelectorAll('.nav-item'),

  // 其他
  btnSettings: document.getElementById('btnSettings'),
  toastContainer: document.getElementById('toastContainer')
};

// 状态
let state = {
  isTranslating: false,
  currentResult: '',
  isFavorited: false,
  settings: null
};

// ========== 初始化 ==========

async function init() {
  // 加载设置
  state.settings = await message.getSettings();

  // 检查 API Key
  if (!state.settings.apiKey) {
    elements.apiKeyNotice.style.display = 'flex';
  }

  // 设置默认语言
  if (state.settings.defaultTargetLang) {
    elements.targetLang.value = state.settings.defaultTargetLang;
  }

  // 应用主题
  applyTheme(state.settings.theme);

  // 绑定事件
  bindEvents();

  // 加载历史和收藏
  loadHistory();
  loadFavorites();
}

// ========== 事件绑定 ==========

function bindEvents() {
  // 输入框字符计数
  elements.sourceText.addEventListener('input', () => {
    elements.charCount.textContent = elements.sourceText.value.length;
  });

  // 清空按钮
  elements.btnClear.addEventListener('click', () => {
    elements.sourceText.value = '';
    elements.charCount.textContent = '0';
    elements.sourceText.focus();
  });

  // 交换语言
  elements.btnSwap.addEventListener('click', () => {
    if (elements.sourceLang.value === 'auto') return;
    const temp = elements.sourceLang.value;
    elements.sourceLang.value = elements.targetLang.value;
    elements.targetLang.value = temp;
  });

  // 翻译按钮
  elements.btnTranslate.addEventListener('click', handleTranslate);

  // 快捷键 Enter 翻译
  elements.sourceText.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault();
      handleTranslate();
    }
  });

  // 朗读
  elements.btnSpeak.addEventListener('click', () => {
    if (state.currentResult) {
      speak(state.currentResult, elements.targetLang.value);
    }
  });

  // 复制
  elements.btnCopy.addEventListener('click', async () => {
    if (state.currentResult) {
      await navigator.clipboard.writeText(state.currentResult);
      showToast('已复制到剪贴板', 'success');
    }
  });

  // 收藏
  elements.btnFavorite.addEventListener('click', handleFavorite);

  // 设置
  elements.btnSettings.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  elements.btnGoSettings.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  // 导航切换
  elements.navItems.forEach(item => {
    item.addEventListener('click', () => {
      const tab = item.dataset.tab;
      switchTab(tab);
    });
  });

  // 清空历史
  elements.btnClearHistory.addEventListener('click', async () => {
    if (confirm('确定要清空所有翻译历史吗？')) {
      await message.send(MESSAGE_TYPES.CLEAR_HISTORY);
      loadHistory();
      showToast('历史已清空', 'success');
    }
  });

  // 导出收藏
  elements.btnExportFavorites.addEventListener('click', handleExportFavorites);

  // 流式翻译监听
  streamListener.on('chunk', (data) => {
    if (state.isTranslating) {
      elements.resultText.textContent = data.fullText;
      elements.typingCursor.style.display = 'inline-block';
    }
  });

  streamListener.on('end', (data) => {
    state.isTranslating = false;
    state.currentResult = data.result;
    elements.typingCursor.style.display = 'none';
    setLoading(false);
    checkFavoriteStatus();
  });

  streamListener.on('error', (data) => {
    state.isTranslating = false;
    elements.typingCursor.style.display = 'none';
    setLoading(false);
    showToast(data.error || '翻译失败', 'error');
  });
}

// ========== 翻译功能 ==========

async function handleTranslate() {
  const text = elements.sourceText.value.trim();

  if (!text) {
    showToast('请输入要翻译的文本', 'error');
    elements.sourceText.focus();
    return;
  }

  if (!state.settings.apiKey) {
    showToast('请先配置 API Key', 'error');
    return;
  }

  state.isTranslating = true;
  state.currentResult = '';
  state.isFavorited = false;

  setLoading(true);
  elements.resultSection.style.display = 'block';
  elements.resultText.textContent = '';
  elements.resultText.classList.add('loading');
  elements.typingCursor.style.display = 'inline-block';
  elements.btnFavorite.classList.remove('active');

  try {
    const result = await message.translateStream(
      text,
      elements.targetLang.value,
      elements.sourceLang.value
    );

    // 如果是缓存结果，直接显示
    if (result.fromCache) {
      state.currentResult = result.result;
      elements.resultText.textContent = result.result;
      elements.resultText.classList.remove('loading');
      elements.typingCursor.style.display = 'none';
      setLoading(false);
      state.isTranslating = false;
      checkFavoriteStatus();
    }
  } catch (error) {
    state.isTranslating = false;
    elements.resultText.textContent = '';
    elements.resultText.classList.remove('loading');
    elements.typingCursor.style.display = 'none';
    setLoading(false);
    showToast(error.message || '翻译失败', 'error');
  }
}

function setLoading(loading) {
  elements.btnTranslate.classList.toggle('loading', loading);
  elements.btnTranslate.disabled = loading;
  elements.resultText.classList.toggle('loading', loading);
}

// ========== 收藏功能 ==========

async function handleFavorite() {
  if (!state.currentResult) return;

  if (state.isFavorited) {
    // 取消收藏逻辑可以后续实现
    showToast('已在收藏中', 'success');
    return;
  }

  try {
    await message.addFavorite({
      sourceText: elements.sourceText.value.trim(),
      resultText: state.currentResult,
      sourceLang: elements.sourceLang.value,
      targetLang: elements.targetLang.value
    });

    state.isFavorited = true;
    elements.btnFavorite.classList.add('active');
    showToast('已添加到收藏', 'success');
    loadFavorites();
  } catch (error) {
    showToast('收藏失败', 'error');
  }
}

async function checkFavoriteStatus() {
  const result = await message.checkFavorite(
    elements.sourceText.value.trim(),
    elements.targetLang.value
  );
  state.isFavorited = result.isFavorited;
  elements.btnFavorite.classList.toggle('active', state.isFavorited);
}

// ========== 历史功能 ==========

async function loadHistory() {
  try {
    const result = await message.getHistory(1, 50);
    const items = result.items || [];

    if (items.length === 0) {
      elements.historyList.innerHTML = '<div class="empty-state"><p>暂无翻译历史</p></div>';
      return;
    }

    elements.historyList.innerHTML = items.map(item => `
      <div class="history-item" data-source="${escapeHtml(item.sourceText)}" data-result="${escapeHtml(item.resultText)}">
        <div class="item-source">${escapeHtml(truncate(item.sourceText, 50))}</div>
        <div class="item-result">${escapeHtml(truncate(item.resultText, 60))}</div>
        <div class="item-meta">
          <span>${formatTime(item.timestamp)}</span>
        </div>
      </div>
    `).join('');

    // 点击历史项
    elements.historyList.querySelectorAll('.history-item').forEach(item => {
      item.addEventListener('click', () => {
        elements.sourceText.value = item.dataset.source;
        elements.charCount.textContent = item.dataset.source.length;
        state.currentResult = item.dataset.result;
        elements.resultText.textContent = item.dataset.result;
        elements.resultSection.style.display = 'block';
        switchTab('translate');
        checkFavoriteStatus();
      });
    });
  } catch (error) {
    console.error('Load history error:', error);
  }
}

// ========== 收藏功能 ==========

async function loadFavorites() {
  try {
    const items = await message.getFavorites();

    if (!items || items.length === 0) {
      elements.favoritesList.innerHTML = '<div class="empty-state"><p>暂无收藏</p></div>';
      return;
    }

    elements.favoritesList.innerHTML = items.map(item => `
      <div class="favorite-item" data-id="${item.id}" data-source="${escapeHtml(item.sourceText)}" data-result="${escapeHtml(item.resultText)}">
        <div class="item-source">${escapeHtml(truncate(item.sourceText, 50))}</div>
        <div class="item-result">${escapeHtml(truncate(item.resultText, 60))}</div>
        <div class="item-meta">
          <span>${formatTime(item.timestamp)}</span>
          <div class="item-actions">
            <button class="btn btn-ghost btn-delete" data-id="${item.id}">删除</button>
          </div>
        </div>
      </div>
    `).join('');

    // 点击收藏项
    elements.favoritesList.querySelectorAll('.favorite-item').forEach(item => {
      item.addEventListener('click', (e) => {
        if (e.target.classList.contains('btn-delete')) return;
        elements.sourceText.value = item.dataset.source;
        elements.charCount.textContent = item.dataset.source.length;
        state.currentResult = item.dataset.result;
        elements.resultText.textContent = item.dataset.result;
        elements.resultSection.style.display = 'block';
        switchTab('translate');
        checkFavoriteStatus();
      });
    });

    // 删除按钮
    elements.favoritesList.querySelectorAll('.btn-delete').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = btn.dataset.id;
        await message.removeFavorite(id);
        loadFavorites();
        showToast('已删除', 'success');
      });
    });
  } catch (error) {
    console.error('Load favorites error:', error);
  }
}

async function handleExportFavorites() {
  try {
    const items = await message.getFavorites();
    if (!items || items.length === 0) {
      showToast('暂无收藏可导出', 'error');
      return;
    }

    const json = JSON.stringify(items, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-translate-favorites-${Date.now()}.json`;
    a.click();

    URL.revokeObjectURL(url);
    showToast('导出成功', 'success');
  } catch (error) {
    showToast('导出失败', 'error');
  }
}

// ========== Tab 切换 ==========

function switchTab(tab) {
  // 更新导航
  elements.navItems.forEach(item => {
    item.classList.toggle('active', item.dataset.tab === tab);
  });

  // 更新面板
  document.querySelectorAll('.tab-panel').forEach(panel => {
    panel.classList.remove('active');
  });

  const panel = document.getElementById(`panel${capitalize(tab)}`);
  if (panel) {
    panel.classList.add('active');
  }

  // 刷新数据
  if (tab === 'history') {
    loadHistory();
  } else if (tab === 'favorites') {
    loadFavorites();
  }
}

// ========== TTS 朗读 ==========

function speak(text, lang) {
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = 1.0;
  window.speechSynthesis.speak(utterance);
}

// ========== 主题 ==========

function applyTheme(theme) {
  if (theme === 'system') {
    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  } else {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

// ========== 工具函数 ==========

function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  elements.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3000);
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function truncate(str, maxLength) {
  if (str.length <= maxLength) return str;
  return str.substring(0, maxLength) + '...';
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// 初始化
init();
