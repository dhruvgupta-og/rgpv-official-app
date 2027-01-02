import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useFocusEffect, router } from "expo-router";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View, ActivityIndicator, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { branchTint, useTheme } from "@/lib/theme";
import { WEB_GUTTER, WebFooter } from "@/components/web/WebFooter";
import { useQuery } from "@tanstack/react-query";
import type { Branch, Subject } from "@/lib/rgpv-data";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { auth, firebase } from "@/lib/firebase-client";
import { fetchMyProfile } from "@/lib/remote-profile";
import { apiRequest } from "@/lib/query-client";
import { getViewerUrl } from "@/lib/pdf-viewer";
import { useBookmarks } from "@/lib/bookmarks";
import {
  clearStoredProfile,
  getOrCreateProfileDeviceId,
  getStoredProfile,
  isStoredProfileComplete,
  saveStoredProfile,
  type StoredProfile,
} from "@/lib/profile-storage";
import { getDownloads, removeDownload, type DownloadItem } from "@/lib/downloads";

const years = [
  { value: "1", label: "1st Year" },
  { value: "2", label: "2nd Year" },
  { value: "3", label: "3rd Year" },
  { value: "4", label: "4th Year" },
];

function normalizeProfileTime(value: unknown) {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object" && value && "toDate" in value && typeof (value as any).toDate === "function") {
    return (value as any).toDate().toISOString();
  }
  return "";
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const bottomOffset = Platform.OS === "web" ? 120 : insets.bottom + 104;
  const { bookmarks, toggleBookmark, isLoading: bookmarksLoading } = useBookmarks();

  const [name, setName] = useState("");
  const [branchId, setBranchId] = useState("");
  const [year, setYear] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(true);
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [loadingDownloads, setLoadingDownloads] = useState(true);

  const { data: branches = [], isLoading: branchesLoading } = useQuery<Branch[]>({
    queryKey: ["/api/branches"],
  });
  const { data: allSubjects = [], isLoading: subjectsLoading } = useQuery<Subject[]>({
    queryKey: ["/api/subjects"],
  });

  const loadProfile = useCallback(async (showLoader = false) => {
    if (showLoader) {
      setLoadingProfile(true);
    }

    try {
      const localProfile = await getStoredProfile();
      const user = auth.currentUser;
      let remoteProfile: Partial<StoredProfile> | null = null;

      if (user) {
        remoteProfile = (await fetchMyProfile(user).catch(() => null)) as Partial<StoredProfile> | null;
      }

      const profile: StoredProfile = {
        name: remoteProfile?.name || localProfile?.name || "",
        branchId: remoteProfile?.branchId || localProfile?.branchId || "",
        year: remoteProfile?.year || localProfile?.year || "",
        collegeName: remoteProfile?.collegeName || localProfile?.collegeName || "",
        email: remoteProfile?.email || localProfile?.email || user?.email || "",
        deviceId: localProfile?.deviceId || remoteProfile?.deviceId,
        createdAt: normalizeProfileTime(remoteProfile?.createdAt) || normalizeProfileTime(localProfile?.createdAt),
        updatedAt: normalizeProfileTime(remoteProfile?.updatedAt) || normalizeProfileTime(localProfile?.updatedAt),
      };

      setName(profile.name);
      setBranchId(profile.branchId);
      setYear(profile.year);
      setCollegeName(profile.collegeName);
      setEmail(profile.email);

      const savedAt = profile.updatedAt || profile.createdAt || "";
      setLastSavedAt(savedAt ? new Date(savedAt).toLocaleString() : null);
      setShowForm(!isStoredProfileComplete(profile));
    } catch (e) {
      console.error("Failed to load profile", e);
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    loadProfile(true);
  }, [loadProfile]);

  const loadDownloads = useCallback(async () => {
    setLoadingDownloads(true);
    try {
      const items = await getDownloads();
      setDownloads(items);
    } finally {
      setLoadingDownloads(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfile(false);
      loadDownloads();
    }, [loadDownloads, loadProfile]),
  );

  const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleSave = async () => {
    const deviceId = await getOrCreateProfileDeviceId();
    const normalizedEmail = email.trim() || auth.currentUser?.email || "";
    const timestamp = new Date().toISOString();
    const profile: StoredProfile = {
      name: name.trim(),
      branchId,
      year,
      collegeName: collegeName.trim(),
      email: normalizedEmail,
      deviceId,
      updatedAt: timestamp,
    };

    if (!isStoredProfileComplete(profile)) {
      Alert.alert("Missing info", "Please fill all fields.");
      return;
    }

    if (!isValidEmail(normalizedEmail)) {
      Alert.alert("Invalid email", "Please enter a valid email address.");
      return;
    }

    setSaving(true);

    try {
      await saveStoredProfile(profile);

      const user = auth.currentUser;
      let syncedEverywhere = true;

      try {
        await apiRequest("POST", "/api/profile", {
          ...profile,
          email: normalizedEmail,
          firebaseUid: user?.uid || null,
        });
      } catch (syncError) {
        syncedEverywhere = false;
        console.warn("Profile API sync failed", syncError);
      }

      setName(profile.name);
      setBranchId(profile.branchId);
      setYear(profile.year);
      setCollegeName(profile.collegeName);
      setEmail(profile.email);
      setLastSavedAt(new Date(timestamp).toLocaleString());
      setShowForm(false);
      Alert.alert(
        "Profile saved",
        syncedEverywhere
          ? "Profile saved successfully!"
          : "Profile saved on this device. Server sync will update when the connection works.",
      );
    } catch (e: any) {
      Alert.alert("Save failed", e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleEditProfile = () => {
    setShowForm(true);
  };

  const resetProfileState = () => {
    setName("");
    setBranchId("");
    setYear("");
    setCollegeName("");
    setEmail(auth.currentUser?.email || "");
    setLastSavedAt(null);
    setShowForm(true);
  };

  const performDeleteProfile = async () => {
    setDeleting(true);
    try {
      const localProfile = await getStoredProfile();
      const user = auth.currentUser;

      const localDeleted = 0;

      let apiDeleted = 0;
      try {
        const response = await apiRequest("POST", "/api/profile/delete", {
          deviceId: localProfile?.deviceId || null,
          firebaseUid: user?.uid || null,
        });
        const result = await response.json();
        apiDeleted = Number(result?.deleted || 0);
      } catch {
        apiDeleted = 0;
      }

      await clearStoredProfile();
      resetProfileState();

      const removed = Math.max(localDeleted, apiDeleted);
      Alert.alert("Deleted", `Your profile has been deleted.${removed ? ` Removed records: ${removed}` : ""}`);
    } catch (e: any) {
      Alert.alert("Delete failed", e.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteProfile = () => {
    const message = "This will remove your saved profile. You can create it again later.";

    if (Platform.OS === "web") {
      const confirmed = globalThis.confirm?.(`Delete Profile\n\n${message}`) ?? true;
      if (!confirmed) return;
      performDeleteProfile();
      return;
    }

    Alert.alert("Delete Profile", message, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          performDeleteProfile();
        },
      },
    ]);
  };

  const openDownloadedPaper = (item: DownloadItem) => {
    router.push({
      pathname: "/pdf-viewer",
      params: {
        url: encodeURIComponent(item.storageType === "remote" ? getViewerUrl(item.remoteUrl) : item.localUri),
        title: encodeURIComponent(`${item.title} • ${item.month} ${item.year}`),
        local: item.storageType === "remote" ? "0" : "1",
      },
    });
  };

  const handleRemoveDownload = (item: DownloadItem) => {
    const runDelete = async () => {
      await removeDownload(item.id);
      await loadDownloads();
    };

    if (Platform.OS === "web") {
      const confirmed = globalThis.confirm?.(`Remove "${item.title} • ${item.month} ${item.year}" from My Downloads?`) ?? true;
      if (!confirmed) return;
      runDelete().catch(() => Alert.alert("Remove failed", "Could not remove this download."));
      return;
    }

    Alert.alert("Remove Download", `Remove "${item.title} • ${item.month} ${item.year}" from My Downloads?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          runDelete().catch(() => Alert.alert("Remove failed", "Could not remove this download."));
        },
      },
    ]);
  };

  const selectedBranch = branches.find((b) => b.id === branchId);
  const savedSubjects = useMemo(
    () => allSubjects.filter((subject) => bookmarks.includes(subject.id)),
    [allSubjects, bookmarks],
  );

  const openSavedSubject = (subjectId: string) => {
    router.push({ pathname: "/subject/[id]", params: { id: subjectId } });
  };

  const removeSavedSubject = (subjectId: string) => {
    toggleBookmark(subjectId);
  };

  if (loadingProfile) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={[
        styles.container,
        { paddingTop: insets.top + 16, paddingBottom: Platform.OS === "web" ? 0 : bottomOffset },
      ]}
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
    >
      {showForm ? (
        <>
          {Platform.OS === "web" ? (
            <Text style={styles.webTitle}>Your profile</Text>
          ) : (
          <LinearGradient
            colors={[colors.primary + "20", colors.background]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.headerGradient}
          >
            <Text style={styles.header}>Create Your Profile</Text>
            <Text style={styles.heroTitle}>Personalize Your Experience</Text>
            <Text style={styles.heroSubtitle}>
              Tell us about yourself to keep your study profile ready
            </Text>
          </LinearGradient>
          )}

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Select Your Branch</Text>
            {branchesLoading ? (
              <View style={styles.inlineLoadingCard}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.inlineLoadingText}>Loading branches...</Text>
              </View>
            ) : (
              <View style={styles.grid}>
                {branches.map((b) => (
                  <Pressable
                    key={b.id}
                    onPress={() => setBranchId(b.id)}
                    style={[styles.cardItem, branchId === b.id && styles.cardItemActive]}
                  >
                    <View style={[styles.cardIcon, branchId === b.id && styles.cardIconActive]}>
                      <Text style={[styles.cardIconText, branchId === b.id && styles.cardIconTextActive]}>
                        {b.shortName}
                      </Text>
                    </View>
                    <Text style={[styles.cardText, branchId === b.id && styles.cardTextActive]}>
                      {b.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            <Text style={styles.sectionTitle}>Select Your Year</Text>
            <View style={styles.semesterRow}>
              {years.map((s) => (
                <Pressable
                  key={s.value}
                  onPress={() => setYear(s.value)}
                  style={[styles.semesterChip, year === s.value && styles.semesterChipActive]}
                >
                  <Text style={[styles.semesterText, year === s.value && styles.semesterTextActive]}>
                    {s.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.sectionTitle}>Your Details</Text>
            <TextInput
              style={styles.input}
              placeholder="Full Name"
              placeholderTextColor={colors.textMuted}
              value={name}
              onChangeText={setName}
            />
            <TextInput
              style={styles.input}
              placeholder="College Name"
              placeholderTextColor={colors.textMuted}
              value={collegeName}
              onChangeText={setCollegeName}
            />
            <TextInput
              style={styles.input}
              placeholder="Email Address"
              placeholderTextColor={colors.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Pressable style={styles.primaryBtn} onPress={handleSave} disabled={saving}>
              <Text style={styles.primaryBtnText}>{saving ? "Saving..." : "Save Profile"}</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <>
          {Platform.OS === "web" ? (
            <Text style={styles.webTitle}>{name || "Your profile"}</Text>
          ) : (
          <LinearGradient
            colors={[branchTint(selectedBranch?.color, colors) + "25", colors.background]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.profileHeaderGradient}
          >
            <View style={styles.profileHeader}>
              <View style={[styles.avatarCircle, { backgroundColor: branchTint(selectedBranch?.color, colors) }]}>
                <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={styles.profileInfo}>
                <Text style={styles.profileName}>{name}</Text>
                <Text style={styles.profileBranch}>{selectedBranch?.shortName || branchId}</Text>
                <Text style={styles.profileYear}>Year {year}</Text>
              </View>
            </View>
          </LinearGradient>
          )}

          <View style={styles.detailsCard}>
            <View style={styles.detailRow}>
              <View style={styles.detailIconBox}>
                <Feather name="book" size={20} color={colors.primary} />
              </View>
              <View style={styles.detailContent}>
                <Text style={styles.detailLabel}>Branch</Text>
                <Text style={styles.detailValue}>{selectedBranch?.name || branchId}</Text>
              </View>
            </View>

            <View style={styles.detailRow}>
              <View style={styles.detailIconBox}>
                <Feather name="calendar" size={20} color={colors.primary} />
              </View>
              <View style={styles.detailContent}>
                <Text style={styles.detailLabel}>Current Year</Text>
                <Text style={styles.detailValue}>Year {year}</Text>
              </View>
            </View>

            <View style={styles.detailRow}>
              <View style={styles.detailIconBox}>
                <Feather name="building" size={20} color={colors.primary} />
              </View>
              <View style={styles.detailContent}>
                <Text style={styles.detailLabel}>College</Text>
                <Text style={styles.detailValue}>{collegeName}</Text>
              </View>
            </View>

            <View style={styles.detailRow}>
              <View style={styles.detailIconBox}>
                <Feather name="mail" size={20} color={colors.primary} />
              </View>
              <View style={styles.detailContent}>
                <Text style={styles.detailLabel}>Email</Text>
                <Text style={styles.detailValue}>{email}</Text>
              </View>
            </View>
            {lastSavedAt ? <Text style={styles.savedAtText}>Last saved: {lastSavedAt}</Text> : null}
          </View>

          <View style={styles.actionButtons}>
            <Pressable style={styles.primaryBtn} onPress={handleEditProfile}>
              <Feather name="edit-2" size={16} color={colors.onPrimary} />
              <Text style={styles.primaryBtnText}>Edit Profile</Text>
            </Pressable>
            <Pressable style={styles.deleteBtn} onPress={handleDeleteProfile} disabled={deleting}>
              <Feather name="trash-2" size={16} color={colors.onPrimary} />
              <Text style={styles.primaryBtnText}>{deleting ? "Deleting..." : "Delete Profile"}</Text>
            </Pressable>
          </View>

          <View style={styles.savedCard}>
            <View style={styles.downloadsHeader}>
              <View>
                <Text style={styles.sectionTitle}>Saved Subjects</Text>
                <Text style={styles.subText}>Quick access to subjects you bookmarked</Text>
              </View>
            </View>

            {bookmarksLoading || subjectsLoading || branchesLoading ? (
              <View style={styles.downloadsEmpty}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : savedSubjects.length ? (
              savedSubjects.map((subject) => {
                const subjectBranch = branches.find((branch) => branch.id === subject.branchId);
                return (
                  <View key={subject.id} style={styles.downloadItem}>
                    <Pressable style={styles.downloadInfo} onPress={() => openSavedSubject(subject.id)}>
                      <View style={styles.downloadIconBox}>
                        <Feather name="bookmark" size={18} color={colors.primary} />
                      </View>
                      <View style={styles.downloadTextWrap}>
                        <Text style={styles.downloadTitle} numberOfLines={1}>
                          {subject.name}
                        </Text>
                        <Text style={styles.downloadMeta} numberOfLines={1}>
                          {subject.code} • {subjectBranch?.shortName || subject.branchId.toUpperCase()} • Sem {subject.semester}
                        </Text>
                      </View>
                    </Pressable>
                    <View style={styles.downloadActions}>
                      <Pressable onPress={() => openSavedSubject(subject.id)} hitSlop={8}>
                        <Feather name="eye" size={18} color={colors.primary} />
                      </Pressable>
                      <Pressable onPress={() => removeSavedSubject(subject.id)} hitSlop={8}>
                        <Feather name="bookmark" size={18} color={colors.danger} />
                      </Pressable>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={styles.downloadsEmpty}>
                <Text style={styles.subText}>No saved subjects yet.</Text>
              </View>
            )}
          </View>

          <View style={styles.downloadsCard}>
            <View style={styles.downloadsHeader}>
              <View>
                <Text style={styles.sectionTitle}>My Downloads</Text>
                <Text style={styles.subText}>Open your saved papers inside the app</Text>
              </View>
              <Pressable onPress={loadDownloads} style={styles.refreshChip}>
                <Feather name="refresh-cw" size={14} color={colors.primary} />
                <Text style={styles.refreshChipText}>Refresh</Text>
              </Pressable>
            </View>

            {loadingDownloads ? (
              <View style={styles.downloadsEmpty}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : downloads.length ? (
              downloads.map((item) => (
                <View key={item.id} style={styles.downloadItem}>
                  <Pressable style={styles.downloadInfo} onPress={() => openDownloadedPaper(item)}>
                    <View style={styles.downloadIconBox}>
                      <Feather name="file-text" size={18} color={colors.primary} />
                    </View>
                    <View style={styles.downloadTextWrap}>
                      <Text style={styles.downloadTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.downloadMeta} numberOfLines={1}>
                        {item.month} {item.year} • {item.examType}
                      </Text>
                    </View>
                  </Pressable>
                  <View style={styles.downloadActions}>
                    <Pressable onPress={() => openDownloadedPaper(item)} hitSlop={8}>
                      <Feather name="eye" size={18} color={colors.primary} />
                    </Pressable>
                    <Pressable onPress={() => handleRemoveDownload(item)} hitSlop={8}>
                      <Feather name="trash-2" size={18} color={colors.danger} />
                    </Pressable>
                  </View>
                </View>
              ))
            ) : (
              <View style={styles.downloadsEmpty}>
                <Text style={styles.subText}>No downloaded papers yet.</Text>
              </View>
            )}
          </View>
        </>
      )}
      {Platform.OS === "web" && <WebFooter inset />}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  const styles = StyleSheet.create({
    webTitle: {},
    container: {
      paddingHorizontal: 20,
      backgroundColor: colors.background,
      flexGrow: 1,
    },
    headerGradient: {
      borderRadius: 20,
      padding: 24,
      marginBottom: 20,
      overflow: "hidden",
    },
    header: {
      fontFamily: "Inter_600SemiBold",
      fontSize: 14,
      color: colors.primary,
      textAlign: "center",
      marginBottom: 8,
      letterSpacing: 1,
    },
    heroTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 26,
      color: colors.text,
      textAlign: "center",
      marginBottom: 8,
    },
    heroSubtitle: {
      fontFamily: "Inter_400Regular",
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: "center",
    },
    card: {
      backgroundColor: colors.card,
      borderColor: colors.cardBorder,
      borderWidth: 1,
      borderRadius: 18,
      padding: 16,
      gap: 12,
      marginBottom: 16,
    },
    sectionTitle: {
      fontFamily: "Inter_600SemiBold",
      fontSize: 16,
      color: colors.text,
      marginTop: 6,
    },
    subText: {
      fontFamily: "Inter_400Regular",
      fontSize: 12,
      color: colors.textSecondary,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: colors.background,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontFamily: "Inter_400Regular",
      color: colors.text,
    },
    primaryBtn: {
      backgroundColor: colors.primary,
      borderRadius: 10,
      paddingVertical: 12,
      paddingHorizontal: 14,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 8,
    },
    deleteBtn: {
      backgroundColor: colors.danger,
      borderRadius: 10,
      paddingVertical: 12,
      paddingHorizontal: 14,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 8,
    },
    primaryBtnText: {
      fontFamily: "Inter_600SemiBold",
      color: colors.onPrimary,
    },
    grid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
    },
    inlineLoadingCard: {
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: colors.background,
      borderRadius: 12,
      paddingVertical: 18,
      paddingHorizontal: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
    },
    inlineLoadingText: {
      fontFamily: "Inter_500Medium",
      fontSize: 13,
      color: colors.textSecondary,
    },
    cardItem: {
      flexBasis: "48%",
      flexGrow: 1,
      minWidth: 140,
      borderRadius: 18,
      padding: 14,
      borderWidth: 2,
      borderColor: colors.cardBorder,
      backgroundColor: colors.card,
      alignItems: "center",
      gap: 10,
    },
    cardItemActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary + "18",
    },
    cardIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.primary + "15",
      alignItems: "center",
      justifyContent: "center",
    },
    cardIconActive: {
      backgroundColor: colors.primary,
    },
    cardIconText: {
      fontFamily: "Inter_600SemiBold",
      fontSize: 12,
      color: colors.primary,
    },
    cardIconTextActive: {
      color: colors.onPrimary,
    },
    cardText: {
      fontFamily: "Inter_600SemiBold",
      fontSize: 12,
      color: colors.text,
      textAlign: "center",
    },
    cardTextActive: {
      color: colors.text,
    },
    semesterRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
    },
    semesterChip: {
      flexBasis: "48%",
      flexGrow: 1,
      minWidth: 130,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: colors.card,
      alignItems: "center",
    },
    semesterChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    semesterText: {
      fontFamily: "Inter_600SemiBold",
      fontSize: 12,
      color: colors.text,
    },
    semesterTextActive: {
      color: colors.onPrimary,
    },
    // Profile Display Styles
    profileHeaderGradient: {
      borderRadius: 20,
      padding: 24,
      marginBottom: 20,
      overflow: "hidden",
    },
    profileHeader: {
      alignItems: "center",
      gap: 16,
    },
    avatarCircle: {
      width: 80,
      height: 80,
      borderRadius: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: {
      fontFamily: "Inter_700Bold",
      fontSize: 32,
      color: colors.onPrimary,
    },
    profileInfo: {
      alignItems: "center",
      gap: 4,
    },
    profileName: {
      fontFamily: "Inter_700Bold",
      fontSize: 22,
      color: colors.text,
    },
    profileBranch: {
      fontFamily: "Inter_600SemiBold",
      fontSize: 14,
      color: colors.primary,
    },
    profileYear: {
      fontFamily: "Inter_500Medium",
      fontSize: 12,
      color: colors.textSecondary,
    },
    detailsCard: {
      backgroundColor: colors.card,
      borderColor: colors.cardBorder,
      borderWidth: 1,
      borderRadius: 16,
      padding: 16,
      gap: 16,
      marginBottom: 20,
    },
    detailRow: {
      flexDirection: "row",
      gap: 12,
      alignItems: "center",
    },
    detailIconBox: {
      width: 40,
      height: 40,
      borderRadius: 10,
      backgroundColor: colors.primary + "15",
      alignItems: "center",
      justifyContent: "center",
    },
    detailContent: {
      flex: 1,
      gap: 2,
    },
    detailLabel: {
      fontFamily: "Inter_500Medium",
      fontSize: 12,
      color: colors.textSecondary,
    },
    detailValue: {
      fontFamily: "Inter_600SemiBold",
      fontSize: 14,
      color: colors.text,
    },
    savedAtText: {
      fontFamily: "Inter_400Regular",
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    actionButtons: {
      gap: 10,
      marginTop: 10,
    },
    savedCard: {
      backgroundColor: colors.card,
      borderColor: colors.cardBorder,
      borderWidth: 1,
      borderRadius: 16,
      padding: 16,
      gap: 14,
      marginTop: 20,
    },
    downloadsCard: {
      backgroundColor: colors.card,
      borderColor: colors.cardBorder,
      borderWidth: 1,
      borderRadius: 16,
      padding: 16,
      gap: 14,
      marginTop: 20,
    },
    downloadsHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    refreshChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderWidth: 1,
      borderColor: colors.primary + "40",
      backgroundColor: colors.primary + "14",
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    refreshChipText: {
      fontFamily: "Inter_600SemiBold",
      fontSize: 12,
      color: colors.primary,
    },
    downloadsEmpty: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 18,
    },
    downloadItem: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      paddingVertical: 10,
      borderTopWidth: 1,
      borderTopColor: colors.cardBorder,
    },
    downloadInfo: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    downloadIconBox: {
      width: 38,
      height: 38,
      borderRadius: 10,
      backgroundColor: colors.primary + "12",
      alignItems: "center",
      justifyContent: "center",
    },
    downloadTextWrap: {
      flex: 1,
      gap: 2,
    },
    downloadTitle: {
      fontFamily: "Inter_600SemiBold",
      fontSize: 14,
      color: colors.text,
    },
    downloadMeta: {
      fontFamily: "Inter_400Regular",
      fontSize: 12,
      color: colors.textSecondary,
    },
    downloadActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
    },
  });
  if (Platform.OS !== "web") return styles;
  // The website uses open rows and soft fields in place of cards.
  return { ...styles, ...StyleSheet.create({
    container: { paddingLeft: WEB_GUTTER as any, paddingRight: `max(20px, calc(100% - ${WEB_GUTTER} - 720px))` as any, backgroundColor: colors.background, flexGrow: 1 },
    webTitle: { fontFamily: "Michroma_400Regular", fontSize: 32, lineHeight: 44, letterSpacing: -0.6, marginTop: 20, marginBottom: 12, color: colors.text },
    card: { gap: 14, marginBottom: 24 },
    sectionTitle: { fontFamily: "Inter_600SemiBold", fontSize: 19, color: colors.text, marginTop: 20 },
    subText: { fontFamily: "Inter_400Regular", fontSize: 15, color: colors.textSecondary },
    input: { height: 52, borderRadius: 24, backgroundColor: colors.cardLight, paddingHorizontal: 16, fontFamily: "Inter_400Regular", fontSize: 16, color: colors.text },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    cardItem: { flexBasis: 300, flexGrow: 1, flexDirection: "row", alignItems: "center", gap: 12, minHeight: 50, paddingHorizontal: 16, borderRadius: 24, backgroundColor: colors.cardLight },
    cardItemActive: { backgroundColor: colors.primary },
    cardIcon: { width: 48 },
    cardIconActive: { width: 48 },
    cardIconText: { fontFamily: "Inter_700Bold", fontSize: 15, color: colors.text },
    cardIconTextActive: { color: colors.onPrimary },
    cardTextActive: { color: colors.onPrimary },
    cardText: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 15, color: colors.text },
    semesterRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    semesterChip: { flexBasis: 70, flexGrow: 1, minHeight: 46, alignItems: "center", justifyContent: "center", borderRadius: 24, backgroundColor: colors.cardLight },
    semesterText: { fontFamily: "Inter_500Medium", fontSize: 16, color: colors.text },
    primaryBtn: { flexDirection: "row", alignSelf: "flex-start", alignItems: "center", gap: 8, minHeight: 50, paddingHorizontal: 22, borderRadius: 24, backgroundColor: colors.primary },
    deleteBtn: { flexDirection: "row", alignSelf: "flex-start", alignItems: "center", gap: 8, minHeight: 50, paddingHorizontal: 22, borderRadius: 24, backgroundColor: colors.danger },
    primaryBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 16, color: colors.onPrimary },
    detailsCard: { marginTop: 20 },
    detailRow: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.cardBorder },
    detailIconBox: { display: "none" },
    detailContent: { flex: 1, flexDirection: "row", flexWrap: "wrap" },
    detailLabel: { width: 130, fontFamily: "Inter_400Regular", fontSize: 16, color: colors.textMuted },
    detailValue: { flex: 1, fontFamily: "Inter_500Medium", fontSize: 16, color: colors.text },
    actionButtons: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 20 },
    savedCard: { gap: 12, marginTop: 48 },
    downloadsCard: { gap: 12, marginTop: 48 },
    refreshChip: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 },
    refreshChipText: { fontFamily: "Inter_500Medium", fontSize: 15, color: colors.primary },
    downloadsEmpty: { paddingVertical: 8 },
    downloadIconBox: { display: "none" },
    downloadTitle: { fontFamily: "Inter_600SemiBold", fontSize: 16, color: colors.text },
    downloadMeta: { fontFamily: "Inter_400Regular", fontSize: 14, color: colors.textMuted },
  }) } as unknown as typeof styles;
}
