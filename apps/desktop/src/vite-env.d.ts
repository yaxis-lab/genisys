/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_API_TOKEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface AuthUser {
  id: string;
  email: string;
  name: string;
  image?: string | null;
}

interface AuthRequestOptions {
  provider?: string;
}

interface Window {
  keppler?: {
    runtime: () => Promise<{
      apiBaseUrl: string;
      apiToken: string;
      portalWebUrl: string;
      platform: string;
    }>;
    cancelAuth: () => Promise<{ cancelled: boolean }>;
    sessionToken: () => Promise<string | null>;
  };
  getUser?: () => Promise<AuthUser | null>;
  requestAuth?: (options?: AuthRequestOptions) => Promise<void>;
  signOut?: () => Promise<void>;
  authenticate?: (data: { token: string }) => Promise<void>;
  onAuthenticated?: (callback: (user: AuthUser) => void) => () => void;
  onUserUpdated?: (callback: (user: AuthUser | null) => void) => () => void;
  onAuthError?: (callback: (context: { message: string }) => void) => () => void;
}
