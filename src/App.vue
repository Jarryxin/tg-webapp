<template>
  <div class="app-container">
    <h2>🚀 My TMA</h2>
    <p>
      你好，<strong class="highlight">{{ userName }}</strong
      >！
    </p>

    <!-- 【新增！】：巡检配置模块 -->
    <div class="chat-card">
      <h3>⚙️ 虚拟员工巡检配置</h3>
      <div style="text-align: left; margin-bottom: 15px;">
        <label for="websiteUrl">巡检网站 URL:</label>
        <input id="websiteUrl" v-model="configWebsiteToPatrol" placeholder="e.g., http://localhost:8080" class="config-input" />
      </div>
      <div style="text-align: left; margin-bottom: 15px;">
        <label for="gitRepo">Git 仓库 URL (HTTPS):</label>
        <input id="gitRepo" v-model="configGitRepoUrl" placeholder="e.g., https://github.com/your/repo.git" class="config-input" />
      </div>
      <div style="text-align: left; margin-bottom: 15px;">
        <label for="gitLocalPath">本地 Git 仓库路径:</label>
        <input id="gitLocalPath" v-model="configGitRepoLocalPath" placeholder="e.g., /path/to/your/repo" class="config-input" />
      </div>
      <div style="text-align: left; margin-bottom: 15px;">
        <label for="githubPat">GitHub PAT (权限: repo):</label>
        <input id="githubPat" type="password" v-model="configGithubPat" placeholder="ghp_xxx" class="config-input" />
      </div>
      <button @click="savePatrolConfig" class="action-btn config-btn">保存配置</button>
    </div>

    <button @click="startPatrol" class="action-btn special">启动虚拟员工巡检</button>

    <button @click="closeApp" class="action-btn secondary">关闭小程序</button>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";

const userName = ref("神秘访客");
const tg = window.Telegram?.WebApp;

// --- 新增：处理 SSE 的状态变量 ---
const aiMessage = ref("");
const isStreaming = ref(false);

const telegramInitData = ref("");

// 【新增！】：配置表单的绑定变量
const configWebsiteToPatrol = ref('')
const configGitRepoUrl = ref('')
const configGithubPat = ref('')
const configGitRepoLocalPath = ref('')

// 【新增！】：保存配置的函数
const savePatrolConfig = async () => {
  if (!configWebsiteToPatrol.value || !configGitRepoUrl.value || !configGitRepoLocalPath.value) {
    alert('⚠️ 请填写所有巡检配置项！')
    return
  }
  try {
    const response = await fetch('http://localhost:3000/api/config-patrol', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `tma ${telegramInitData.value}`
      },
      body: JSON.stringify({
        websiteToPatrol: configWebsiteToPatrol.value,
        gitRepoUrl: configGitRepoUrl.value,
        githubPat: configGithubPat.value,
        gitRepoLocalPath: configGitRepoLocalPath.value
      })
    })
    const data = await response.json()
    alert(data.message)
  } catch (error) {
    console.error('保存配置失败:', error)
    alert('保存配置失败，请检查网络或后端服务。')
  }
}

// 【新增！】：加载配置的函数 (在 onMounted 里调用)
const loadPatrolConfig = async () => {
  if (!telegramInitData.value) return; // 没拿到鉴权信息不加载
  try {
    const response = await fetch('http://localhost:3000/api/get-patrol-config', { // 稍后我们会新增这个 API
      headers: {
        'Authorization': `tma ${telegramInitData.value}`
      }
    });
    const data = await response.json();
    if (data.success) {
      configWebsiteToPatrol.value = data.config.websiteToPatrol;
      configGitRepoUrl.value = data.config.gitRepoUrl;
      configGithubPat.value = data.config.githubPat;
      configGitRepoLocalPath.value = data.config.gitRepoLocalPath;
    }
  } catch (error) {
    console.warn('加载配置失败:', error);
  }
}

onMounted(() => {
  if (tg) {
    tg.ready(); // 告诉 TG 客户端 App 已准备好
    tg.expand(); // 展开为全屏
    // 读取用户的 TG 昵称
    userName.value = tg.initDataUnsafe?.user?.first_name || "神秘访客";
    telegramInitData.value = tg.initData || "";
    loadPatrolConfig()
  }
});

const closeApp = () => {
  tg?.close();
};

// ==========================================
// 核心功能：通过 SSE 接收后端的大段流式文本
// ==========================================
/* const fetchAIStream = () => {
  // 如果已经在生成中，防止重复点击
  if (isStreaming.value) return;
  
  aiMessage.value = ''; // 清空上一轮的对话内容
  isStreaming.value = true;

  // 1. 连接我们在 Express (Node.js) 中定义的 /api/stream 接口
  // 注意：因为我们把本地 5173 穿透出去了，但是后端的 3000 没有穿透。
  // 在本地开发时，TMA 浏览器其实还是可以直接访问本地 localhost:3000 的 (如果是安卓手机预览可能需要把后端也做个隧道穿透)
  // 为了确保您在电脑版的 Telegram 客户端能 100% 跑通，这里用 localhost。
  const eventSource = new EventSource('https://3e6103caa951c7.lhr.life/api/stream');
  // const eventSource = new EventSource('http://localhost:3000/api/stream');

  // 2. 监听后端不断推过来的 message 块
  eventSource.onmessage = (event) => {
    // 像拼拼图一样，把后端拆开的单字拼接上去
    aiMessage.value += event.data; 
  };

  // 3. 监听我们在后端自定义的 'end' 事件（标志着传输完毕）
  eventSource.addEventListener('end', () => {
    isStreaming.value = false;
    eventSource.close(); // 收到完毕信号后，主动切断连接释放资源
  });

  // 4. 容错处理
  eventSource.onerror = (error) => {
    console.error("SSE 发生错误或被强制切断:", error);
    isStreaming.value = false;
    eventSource.close();
    if (!aiMessage.value) {
      aiMessage.value = "⚠️ 无法连接到后端的 SSE 服务，请确保 Node.js 的 3000 端口正在运行。";
    }
  };
}*/
// 1. 获取 TG 官方给我们的加密数据（钥匙）
const initData = window.Telegram?.WebApp?.initData || "";

