/**
 * AI-Translate Content Script
 * 划词翻译功能（独立版本，无需模块导入）
 */
(function() {
  'use strict';

  // ========== 常量 ==========
  const MESSAGE_TYPES = {
    TRANSLATE: 'TRANSLATE',
    TRANSLATE_STREAM: 'TRANSLATE_STREAM',
    TRANSLATE_STREAM_CHUNK: 'TRANSLATE_STREAM_CHUNK',
    TRANSLATE_STREAM_END: 'TRANSLATE_STREAM_END',
    TRANSLATE_STREAM_ERROR: 'TRANSLATE_STREAM_ERROR',
    GET_SETTINGS: 'GET_SETTINGS',
    ADD_FAVORITE: 'ADD_FAVORITE',
    SHORTCUT_TRANSLATE: 'SHORTCUT_TRANSLATE',
    SHORTCUT_PAGE_TRANSLATE: 'SHORTCUT_PAGE_TRANSLATE'
  };

  const TEXT_LIMITS = {
    MAX_SELECTION: 5000,
    MAX_PAGE_BATCH: 4000,  // 增大批次大小
    CONCURRENT_BATCHES: 3  // 并发翻译数量
  };

  // ========== 扩展上下文检查 ==========
  function isExtensionContextValid() {
    try {
      return chrome.runtime && !!chrome.runtime.id;
    } catch (e) {
      return false;
    }
  }

  async function safeSendMessage(message) {
    if (!isExtensionContextValid()) {
      throw new Error('扩展已更新，请刷新页面后重试');
    }
    try {
      return await chrome.runtime.sendMessage(message);
    } catch (error) {
      if (error.message?.includes('Extension context invalidated') ||
          error.message?.includes('Receiving end does not exist')) {
        throw new Error('扩展已更新，请刷新页面后重试');
      }
      throw error;
    }
  }

  // ========== 翻译弹窗类 ==========
  class TranslateTooltip {
    constructor() {
      this.element = null;
      this.currentText = '';
      this.currentResult = '';
      this.isPinned = false;
      this.isLoading = false;
      this.create();
    }

    create() {
      const existing = document.querySelector('.ai-translate-tooltip');
      if (existing) existing.remove();

      this.element = document.createElement('div');
      this.element.className = 'ai-translate-tooltip hidden';
      this.element.innerHTML = `
        <div class="tooltip-header">
          <span class="tooltip-title">AI-Translate</span>
          <div class="tooltip-actions">
            <button class="btn-pin" title="固定">📌</button>
            <button class="btn-close" title="关闭">✕</button>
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
          <button class="btn-speak" title="朗读">🔊 朗读</button>
          <button class="btn-copy" title="复制">📋 复制</button>
          <button class="btn-favorite" title="收藏">⭐ 收藏</button>
        </div>
      `;

      document.body.appendChild(this.element);
      this.bindEvents();
      this.detectTheme();
    }

    bindEvents() {
      this.element.querySelector('.btn-close').addEventListener('click', () => this.hide());
      this.element.querySelector('.btn-pin').addEventListener('click', () => this.togglePin());
      this.element.querySelector('.btn-speak').addEventListener('click', () => this.speak());
      this.element.querySelector('.btn-copy').addEventListener('click', () => this.copy());
      this.element.querySelector('.btn-favorite').addEventListener('click', () => this.favorite());
      this.element.addEventListener('mousedown', (e) => e.stopPropagation());
      this.initDrag();
    }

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

    show(text, position) {
      this.currentText = text;
      this.currentResult = '';
      this.element.querySelector('.source-text').textContent = text;
      this.element.querySelector('.result-text').innerHTML = '<span class="loading-dots"><span></span><span></span><span></span></span>';
      this.setPosition(position.x, position.y);
      this.element.classList.remove('hidden');
    }

    hide() {
      this.element.classList.add('hidden');
      this.isPinned = false;
      this.element.classList.remove('pinned');
    }

    setPosition(x, y) {
      const padding = 10;
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      this.element.style.visibility = 'hidden';
      this.element.classList.remove('hidden');

      const rect = this.element.getBoundingClientRect();
      let finalX = x - rect.width / 2;
      let finalY = y;

      // 水平边界检测
      if (finalX < padding) finalX = padding;
      if (finalX + rect.width > viewportWidth - padding) {
        finalX = viewportWidth - rect.width - padding;
      }

      // 垂直边界检测（如果超出视口底部，显示在选区上方）
      if (finalY + rect.height > viewportHeight - padding) {
        finalY = y - rect.height - 30;
      }

      // 确保不超出顶部
      if (finalY < padding) finalY = padding;

      this.element.style.left = `${finalX}px`;
      this.element.style.top = `${finalY}px`;
      this.element.style.transform = 'none';
      this.element.style.visibility = 'visible';
    }

    setLoading(loading) {
      this.isLoading = loading;
      const resultEl = this.element.querySelector('.result-text');
      if (loading) {
        resultEl.innerHTML = '<span class="loading-dots"><span></span><span></span><span></span></span>';
      }
    }

    setResult(text) {
      this.currentResult = text;
      const resultEl = this.element.querySelector('.result-text');
      resultEl.textContent = text;
    }

    appendResult(chunk) {
      this.currentResult += chunk;
      const resultEl = this.element.querySelector('.result-text');
      if (resultEl.querySelector('.loading-dots')) {
        resultEl.innerHTML = '';
      }
      resultEl.textContent = this.currentResult;
    }

    setError(message) {
      const resultEl = this.element.querySelector('.result-text');
      resultEl.innerHTML = `<span class="error-message">❌ ${message}</span>`;
    }

    togglePin() {
      this.isPinned = !this.isPinned;
      this.element.classList.toggle('pinned', this.isPinned);
    }

    speak() {
      if (!this.currentResult) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(this.currentResult);
      utterance.lang = 'zh-CN';
      window.speechSynthesis.speak(utterance);
    }

    async copy() {
      if (!this.currentResult) return;
      try {
        await navigator.clipboard.writeText(this.currentResult);
        this.showTip('已复制');
      } catch (e) {
        this.showTip('复制失败');
      }
    }

    async favorite() {
      if (!this.currentResult || !this.currentText) return;
      try {
        await safeSendMessage({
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
        this.showTip(e.message || '收藏失败');
      }
    }

    showTip(message) {
      const tip = document.createElement('div');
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
      `;
      document.body.appendChild(tip);
      setTimeout(() => tip.remove(), 2000);
    }

    detectTheme() {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      this.element.setAttribute('data-theme', isDark ? 'dark' : 'light');
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        this.element.setAttribute('data-theme', e.matches ? 'dark' : 'light');
      });
    }
  }

  // ========== 整页翻译器类 ==========
  class PageTranslator {
    constructor() {
      this.originalTexts = new Map();
      this.isTranslating = false;
      this.isTranslated = false;
      this.targetLang = 'zh-CN';
      this.progressBar = null;
    }

    async translate(targetLang = 'zh-CN') {
      if (this.isTranslating) {
        this.showTip('翻译正在进行中...');
        return;
      }

      this.isTranslating = true;
      this.targetLang = targetLang;
      this.originalTexts.clear();
      this.showProgress();

      try {
        const textNodes = this.collectTextNodes();
        console.log(`找到 ${textNodes.length} 个文本节点`);

        if (textNodes.length === 0) {
          this.showTip('未找到可翻译的文本');
          this.hideProgress();
          this.isTranslating = false;
          return;
        }

        const batches = this.createBatches(textNodes, TEXT_LIMITS.MAX_PAGE_BATCH);
        console.log(`分成 ${batches.length} 批进行翻译，并发数: ${TEXT_LIMITS.CONCURRENT_BATCHES}`);

        // 并行翻译批次
        let completed = 0;
        const total = batches.length;
        const concurrency = TEXT_LIMITS.CONCURRENT_BATCHES;

        for (let i = 0; i < batches.length; i += concurrency) {
          if (!this.isTranslating) break; // 支持取消

          const chunk = batches.slice(i, i + concurrency);
          const promises = chunk.map(batch => 
            this.translateBatch(batch, targetLang).catch(err => {
              console.error('批次翻译失败:', err);
              return null; // 单个批次失败不影响其他批次
            })
          );

          await Promise.all(promises);
          completed += chunk.length;
          this.updateProgress(completed / total * 100);
        }

        this.isTranslated = true;
        this.showTip('页面翻译完成！');
      } catch (error) {
        console.error('页面翻译失败:', error);
        this.showTip('翻译失败: ' + error.message);
      } finally {
        this.hideProgress();
        this.isTranslating = false;
      }
    }

    restore() {
      if (!this.isTranslated) {
        this.showTip('没有需要恢复的翻译');
        return;
      }

      this.originalTexts.forEach((original, node) => {
        if (node.parentNode) {
          node.textContent = original;
        }
      });

      this.originalTexts.clear();
      this.isTranslated = false;
      this.showTip('已恢复原文');
    }

    toggle(targetLang) {
      if (this.isTranslated) {
        this.restore();
      } else {
        this.translate(targetLang);
      }
    }

    collectTextNodes() {
      const nodes = [];
      const skipTags = new Set(['script', 'style', 'noscript', 'iframe', 'svg', 'code', 'pre', 'textarea', 'input', 'select', 'button']);
      const skipClasses = ['.ai-translate-tooltip', '.ai-translate-progress'];
      const punctPattern = /^[\d\s\p{P}\p{S}]+$/u;

      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
        {
          acceptNode: (node) => {
            const parent = node.parentNode;
            if (!parent) return NodeFilter.FILTER_REJECT;

            const tagName = parent.tagName?.toLowerCase();
            if (skipTags.has(tagName)) {
              return NodeFilter.FILTER_REJECT;
            }

            // 快速检查是否在跳过的容器内
            if (parent.closest(skipClasses.join(', '))) {
              return NodeFilter.FILTER_REJECT;
            }

            const text = node.textContent.trim();
            if (!text || text.length < 2) {
              return NodeFilter.FILTER_REJECT;
            }

            // 只过滤纯数字、空白和标点符号的文本
            if (punctPattern.test(text)) {
              return NodeFilter.FILTER_REJECT;
            }

            // 延迟样式检查（较慢），只对通过基本检查的节点执行
            try {
              const rect = parent.getBoundingClientRect();
              if (rect.width === 0 || rect.height === 0) {
                return NodeFilter.FILTER_REJECT;
              }
            } catch (e) {
              return NodeFilter.FILTER_REJECT;
            }

            return NodeFilter.FILTER_ACCEPT;
          }
        }
      );

      let node;
      while (node = walker.nextNode()) {
        nodes.push(node);
      }

      return nodes;
    }

    createBatches(nodes, maxChars) {
      const batches = [];
      let currentBatch = [];
      let currentLength = 0;

      for (const node of nodes) {
        const text = node.textContent.trim();
        const length = text.length;

        if (currentLength + length > maxChars && currentBatch.length > 0) {
          batches.push(currentBatch);
          currentBatch = [];
          currentLength = 0;
        }

        currentBatch.push({ node, text });
        currentLength += length;
      }

      if (currentBatch.length > 0) {
        batches.push(currentBatch);
      }

      return batches;
    }

    async translateBatch(batch, targetLang) {
      const separator = '\n[SPLIT]\n';
      const combinedText = batch.map(item => item.text).join(separator);

      const langNames = {
        'zh-CN': '简体中文',
        'zh-TW': '繁体中文',
        'en': '英语',
        'ja': '日语',
        'ko': '韩语',
        'fr': '法语',
        'de': '德语',
        'es': '西班牙语',
        'ru': '俄语'
      };
      const langName = langNames[targetLang] || targetLang;

      console.log(`翻译批次: ${batch.length} 个文本节点, 目标语言: ${langName}`);

      try {
        const response = await safeSendMessage({
          type: MESSAGE_TYPES.TRANSLATE,
          data: {
            text: `请将以下文本逐条翻译成${langName}，保持原有的分隔符"[SPLIT]"，只输出翻译结果，不要添加任何额外说明：\n\n${combinedText}`,
            targetLang,
            sourceLang: 'auto'
          }
        });

        console.log('翻译响应:', response);

        if (!response) {
          throw new Error('未收到翻译响应');
        }

        if (response.error) {
          throw new Error(response.error);
        }

        if (!response.result) {
          throw new Error('翻译结果为空');
        }

        const translations = response.result.split(/\[SPLIT\]/i).map(t => t.trim());
        console.log(`收到 ${translations.length} 个翻译结果`);

        batch.forEach((item, index) => {
          const translation = translations[index];
          if (translation && item.node.parentNode) {
            this.originalTexts.set(item.node, item.text);
            item.node.textContent = translation;
          }
        });
      } catch (error) {
        console.error('Batch translation error:', error);
        throw error;
      }
    }

    showProgress() {
      if (this.progressBar) {
        this.progressBar.remove();
      }

      this.progressBar = document.createElement('div');
      this.progressBar.className = 'ai-translate-progress';
      this.progressBar.innerHTML = `
        <div class="progress-inner">
          <div class="progress-bar"></div>
        </div>
        <span class="progress-text">翻译中... 0%</span>
        <button class="progress-cancel">取消</button>
      `;
      this.progressBar.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        z-index: 2147483647;
        background: linear-gradient(135deg, #4F46E5, #7C3AED);
        padding: 10px 16px;
        display: flex;
        align-items: center;
        gap: 12px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 13px;
        color: white;
        box-shadow: 0 2px 10px rgba(0,0,0,0.2);
      `;

      const innerStyle = this.progressBar.querySelector('.progress-inner');
      innerStyle.style.cssText = `
        flex: 1;
        height: 6px;
        background: rgba(255,255,255,0.3);
        border-radius: 3px;
        overflow: hidden;
      `;

      const barStyle = this.progressBar.querySelector('.progress-bar');
      barStyle.style.cssText = `
        width: 0%;
        height: 100%;
        background: white;
        border-radius: 3px;
        transition: width 0.3s ease;
      `;

      const cancelBtn = this.progressBar.querySelector('.progress-cancel');
      cancelBtn.style.cssText = `
        background: rgba(255,255,255,0.2);
        border: none;
        color: white;
        padding: 4px 12px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
      `;
      cancelBtn.addEventListener('click', () => {
        this.isTranslating = false;
        this.hideProgress();
        this.showTip('翻译已取消');
      });

      document.body.appendChild(this.progressBar);
    }

    updateProgress(percent) {
      if (!this.progressBar) return;

      const bar = this.progressBar.querySelector('.progress-bar');
      const text = this.progressBar.querySelector('.progress-text');

      if (bar) bar.style.width = `${percent}%`;
      if (text) text.textContent = `翻译中... ${Math.round(percent)}%`;
    }

    hideProgress() {
      if (this.progressBar) {
        this.progressBar.style.opacity = '0';
        this.progressBar.style.transition = 'opacity 0.3s ease';
        setTimeout(() => {
          this.progressBar?.remove();
          this.progressBar = null;
        }, 300);
      }
    }

    showTip(message) {
      const tip = document.createElement('div');
      tip.textContent = message;
      tip.style.cssText = `
        position: fixed;
        top: 50px;
        left: 50%;
        transform: translateX(-50%);
        padding: 12px 24px;
        background: rgba(0, 0, 0, 0.85);
        color: white;
        border-radius: 8px;
        font-size: 14px;
        z-index: 2147483647;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      `;

      document.body.appendChild(tip);
      setTimeout(() => {
        tip.style.opacity = '0';
        tip.style.transition = 'opacity 0.3s ease';
        setTimeout(() => tip.remove(), 300);
      }, 2500);
    }
  }

  // ========== 全局变量 ==========
  let tooltip = null;
  let pageTranslator = null;
  let settings = {};
  let selectionTimeout = null;

  // ========== 初始化 ==========
  async function init() {
    try {
      settings = await safeSendMessage({ type: MESSAGE_TYPES.GET_SETTINGS }) || {};
    } catch (e) {
      console.log('获取设置失败:', e.message);
      settings = { enableSelection: true, defaultTargetLang: 'zh-CN' };
    }

    tooltip = new TranslateTooltip();

    if (settings.enableSelection !== false) {
      initSelectionTranslate();
    }

    chrome.runtime.onMessage.addListener(handleMessage);
    console.log('AI-Translate content script initialized');
  }

  function initSelectionTranslate() {
    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
  }

  function handleMouseUp(e) {
    if (tooltip && tooltip.element && tooltip.element.contains(e.target)) return;

    clearTimeout(selectionTimeout);
    selectionTimeout = setTimeout(() => {
      const selection = window.getSelection();
      const text = selection.toString().trim();

      if (text && text.length > 0 && text.length <= TEXT_LIMITS.MAX_SELECTION) {
        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        // 使用视口坐标（fixed 定位不需要加滚动偏移）
        showTranslateTooltip(text, {
          x: rect.left + rect.width / 2,
          y: rect.bottom + 10
        });
      }
    }, 300);
  }

  function handleMouseDown(e) {
    if (tooltip && tooltip.element && !tooltip.element.contains(e.target)) {
      if (!tooltip.isPinned) {
        tooltip.hide();
      }
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape' && tooltip) {
      tooltip.hide();
    }
  }

  async function showTranslateTooltip(text, position) {
    if (!tooltip) tooltip = new TranslateTooltip();

    tooltip.show(text, position);
    tooltip.setLoading(true);

    try {
      const response = await safeSendMessage({
        type: MESSAGE_TYPES.TRANSLATE_STREAM,
        data: {
          text,
          targetLang: settings.defaultTargetLang || 'zh-CN',
          sourceLang: 'auto'
        }
      });

      if (response && response.fromCache) {
        tooltip.setResult(response.result);
        tooltip.setLoading(false);
      }
    } catch (error) {
      tooltip.setError(error.message || '翻译失败');
      tooltip.setLoading(false);
    }
  }

  function handleMessage(message, sender, sendResponse) {
    const { type, data } = message;

    switch (type) {
      case MESSAGE_TYPES.TRANSLATE_STREAM_CHUNK:
        if (tooltip) tooltip.appendResult(data.chunk);
        break;
      case MESSAGE_TYPES.TRANSLATE_STREAM_END:
        if (tooltip) {
          tooltip.setResult(data.result);
          tooltip.setLoading(false);
        }
        break;
      case MESSAGE_TYPES.TRANSLATE_STREAM_ERROR:
        if (tooltip) {
          tooltip.setError(data.error || '翻译失败');
          tooltip.setLoading(false);
        }
        break;
      case MESSAGE_TYPES.SHORTCUT_TRANSLATE:
        handleShortcutTranslate(data);
        break;
      case MESSAGE_TYPES.SHORTCUT_PAGE_TRANSLATE:
        console.log('收到整页翻译请求');
        handlePageTranslate();
        break;
    }

    sendResponse({ received: true });
    return true; // 保持消息通道开放
  }

  function handleShortcutTranslate(data) {
    let text = data?.text;
    if (!text) {
      const selection = window.getSelection();
      text = selection.toString().trim();
    }
    if (!text) return;

    let position = { x: window.innerWidth / 2, y: 100 };
    const selection = window.getSelection();
    if (selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      // 使用视口坐标（fixed 定位不需要加滚动偏移）
      position = {
        x: rect.left + rect.width / 2,
        y: rect.bottom + 10
      };
    }

    showTranslateTooltip(text, position);
  }

  function handlePageTranslate() {
    if (!pageTranslator) {
      pageTranslator = new PageTranslator();
    }
    pageTranslator.toggle(settings.defaultTargetLang || 'zh-CN');
  }

  // 启动
  init();
})();
