# 绿链 GreenLink - 校园科研项目协作展示平台

## 📋 项目简介

绿链(GreenLink)是一个基于Flask的后端API服务和现代化前端界面的校园科研项目协作展示平台，旨在连接校园内的科研力量，让每个创新想法都能找到实现的路径。平台集成智能AI助手"智灵"，提供项目展示、团队协作、进度管理、智能咨询等全方位功能。

## 🌟 主要功能

### 1. 智灵AI助手 🤖
- **智能对话**: 集成大模型API，提供科研项目协作建议
- **知识库检索**: 自动分析项目数据和用户资料，提供精准建议
- **联网搜索**: 支持实时网络搜索，获取最新科研资讯
- **项目聚焦**: 针对特定项目提供定制化建议
- **流式响应**: 支持实时对话，响应流畅自然

### 2. 用户管理系统 👥
- **用户注册**: 支持邮箱注册，密码强度验证
- **用户登录**: 安全的身份验证和会话管理
- **个人资料**: 完整的用户信息管理（姓名、专业、组织、简介等）
- **权限管理**: 支持管理员权限设置
- **数据持久化**: 用户数据存储在Excel和JSON文件中

### 3. 项目协作平台 📊
- **项目创建**: 支持创建各类科研项目
- **项目管理**: 编辑、删除、进度跟踪
- **团队协作**: 多成员项目支持，权限管理
- **项目展示**: 美观的卡片式展示，分类标签
- **进度可视化**: 圆形进度条和时间线展示

### 4. 数据存储架构 💾
- **Excel存储**: 用户主数据存储在`user.xlsx`
- **JSON扩展**: 每个用户的详细信息存储在独立JSON文件
- **CSV项目**: 每个项目数据存储在独立的CSV文件中
- **混合架构**: 结合关系型和文档型存储优势

## 📁 项目结构

```
Green_Link-main/
│
├── app.py                 # Flask后端主应用
├── requirements.txt       # Python依赖包列表
├── README.md             # 项目说明文档
├── 部署指南.md           # 详细部署指南
├── 使用指南.md           # 用户使用手册
│
├── assets/               # 前端静态资源
│   ├── css/
│   │   └── style.css     # 全局样式文件
│   └── js/
│       ├── main.js       # 主入口脚本
│       └── pages/        # 页面专用脚本
│           ├── assistant.js    # 智灵助手页面
│           ├── dashboard.js    # 用户面板
│           ├── home.js         # 首页
│           └── ...
│
├── data/                 # 数据存储目录
│   ├── user.xlsx         # 用户主数据表
│   ├── user/             # 用户详情JSON文件
│   └── project/          # 项目CSV文件
│
├── images/               # 图片资源
│   ├── background.jpg    # 页面背景图
│   ├── assistant.png     # 助手头像
│   └── me.jpg           # 用户头像
│
└── *.html               # 前端页面文件
    ├── index.html       # 首页
    ├── assistant.html   # 智灵助手页面
    ├── login.html       # 登录页面
    ├── register.html    # 注册页面
    ├── dashboard.html   # 用户面板
    ├── member.html      # 成员详情页
    ├── project.html     # 项目详情页
    └── ...
```

## 🚀 快速开始

### 环境要求
- **Python**: 3.7+
- **依赖包**: Flask, pandas, openpyxl, requests

### 安装步骤

1. **克隆项目**
   ```bash
   git clone https://github.com/jjjsssyyyy/Green_Link.git
   cd Green_Link
   ```

2. **安装依赖**
   ```bash
   pip install -r requirements.txt
   ```

3. **配置环境变量** (可选)
   ```bash
   # 智灵AI配置
   export ZHILING_AI_BASE_URL="https://your-model-endpoint"
   export ZHILING_AI_API_KEY="your-api-key"
   export ZHILING_AI_MODEL="your-model-name"
   ```

4. **启动应用**
   ```bash
   python app.py
   ```

5. **访问应用**
   打开浏览器访问: `http://localhost:5000`

## ⚙️ 配置说明

### AI助手配置
在`app.py`中配置智灵助手的相关参数：

```python
# AI模型接口配置
ZHILING_AI_BASE_URL = os.environ.get('ZHILING_AI_BASE_URL') or 'https://your-endpoint'
ZHILING_AI_API_KEY = os.environ.get('ZHILING_AI_API_KEY') or 'your-api-key'
ZHILING_AI_MODEL = os.environ.get('ZHILING_AI_MODEL') or 'GLM-4-Flash'

# 搜索接口配置
ZHILING_SEARCH_ENDPOINT = 'http://your-search-endpoint'
```

### 数据存储配置
- **用户数据**: `data/user.xlsx` (主表) + `data/user/*.json` (详情)
- **项目数据**: `data/project/*.csv` (每个项目一个文件)
- **自动创建**: 应用启动时自动创建必要的目录和文件

## 📡 API接口

### 用户管理
- `POST /api/register` - 用户注册
- `POST /api/login` - 用户登录
- `GET /api/users` - 获取所有用户
- `GET /api/user/<user_id>` - 获取用户信息
- `PUT /api/user/<user_id>` - 更新用户信息
- `DELETE /api/user/<user_id>` - 删除用户

