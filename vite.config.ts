import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

import { cloudflare } from "@cloudflare/vite-plugin";

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), cloudflare()],
  server: {
    // 允许 Cloudflare 隧道的动态后缀域名访问
    allowedHosts: [
      '.trycloudflare.com' // 注意前面有个点，代表允许所有子域名
    ],
    // 穿透环境专属热更新配置
    hmr: {
      protocol: 'wss', // 强制要求 Vite 使用加密的 WebSocket
      clientPort: 443, // 强制走 Cloudflare 的默认 HTTPS 端口
      overlay: false   // 就算断线也不要弹出红色报错遮挡页面
    }
  }
})