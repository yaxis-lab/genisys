import { createAuthClient } from "better-auth/client";
import { storage } from "@better-auth/electron/storage";
import { electronClient } from "@better-auth/electron/client";

export const authClient = createAuthClient({
  baseURL: "http://localhost:8000",
  plugins: [
    electronClient({
      signInURL: "http://localhost:3000/auth",
      protocol: {
        scheme: "com.defaultlayer.keppler",
      },
      storage: storage(),
    }),
  ],
});
