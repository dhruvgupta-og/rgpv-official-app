import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { router, usePathname } from "expo-router";
import { Feather, Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "@/lib/theme";
import { auth, firebase } from "@/lib/firebase-client";
import type { Branch } from "@/lib/rgpv-data";
import { BranchIcon } from "./branch-icon";
import { branchPath } from "@shared/web-links";

export const WEB_CONTENT_MAX_WIDTH = 1180;
const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

type Menu = "branches" | "semesters" | "mobile" | null;

/** The website's top bar: logo, Browse menus, links, theme toggle and profile. Web only. */
export function WebHeader() {
  const { colors, mode, toggle } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { width } = useWindowDimensions();
  const compact = width < 860;
  const pathname = usePathname();
  const [menu, setMenu] = useState<Menu>(null);
  const [user, setUser] = useState<firebase.User | null>(auth.currentUser);

  const { data: branches = [] } = useQuery<Branch[]>({ queryKey: ["/api/branches"] });

  useEffect(() => auth.onAuthStateChanged(setUser), []);
  useEffect(() => setMenu(null), [pathname]);

  const go = (href: any) => {
    setMenu(null);
    router.push(href);
  };
  const toggleMenu = (m: Menu) => setMenu((cur) => (cur === m ? null : m));

  const firstName = (user?.displayName || "").trim().split(/\s+/)[0];
  const isActive = (path: string) => (path === "/" ? pathname === "/" : pathname.startsWith(path));
  const onBranchPage = pathname.startsWith("/branch") || (pathname.startsWith("/rgpv/") && !pathname.startsWith("/rgpv/subjects") && !pathname.startsWith("/rgpv/semesters"));

  const navLink = (label: string, path: string) => (
    <Pressable key={path} onPress={() => go(path)} style={({ hovered }: any) => [styles.navLink, hovered && styles.navLinkHover]}>
      <Text style={[styles.navLinkText, isActive(path) && styles.navLinkTextActive]}>{label}</Text>
    </Pressable>
  );

  const branchList = (
    <View style={styles.dropdownGrid}>
      {branches.map((b) => (
        <Pressable
          key={b.id}
          onPress={() => go(branchPath(b.id))}
          style={({ hovered }: any) => [styles.dropdownItem, hovered && styles.dropdownItemHover]}
        >
          <View style={[styles.dropdownIcon, { backgroundColor: b.color + "1F" }]}>
            <BranchIcon icon={b.icon} color={b.color} size={16} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.dropdownTitle}>{b.shortName}</Text>
            <Text style={styles.dropdownSub} numberOfLines={1}>{b.name}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );

  const semesterList = (
    <View style={styles.semGrid}>
      {SEMESTERS.map((s) => (
        <Pressable
          key={s}
          onPress={() => go({ pathname: "/", params: { sem: String(s) } })}
          style={({ hovered }: any) => [styles.semChip, hovered && styles.dropdownItemHover]}
        >
          <Text style={styles.semChipText}>Semester {s}</Text>
        </Pressable>
      ))}
      <Pressable onPress={() => go("/rgpv/semesters")} style={({ hovered }: any) => [styles.semChip, hovered && styles.dropdownItemHover]}>
        <Text style={[styles.semChipText, { color: colors.primary }]}>All semesters →</Text>
      </Pressable>
    </View>
  );

  return (
    <View style={styles.bar}>
      <View style={styles.inner}>
        <Pressable onPress={() => go("/")} style={styles.logo} accessibilityRole="link" accessibilityLabel="RGPV Resources home">
          <View style={styles.logoMark}>
            <Ionicons name="school" size={18} color="#fff" />
          </View>
          <Text style={styles.logoText}>
            RGPV <Text style={{ color: colors.primary }}>Resources</Text>
          </Text>
        </Pressable>

        {!compact && (
          <View style={styles.nav}>
            <Pressable onPress={() => toggleMenu("branches")} style={({ hovered }: any) => [styles.navLink, (hovered || menu === "branches") && styles.navLinkHover]}>
              <Text style={[styles.navLinkText, onBranchPage && styles.navLinkTextActive]}>Browse</Text>
              <Feather name={menu === "branches" ? "chevron-up" : "chevron-down"} size={14} color={colors.textSecondary} />
            </Pressable>
            <Pressable onPress={() => toggleMenu("semesters")} style={({ hovered }: any) => [styles.navLink, (hovered || menu === "semesters") && styles.navLinkHover]}>
              <Text style={styles.navLinkText}>Semesters</Text>
              <Feather name={menu === "semesters" ? "chevron-up" : "chevron-down"} size={14} color={colors.textSecondary} />
            </Pressable>
            {navLink("All subjects", "/rgpv/subjects")}
            {navLink("Search", "/search")}
            {navLink("Events", "/events")}
            {navLink("Alerts", "/notifications")}
          </View>
        )}

        <View style={styles.right}>
          <Pressable onPress={toggle} style={styles.iconBtn} accessibilityLabel={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
            <Ionicons name={mode === "dark" ? "sunny-outline" : "moon-outline"} size={18} color={colors.text} />
          </Pressable>
          {!compact && (
            <Pressable onPress={() => go("/profile")} style={({ hovered }: any) => [styles.profileBtn, hovered && { opacity: 0.9 }]}>
              <Ionicons name={user ? "person-circle-outline" : "logo-google"} size={16} color="#fff" />
              <Text style={styles.profileBtnText}>{user ? firstName || "Profile" : "Sign in"}</Text>
            </Pressable>
          )}
          {compact && (
            <Pressable onPress={() => toggleMenu("mobile")} style={styles.iconBtn} accessibilityLabel="Menu">
              <Feather name={menu === "mobile" ? "x" : "menu"} size={20} color={colors.text} />
            </Pressable>
          )}
        </View>
      </View>

      {menu === "branches" && !compact && (
        <View style={styles.dropdownWrap}>
          <View style={styles.dropdown}>
            <Text style={styles.dropdownHeading}>Branches</Text>
            {branchList}
          </View>
        </View>
      )}
      {menu === "semesters" && !compact && (
        <View style={styles.dropdownWrap}>
          <View style={[styles.dropdown, { maxWidth: 520 }]}>
            <Text style={styles.dropdownHeading}>Jump to a semester</Text>
            {semesterList}
          </View>
        </View>
      )}
      {menu === "mobile" && compact && (
        <View style={styles.mobilePanel}>
          {navLink("Home", "/")}
          {navLink("All subjects", "/rgpv/subjects")}
          {navLink("Semesters", "/rgpv/semesters")}
          {navLink("Search", "/search")}
          {navLink("Events", "/events")}
          {navLink("Alerts", "/notifications")}
          {navLink(user ? `Profile${firstName ? ` (${firstName})` : ""}` : "Sign in", "/profile")}
          <Text style={[styles.dropdownHeading, { marginTop: 12 }]}>Branches</Text>
          {branchList}
          <Text style={[styles.dropdownHeading, { marginTop: 12 }]}>Semesters</Text>
          {semesterList}
        </View>
      )}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    bar: {
      zIndex: 50,
      backgroundColor: colors.tabBar,
      borderBottomWidth: 1,
      borderBottomColor: colors.cardBorder,
    },
    inner: {
      width: "100%",
      maxWidth: WEB_CONTENT_MAX_WIDTH,
      alignSelf: "center",
      height: 64,
      paddingHorizontal: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: 24,
    },
    logo: { flexDirection: "row", alignItems: "center", gap: 10 },
    logoMark: {
      width: 32,
      height: 32,
      borderRadius: 9,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    logoText: { fontFamily: "Inter_700Bold", fontSize: 18, color: colors.text, letterSpacing: -0.3 },
    nav: { flexDirection: "row", alignItems: "center", gap: 4, flex: 1 },
    navLink: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
    },
    navLinkHover: { backgroundColor: colors.cardLight },
    navLinkText: { fontFamily: "Inter_500Medium", fontSize: 14, color: colors.textSecondary },
    navLinkTextActive: { color: colors.primary, fontFamily: "Inter_600SemiBold" },
    right: { flexDirection: "row", alignItems: "center", gap: 10, marginLeft: "auto" },
    iconBtn: {
      width: 38,
      height: 38,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.card,
    },
    profileBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      height: 38,
      paddingHorizontal: 16,
      borderRadius: 10,
      backgroundColor: colors.primary,
    },
    profileBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: "#fff" },
    dropdownWrap: {
      position: "absolute",
      top: 64,
      left: 0,
      right: 0,
      alignItems: "center",
      paddingHorizontal: 20,
    },
    dropdown: {
      width: "100%",
      maxWidth: 760,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: 14,
      padding: 16,
      marginTop: 6,
      shadowColor: "#000",
      shadowOpacity: 0.25,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 12 },
    },
    dropdownHeading: {
      fontFamily: "Inter_600SemiBold",
      fontSize: 12,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: colors.textMuted,
      marginBottom: 10,
      paddingHorizontal: 4,
    },
    dropdownGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    dropdownItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 10,
      borderRadius: 10,
      flexBasis: 220,
      flexGrow: 1,
    },
    dropdownItemHover: { backgroundColor: colors.cardLight },
    dropdownIcon: { width: 34, height: 34, borderRadius: 9, alignItems: "center", justifyContent: "center" },
    dropdownTitle: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: colors.text },
    dropdownSub: { fontFamily: "Inter_400Regular", fontSize: 12, color: colors.textMuted },
    semGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    semChip: {
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      flexBasis: 110,
      flexGrow: 1,
      alignItems: "center",
    },
    semChipText: { fontFamily: "Inter_500Medium", fontSize: 13, color: colors.text },
    mobilePanel: {
      position: "absolute",
      top: 64,
      left: 0,
      right: 0,
      maxHeight: 560,
      overflow: "scroll" as any,
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.cardBorder,
      padding: 16,
      gap: 2,
    },
  });
}
