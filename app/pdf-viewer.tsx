import { useLocalSearchParams, router } from "expo-router";
import { StyleSheet, View, Pressable, Text, Platform, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { useTheme } from "@/lib/theme";
import { useEffect, useMemo, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { ensureProfileComplete } from "@/lib/profile-guard";
import { getDirectPdfUrl } from "@/lib/pdf-viewer";
import { WebPdfPage } from "@/components/web/WebPdfPage";

export default function PdfViewerScreen() {
  const { url, title, local, subjectId, paperId } = useLocalSearchParams<{
    url?: string;
    title?: string;
    local?: string;
    subjectId?: string;
    paperId?: string;
  }>();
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
    return (
      <WebPdfPage
        url={webUrl}
        rawUrlParam={url || ""}
        title={decodedTitle}
        subjectId={subjectId ? String(subjectId) : undefined}
        paperId={paperId ? String(paperId) : undefined}
      />
    );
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

