import { API_CONFIG, ERROR_CODES } from '../utils/constants.js';
import { buildMessages } from './prompts.js';

/**
 * 翻译错误类
 */
export class TranslateError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'TranslateError';
    this.code = code;
  }
}

/**
 * DeepSeek API 客户端
 */
export class DeepSeekAPI {
  constructor(apiKey, baseUrl = API_CONFIG.BASE_URL, model = API_CONFIG.DEFAULT_MODEL) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
    this.model = model;
  }

  /**
   * 设置 API Key
   */
  setApiKey(apiKey) {
    this.apiKey = apiKey;
  }

  /**
   * 设置模型
   */
  setModel(model) {
    this.model = model;
  }

  /**
   * 设置 Base URL
   */
  setBaseUrl(baseUrl) {
    this.baseUrl = baseUrl;
  }

  /**
   * 获取请求头
   */
  getHeaders() {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.apiKey}`
    };
  }

  /**
   * 普通翻译 (非流式)
   * @param {string} text - 待翻译文本
   * @param {string} targetLang - 目标语言
   * @param {object} options - 选项
   */
  async translate(text, targetLang, options = {}) {
    const {
      style = 'general',
      customPrompt = '',
      temperature = 0.3,
      maxTokens = 4000
    } = options;

    if (!this.apiKey) {
      throw new TranslateError(ERROR_CODES.NO_API_KEY, '请先配置 API Key');
    }

    const messages = buildMessages(text, style, targetLang, customPrompt);

    try {
      const response = await fetch(`${this.baseUrl}${API_CONFIG.CHAT_ENDPOINT}`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature,
          max_tokens: maxTokens,
          stream: false
        })
      });

      if (!response.ok) {
        await this.handleErrorResponse(response);
      }

      const data = await response.json();
      return data.choices[0].message.content.trim();
    } catch (error) {
      if (error instanceof TranslateError) {
        throw error;
      }
      throw new TranslateError(ERROR_CODES.NETWORK_ERROR, '网络请求失败: ' + error.message);
    }
  }

  /**
   * 流式翻译
   * @param {string} text - 待翻译文本
   * @param {string} targetLang - 目标语言
   * @param {function} onChunk - 接收分块数据的回调
   * @param {object} options - 选项
   */
  async translateStream(text, targetLang, onChunk, options = {}) {
    const {
      style = 'general',
      customPrompt = '',
      temperature = 0.3,
      maxTokens = 4000
    } = options;

    if (!this.apiKey) {
      throw new TranslateError(ERROR_CODES.NO_API_KEY, '请先配置 API Key');
    }

    const messages = buildMessages(text, style, targetLang, customPrompt);

    try {
      const response = await fetch(`${this.baseUrl}${API_CONFIG.CHAT_ENDPOINT}`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature,
          max_tokens: maxTokens,
          stream: true
        })
      });

      if (!response.ok) {
        await this.handleErrorResponse(response);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let fullText = '';
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        // 解码并添加到缓冲区
        buffer += decoder.decode(value, { stream: true });

        // 按行分割处理
        const lines = buffer.split('\n');
        // 保留最后一行（可能不完整）
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();

          // 跳过空行和注释
          if (!trimmed || trimmed.startsWith(':')) {
            continue;
          }

          // SSE 数据行
          if (trimmed.startsWith('data: ')) {
            const data = trimmed.slice(6);

            // 结束标记
            if (data === '[DONE]') {
              continue;
            }

            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices?.[0]?.delta?.content;

              if (content) {
                fullText += content;
                onChunk(content, fullText);
              }
            } catch (e) {
              // JSON 解析失败，忽略
              console.warn('Failed to parse SSE data:', data);
            }
          }
        }
      }

      return fullText;
    } catch (error) {
      if (error instanceof TranslateError) {
        throw error;
      }
      throw new TranslateError(ERROR_CODES.NETWORK_ERROR, '网络请求失败: ' + error.message);
    }
  }

  /**
   * 验证 API Key 是否有效
   */
  async validateApiKey() {
    if (!this.apiKey) {
      return false;
    }

    try {
      const response = await fetch(`${this.baseUrl}${API_CONFIG.CHAT_ENDPOINT}`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({
          model: this.model,
          messages: [{ role: 'user', content: 'Hi' }],
          max_tokens: 5
        })
      });

      return response.ok;
    } catch (error) {
      return false;
    }
  }

  /**
   * 处理错误响应
   */
  async handleErrorResponse(response) {
    let errorMessage = '';

    try {
      const data = await response.json();
      errorMessage = data.error?.message || data.message || '';
    } catch (e) {
      errorMessage = response.statusText;
    }

    switch (response.status) {
      case 401:
        throw new TranslateError(ERROR_CODES.INVALID_API_KEY, 'API Key 无效');
      case 429:
        throw new TranslateError(ERROR_CODES.RATE_LIMITED, '请求频率过高，请稍后再试');
      case 500:
      case 502:
      case 503:
        throw new TranslateError(ERROR_CODES.SERVER_ERROR, '服务器错误，请稍后重试');
      default:
        throw new TranslateError(ERROR_CODES.UNKNOWN_ERROR, errorMessage || '翻译失败');
    }
  }
}

// 默认实例
export const deepseekApi = new DeepSeekAPI('');
