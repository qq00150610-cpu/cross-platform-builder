# 跨平台构建签名工具 - Web UI

一个美观、易用的 Web 界面，用于管理跨平台应用构建。

## 功能特性

- 🎨 **现代化设计** - 类似 Vercel/Railway 的简洁风格
- 🌙 **深色/浅色主题** - 一键切换
- 📱 **响应式布局** - 适配各种设备
- 🚀 **实时构建进度** - WebSocket 实时推送
- 📁 **拖拽上传** - 便捷的文件上传体验
- 🔐 **安全的证书管理** - 加密存储

## 页面结构

- **首页/仪表板** - 构建历史统计、快速操作入口
- **构建页面** - 选择平台、上传源码、配置参数
- **证书管理** - 上传和管理签名证书
- **设置页面** - GitHub 凭据、服务器配置

## 技术栈

- HTML5 + CSS3 + JavaScript (原生)
- Tailwind CSS (CDN)
- Flask (后端 API)

## 快速开始

```bash
# 启动后端服务
cd 跨平台构建工具
python -m scripts.build --server

# 访问 Web UI
open http://localhost:5000
```

## API 文档

详见 `docs/API文档.md`
