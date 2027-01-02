import { Platform, ScrollView, StyleSheet, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/lib/theme";
import { useMemo } from "react";
import { WEB_GUTTER, WebFooter } from "@/components/web/WebFooter";

export default function CopyrightScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <ScrollView
      contentContainerStyle={[
        styles.container,
        { paddingTop: insets.top + 16, paddingBottom: Platform.OS === "web" ? 0 : insets.bottom + 24 },
      ]}
    >
      <Text style={styles.title}>Copyright Notice</Text>
      <Text style={styles.paragraph}>
        All previous year question papers and academic materials available in this
        application are provided strictly for educational and reference purposes.
        The copyrights of these materials belong to their respective owners, including
        Rajiv Gandhi Proudyogiki Vishwavidyalaya (RGPV) or other authorized institutions.
      </Text>
      <Text style={styles.paragraph}>
        This application does not claim ownership of university examination papers or
        official academic content.
      </Text>
      <Text style={styles.heading}>Use of Materials</Text>
      <Text style={styles.paragraph}>
        • Do not resell or commercially distribute PDFs{`\n`}
        • Cite original sources where applicable{`\n`}
        • Request removal if you own any content and want it taken down
      </Text>
      <Text style={styles.heading}>Takedown Requests</Text>
      <Text style={styles.paragraph}>
        If any copyright holder believes that content available in this app violates
        their rights, they may contact us with proper details. We will review the
        request and remove the content if necessary.{`\n`}
        Contact Email: Rgpvresources@gmail.com
      </Text>
      {Platform.OS === "web" && <WebFooter inset />}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  const styles = StyleSheet.create({
    container: {
      paddingHorizontal: 20,
      backgroundColor: colors.background,
    },
    title: {
      fontFamily: "Inter_700Bold",
      fontSize: 22,
      color: colors.text,
      marginBottom: 12,
    },
    heading: {
      fontFamily: "Inter_600SemiBold",
      fontSize: 16,
      color: colors.text,
      marginTop: 16,
      marginBottom: 6,
    },
    paragraph: {
      fontFamily: "Inter_400Regular",
      fontSize: 13,
      lineHeight: 18,
      color: colors.textSecondary,
    },
  });
  if (Platform.OS !== "web") return styles;
  return { ...styles, ...StyleSheet.create({
    container: { paddingHorizontal: WEB_GUTTER as any, backgroundColor: colors.background, flexGrow: 1 },
    title: { fontFamily: "Michroma_400Regular", fontSize: 32, lineHeight: 44, letterSpacing: -0.6, color: colors.text, marginTop: 28, marginBottom: 20 },
    heading: { fontFamily: "Inter_600SemiBold", fontSize: 19, color: colors.text, marginTop: 32, marginBottom: 8 },
    paragraph: { fontFamily: "Inter_400Regular", fontSize: 17, lineHeight: 28, color: colors.textSecondary, maxWidth: 680 },
  }) } as unknown as typeof styles;
}
