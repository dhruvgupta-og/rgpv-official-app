import { firebase } from "@/lib/firebase-client";
import { getApiUrl } from "@/lib/query-client";

/**
 * Loads the signed-in user's profile from the API (stored in Cloudflare D1).
 * The request carries the Firebase ID token from Google sign-in, which the server verifies.
 */
export async function fetchMyProfile(user: firebase.User): Promise<Record<string, any> | null> {
  const token = await user.getIdToken();
  const res = await fetch(new URL("/api/profile/me", getApiUrl()).toString(), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Profile request failed: ${res.status}`);
  return (await res.json()) || null;
}
