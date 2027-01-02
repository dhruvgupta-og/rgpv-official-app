// template
import { Link, Stack } from "expo-router";
import { Platform, StyleSheet, Text, View } from "react-native";
import { SiteLink } from "@/components/web/ui";
import { useTheme } from "@/lib/theme";

export default function NotFoundScreen() {
  const { colors } = useTheme();
  if (Platform.OS === "web") {
    return (
      <>
        <Stack.Screen options={{ title: "Page not found" }} />
        <main className="rr-page">
          <h1>Page not found</h1>
          <p className="rr-sub">The link may be old or typed wrong.</p>
          <p style={{ marginTop: 24, textDecoration: "underline", textUnderlineOffset: 4 }}>
            <SiteLink href="/">Go to the home page</SiteLink>
          </p>
        </main>
      </>
    );
  }
  return (
    <>
      <Stack.Screen options={{ title: "Oops!" }} />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={[styles.title, { color: colors.text }]}>This screen doesn&apos;t exist.</Text>

        <Link href="/" style={styles.link}>
          <Text style={[styles.linkText, { color: colors.primary }]}>Go to home screen!</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
  },
  link: {
    marginTop: 15,
    paddingVertical: 15,
  },
  linkText: {
    fontSize: 14,
  },
});
