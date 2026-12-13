import { Alert } from "react-native";
import { auth } from "@/lib/firebase-client";
import { fetchMyProfile } from "@/lib/remote-profile";
import { getStoredProfile, isStoredProfileComplete } from "@/lib/profile-storage";

export async function ensureProfileComplete(onIncomplete?: () => void) {
  const localProfile = await getStoredProfile();
  if (isStoredProfileComplete(localProfile)) {
    return true;
  }

  const user = auth.currentUser;
  if (!user) {
    Alert.alert("Complete profile", "Please fill and save your profile to access content.");
    onIncomplete?.();
    return false;
  }

  const data = ((await fetchMyProfile(user).catch(() => null)) || {}) as any;
  const ok = isStoredProfileComplete(data);
  if (!ok) {
    Alert.alert("Complete profile", "Please fill and save your profile with email to access content.");
    onIncomplete?.();
    return false;
  }
  return true;
}
