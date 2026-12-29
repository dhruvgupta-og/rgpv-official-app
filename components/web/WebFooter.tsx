import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "@/lib/theme";
import type { Branch } from "@/lib/rgpv-data";
import { branchPath } from "@shared/web-links";
import { WEB_CONTENT_MAX_WIDTH } from "./WebHeader";

/** Site footer with link columns, shown at the bottom of the website's pages. `band` fills the window's width. */
export function WebFooter({ band = false }: { band?: boolean }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { data: branches = [] } = useQuery<Branch[]>({ queryKey: ["/api/branches"] });

  const link = (label: string, onPress: () => void, key?: string) => (
    <Pressable key={key || label} onPress={onPress} style={({ hovered }: any) => hovered && { opacity: 0.75 }}>
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={[styles.footer, band ? styles.footerBand : styles.footerInline]}>
      <View style={styles.inner}>
      <View style={styles.columns}>
        <View style={[styles.col, styles.about]}>
          <View style={styles.logoRow}>
            <View style={styles.logoMark}>
              <Ionicons name="document-text" size={16} color={colors.onPrimary} />
            </View>
            <Text style={styles.logoText}>
              RGPV Resources
            </Text>
          </View>
          <Text style={styles.aboutText}>
            Previous year papers and syllabus for every RGPV B.Tech branch and semester, free to read.
          </Text>
          <Text style={styles.colTitle}>Jump to a semester</Text>
          <View style={styles.semRow}>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <Pressable key={s} onPress={() => router.push({ pathname: "/", params: { sem: String(s) } })} style={styles.semChip}>
                <Text style={styles.semChipText}>{s}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.col}>
          <Text style={styles.colTitle}>Browse</Text>
          {branches.slice(0, 8).map((b) =>
            link(b.shortName, () => router.push(branchPath(b.id) as any), b.id),
          )}
        </View>

        <View style={styles.col}>
          <Text style={styles.colTitle}>Resources</Text>
          {link("All subjects", () => router.push("/rgpv/subjects"))}
          {link("Semesters", () => router.push("/rgpv/semesters"))}
          {link("Search", () => router.push("/search"))}
          {link("Events", () => router.push("/events"))}
          {link("Alerts", () => router.push("/notifications"))}
          {link("My profile", () => router.push("/profile"))}
        </View>

        <View style={styles.col}>
          <Text style={styles.colTitle}>Legal</Text>
          {link("Privacy policy", () => router.push("/legal/privacy"))}
          {link("Terms and conditions", () => router.push("/legal/terms"))}
          {link("Copyright notice", () => router.push("/legal/copyright"))}
        </View>
      </View>

      <View style={styles.bottom}>
        <Text style={styles.bottomText}>© {new Date().getFullYear()} RGPV Resources</Text>
        <Text style={styles.bottomText}>
          This is not an official RGPV website. Papers and syllabus belong to their respective owners.
        </Text>
      </View>
      </View>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    footer: { marginTop: 64, paddingTop: 48 },
    footerBand: { backgroundColor: "#061C1E", paddingHorizontal: 20 },
    footerInline: { borderTopWidth: 1, borderTopColor: colors.cardBorder },
    inner: { width: "100%", maxWidth: WEB_CONTENT_MAX_WIDTH - 40, alignSelf: "center" },
    columns: { flexDirection: "row", flexWrap: "wrap", gap: 32 },
    col: { flexBasis: 150, flexGrow: 1, gap: 10 },
    about: { flexBasis: 280, flexGrow: 2 },
    logoRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    logoMark: {
      width: 28,
      height: 28,
      borderRadius: 8,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    logoText: { fontFamily: "Inter_700Bold", fontSize: 16, color: colors.text },
    aboutText: { fontFamily: "Inter_400Regular", fontSize: 15, lineHeight: 22, color: colors.textSecondary, maxWidth: 340 },
    colTitle: {
      fontFamily: "Inter_600SemiBold",
      fontSize: 15,
      color: colors.text,
      marginTop: 6,
    },
    link: { fontFamily: "Inter_500Medium", fontSize: 15, lineHeight: 24, color: colors.textSecondary },
    semRow: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
    semChip: {
      width: 38,
      height: 40,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      alignItems: "center",
      justifyContent: "center",
    },
    semChipText: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: colors.text },
    bottom: {
      marginTop: 32,
      paddingVertical: 20,
      borderTopWidth: 1,
      borderTopColor: colors.cardBorder,
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      gap: 8,
    },
    bottomText: { fontFamily: "Inter_400Regular", fontSize: 13, color: colors.textMuted },
  });
}
