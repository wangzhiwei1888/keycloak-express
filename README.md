# Keycloak + Node.js + Express 示例

这是一个使用 Keycloak、Node.js 和 Express 构建的示例网站，展示了如何使用 Keycloak 进行身份认证和授权。

## 功能特性

- 集成 Keycloak 认证中间件
- 公开路由和受保护路由示例
- 用户登录和退出功能
- 简单的视图模板系统

## 技术栈

- Node.js
- Express
- Keycloak Connect
- Handlebars (HBS) 模板引擎
- Express Session

## 快速开始

### 前提条件

- Node.js 已安装
- Keycloak 服务器已启动并配置

### 安装依赖

```bash
npm install
```

### 配置 Keycloak

1. 打开 `keycloak.json` 文件
2. 根据你的 Keycloak 服务器配置修改以下参数：
   - `realm`: 你的 Realm 名称
   - `auth-server-url`: Keycloak 服务器 URL
   - `resource`: 客户端 ID
   - `credentials.secret`: 客户端密钥

### 启动应用

```bash
node index.js
```

应用将在 `http://localhost:3000` 启动。

## 项目结构

```
keycloak-express/
├── index.js              # Express 应用入口
├── keycloak.json         # Keycloak 配置文件
├── package.json          # 项目依赖配置
├── views/                # 视图模板目录
│   ├── index.hbs         # 首页模板
│   └── protected.hbs     # 受保护页面模板
└── public/               # 静态文件目录
```

## 路由说明

- `/`: 公开首页
- `/protected`: 受 Keycloak 保护的页面，需要登录才能访问
- `/logout`: 退出登录

## 使用说明

1. 访问首页 `http://localhost:3000`
2. 点击 "访问受保护页面" 按钮
3. 系统会重定向到 Keycloak 登录页面
4. 使用你的 Keycloak 账号登录
5. 登录成功后，将重定向回受保护页面
6. 点击 "退出登录" 按钮可退出系统

## 注意事项

- 本示例使用内存存储会话，生产环境中建议使用 Redis 或其他持久化存储
- 确保 Keycloak 服务器已正确配置客户端和 Realm
- 客户端需要启用 "Standard Flow" 和 "Direct Access Grants"

## License

ISC

![Keycloak + Node.js + Express 示例](k.png)


![Keycloak + Node.js + Express 示例](k1.png)