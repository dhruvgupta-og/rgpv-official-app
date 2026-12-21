import { useLocalSearchParams, router } from "expo-router";
import { StyleSheet, View, Pressable, Text, Platform, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { useTheme } from "@/lib/theme";
import { useEffect, useMemo, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { ensureProfileComplete } from "@/lib/profile-guard";
import { getDirectPdfUrl } from "@/lib/pdf-viewer";

export default function PdfViewerScreen() {
  const { url, title, local } = useLocalSearchParams<{ url?: string; title?: string; local?: string }>();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);

  const decodedUrl = url ? decodeURIComponent(url) : "";
  // On the website, links that still point at Google's viewer (it refuses to load in a
  // frame there) open the PDF file directly instead.
  const webUrl = Platform.OS === "web" ? getDirectPdfUrl(decodedUrl) : decodedUrl;
  const decodedTitle = title ? decodeURIComponent(title) : "PDF Viewer";
  const isLocalFile = local === "1";
  useEffect(() => {
    let active = true;

    ensureProfileComplete(() => router.replace("/profile"))
      .then((ok) => {
        if (!active) return;
        setHasAccess(ok);
        setCheckingAccess(false);
      })
      .catch(() => {
        if (!active) return;
        setHasAccess(false);
        setCheckingAccess(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (checkingAccess) {
    return (
      <View style={styles.container}>
        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
          <Text style={styles.topBarTitle}>{decodedTitle}</Text>
          <View style={{ width: 36 }} />
        </View>
        <View style={styles.empty}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  if (!hasAccess) {
    return null;
  }

  if ((Platform.OS as string) === "web") {
    return <WebPdfPage url={webUrl} title={decodedTitle} />;
  }

  return (
    <View style={styles.container}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.topBarTitle}>{decodedTitle}</Text>
        {Platform.OS === "web" && webUrl ? (
          <Pressable
            onPress={() => window.open(webUrl, "_blank", "noopener")}
            hitSlop={12}
            style={styles.backBtn}
            accessibilityLabel="Open PDF in a new tab"
          >
            <Ionicons name="open-outline" size={20} color={colors.text} />
          </Pressable>
        ) : (
          <View style={{ width: 36 }} />
        )}
      </View>
      {decodedUrl ? (
        Platform.OS === "web" ? (
          <iframe src={webUrl} title={decodedTitle} style={styles.iframe as any} />
        ) : (
          <WebView
            source={{ uri: decodedUrl }}
            style={styles.webview}
            allowFileAccess={isLocalFile}
            allowingReadAccessToURL={isLocalFile ? decodedUrl : undefined}
            originWhitelist={["*"]}
          />
        )
      ) : (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>PDF link not available</Text>
        </View>
      )}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.cardBorder,
      gap: 8,
    },
    backBtn: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.card,
    },
    topBarTitle: {
      flex: 1,
      textAlign: "center",
      fontFamily: "Inter_600SemiBold",
      fontSize: 16,
      color: colors.text,
    },
    webview: {
      flex: 1,
      backgroundColor: colors.background,
    },
    iframe: {
      flex: 1,
      width: "100%",
      border: "none",
    },
    empty: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    emptyText: {
      fontFamily: "Inter_500Medium",
      fontSize: 14,
      color: colors.textMuted,
    },
  });
}

/** The website's paper page: a header with the paper's name and actions, and the PDF in a framed panel. */
function WebPdfPage({ url, title }: { url: string; title: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeWebStyles(colors), [colors]);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));

  return (
    <View style={styles.page}>
      <View style={styles.head}>
        <Pressable onPress={goBack} style={({ hovered }: any) => [styles.backLink, hovered && { opacity: 0.8 }]}>
          <Ionicons name="arrow-back" size={16} color={colors.primary} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <View style={styles.titleRow}>
          <View style={styles.fileIcon}>
            <Ionicons name="document-text-outline" size={22} color={colors.primary} />
          </View>
          <View style={{ flex: 1, minWidth: 220 }}>
            <Text style={styles.eyebrow}>Previous year paper</Text>
            <Text style={styles.title} numberOfLines={2}>{title}</Text>
          </View>
          {url ? (
            <View style={styles.actions}>
              <Pressable
                onPress={() => window.open(url, "_blank", "noopener")}
                style={({ hovered }: any) => [styles.secondaryBtn, hovered && { backgroundColor: colors.cardLight }]}
              >
                <Ionicons name="open-outline" size={16} color={colors.text} />
                <Text style={styles.secondaryText}>Open in new tab</Text>
              </Pressable>
              <a href={url} target="_blank" rel="noopener" download style={{ textDecoration: "none" }}>
                <View style={styles.primaryBtn}>
                  <Ionicons name="download-outline" size={16} color="#fff" />
                  <Text style={styles.primaryText}>Download</Text>
                </View>
              </a>
            </View>
          ) : null}
        </View>
      </View>
      <View style={styles.frame}>
        {url ? (
          <iframe src={url} title={title} style={{ flex: 1, width: "100%", height: "100%", border: "none", background: "#fff" } as any} />
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>PDF link not available</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function makeWebStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 20, paddingBottom: 20 },
    head: { paddingTop: 20, paddingBottom: 16, gap: 12 },
    backLink: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" },
    backText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: colors.primary },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 14, flexWrap: "wrap" },
    fileIcon: {
      width: 46,
      height: 46,
      borderRadius: 12,
      backgroundColor: colors.primary + "1A",
      alignItems: "center",
      justifyContent: "center",
    },
    eyebrow: {
      fontFamily: "Inter_600SemiBold",
      fontSize: 12,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: colors.textMuted,
    },
    title: { fontFamily: "Inter_700Bold", fontSize: 22, letterSpacing: -0.3, color: colors.text, marginTop: 2 },
    actions: { flexDirection: "row", gap: 10 },
    secondaryBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      height: 40,
      paddingHorizontal: 14,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: colors.card,
    },
    secondaryText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: colors.text },
    primaryBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      height: 40,
      paddingHorizontal: 16,
      borderRadius: 10,
      backgroundColor: colors.primary,
    },
    primaryText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: "#fff" },
    frame: {
      flex: 1,
      minHeight: 480,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: colors.card,
      overflow: "hidden",
    },
    empty: { flex: 1, alignItems: "center", justifyContent: "center" },
    emptyText: { fontFamily: "Inter_500Medium", fontSize: 14, color: colors.textMuted },
  });
}
