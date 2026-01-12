import { MESSAGE_TYPES, TEXT_LIMITS } from '../utils/constants.js';

/**
 * 整页翻译器
 */
export class PageTranslator {
  constructor() {
    this.originalTexts = new Map(); // 保存原文用于恢复
    this.isTranslating = false;
    this.isTranslated = false;
    this.targetLang = 'zh-CN';
    this.progressBar = null;
  }

  /**
   * 开始翻译页面
   */
  async translate(targetLang = 'zh-CN') {
    if (this.isTranslating) {
      console.log('翻译正在进行中...');
      return;
    }

    this.isTranslating = true;
    this.targetLang = targetLang;
    this.originalTexts.clear();

    // 显示进度条
    this.showProgress();

    try {
      // 1. 收集需要翻译的文本节点
      const textNodes = this.collectTextNodes();
      console.log(`找到 ${textNodes.length} 个文本节点`);

      if (textNodes.length === 0) {
        this.hideProgress();
        this.isTranslating = false;
        return;
      }

      // 2. 分批翻译
      const batches = this.createBatches(textNodes, TEXT_LIMITS.MAX_PAGE_BATCH);
      console.log(`分成 ${batches.length} 批进行翻译`);

      let completed = 0;
      const total = batches.length;

      for (const batch of batches) {
        await this.translateBatch(batch, targetLang);
        completed++;
        this.updateProgress(completed / total * 100);
      }

      this.isTranslated = true;
      console.log('页面翻译完成');
    } catch (error) {
      console.error('页面翻译失败:', error);
      this.showTip('翻译失败: ' + error.message);
    } finally {
      this.hideProgress();
      this.isTranslating = false;
    }
  }

  /**
   * 恢复原文
   */
  restore() {
    if (!this.isTranslated) return;

    this.originalTexts.forEach((original, node) => {
      if (node.parentNode) {
        node.textContent = original;
      }
    });

    this.originalTexts.clear();
    this.isTranslated = false;
    this.showTip('已恢复原文');
  }

  /**
   * 切换翻译/原文
   */
  toggle(targetLang) {
    if (this.isTranslated) {
      this.restore();
    } else {
      this.translate(targetLang);
    }
  }

  /**
   * 收集需要翻译的文本节点
   */
  collectTextNodes() {
    const nodes = [];
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node) => {
          // 跳过脚本和样式
          const parent = node.parentNode;
          if (!parent) return NodeFilter.FILTER_REJECT;

          const tagName = parent.tagName?.toLowerCase();
          if (['script', 'style', 'noscript', 'iframe', 'svg', 'code', 'pre'].includes(tagName)) {
            return NodeFilter.FILTER_REJECT;
          }

          // 跳过翻译弹窗
          if (parent.closest('.ai-translate-tooltip')) {
            return NodeFilter.FILTER_REJECT;
          }

          // 跳过不可见元素
          const style = window.getComputedStyle(parent);
          if (style.display === 'none' || style.visibility === 'hidden') {
            return NodeFilter.FILTER_REJECT;
          }

          // 跳过空白文本
          const text = node.textContent.trim();
          if (!text || text.length < 2) {
            return NodeFilter.FILTER_REJECT;
          }

          // 跳过纯数字或符号
          if (/^[\d\s\W]+$/.test(text)) {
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

  /**
   * 创建批次
   */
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

  /**
   * 翻译一批文本
   */
  async translateBatch(batch, targetLang) {
    // 合并文本，用分隔符分开
    const separator = '\n---SPLIT---\n';
    const combinedText = batch.map(item => item.text).join(separator);

    try {
      // 请求翻译
      const response = await chrome.runtime.sendMessage({
        type: MESSAGE_TYPES.TRANSLATE,
        data: {
          text: `请将以下文本逐条翻译成${targetLang}，保持原有的分隔符"---SPLIT---"，只输出翻译结果：\n\n${combinedText}`,
          targetLang,
          sourceLang: 'auto'
        }
      });

      if (response.error) {
        throw new Error(response.error);
      }

      // 分割翻译结果
      const translations = response.result.split(/---SPLIT---/i).map(t => t.trim());

      // 应用翻译
      batch.forEach((item, index) => {
        const translation = translations[index];
        if (translation && item.node.parentNode) {
          // 保存原文
          this.originalTexts.set(item.node, item.text);
          // 替换为翻译
          item.node.textContent = translation;
        }
      });
    } catch (error) {
      console.error('Batch translation error:', error);
      throw error;
    }
  }

  /**
   * 显示进度条
   */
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
    `;
    this.progressBar.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 2147483647;
      background: linear-gradient(135deg, #4F46E5, #7C3AED);
      padding: 8px 16px;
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
      height: 4px;
      background: rgba(255,255,255,0.3);
      border-radius: 2px;
      overflow: hidden;
    `;

    const barStyle = this.progressBar.querySelector('.progress-bar');
    barStyle.style.cssText = `
      width: 0%;
      height: 100%;
      background: white;
      border-radius: 2px;
      transition: width 0.3s ease;
    `;

    document.body.appendChild(this.progressBar);
  }

  /**
   * 更新进度
   */
  updateProgress(percent) {
    if (!this.progressBar) return;

    const bar = this.progressBar.querySelector('.progress-bar');
    const text = this.progressBar.querySelector('.progress-text');

    if (bar) bar.style.width = `${percent}%`;
    if (text) text.textContent = `翻译中... ${Math.round(percent)}%`;
  }

  /**
   * 隐藏进度条
   */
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

  /**
   * 显示提示
   */
  showTip(message) {
    const tip = document.createElement('div');
    tip.textContent = message;
    tip.style.cssText = `
      position: fixed;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      padding: 10px 20px;
      background: rgba(0, 0, 0, 0.8);
      color: white;
      border-radius: 6px;
      font-size: 14px;
      z-index: 2147483647;
      animation: fadeIn 0.3s ease;
    `;

    document.body.appendChild(tip);
    setTimeout(() => tip.remove(), 3000);
  }
}

// 导出单例
export const pageTranslator = new PageTranslator();
