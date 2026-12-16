/**
 * Auth Context
 * Handles email/password + Google OAuth.
 * Email login is wired to the real backend /api/auth/customer/login and /api/auth/vendor/login.
 * Tokens are stored in expo-secure-store (production-safe).
 */

import { ApiConfig, logger, StorageKeys } from "@/src/config";
import { secureStorage } from "@/src/storage";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as WebBrowser from "expo-web-browser";
import React, {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { Linking } from "react-native";

WebBrowser.maybeCompleteAuthSession();

type UserRole = "customer" | "vendor" | "admin" | undefined;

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
  adminSignIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  finishGoogleSignIn: (jwt: string) => Promise<void>;
  deleteAccount: (confirmation: string) => Promise<void>;
  signOut: () => Promise<void>;
  error: string | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadStoredUser();
  }, []);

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

  /**
   * Admin sign-in — POST /admin/login (env-configured credentials server-side).
   * The admin token is stored like any other session token; role routes the
   * user to the admin dashboard via AuthGate.
   */
  const adminSignIn = async (email: string, password: string) => {
    try {
      setError(null);
      setIsLoading(true);

      const res = await fetch(`${ApiConfig.baseUrl}/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();

      if (!res.ok) {
        throw new Error(
          json?.error?.message ??
            json?.message ??
            "Admin sign in failed. Please try again.",
        );
      }

      const payload = json.data ?? json;
      const userData: User = {
        id: payload.admin?.id ?? "admin",
        email: payload.admin?.email ?? email,
        name: "Admin",
        role: "admin",
      };

      await AsyncStorage.setItem(StorageKeys.user, JSON.stringify(userData));
      await secureStorage.setItem(StorageKeys.authToken, payload.token);
      setUser(userData);
    } catch (e: any) {
      setError(e.message || "Admin sign in failed. Please try again.");
      throw e;
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Google sign-in — IDENTICAL server-side flow to the website:
   * 1. Open the backend's GET /auth/google in a secure browser session.
   * 2. The backend performs the whole OAuth dance (Web client + secret stay
   *    server-side; its Google callback URLs are already registered).
   * 3. With ?mobile=1 the backend redirects to the app's deep link
   *    (wenzetiindakuapp://auth/callback?token=...) — caught by the Linking
   *    listener below.
   * 4. Load the user with GET /auth/me and persist the session.
   */
  const finishGoogleSignIn = async (jwt: string) => {
    try {
      const meRes = await fetch(`${ApiConfig.baseUrl}/auth/me`, {
        headers: { Authorization: `Bearer ${jwt}` },
      });
      const meJson = await meRes.json();
      if (!meRes.ok || !meJson?.data?.user) {
        setError(
          meJson?.error?.message ||
            "Google sign in failed. Please try again.",
        );
        return;
      }
      const rawUser = meJson.data.user;

      const userData: User = {
        id: rawUser.id,
        email: rawUser.email,
        name:
          [rawUser.firstName, rawUser.lastName].filter(Boolean).join(" ") ||
          rawUser.email,
        picture: rawUser.profilePhoto,
        role: "customer",
      };

      await AsyncStorage.setItem(StorageKeys.user, JSON.stringify(userData));
      await secureStorage.setItem(StorageKeys.authToken, jwt);
      setUser(userData);
      setError(null);
    } catch (e: any) {
      logger.error("Google sign in failed:", e);
      setError("Google sign in failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    try {
      setError(null);
      setIsLoading(true);

      let handled = false;
      const sub = Linking.addEventListener("url", (event) => {
        const match = event.url.match(/[?&]token=([^&]+)/);
        if (match && !handled) {
          handled = true;
          sub.remove();
          finishGoogleSignIn(decodeURIComponent(match[1]));
        }
      });

      const result = await WebBrowser.openAuthSessionAsync(
        `${ApiConfig.baseUrl}/auth/google?mobile=1`,
        "wenzetiindakuapp://auth/callback",
      );
      sub.remove();

      // Fallback: some Android versions hand the final redirect URL back
      // through the browser result instead of the deep link
      if (!handled && result.type === "success") {
        const match = result.url?.match?.(/[?&]token=([^&]+)/);
        if (match) {
          handled = true;
          await finishGoogleSignIn(decodeURIComponent(match[1]));
        }
      }
      if (!handled) {
        setIsLoading(false); // user cancelled
      }
    } catch (e: any) {
      logger.error("Google sign in failed:", e);
      setError("Google sign in failed. Please try again.");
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

  const deleteAccount = async (confirmation: string) => {
    try {
      setIsLoading(true);
      const token = await secureStorage.getItem(StorageKeys.authToken);
      if (!token) throw new Error("Not signed in");

      const res = await fetch(`${ApiConfig.baseUrl}/customer/delete-account`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ confirmation }),
      });
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(
          json?.error?.message ??
            json?.message ??
            "Failed to delete account. Please try again.",
        );
      }

      // Wipe all local session data
      await AsyncStorage.removeItem(StorageKeys.user);
      await AsyncStorage.removeItem(StorageKeys.cart);
      await secureStorage.multiRemove([
        StorageKeys.authToken,
        StorageKeys.refreshToken,
      ]);
      setUser(null);
    } catch (e: any) {
      logger.error("Delete account failed:", e);
      setError(e.message || "Failed to delete account.");
      throw e;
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
        adminSignIn,
        signInWithGoogle,
        finishGoogleSignIn,
        deleteAccount,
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
