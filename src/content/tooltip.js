import { MESSAGE_TYPES } from '../utils/constants.js';

/**
 * 翻译弹窗组件
 */
export class TranslateTooltip {
  constructor() {
    this.element = null;
    this.currentText = '';
    this.currentResult = '';
    this.isPinned = false;
    this.isLoading = false;

    this.create();
  }

  /**
   * 创建弹窗 DOM
   */
  create() {
    // 检查是否已存在
    const existing = document.querySelector('.ai-translate-tooltip');
    if (existing) {
      existing.remove();
    }

    this.element = document.createElement('div');
    this.element.className = 'ai-translate-tooltip hidden';
    this.element.innerHTML = `
      <div class="tooltip-header">
        <span class="tooltip-title">AI-Translate</span>
        <div class="tooltip-actions">
          <button class="btn-pin" title="固定">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>
            </svg>
          </button>
          <button class="btn-close" title="关闭">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>
      <div class="tooltip-content">
        <div class="source-text"></div>
        <div class="tooltip-divider"></div>
        <div class="result-text">
          <span class="loading-dots"><span></span><span></span><span></span></span>
        </div>
      </div>
      <div class="tooltip-footer">
        <button class="btn-speak" title="朗读">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
          </svg>
          朗读
        </button>
        <button class="btn-copy" title="复制">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
          复制
        </button>
        <button class="btn-favorite" title="收藏">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
          </svg>
          收藏
        </button>
      </div>
    `;

    document.body.appendChild(this.element);
    this.bindEvents();

    // 应用主题
    this.detectTheme();
  }

  /**
   * 绑定事件
   */
  bindEvents() {
    // 关闭按钮
    this.element.querySelector('.btn-close').addEventListener('click', () => {
      this.hide();
    });

    // 固定按钮
    this.element.querySelector('.btn-pin').addEventListener('click', () => {
      this.togglePin();
    });

    // 朗读按钮
    this.element.querySelector('.btn-speak').addEventListener('click', () => {
      this.speak();
    });

    // 复制按钮
    this.element.querySelector('.btn-copy').addEventListener('click', () => {
      this.copy();
    });

    // 收藏按钮
    this.element.querySelector('.btn-favorite').addEventListener('click', () => {
      this.favorite();
    });

    // 阻止弹窗内的点击事件冒泡
    this.element.addEventListener('mousedown', (e) => {
      e.stopPropagation();
    });

    // 拖拽功能
    this.initDrag();
  }

