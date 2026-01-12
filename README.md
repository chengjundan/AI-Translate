# AI-Translate

基于 DeepSeek API 的智能 AI 翻译浏览器插件。

## 功能特性

- **划词翻译** - 选中网页文本即时翻译
- **弹窗翻译** - 点击插件图标手动输入翻译
- **整页翻译** - 一键翻译整个网页
- **右键菜单** - 右键快速翻译选中文本
- **流式输出** - 打字机效果实时显示翻译结果
- **翻译历史** - 自动保存翻译记录（7天）
- **收藏功能** - 收藏重要翻译
- **多语言支持** - 支持中英日韩等多种语言
- **主题切换** - 亮色/暗色/跟随系统
- **自定义提示词** - 支持专业领域翻译优化

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 生成图标

用浏览器打开 `scripts/generate-icons.html`，下载图标文件到 `public/icons/` 目录。

### 3. 开发模式

```bash
npm run dev
```

### 4. 加载扩展

1. 打开 Chrome，访问 `chrome://extensions/`
2. 开启"开发者模式"
3. 点击"加载已解压的扩展程序"
4. 选择项目根目录（或 `dist` 目录）

### 5. 配置 API Key

1. 点击插件图标，进入设置
2. 输入 DeepSeek API Key
3. 测试连接并保存

## 构建发布

```bash
npm run build
```

构建产物在 `dist/` 目录。

## 项目结构

```
AI-Translate/
├── manifest.json          # 扩展配置
├── package.json           # 项目配置
├── vite.config.js         # 构建配置
│
├── src/
│   ├── background/        # 后台服务
│   │   └── index.js
│   │
│   ├── content/           # 内容脚本
│   │   ├── index.js
│   │   ├── tooltip.js     # 翻译弹窗
│   │   └── pageTranslate.js
│   │
│   ├── popup/             # 弹窗页面
│   │   ├── index.html
│   │   ├── index.js
│   │   └── style.css
│   │
│   ├── options/           # 设置页面
│   │   ├── index.html
│   │   ├── index.js
│   │   └── style.css
│   │
│   ├── api/               # API 封装
│   │   ├── deepseek.js
│   │   └── prompts.js
│   │
│   ├── utils/             # 工具函数
│   │   ├── constants.js
│   │   ├── storage.js
│   │   ├── message.js
│   │   └── i18n.js
│   │
│   └── styles/            # 样式文件
│       ├── common.css
│       └── tooltip.css
│
├── public/icons/          # 图标文件
├── _locales/              # 国际化
└── scripts/               # 脚本工具
```

## 快捷键

| 快捷键 | 功能 |
|--------|------|
| `Alt + T` | 翻译选中文本 |
| `Alt + P` | 翻译整个页面 |
| `Ctrl + Enter` | 在弹窗中快速翻译 |
| `Esc` | 关闭翻译弹窗 |

## API 配置

1. 访问 [DeepSeek 开放平台](https://platform.deepseek.com)
2. 注册/登录账号
3. 创建 API Key
4. 在插件设置中填入 API Key

## 技术栈

- **扩展规范**: Chrome Manifest V3
- **构建工具**: Vite + @crxjs/vite-plugin
- **API**: DeepSeek Chat API (流式)
- **存储**: Chrome Storage API
- **UI**: 原生 JS + CSS

## License

MIT
