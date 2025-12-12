const express = require('express');
const session = require('express-session');
const Keycloak = require('keycloak-connect');
const path = require('path');
const axios = require('axios');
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

// 配置中间件以处理表单数据
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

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

// 公开路由
app.get('/', (req, res) => {
  res.render('index', { title: 'Keycloak + Express 示例' });
});

// 退出登录路由 - 必须放在 keycloak.middleware() 之前，否则会被中间件拦截
app.get('/logout', (req, res) => {
  try {

    console.log('-----------------退出登录-----------------');
    // 清除会话中的所有 Keycloak 相关数据
    if (req.session) {
      // 清除所有认证相关数据
      req.session['keycloak-token'] = null;
      req.session['keycloak-grant'] = null;
      req.session.accessToken = null;
      req.session.refreshToken = null;
      req.session.idToken = null;
      
      // 销毁整个会话
      req.session.destroy((err) => {
        if (err) {
          console.error('会话销毁失败:', err);
        }
        // 重定向到首页
        res.redirect('/');
      });
    } else {
      // 如果没有会话，直接重定向到首页
      res.redirect('/');
    }
  } catch (error) {
    console.error('退出登录失败:', error.message);
    // 发生错误时，尝试清除会话并跳转首页
    if (req.session) {
      req.session.destroy(() => {
        res.redirect('/');
      });
    } else {
      res.redirect('/');
    }
  }
});

// 集成 Keycloak 中间件并自定义路径映射，避免与我们的自定义 logout 路由冲突
app.use(keycloak.middleware({
  logout: '/keycloak-logout'  // 更改 Keycloak 默认的 logout 路径
}));

// 登录页面路由
app.get('/login', (req, res) => {
  res.render('login', { title: '登录', error: req.query.error });
});

// 登录处理路由
app.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    // 调用 Keycloak 的令牌端点进行登录
    const response = await axios.post(
      `${keycloakConfig['auth-server-url']}realms/${keycloakConfig.realm}/protocol/openid-connect/token`,
      new URLSearchParams({
        client_id: keycloakConfig.resource,
        username: username,
        password: password,
        grant_type: 'password'
      }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      }
    );

    console.log('登录成功:', response.data);
    
    // 解析访问令牌获取用户信息
    const { jwtDecode } = require('jwt-decode');
    const tokenContent = jwtDecode(response.data.access_token);
    
    console.log('tokenContent:', tokenContent);
    // 构建 Keycloak 中间件需要的认证对象结构
    const grant = {
      access_token: {
        token: response.data.access_token,
        content: tokenContent
      },
      refresh_token: {
        token: response.data.refresh_token
      },
      expires_in: response.data.expires_in,
      token_type: response.data.token_type
    };
    
    // 将认证信息存储到会话中，供 Keycloak 中间件使用
    req.session['keycloak-token'] = response.data;
    req.session['keycloak-grant'] = grant;
    
    // 重定向到受保护页面
    res.redirect('/protected');
  } catch (error) {
    console.error('登录失败:', error.message);
    res.redirect('/login?error=用户名或密码错误');
  }
});

// 注册页面路由
app.get('/register', (req, res) => {
  res.render('register', { title: '注册', error: req.query.error, success: req.query.success });
});

// 注册处理路由
app.post('/register', async (req, res) => {
  try {
    const { username, password, confirmPassword, email, firstName, lastName, mobile } = req.body;
    
    // 验证密码
    if (password !== confirmPassword) {
      return res.redirect('/register?error=两次输入的密码不一致');
    }
    
    // 获取管理令牌（需要先在 Keycloak 中配置一个具有用户管理权限的服务账户）
    const adminTokenResponse = await axios.post(
      `${keycloakConfig['auth-server-url']}realms/master/protocol/openid-connect/token`,
      new URLSearchParams({
        client_id: 'admin-cli',
        username: 'admin', // 替换为您的 Keycloak 管理员用户名
        password: 'admin', // 替换为您的 Keycloak 管理员密码
        grant_type: 'password'
      }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      }
    );

    console.log('adminTokenResponse:', adminTokenResponse.data);
    
    // 调用 Keycloak API 创建用户
    await axios.post(
      `${keycloakConfig['auth-server-url']}admin/realms/${keycloakConfig.realm}/users`,
      {
        username: username,
        enabled: true,
        email: email,
        firstName: firstName,
        lastName: lastName,
        credentials: [
          {
            type: 'password',
            value: password,
            temporary: false
          }
        ],
        attributes: {          // 必填属性放这里
          mobile: [mobile],
          max_tokens: ['100']
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${adminTokenResponse.data.access_token}`,
          'Content-Type': 'application/json'
        }
      }
    );
    
    // 注册成功，重定向到登录页面
    res.redirect('/login?success=注册成功，请使用新账号登录');
  } catch (error) {
    console.error('注册失败:', error.response ? error.response.data : error.message);
    let errorMsg = '注册失败，请稍后重试';
    if (error.response && error.response.data && error.response.data.errorMessage) {
      errorMsg = error.response.data.errorMessage;
    }
    res.redirect(`/register?error=${encodeURIComponent(errorMsg)}`);
  }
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
  try {

    console.log('-----------------退出登录-----------------');
    // 检查会话中是否存在 Keycloak 认证信息
    const hasKeycloakAuth = req.session && 
                         (req.session['keycloak-token'] || req.session['keycloak-grant']);
    
    // 清除会话中的所有 Keycloak 相关数据
    if (req.session) {
      req.session['keycloak-token'] = null;
      req.session['keycloak-grant'] = null;
      req.session.accessToken = null;
      req.session.refreshToken = null;
      req.session.idToken = null;
    }
    
    // 如果有 Keycloak 认证信息，使用 Keycloak 中间件的 logout 方法处理退出
    if (hasKeycloakAuth) {
      // 为了避免 TypeError，确保 keycloak 中间件能正确处理
      keycloak.logout(req, res, () => {
        // 销毁会话
        if (req.session) {
          req.session.destroy((err) => {
            if (err) {
              console.error('会话销毁失败:', err);
            }
            // 重定向到首页
            res.redirect('/');
          });
        } else {
          res.redirect('/');
        }
      });
    } else {
      // 如果没有 Keycloak 认证信息，直接销毁会话并跳转
      if (req.session) {
        req.session.destroy((err) => {
          if (err) {
            console.error('会话销毁失败:', err);
          }
          res.redirect('/');
        });
      } else {
        res.redirect('/');
      }
    }
  } catch (error) {
    console.error('退出登录失败:', error.message);
    // 发生错误时，清除会话并跳转首页
    if (req.session) {
      req.session.destroy(() => {
        res.redirect('/');
      });
    } else {
      res.redirect('/');
    }
  }
});

// 启动服务器
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
});

module.exports = app;