import { createAuthClient } from "better-auth/client";
import { electronClient } from "@better-auth/electron/client";

export const authClient = createAuthClient({
  baseURL: "http://localhost:8081", // Base URL of your Better Auth frontend
  plugins: [
    electronClient({
      signInURL: "https://app.example.com/sign-in", // The URL to redirect to for authentication
      protocol: {
        scheme: "com.example.app", // The custom protocol scheme registered by your Electron app
      },
      storage: {
        getItem: async (key) => {
          // retrieve entry from storage
        },
        setItem: async (key, value) => {
          // set entry in storage
        },
      },
    }),
  ],
});
