
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, usePathname, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { ActivityIndicator, Platform, Pressable, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { queryClient, apiRequest } from "@/lib/query-client";
import { BookmarksProvider } from "@/lib/bookmarks";
import { useFonts } from "expo-font";
import { appFonts } from "@/lib/app-fonts";
import { StatusBar } from "expo-status-bar";
import { ThemeProvider, useTheme } from "@/lib/theme";
import { auth, firebase } from "@/lib/firebase-client";
import { fetchMyProfile } from "@/lib/remote-profile";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { LinearGradient } from "expo-linear-gradient";
import * as ScreenCapture from "expo-screen-capture";
import * as AuthSession from "expo-auth-session";
import Constants from "expo-constants";
import { getStoredProfile, isStoredProfileComplete } from "@/lib/profile-storage";
import { UpdatesProvider } from "@/lib/updates";
import * as Updates from "expo-updates";
import { UpdatePrompt } from "@/components/UpdatePrompt";
import { analytics } from "@/lib/analytics";
import { useSegments } from "expo-router";
import { WebHeader, WEB_CONTENT_MAX_WIDTH } from "@/components/web/WebHeader";


WebBrowser.maybeCompleteAuthSession();

SplashScreen.preventAutoHideAsync();

if (Platform.OS !== "web") Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: false,
  }),
});

function RootLayoutNav() {
  const { colors } = useTheme();
  // On the website, short pages would otherwise show the navigator's grey behind them.
  const contentStyle = Platform.OS === "web" ? { backgroundColor: colors.background } : undefined;
  return (
    <Stack screenOptions={{ headerBackTitle: "Back", headerShown: false, contentStyle }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="branch/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="subject/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="admin" options={{ headerShown: false }} />
    </Stack>
  );
}

// Google.useAuthRequest throws on web when no web client id is configured, which would
// blank the whole website. Platform.OS never changes at runtime, so picking the hook once is safe.
const useGoogleAuthRequest: typeof Google.useAuthRequest =
  Platform.OS === "web" && !process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
    ? (() => [null, null, async () => ({ type: "dismiss" })]) as unknown as typeof Google.useAuthRequest
    : Google.useAuthRequest;

// Pages built for the website lay out their own full-width bands. Screens shared with the app
// (events, alerts, profile...) are kept at a readable width by the frame.
function isFullWidthPage(pathname: string) {
  return pathname === "/" || pathname === "/search" || /^\/(rgpv|subject|branch)\//.test(pathname);
}

// The website gets a top bar (logo, Browse menus, profile).
function WebFrame({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const pathname = usePathname();
  if (Platform.OS !== "web") return <>{children}</>;
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <WebHeader />
      <View style={{ flex: 1, width: "100%", maxWidth: isFullWidthPage(pathname) ? undefined : WEB_CONTENT_MAX_WIDTH, alignSelf: "center" }}>{children}</View>
    </View>
  );
}

function ThemedStatusBar() {
  const { mode } = useTheme();
  return <StatusBar style={mode === "dark" ? "light" : "dark"} />;
}

function AuthGate() {
  const { colors } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const hasRedirectedRef = React.useRef(false);
  const [user, setUser] = React.useState<firebase.User | null>(null);
  const [authReady, setAuthReady] = React.useState(false);
  const [profileReady, setProfileReady] = React.useState(false);
  const [profileComplete, setProfileComplete] = React.useState(true);
  const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || undefined;
  const googleAndroidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || undefined;
  const isExpoGo = Constants.appOwnership === "expo" || Constants.executionEnvironment === "storeClient";
  const useProxy = isExpoGo;
  const androidRedirectScheme = googleAndroidClientId
    ? `com.googleusercontent.apps.${googleAndroidClientId.split(".apps.googleusercontent.com")[0]}`
    : "com.googleusercontent.apps";
  const redirectUri = AuthSession.makeRedirectUri(
    isExpoGo
      ? { useProxy: true, projectNameForProxy: "@dhruvhereyo0s-organization/rgpv-pyq" }
      : { scheme: androidRedirectScheme },
  );
  const promptOptions = isExpoGo ? { useProxy: true, projectNameForProxy: "@dhruvhereyo0s-organization/rgpv-pyq" } : undefined;

  const [request, response, promptAsync] = useGoogleAuthRequest({
    webClientId: googleWebClientId,
    expoClientId: googleWebClientId,
    androidClientId: googleAndroidClientId,
    redirectUri,
    useProxy,
  });

  React.useEffect(() => {
    return auth.onAuthStateChanged((u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        hasRedirectedRef.current = false;
      }
    });
  }, []);

  React.useEffect(() => {
    if (!user) {
      setProfileReady(true);
      setProfileComplete(true);
      return;
    }
    setProfileReady(false);
    let active = true;
    let unsubscribe = () => {};

    const syncProfileState = async (remoteData?: any) => {
      const localProfile = await getStoredProfile();
      const localComplete = isStoredProfileComplete(localProfile);
      const remoteComplete = !!remoteData?.name && !!remoteData?.branchId && !!remoteData?.year && !!remoteData?.collegeName && !!remoteData?.email;
      const isComplete = remoteComplete || localComplete;

      if (!active) return;

      setProfileComplete(isComplete);
      setProfileReady(true);
    };

    (async () => {
      await syncProfileState();

      try {
        const data = await fetchMyProfile(user);
        await syncProfileState(data || {});
      } catch {
        await syncProfileState();
      }
    })();

    return () => {
      active = false;
      unsubscribe();
    };
  }, [user, router]);

  React.useEffect(() => {
    if (response?.type === "success") {
      const idToken = response.authentication?.idToken;
      const accessToken = response.authentication?.accessToken;
      if (!idToken && !accessToken) return;
      const credential = firebase.auth.GoogleAuthProvider.credential(idToken, accessToken);
      auth.signInWithCredential(credential).catch(() => {});
    }
  }, [response]);

  if (user) {
    return (
      <View style={{ flex: 1 }}>
        <RootLayoutNav />
      </View>
    );
  }

  return <RootLayoutNav />;
}

async function registerForPushNotifications() {
  // Expo push tokens are for the native app only.
  if (Platform.OS === "web" || !Device.isDevice) return;

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== "granted") return;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "default",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const token = await Notifications.getExpoPushTokenAsync();
  await apiRequest("POST", "/api/push/register", {
    token: token.data,
    platform: Platform.OS,
    deviceId: Device.modelId || Device.deviceName || "unknown",
  });
}

function AnalyticsListener() {
  const pathname = usePathname();
  const segments = useSegments();

  useEffect(() => {
    // Determine a clean screen name
    const screenName = segments.length > 0 ? segments.join("/") : "home";
    analytics.trackPageView(screenName, pathname).catch(() => {});
  }, [pathname, segments]);

  return null;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts(appFonts);

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  useEffect(() => {
    if (fontsLoaded) {
      registerForPushNotifications().catch(() => {});
    }
  }, [fontsLoaded]);

  useEffect(() => {
    if (fontsLoaded && Platform.OS !== "web") {
      ScreenCapture.preventScreenCaptureAsync().catch(() => {});
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <UpdatesProvider>
          <GestureHandlerRootView>
            <KeyboardProvider>
              <BookmarksProvider>
                <ThemeProvider>
                  <ThemedStatusBar />
                  <AnalyticsListener />
                  <WebFrame>
                    <AuthGate />
                  </WebFrame>
                  <UpdatePrompt />
                </ThemeProvider>
              </BookmarksProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </UpdatesProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
