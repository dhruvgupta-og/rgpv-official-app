import { fetch } from "expo/fetch";
import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { Platform } from "react-native";

/**
 * Gets the base URL for the Express API server (e.g., "http://localhost:3000")
 * @returns {string} The API base URL
 */
export function getApiUrl(): string {
  // The website always talks to the API on its own domain (Vercel or Render serves both),
  // so a stale EXPO_PUBLIC_API_URL meant for the phone app can't point it at the wrong server.
  // For local web development against a separate API, set EXPO_PUBLIC_WEB_API_URL.
  if (Platform.OS === "web" && typeof window !== "undefined") {
    const webUrl = process.env.EXPO_PUBLIC_WEB_API_URL;
    if (webUrl) return webUrl.endsWith("/") ? webUrl : webUrl + "/";
    return window.location.origin + "/";
  }

  const explicitUrl = process.env.EXPO_PUBLIC_API_URL;
  if (explicitUrl) {
    return explicitUrl.endsWith("/") ? explicitUrl : explicitUrl + "/";
  }

  const host = process.env.EXPO_PUBLIC_DOMAIN;
  if (!host) {
    // On the website, the API is served from the same origin as the page.
    if (Platform.OS === "web" && typeof window !== "undefined") {
      return window.location.origin + "/";
    }
    throw new Error("EXPO_PUBLIC_DOMAIN is not set");
  }

  const protocol =
    process.env.EXPO_PUBLIC_API_PROTOCOL ||
    (process.env.NODE_ENV === "development" ? "http" : "https");

  const url = new URL(`${protocol}://${host}`);
  return url.href;
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  route: string,
  data?: unknown | undefined,
): Promise<Response> {
  const baseUrl = getApiUrl();
  const url = new URL(route, baseUrl);

  const res = await fetch(url.toString(), {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const baseUrl = getApiUrl();
    const url = new URL(queryKey.join("/") as string, baseUrl);

    const res = await fetch(url.toString(), {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
