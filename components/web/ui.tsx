import React, { useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Head from "expo-router/head";
import { Feather, Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/lib/theme";
import { WebFooter } from "./WebFooter";
import { WEB_CONTENT_MAX_WIDTH } from "./WebHeader";

export type Crumb = { label: string; href?: string };

const SITE_NAME = "RGPV Resources";

/** Sets the browser tab title and the description Google shows for a website page. */
export function PageHead({ title, description }: { title: string; description?: string }) {
  if (Platform.OS !== "web") return null;
  const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
  return (
    <Head>
      <title>{fullTitle}</title>
      {description ? <meta name="description" content={description} /> : null}
      <meta property="og:title" content={fullTitle} />
      {description ? <meta property="og:description" content={description} /> : null}
      <meta property="og:site_name" content={SITE_NAME} />
    </Head>
  );
}

/** A scrolling website page at the site's width, ending with the footer. */
export function WebPage({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingHorizontal: 20 }}>
      <View style={{ width: "100%", maxWidth: WEB_CONTENT_MAX_WIDTH - 40, alignSelf: "center", paddingTop: 24 }}>
        {children}
        <WebFooter />
      </View>
    </ScrollView>
  );
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 10 }} accessibilityRole={"navigation" as any}>
      {items.map((c, i) => {
        const last = i === items.length - 1;
        return (
          <React.Fragment key={`${c.label}-${i}`}>
            {c.href && !last ? (
              <Pressable onPress={() => router.push(c.href as any)}>
                <Text style={{ fontFamily: "Inter_500Medium", fontSize: 13, color: colors.primary }}>{c.label}</Text>
              </Pressable>
            ) : (
              <Text style={{ fontFamily: "Inter_500Medium", fontSize: 13, color: colors.textMuted }}>{c.label}</Text>
            )}
            {!last && <Feather name="chevron-right" size={13} color={colors.textMuted} />}
          </React.Fragment>
        );
      })}
    </View>
  );
}

/** WhatsApp share and Copy link for the current page. */
export function ShareButtons({ title }: { title: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [copied, setCopied] = useState(false);
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  const url = window.location.href;

  const shareWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`, "_blank", "noopener");
  };
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const input = document.createElement("input");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
      <Pressable onPress={shareWhatsApp} style={({ hovered }: any) => [styles.btn, hovered && styles.btnHover]} accessibilityLabel="Share on WhatsApp">
        <Ionicons name="logo-whatsapp" size={16} color="#25D366" />
        <Text style={styles.btnText}>WhatsApp</Text>
      </Pressable>
      <Pressable onPress={copyLink} style={({ hovered }: any) => [styles.btn, hovered && styles.btnHover]} accessibilityLabel="Copy link">
        <Feather name={copied ? "check" : "link"} size={15} color={copied ? colors.success : colors.text} />
        <Text style={styles.btnText}>{copied ? "Copied" : "Copy link"}</Text>
      </Pressable>
    </View>
  );
}

export function SectionHeading({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12, marginTop: 36, marginBottom: 14 }}>
      <View style={{ flexShrink: 1 }}>
        <Text style={{ fontFamily: "Inter_700Bold", fontSize: 22, letterSpacing: -0.3, color: colors.text }}>{title}</Text>
        {subtitle ? <Text style={{ fontFamily: "Inter_400Regular", fontSize: 14, color: colors.textMuted, marginTop: 4 }}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function Pill({ label, tone = "primary" }: { label: string; tone?: "primary" | "accent" | "warning" | "danger" | "muted" }) {
  const { colors } = useTheme();
  const color =
    tone === "accent" ? colors.accent : tone === "warning" ? colors.warning : tone === "danger" ? colors.danger : tone === "muted" ? colors.textMuted : colors.primary;
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: color + "1F", alignSelf: "flex-start" }}>
      <Text style={{ fontFamily: "Inter_700Bold", fontSize: 11, letterSpacing: 0.3, color }}>{label}</Text>
    </View>
  );
}

/** Centered message for loading, empty and not-found states. */
export function StateBox({ icon, title, body, action }: { icon: any; title: string; body?: string; action?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: "center", paddingVertical: 48, paddingHorizontal: 20, gap: 8, borderRadius: 14, borderWidth: 1, borderColor: colors.cardBorder, backgroundColor: colors.card }}>
      <Feather name={icon} size={30} color={colors.textMuted} />
      <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 16, color: colors.text, textAlign: "center" }}>{title}</Text>
      {body ? <Text style={{ fontFamily: "Inter_400Regular", fontSize: 14, color: colors.textMuted, textAlign: "center", maxWidth: 520 }}>{body}</Text> : null}
      {action}
    </View>
  );
}

export function useWebStyles() {
  const { colors } = useTheme();
  return useMemo(() => makeStyles(colors), [colors]);
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    btn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      height: 36,
      paddingHorizontal: 12,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: colors.card,
    },
    btnHover: { backgroundColor: colors.cardLight },
    btnText: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: colors.text },
    primaryBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 40,
      paddingHorizontal: 16,
      borderRadius: 10,
      backgroundColor: colors.primary,
    },
    primaryBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: "#fff" },
    card: {
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: colors.card,
    },
    h1: { fontFamily: "Inter_700Bold", fontSize: 32, lineHeight: 40, letterSpacing: -0.6, color: colors.text },
    lead: { fontFamily: "Inter_400Regular", fontSize: 15, lineHeight: 22, color: colors.textSecondary },
    body: { fontFamily: "Inter_400Regular", fontSize: 14, lineHeight: 21, color: colors.textSecondary },
    strong: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: colors.text },
    muted: { fontFamily: "Inter_400Regular", fontSize: 13, color: colors.textMuted },
    link: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: colors.primary },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.cardBorder,
    },
    rowHover: { backgroundColor: colors.cardLight },
    iconBox: {
      width: 38,
      height: 38,
      borderRadius: 10,
      backgroundColor: colors.primary + "1A",
      alignItems: "center",
      justifyContent: "center",
    },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  });
}
