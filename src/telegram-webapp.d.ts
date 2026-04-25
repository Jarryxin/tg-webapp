export {}

/** Types for https://core.telegram.org/bots/webapps#initializing-web-apps (minimal subset) */
interface TelegramWebApp {
  initData: string
  initDataUnsafe?: { user?: { first_name?: string } }
  ready: () => void
  expand: () => void
  close: () => void
}

declare global {
  interface Window {
    Telegram?: { WebApp: TelegramWebApp }
  }
}
