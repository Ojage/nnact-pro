// NNACT Customer mobile app — Coursera-inspired service hub for customers.
import { useCallback, useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import {
  AppSearchModal,
  customerSearchToItems,
  defaultCustomerSuggestions,
  mergeSearchResults,
  searchLocalServices,
  AnimatedScreen,
  TabTransition,
} from "@nnact/mobile-ui";
import { buildGoogleMapsDirectionsUrl, type MobileSearchResultItem } from "@nnact/shared";
import { useTheme } from "./src/theme";
import { EmptyState, LoadingOverlay, LoadingScreen, OfflineBanner, StatusToast } from "./src/components/ui";
import { useNetworkStatus } from "./src/hooks/useNetworkStatus";
import {
  clearCustomerSession,
  loadCustomerSession,
  saveCustomerSession,
  type StoredCustomerSession,
} from "./src/auth-storage";
import { customerLogout, customerSearch } from "./src/auth-api";
import { BottomTabBar, type TabId } from "./src/components/BottomTabBar";
import { HomeScreen } from "./src/screens/HomeScreen";
import { WelcomeScreen } from "./src/screens/WelcomeScreen";
import { ServicesScreen } from "./src/screens/ServicesScreen";
import { AccountScreen } from "./src/screens/AccountScreen";
import { BookScreen } from "./src/screens/BookScreen";
import { ActivityScreen } from "./src/screens/ActivityScreen";
import { LoginScreen } from "./src/screens/LoginScreen";
import { SignupScreen } from "./src/screens/SignupScreen";

type Overlay = "login" | "signup" | "book" | null;

function GlobalStatus({
  network,
  onRetry,
  onRetryManual,
}: {
  network: ReturnType<typeof useNetworkStatus>;
  onRetry: () => void;
  onRetryManual: () => void;
}) {
  const queued = network.pending.total;
  return (
    <>
      {!network.online || network.degraded ? (
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 200, pointerEvents: "box-none" }}>
          <OfflineBanner
            state={network.state}
            queued={queued}
            syncing={network.syncing}
            onRetry={onRetry}
          />
        </View>
      ) : null}
      {network.pending.manual > 0 ? (
        <StatusToast
          visible
          tone="warning"
          title="Changes need review"
          message={`${network.pending.manual} change${network.pending.manual === 1 ? "" : "s"} could not be synced automatically.`}
          actionLabel="Retry"
          onAction={onRetryManual}
          durationMs={0}
        />
      ) : queued > 0 ? (
        <StatusToast
          visible={network.online && !network.degraded}
          tone="info"
          title="Changes queued"
          message={`${queued} change${queued === 1 ? "" : "s"} will sync when connected.`}
          durationMs={0}
        />
      ) : null}
    </>
  );
}

