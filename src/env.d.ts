/// <reference types="vite/client" />

// Read at build time from the environment (Vercel project settings or a local .env file).
interface ImportMetaEnv {
  readonly REACT_APP_EMAILJS_SERVICE_ID?: string;
  readonly REACT_APP_EMAILJS_TEMPLATE_ID?: string;
  readonly REACT_APP_EMAILJS_PUBLIC_KEY?: string;
}
