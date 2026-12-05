/**
 * Auth Context
 * Handles email/password + Google OAuth.
 * Email login is wired to the real backend /api/auth/customer/login and /api/auth/vendor/login.
 * Tokens are stored in expo-secure-store (production-safe).
 */

import { ApiConfig, logger, StorageKeys } from "@/src/config";
import { secureStorage } from "@/src/storage";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Google from "expo-auth-session/providers/google";
import { exchangeCodeAsync } from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import React, {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

WebBrowser.maybeCompleteAuthSession();

type UserRole = "customer" | "vendor" | undefined;

interface User {
  id: string;
  email: string;
  name: string;
  picture?: string;
  role?: UserRole;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signInWithEmail: (
    email: string,
    password: string,
    role: "customer" | "vendor",
  ) => Promise<void>;
  signUpCustomer: (data: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    agreeToTerms: boolean;
  }) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  resetPassword: (email: string, otp: string, newPassword: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  error: string | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Android-type Google OAuth clients only accept the built-in
  // reverse-client-id redirect scheme (allowed automatically because the
  // client registers our package name + EAS keystore SHA-1). Web clients
  // cannot register custom schemes — Google's console rejects them.
  const androidGoogleClientId =
    process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || "";
  const googleRedirectUri = `com.googleusercontent.apps.${androidGoogleClientId.replace(
    ".apps.googleusercontent.com",
    "",
  )}:/oauthredirect`;

  const [request, response, promptAsync] = Google.useAuthRequest({
    clientId: androidGoogleClientId,
    redirectUri: googleRedirectUri,
    scopes: ["openid", "profile", "email"],
    usePKCE: true,
  });

  useEffect(() => {
    loadStoredUser();
  }, []);

  useEffect(() => {
    if (response?.type !== "success") {
      if (response?.type === "error") {
        setError("Google sign in failed. Please try again.");
      }
      return;
    }

    // Code + PKCE flow: exchange the code for tokens (no client secret
    // needed for an Android OAuth client). The id_token aud = Android
    // client — accepted by the backend's verify-token endpoint.
    (async () => {
      try {
        const code = response.params?.code;
        if (!code || !request?.codeVerifier) {
          setError("Google sign in failed. Please try again.");
          return;
        }
        const tokens = await exchangeCodeAsync(
          {
            clientId: androidGoogleClientId,
            code,
            redirectUri: googleRedirectUri,
            scopes: ["openid", "profile", "email"],
            extraParams: { code_verifier: request.codeVerifier },
          },
          { tokenEndpoint: "https://oauth2.googleapis.com/token" },
        );
        if (tokens.idToken) {
          handleGoogleToken(tokens.idToken);
        } else {
          setError("Google sign in failed. Please try again.");
        }
      } catch (e) {
        logger.error("Google code exchange failed:", e);
        setError("Google sign in failed. Please try again.");
      }
    })();
  }, [response]);

  const loadStoredUser = async () => {
    try {
      const storedUser = await AsyncStorage.getItem(StorageKeys.user);
      if (storedUser) {
        setUser(JSON.parse(storedUser));
      }
    } catch (e) {
      logger.error("Failed to load user from storage:", e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleToken = async (token: string) => {
    try {
      setIsLoading(true);
      const res = await fetch(`${ApiConfig.baseUrl}/auth/google/verify-token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      if (res.ok) {
        const json = await res.json();
        // Backend: { success: true, data: { user, token, refreshToken } }
        const payload = json.data ?? json;
        const rawUser = payload.user;

        const userData: User = {
          id: rawUser.id,
          email: rawUser.email,
          name:
            rawUser.name ||
            `${rawUser.first_name ?? ""} ${rawUser.last_name ?? ""}`.trim() ||
            rawUser.email,
          picture: rawUser.picture,
          role: rawUser.role as UserRole,
        };

        await AsyncStorage.setItem(StorageKeys.user, JSON.stringify(userData));
        await secureStorage.setItem(StorageKeys.authToken, payload.token);
        if (payload.refreshToken) {
          await secureStorage.setItem(
            StorageKeys.refreshToken,
            payload.refreshToken,
          );
        }
        setUser(userData);
        setError(null);
        return;
      }
    } catch (e) {
      logger.warn(
        "Backend Google exchange failed, falling back to Google userinfo (limited mode)",
      );
    }

    // Fallback: lightweight Google profile, not a full backend-authenticated session
    // (only possible when we hold an access token — ID tokens can't call userinfo)
    try {
      const googleRes = await fetch(
        "https://www.googleapis.com/userinfo/v2/me",
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const userInfo = await googleRes.json();

      const userData: User = {
        id: userInfo.id,
        email: userInfo.email,
        name: userInfo.name || userInfo.email,
        picture: userInfo.picture,
        role: "customer",
      };

      await AsyncStorage.setItem(StorageKeys.user, JSON.stringify(userData));
      // Important: do NOT store the Google access token as backend auth token
      setUser(userData);
      setError(
        "Limited Google login: some features may be unavailable. Please try again later.",
      );
    } catch (e) {
      logger.error("Failed to fetch Google user info:", e);
      setError("Failed to get user information from Google.");
    } finally {
      setIsLoading(false);
    }
  };

  const signInWithEmail = async (
    email: string,
    password: string,
    role: "customer" | "vendor",
  ) => {
    try {
      setIsLoading(true);
      setError(null);

      if (!email || !password) {
        throw new Error("Please enter email and password");
      }

      const path =
        role === "vendor" ? "/auth/vendor/login" : "/auth/customer/login";

      const res = await fetch(`${ApiConfig.baseUrl}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const json = await res.json();

      if (!res.ok) {
        // Backend error shape: { success: false, error: { message } } or { message }
        const msg =
          json?.error?.message ??
          json?.message ??
          "Sign in failed. Please try again.";
        throw new Error(msg);
      }

      // Backend success shape: { success: true, data: { user, token, refreshToken } }
      const payload = json.data ?? json;
      const rawUser = payload.user;

      const userData: User = {
        id: rawUser.id,
        email:
          role === "vendor"
            ? (rawUser.businessEmail ?? rawUser.email)
            : rawUser.email,
        name:
          role === "vendor"
            ? (rawUser.businessName ?? rawUser.email ?? rawUser.businessEmail)
            : rawUser.firstName && rawUser.lastName
              ? `${rawUser.firstName} ${rawUser.lastName}`.trim()
              : (rawUser.name ?? rawUser.email),
        picture: rawUser.profilePhoto,
        role,
      };

      await AsyncStorage.setItem(StorageKeys.user, JSON.stringify(userData));
      await secureStorage.setItem(StorageKeys.authToken, payload.token);
      if (payload.refreshToken) {
        await secureStorage.setItem(
          StorageKeys.refreshToken,
          payload.refreshToken,
        );
      }
      setUser(userData);
    } catch (e: any) {
      setError(e.message || "Sign in failed. Please try again.");
      throw e;
    } finally {
      setIsLoading(false);
    }
  };

  const signUpCustomer = async (data: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    agreeToTerms: boolean;
  }) => {
    try {
      setIsLoading(true);
      setError(null);

      const res = await fetch(`${ApiConfig.baseUrl}/auth/customer/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const json = await res.json();

      if (!res.ok) {
        const err: any = new Error(
          json?.error?.message ??
            json?.message ??
            "Sign up failed. Please try again.",
        );
        // Backend flags emails that exist but are unverified so the UI can
        // jump straight to the OTP-verify step instead of a dead end.
        err.unverifiedAccount = json?.error?.unverifiedAccount === true;
        throw err;
      }
      // 201 response: account created, OTP email sent. User must verify.
    } catch (e: any) {
      setError(e.message || "Sign up failed. Please try again.");
      throw e;
    } finally {
      setIsLoading(false);
    }
  };

  const requestPasswordReset = async (email: string) => {
    try {
      setIsLoading(true);
      setError(null);

      const res = await fetch(
        `${ApiConfig.baseUrl}/auth/customer/forgot-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        },
      );

      const json = await res.json();

      if (!res.ok) {
        throw new Error(
          json?.error?.message ??
            json?.message ??
            "Failed to send reset code. Please try again.",
        );
      }
    } catch (e: any) {
      setError(e.message || "Failed to send reset code. Please try again.");
      throw e;
    } finally {
      setIsLoading(false);
    }
  };

  const resetPassword = async (
    email: string,
    otp: string,
    newPassword: string,
  ) => {
    try {
      setIsLoading(true);
      setError(null);

      const res = await fetch(
        `${ApiConfig.baseUrl}/auth/customer/reset-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, otp, newPassword }),
        },
      );

      const json = await res.json();

      if (!res.ok) {
        throw new Error(
          json?.error?.message ??
            json?.message ??
            "Failed to reset password. Please try again.",
        );
      }
    } catch (e: any) {
      setError(e.message || "Failed to reset password. Please try again.");
      throw e;
    } finally {
      setIsLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    try {
      setError(null);
      await promptAsync();
    } catch (e: any) {
      setError("Google sign in failed. Please try again.");
      throw e;
    }
  };

  const signOut = async () => {
    try {
      setIsLoading(true);
      await AsyncStorage.removeItem(StorageKeys.user);
      await AsyncStorage.removeItem(StorageKeys.cart);
      await secureStorage.multiRemove([
        StorageKeys.authToken,
        StorageKeys.refreshToken,
      ]);
      setUser(null);
    } catch (e) {
      logger.error("Failed to sign out:", e);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        signInWithEmail,
        signUpCustomer,
        requestPasswordReset,
        resetPassword,
        signInWithGoogle,
        signOut,
        error,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}

export default AuthContext;
