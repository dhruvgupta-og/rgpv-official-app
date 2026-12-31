import React, { useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Head from "expo-router/head";
import { Feather, Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/lib/theme";
import { WebFooter } from "./WebFooter";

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

/**
 * A real link that moves inside the site without a reload.
 * `onOpen` runs on a plain click; return false from it to stop the move (papers open their PDF instead).
 */
export function SiteLink({
  href,
  onOpen,
  current,
  className,
  label,
  children,
}: {
  href: string;
  onOpen?: () => unknown;
  current?: boolean;
  className?: string;
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      className={className}
      aria-label={label}
      aria-current={current ? "page" : undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        if (onOpen?.() === false) return;
        router.push(href as any);
      }}
    >
      {children}
    </a>
  );
}

/** A scrolling website page at the site's width, ending with the footer. */
export function WebPage({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ flexGrow: 1 }}>
      <main className="rr-page">{children}</main>
      <WebFooter />
    </ScrollView>
  );
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="You are here" className="rr-crumbs rr-noprint">
      {items.map((c, i) => (
        <React.Fragment key={`${c.label}-${i}`}>
          {i > 0 ? " / " : null}
          {c.href && i < items.length - 1 ? <SiteLink href={c.href}>{c.label}</SiteLink> : c.label}
        </React.Fragment>
      ))}
    </nav>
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
  return (
    <div className="rr-head">
      <h2>{title}</h2>
      {subtitle ? <span className="rr-muted">{subtitle}</span> : null}
      {right}
    </div>
  );
}

/** A short coloured word, such as a topic's priority. */
export function Pill({ label, tone = "primary" }: { label: string; tone?: "primary" | "warning" | "danger" | "muted" }) {
  const { colors } = useTheme();
  const color = tone === "danger" ? colors.danger : tone === "warning" ? "#7A5600" : tone === "muted" ? colors.textMuted : colors.primary;
  return <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 14, color }}>{label}</Text>;
}

/** A row of choices where one is selected. */
export function Choices<T extends string | number | null>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="rr-seg rr-auto">
      {options.map((o) => (
        <button key={String(o.value)} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

/** Plain message for loading, empty and not-found states. */
export function StateBox({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ paddingVertical: 20, gap: 4, alignItems: "flex-start" }}>
      <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 17, color: colors.text }}>{title}</Text>
      {body ? <Text style={{ fontFamily: "Inter_400Regular", fontSize: 16, lineHeight: 24, color: colors.textSecondary, maxWidth: 620 }}>{body}</Text> : null}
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
    btn: { flexDirection: "row", alignItems: "center", gap: 7, height: 44, paddingHorizontal: 14, borderRadius: 3, borderWidth: 1, borderColor: colors.textMuted, backgroundColor: colors.card },
    btnHover: { backgroundColor: colors.cardLight },
    btnText: { fontFamily: "Inter_500Medium", fontSize: 15, color: colors.text },
    primaryBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 44, paddingHorizontal: 16, borderRadius: 3, backgroundColor: colors.primary },
    primaryBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: colors.onPrimary },
    block: { borderBottomWidth: 1, borderBottomColor: colors.cardBorder, paddingVertical: 18, gap: 8 },
    body: { fontFamily: "Inter_400Regular", fontSize: 16, lineHeight: 25, color: colors.textSecondary },
    strong: { fontFamily: "Inter_600SemiBold", fontSize: 17, lineHeight: 24, color: colors.text },
    muted: { fontFamily: "Inter_400Regular", fontSize: 14, lineHeight: 20, color: colors.textMuted },
    link: { fontFamily: "Inter_500Medium", fontSize: 16, color: colors.primary, textDecorationLine: "underline" },
    row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.cardBorder },
    rowHover: { backgroundColor: colors.backgroundLight },
  });
}
