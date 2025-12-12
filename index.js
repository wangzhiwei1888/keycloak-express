const express = require('express');
const session = require('express-session');
const Keycloak = require('keycloak-connect');
const path = require('path');
// 忽略自签名证书警告（仅用于开发环境）
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

// 导入 Keycloak 配置
const keycloakConfig = require('./keycloak.json');

// 初始化 Express 应用
const app = express();

// 设置视图引擎
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));

// 配置静态文件目录
app.use(express.static(path.join(__dirname, 'public')));

// 配置会话中间件
const memoryStore = new session.MemoryStore();
app.use(session({
  secret: 'my-super-secret-key',
  resave: false,
  saveUninitialized: true,
  store: memoryStore
}));

// 初始化 Keycloak
const keycloak = new Keycloak({ store: memoryStore }, keycloakConfig);

// 添加请求日志中间件
app.use((req, res, next) => {
  console.log(`请求 URL: ${req.url}`);
  next();
});

// 集成 Keycloak 中间件
app.use(keycloak.middleware());

// 公开路由
app.get('/', (req, res) => {
  res.render('index', { title: 'Keycloak + Express 示例' });
});

// 受保护路由
app.get('/protected', keycloak.protect(), (req, res) => {
  res.render('protected', { 
    title: '受保护页面',
    user: req.kauth.grant.access_token.content.preferred_username 
  });
});

// 退出登录路由
app.get('/logout', (req, res) => {
  req.logout();
  res.redirect('/');
});

// 启动服务器
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
});

module.exports = app;