export default function App() {
  const { colors, scheme, fonts } = useTheme();
  const network = useNetworkStatus();
  const [tab, setTab] = useState<TabId>("home");
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [overlayVisible, setOverlayVisible] = useState(false);
  const [bookPrefill, setBookPrefill] = useState<{ service?: string; category?: string }>({});
  const [accountSession, setAccountSession] = useState<StoredCustomerSession | null>(null);
  const [activityBadge, setActivityBadge] = useState(0);
  const [activitySummary, setActivitySummary] = useState<{ estimates?: number; balance?: string }>({});
  const [booting, setBooting] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const searchFonts = {
    regular: fonts.regular,
    medium: fonts.medium,
    semibold: fonts.semibold,
    bold: fonts.bold,
  };

  const persistAccount = useCallback(async (session: StoredCustomerSession) => {
    await saveCustomerSession(session);
    setAccountSession(session);
  }, []);

  useEffect(() => {
    void loadCustomerSession().then((savedAccount) => {
      setAccountSession(savedAccount);
      setBooting(false);
    });
  }, []);

  function signOut() {
    if (signingOut || !accountSession) return;
    setSigningOut(true);
    const refreshToken = accountSession.refreshToken;

    setAccountSession(null);
    setActivitySummary({});
    setActivityBadge(0);
    setTab("home");

    void (async () => {
      try {
        await clearCustomerSession();
      } finally {
        setSigningOut(false);
      }
      void customerLogout(refreshToken);
    })();
  }

  async function onSignedIn(session: StoredCustomerSession) {
    await persistAccount(session);
    setTab("home");
    setOverlayVisible(false);
  }

  function openBook(service?: string, category?: string) {
    setBookPrefill({ service, category });
    setOverlay("book");
    setOverlayVisible(true);
  }

  function showOverlay(next: Overlay) {
    setOverlay(next);
    setOverlayVisible(true);
  }

  function hideOverlay() {
    setOverlayVisible(false);
  }

  const TAB_ORDER: TabId[] = ["home", "services", "activity", "account"];

  function switchTab(direction: -1 | 1) {
    setTab((current) => {
      const index = TAB_ORDER.indexOf(current);
      const next = index + direction;
      if (next < 0 || next >= TAB_ORDER.length) return current;
      return TAB_ORDER[next];
    });
  }

  const runCustomerSearch = useCallback(
    async (query: string) => {
      const local = searchLocalServices(query);
      if (!accountSession?.activeOrgId) return local;

      try {
        const remote = await customerSearch(accountSession, accountSession.activeOrgId, query);
        return mergeSearchResults(local, customerSearchToItems(remote));
      } catch {
        return local;
      }
    },
    [accountSession],
  );

  function handleSearchSelect(item: MobileSearchResultItem) {
    switch (item.category) {
      case "service":
        openBook(item.payload?.service, item.payload?.category);
        break;
      case "job":
      case "estimate":
      case "invoice":
        setTab("activity");
        break;
      case "help": {
        const action = item.payload?.action;
        if (action === "book") openBook();
        else if (action === "call" && item.payload?.phone) {
          void Linking.openURL(`tel:${item.payload.phone.replace(/\s/g, "")}`);
        } else if (action === "directions") {
          void Linking.openURL(buildGoogleMapsDirectionsUrl());
        }
        break;
      }
      default:
        break;
    }
  }

  const signedIn = Boolean(accountSession);
  const searchPlaceholder = signedIn ? "Search services & activity" : "Search services";

  const searchProps = {
    onOpenSearch: () => setSearchOpen(true),
    searchPlaceholder,
    searchFonts,
  };

  const globalStatus = (
    <GlobalStatus
      network={network}
      onRetry={() => void network.retry()}
      onRetryManual={() => void network.retryManual()}
    />
  );

  if (booting) {
    return (
      <>
        <LoadingScreen colors={colors} message="Loading NNACT…" />
        {globalStatus}
      </>
    );
  }

  if (overlay === "login") {
    return (
      <>
        <AnimatedScreen
          visible={overlayVisible}
          onDismiss={hideOverlay}
          onExited={() => setOverlay(null)}
        >
          <LoginScreen
            colors={colors}
            onBack={hideOverlay}
            onSignedIn={(session) => void onSignedIn(session)}
            onCreateAccount={() => showOverlay("signup")}
          />
        </AnimatedScreen>
        {globalStatus}
        <ExpoStatusBar style={scheme === "light" ? "dark" : "light"} />
      </>
    );
  }

  if (overlay === "signup") {
    return (
      <>
        <AnimatedScreen
          visible={overlayVisible}
          onDismiss={hideOverlay}
          onExited={() => setOverlay(null)}
        >
          <SignupScreen colors={colors} onBack={() => showOverlay("login")} onSignedIn={(session) => void onSignedIn(session)} />
        </AnimatedScreen>
        {globalStatus}
        <ExpoStatusBar style={scheme === "light" ? "dark" : "light"} />
      </>
    );
  }

  if (overlay === "book") {
    return (
      <>
        <AnimatedScreen
          visible={overlayVisible}
          onDismiss={hideOverlay}
          onExited={() => {
            setOverlay(null);
            setBookPrefill({});
          }}
        >
          <BookScreen
            colors={colors}
            onBack={hideOverlay}
            initialService={bookPrefill.service}
            initialCategory={bookPrefill.category}
          />
        </AnimatedScreen>
        {globalStatus}
        <ExpoStatusBar style={scheme === "light" ? "dark" : "light"} />
      </>
    );
  }

  if (!signedIn) {
    return (
      <>
        <WelcomeScreen
          colors={colors}
          onSignIn={() => showOverlay("login")}
          onSignUp={() => showOverlay("signup")}
          onBook={() => openBook()}
          {...searchProps}
        />
        <AppSearchModal
          visible={searchOpen}
          colors={colors}
          fonts={searchFonts}
          placeholder={searchPlaceholder}
          suggestions={defaultCustomerSuggestions()}
          onClose={() => setSearchOpen(false)}
          onSearch={runCustomerSearch}
          onSelect={handleSearchSelect}
        />
        {signingOut ? <LoadingOverlay colors={colors} message="Signing out…" /> : null}
        {globalStatus}
        <ExpoStatusBar style={scheme === "light" ? "dark" : "light"} />
      </>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <TabTransition
        activeKey={tab}
        onNextTab={() => switchTab(1)}
        onPreviousTab={() => switchTab(-1)}
      >
        {tab === "home" ? (
          <HomeScreen
            colors={colors}
            accountName={accountSession?.user.name}
            pendingEstimates={activitySummary.estimates}
            outstandingBalance={activitySummary.balance}
            onOpenActivity={() => setTab("activity")}
            onBook={() => openBook()}
            onBrowseServices={() => setTab("services")}
            {...searchProps}
          />
        ) : null}

        {tab === "services" ? (
          <ServicesScreen colors={colors} onBook={(service, category) => openBook(service, category)} {...searchProps} />
        ) : null}

        {tab === "activity" ? (
          accountSession?.activeOrgId ? (
            <ActivityScreen
              colors={colors}
              account={{
                orgId: accountSession.activeOrgId,
                session: accountSession,
                onSession: (next) => void persistAccount(next),
              }}
              onSessionLoaded={(summary) => {
                setActivitySummary({ estimates: summary.estimates, balance: summary.balance ?? undefined });
                setActivityBadge(summary.estimates);
              }}
              {...searchProps}
            />
          ) : (
            <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: "center" }}>
              <EmptyState
                colors={colors}
                icon="business-outline"
                title="No workspace yet"
                description="Your account is not linked to a service provider. Contact NNACT support if you expected to see estimates or invoices here."
              />
            </View>
          )
        ) : null}

        {tab === "account" ? (
          <AccountScreen
            colors={colors}
            accountName={accountSession?.user.name}
            accountEmail={accountSession?.user.email}
            onSignIn={() => showOverlay("login")}
            onSignUp={() => showOverlay("signup")}
            onSignOut={signOut}
            signingOut={signingOut}
            {...searchProps}
          />
        ) : null}
      </TabTransition>

      <AppSearchModal
        visible={searchOpen}
        colors={colors}
        fonts={searchFonts}
        placeholder={searchPlaceholder}
        suggestions={defaultCustomerSuggestions()}
        onClose={() => setSearchOpen(false)}
        onSearch={runCustomerSearch}
        onSelect={handleSearchSelect}
      />

      {signingOut ? <LoadingOverlay colors={colors} message="Signing out…" /> : null}
      {globalStatus}

      <BottomTabBar colors={colors} active={tab} onChange={setTab} activityBadge={activityBadge} />
      <ExpoStatusBar style={scheme === "light" ? "dark" : "light"} />
    </View>
  );
}
