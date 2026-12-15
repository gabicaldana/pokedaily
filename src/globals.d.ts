/** App version from package.json (injected by vite.config.ts). */
declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  /** Supabase project URL (public). */
  readonly VITE_SUPABASE_URL?: string;
  /** Supabase publishable key (public by design). */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /** VAPID public key the push subscriptions are made with. */
  readonly VITE_VAPID_PUBLIC_KEY?: string;
}