const fetchAIStream = async () => {
  if (isStreaming.value) return;
  aiMessage.value = "";
  isStreaming.value = true;

  try {
    // 1. 填入您刚拿到的 localtunnel 后端链接
    const response = await fetch("https://fb82480910b9ea.lhr.life/api/stream", {
      method: "GET",
      headers: {
        Accept: "text/event-stream",
        Authorization: `tma ${initData}`,
        // 【核心绝杀】：有了这行代码，localtunnel 的拦截页瞬间失效，直达您的 Node.js！
        // 'Bypass-Tunnel-Reminder': 'true'
      },
    });

    // 如果后端发现没有钥匙或钥匙是假的，会返回 401 报错
    if (response.status === 401) {
      aiMessage.value = "⛔️ 接口已被锁定：未授权的非法访问！";
      isStreaming.value = false;
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");

    // 2. 像喝水一样，底层字节来多少，我们就喝多少，绝对不缓冲！
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.replace(/\\n/g, "\n").split("\n");

      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const text = line.substring(6);
          if (text === "[DONE]") {
            isStreaming.value = false;
            return;
          }
          aiMessage.value += text; // 实时上屏！
        }
      }
    }
  } catch (error) {
    console.error("流式读取失败:", error);
  } finally {
    isStreaming.value = false;
  }
};

// 【新增】：启动巡检的函数
const startPatrol = async () => {
  if (!telegramInitData.value) {
    alert("⚠️ 无法获取Telegram 用户信息，请在 Telegram 客户端中打开小程序。");
    return;
  }
  // 【关键】：将 initData 放在 Authorization 头部发给后端
  try {
    const response = await fetch(
      "http://localhost:3000/api/start-patrol",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `tma ${telegramInitData.value}`, // 【安全鉴权！】
        },
      },
    );
    const data = await response.json();
    alert(data.message);
  } catch (error) {
    console.error("启动巡检失败:", error);
    alert("启动巡检失败，请检查网络或后端服务。");
  }
};
</script>

<style scoped>
/* 使用极简现代的 UI 风格，同时适配 TG 的主题色 */
.app-container {
  padding: 20px;
  font-family:
    system-ui,
    -apple-system,
    sans-serif;
  color: var(--tg-theme-text-color, #222);
  background: var(--tg-theme-bg-color, #fff);
  min-height: 100vh;
  text-align: center;
}

.highlight {
  color: #0088cc;
}

.chat-card {
  background: var(--tg-theme-secondary-bg-color, #f4f5f7);
  border-radius: 16px;
  padding: 20px;
  margin: 25px 0;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}

.chat-card h3 {
  margin-top: 0;
  font-size: 1.1rem;
  color: var(--tg-theme-text-color, #333);
}

.message-box {
  background: var(--tg-theme-bg-color, #fff);
  border-radius: 12px;
  padding: 18px;
  min-height: 120px;
  margin-bottom: 20px;
  border: 1px solid #e5e7eb;
  text-align: left;
  /* 确保长文本不会撑爆盒子 */
  word-wrap: break-word;
}

.placeholder {
  color: #9ca3af;
  font-style: italic;
  font-size: 0.95rem;
}

.stream-text {
  line-height: 1.6;
  font-size: 15px;
  margin: 0;
}

/* 闪烁光标的动画 */
.cursor {
  display: inline-block;
  width: 2px;
  background-color: #0088cc;
  margin-left: 2px;
  animation: blink 1s step-end infinite;
}
@keyframes blink {
  50% {
    opacity: 0;
  }
}

.action-btn {
  width: 100%;
  padding: 14px;
  border: none;
  border-radius: 12px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.primary {
  background: #0088cc;
  color: white;
  box-shadow: 0 4px 10px rgba(0, 136, 204, 0.3);
}
.primary:disabled {
  background: #9ca3af;
  box-shadow: none;
  cursor: not-allowed;
  transform: translateY(2px);
}
.primary:not(:disabled):active {
  transform: translateY(2px);
}

.secondary {
  background: #e5e7eb;
  color: #4b5563;
  margin-top: 15px;
}

.config-input {
  width: calc(100% - 20px);
  padding: 10px;
  margin-top: 5px;
  border: 1px solid var(--tg-theme-hint-color, #ccc);
  border-radius: 8px;
  background: var(--tg-theme-bg-color, #fff);
  color: var(--tg-theme-text-color, #222);
}
.config-btn {
    background: #FFD700; /* 金色按钮 */
    color: #333;
    margin-top: 10px;
    box-shadow: 0 4px 10px rgba(255, 215, 0, 0.3);
}
.config-btn:active {
  transform: translateY(2px);
  box-shadow: 0 2px 8px rgba(255, 215, 0, 0.3);
}
</style>