  /**
   * 初始化拖拽
   */
  initDrag() {
    const header = this.element.querySelector('.tooltip-header');
    let isDragging = false;
    let startX, startY, initialX, initialY;

    header.addEventListener('mousedown', (e) => {
      if (e.target.closest('button')) return;

      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;

      const rect = this.element.getBoundingClientRect();
      initialX = rect.left;
      initialY = rect.top;

      header.style.cursor = 'grabbing';
    });

    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;

      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      this.element.style.left = `${initialX + dx}px`;
      this.element.style.top = `${initialY + dy}px`;
      this.element.style.transform = 'none';
    });

    document.addEventListener('mouseup', () => {
      isDragging = false;
      header.style.cursor = 'grab';
    });
  }

  /**
   * 显示弹窗
   */
  show(text, position) {
    this.currentText = text;
    this.currentResult = '';

    // 设置原文
    this.element.querySelector('.source-text').textContent = text;

    // 清空结果
    const resultEl = this.element.querySelector('.result-text');
    resultEl.innerHTML = '<span class="loading-dots"><span></span><span></span><span></span></span>';

    // 设置位置
    this.setPosition(position.x, position.y);

    // 显示
    this.element.classList.remove('hidden');
  }

  /**
   * 隐藏弹窗
   */
  hide() {
    this.element.classList.add('hidden');
    this.isPinned = false;
    this.element.classList.remove('pinned');
  }

  /**
   * 设置位置
   */
  setPosition(x, y) {
    const padding = 10;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    // 先显示以获取尺寸
    this.element.style.visibility = 'hidden';
    this.element.classList.remove('hidden');

    const rect = this.element.getBoundingClientRect();
    const tooltipWidth = rect.width;
    const tooltipHeight = rect.height;

    // 计算最终位置
    let finalX = x - tooltipWidth / 2;
    let finalY = y;

    // 水平边界检查
    if (finalX < padding) {
      finalX = padding;
    } else if (finalX + tooltipWidth > viewportWidth - padding) {
      finalX = viewportWidth - tooltipWidth - padding;
    }

    // 垂直边界检查
    if (finalY + tooltipHeight > viewportHeight + window.scrollY - padding) {
      // 显示在选中文本上方
      finalY = y - tooltipHeight - 30;
    }

    this.element.style.left = `${finalX}px`;
    this.element.style.top = `${finalY}px`;
    this.element.style.transform = 'none';
    this.element.style.visibility = 'visible';
  }

  /**
   * 设置加载状态
   */
  setLoading(loading) {
    this.isLoading = loading;
    const resultEl = this.element.querySelector('.result-text');

    if (loading) {
      resultEl.innerHTML = '<span class="loading-dots"><span></span><span></span><span></span></span>';
    }
  }

  /**
   * 设置结果
   */
  setResult(text) {
    this.currentResult = text;
    const resultEl = this.element.querySelector('.result-text');
    resultEl.textContent = text;
  }

  /**
   * 追加结果（流式）
   */
  appendResult(chunk) {
    this.currentResult += chunk;
    const resultEl = this.element.querySelector('.result-text');

    // 如果还是加载状态，先清空
    if (resultEl.querySelector('.loading-dots')) {
      resultEl.innerHTML = '';
    }

    resultEl.textContent = this.currentResult;

    // 添加光标
    if (!resultEl.querySelector('.typing-cursor')) {
      const cursor = document.createElement('span');
      cursor.className = 'typing-cursor';
      resultEl.appendChild(cursor);
    }
  }

  /**
   * 设置错误
   */
  setError(message) {
    const resultEl = this.element.querySelector('.result-text');
    resultEl.innerHTML = `<span class="error-message">${message}</span>`;
  }

  /**
   * 切换固定状态
   */
  togglePin() {
    this.isPinned = !this.isPinned;
    this.element.classList.toggle('pinned', this.isPinned);
  }

  /**
   * 朗读
   */
  speak() {
    if (!this.currentResult) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(this.currentResult);
    utterance.lang = 'zh-CN';
    window.speechSynthesis.speak(utterance);
  }

  /**
   * 复制
   */
  async copy() {
    if (!this.currentResult) return;

    try {
      await navigator.clipboard.writeText(this.currentResult);
      this.showTip('已复制');
    } catch (e) {
      this.showTip('复制失败');
    }
  }

  /**
   * 收藏
   */
  async favorite() {
    if (!this.currentResult || !this.currentText) return;

    try {
      await chrome.runtime.sendMessage({
        type: MESSAGE_TYPES.ADD_FAVORITE,
        data: {
          sourceText: this.currentText,
          resultText: this.currentResult,
          sourceLang: 'auto',
          targetLang: 'zh-CN'
        }
      });

      this.element.querySelector('.btn-favorite').classList.add('active');
      this.showTip('已收藏');
    } catch (e) {
      this.showTip('收藏失败');
    }
  }

  /**
   * 显示提示
   */
  showTip(message) {
    const tip = document.createElement('div');
    tip.className = 'ai-translate-tip';
    tip.textContent = message;
    tip.style.cssText = `
      position: fixed;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      padding: 8px 16px;
      background: rgba(0, 0, 0, 0.8);
      color: white;
      border-radius: 4px;
      font-size: 13px;
      z-index: 2147483647;
      animation: fadeIn 0.2s ease;
    `;

    document.body.appendChild(tip);

    setTimeout(() => {
      tip.remove();
    }, 2000);
  }

  /**
   * 检测并应用主题
   */
  detectTheme() {
    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    this.element.setAttribute('data-theme', isDark ? 'dark' : 'light');

    // 监听主题变化
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
      this.element.setAttribute('data-theme', e.matches ? 'dark' : 'light');
    });
  }

  /**
   * 设置主题
   */
  setTheme(theme) {
    if (theme === 'system') {
      this.detectTheme();
    } else {
      this.element.setAttribute('data-theme', theme);
    }
  }

  /**
   * 销毁
   */
  destroy() {
    if (this.element) {
      this.element.remove();
      this.element = null;
    }
  }
}