### 项目管理
- `GET /api/projects` - 获取所有项目
- `GET /api/projects/<project_id>` - 获取项目详情
- `POST /api/projects` - 创建新项目
- `PUT /api/projects/<project_id>` - 更新项目
- `DELETE /api/projects/<project_id>` - 删除项目

### 智灵助手
- `POST /api/zhiling/chat` - AI对话接口
  - 支持项目聚焦、知识库检索、联网搜索
  - 返回结构化建议和实时响应

## 🎨 技术栈

### 后端
- **框架**: Flask 2.0+
- **数据处理**: pandas, openpyxl
- **HTTP客户端**: requests
- **数据格式**: JSON, CSV, Excel

### 前端
- **HTML5**: 语义化页面结构
- **CSS3**: 现代化样式，响应式设计
- **JavaScript**: 原生ES6+，模块化开发
- **UI组件**: 自定义组件，无外部UI库依赖

### AI集成
- **大模型**: 支持主流大模型API (GLM, GPT等)
- **搜索集成**: 自定义搜索接口
- **知识库**: 自动构建项目和用户知识库
- **流式响应**: 支持实时对话流

## 💡 核心特性

### 1. 智能AI助手
- **上下文理解**: 基于项目数据提供精准建议
- **多模态检索**: 结合内部知识库和外部搜索
- **个性化推荐**: 根据用户专业和项目需求定制建议
- **实时响应**: 流式输出，响应自然流畅

### 2. 灵活的数据架构
- **混合存储**: Excel + JSON + CSV多格式存储
- **自动同步**: 数据在不同格式间自动同步
- **扩展性强**: 支持大规模用户和项目数据
- **备份友好**: 结构化数据易于备份和迁移

### 3. 现代化的用户体验
- **响应式设计**: 支持桌面、平板、手机等多终端
- **流畅动画**: CSS3动画和过渡效果
- **直观交互**: 卡片式设计，操作简单明了
- **实时反馈**: 即时状态更新和错误提示

### 4. 完整的协作生态
- **项目生命周期**: 从创建到完成的完整管理
- **团队协作**: 多成员权限管理和任务分配
- **进度跟踪**: 可视化进度条和里程碑管理
- **成果展示**: 美观的展示界面和分享功能

## � 开发指南

### 本地开发
1. 安装依赖: `pip install -r requirements.txt`
2. 启动开发服务器: `python app.py`
3. 修改代码后自动重载，无需重启

### 项目结构说明
- **后端API**: `app.py` 包含所有Flask路由和业务逻辑
- **前端页面**: HTML文件在根目录，样式和脚本在`assets/`目录
- **数据模型**: 用户和项目数据通过混合存储架构管理
- **AI集成**: 智灵助手模块包含完整的AI对话和检索逻辑

### 扩展开发
- **添加新功能**: 在`app.py`中添加新的API路由
- **修改UI**: 编辑相应的HTML/CSS/JS文件
- **数据模型**: 根据需要在数据存储架构中添加新字段
- **AI能力**: 扩展智灵助手的检索和建议能力

## 📊 数据流程

```
用户注册/登录 → Excel存储 → JSON详情同步
      ↓
项目创建/编辑 → CSV文件存储 → 自动规范化
      ↓
智灵对话请求 → 知识库检索 → AI模型调用 → 流式响应
      ↓
前端展示 → 用户交互 → 数据更新循环
```

## 🌐 部署选项

### 开发环境
```bash
python app.py  # 默认端口5000
```

### 生产环境
推荐使用WSGI服务器：
```bash
pip install gunicorn
gunicorn -w 4 -b 0.0.0.0:8000 app:app
```

### Docker部署
```dockerfile
FROM python:3.9-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
EXPOSE 5000
CMD ["python", "app.py"]
```

## 🔒 安全考虑

- **密码存储**: 当前使用明文存储，生产环境建议加密
- **API密钥**: 通过环境变量配置，避免硬编码
- **输入验证**: 后端API包含基本的输入验证
- **CORS**: 根据需要配置跨域策略

## 📈 性能优化

- **数据缓存**: 用户和项目数据在内存中缓存
- **分页查询**: 大数据集支持分页加载
- **异步处理**: AI请求使用异步处理避免阻塞
- **静态资源**: 前端资源优化压缩

## � 故障排除

### 常见问题
1. **端口占用**: 修改`app.py`中的端口配置
2. **依赖缺失**: 重新运行`pip install -r requirements.txt`
3. **数据文件**: 确保`data/`目录有写权限
4. **AI配置**: 检查环境变量和API密钥配置

### 日志调试
应用运行时会输出详细的调试信息，帮助定位问题。

## 🚧 未来规划

- [ ] 用户角色和权限系统完善
- [ ] 项目版本控制和历史记录
- [ ] 实时协作和通知系统
- [ ] 数据可视化仪表板
- [ ] 移动App开发
- [ ] 多语言支持
- [ ] API文档自动生成
- [ ] 性能监控和分析

## 📄 许可证

本项目仅供学习和研究使用。

## 👥 贡献者

感谢所有为绿链项目做出贡献的开发者！

## 📞 联系方式

- 项目主页: [GitHub Repository]
- 问题反馈: [Issues]
- 邮箱: contact@greenlink.com

---

**让科研协作更简单，用心连接每一个创新想法！** 🌱

---

*最后更新: 2025年10月25日*
