import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Linking, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import type { PortalEstimateDTO, PortalSessionDTO } from "@nnact/shared";
import { RESILIENCE_MESSAGES, formatMoney } from "@nnact/shared";
import {
  customerApproveEstimate,
  customerCheckout,
  customerDeclineEstimate,
  customerRefresh,
  customerWorkspace,
} from "../auth-api";
import type { StoredCustomerSession } from "../auth-storage";
import { readCache, writeCache } from "../net/outbox";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import {
  Card,
  EmptyState,
  ErrorBanner,
  HeroBanner,
  LoadingState,
  OfflineBanner,
  PrimaryButton,
  ProgressBar,
  SegmentedTabs,
  StatCard,
  StatusToast,
  TextField,
} from "../components/ui";
import { fonts, spacing, type Palette } from "../theme";
import type { AppSearchFonts } from "@nnact/mobile-ui";

type ActivityTab = "overview" | "estimates" | "billing" | "history";
type ToastNotice = { tone: "success" | "error" | "warning"; title: string; message?: string };

async function withFreshSession<T>(
  session: StoredCustomerSession,
  persistSession: (session: StoredCustomerSession) => void,
  run: (session: StoredCustomerSession) => Promise<T>,
): Promise<T> {
  try {
    return await run(session);
  } catch (err) {
    if (err instanceof Error && err.message === "session_expired") {
      const next = await customerRefresh(session.refreshToken);
      persistSession(next);
      return await run(next);
    }
    throw err;
  }
}

function EstimateCard({
  colors,
  estimate,
  customerName,
  onChanged,
  onApprove,
  onDecline,
  onNotice,
}: {
  colors: Palette;
  estimate: PortalEstimateDTO;
  customerName: string;
  onChanged: () => void;
  onApprove: (body: { optionId: string; signatureName?: string }) => Promise<void>;
  onDecline: () => Promise<void>;
  onNotice: (notice: ToastNotice) => void;
}) {
  const [optionId, setOptionId] = useState(estimate.options[0]?.id ?? "");
  const [signatureName, setSignatureName] = useState(customerName);
  const [working, setWorking] = useState<"approve" | "decline" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const styles = createStyles(colors);

  async function approve() {
    setWorking("approve");
    try {
      await onApprove({ optionId, signatureName });
      setMessage("Estimate approved.");
      onNotice({ tone: "success", title: "Estimate approved" });
      onChanged();
    } catch (err) {
      const detail = err instanceof Error ? err.message.replace(/^\d+:\s*/, "") : "Approval failed";
      setMessage(detail);
      onNotice({ tone: "error", title: "Approval failed", message: detail });
    } finally {
      setWorking(null);
    }
  }

  async function decline() {
    setWorking("decline");
    try {
      await onDecline();
      setMessage("Estimate declined.");
      onNotice({ tone: "success", title: "Estimate declined" });
      onChanged();
    } catch (err) {
      const detail = err instanceof Error ? err.message.replace(/^\d+:\s*/, "") : "Decline failed";
      setMessage(detail);
      onNotice({ tone: "error", title: "Decline failed", message: detail });
    } finally {
      setWorking(null);
    }
  }

  return (
    <Card colors={colors} elevated>
      <View style={styles.estimateHeader}>
        <Text style={styles.cardTitle}>Estimate {estimate.number}</Text>
        <View style={styles.pendingBadge}>
          <Text style={styles.pendingBadgeText}>Pending</Text>
        </View>
      </View>
      <Text style={styles.cardSubtitle}>Select an option to approve</Text>
      {estimate.options.map((option) => (
        <PrimaryButton
          key={option.id}
          colors={colors}
          label={`${option.label} · ${formatMoney(option.total)}`}
          variant={optionId === option.id ? "primary" : "secondary"}
          size="sm"
          onPress={() => setOptionId(option.id)}
        />
      ))}
      <TextField
        colors={colors}
        label="Signature name"
        value={signatureName}
        onChangeText={setSignatureName}
        placeholder="Your full name"
      />
      <View style={styles.row}>
        <View style={styles.rowBtn}>
          <PrimaryButton
            colors={colors}
            label={working === "approve" ? "Approving…" : "Approve"}
            onPress={() => void approve()}
            disabled={working !== null}
            size="sm"
          />
        </View>
        <View style={styles.rowBtn}>
          <PrimaryButton
            colors={colors}
            label={working === "decline" ? "Declining…" : "Decline"}
            onPress={() => void decline()}
            disabled={working !== null}
            variant="danger"
            size="sm"
          />
        </View>
      </View>
      {message ? <Text style={styles.meta}>{message}</Text> : null}
    </Card>
  );
}

export function ActivityScreen({
  colors,
  account,
  onSessionLoaded,
  onOpenSearch,
  searchPlaceholder,
  searchFonts,
}: {
  colors: Palette;
  account: { orgId: string; session: StoredCustomerSession; onSession: (session: StoredCustomerSession) => void };
  onSessionLoaded?: (summary: { estimates: number; balance: string | null }) => void;
  onOpenSearch?: () => void;
  searchPlaceholder?: string;
  searchFonts?: AppSearchFonts;
}) {
  const network = useNetworkStatus();
  const accountRef = useRef(account);
  accountRef.current = account;
  const onSessionLoadedRef = useRef(onSessionLoaded);
  onSessionLoadedRef.current = onSessionLoaded;
  const cacheKey = `workspace:${account.orgId}`;
  const [session, setSession] = useState<PortalSessionDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cached, setCached] = useState(false);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [tab, setTab] = useState<ActivityTab>("overview");
  const styles = createStyles(colors);

  const load = useCallback(async () => {
    const current = accountRef.current;
    setError(null);
    const fallback = await readCache<PortalSessionDTO>(cacheKey);
    if (fallback) {
      setSession(fallback);
      setCached(true);
      setLoading(false);
    }
    try {
      const data = await withFreshSession(current.session, current.onSession, (s) =>
        customerWorkspace(s, current.orgId),
      );
      setSession(data);
      setCached(false);
      await writeCache(cacheKey, data);
      onSessionLoadedRef.current?.({
        estimates: data.estimates.length,
        balance: data.balance.invoices.length
          ? formatMoney(data.balance.invoices.reduce((sum, inv) => sum + inv.remaining, 0))
          : null,
      });
      if (fallback) setToast({ tone: "success", title: "Back online", message: RESILIENCE_MESSAGES.syncComplete });
    } catch (err) {
      const raw = err instanceof Error ? err.message.replace(/^\d+:\s*/, "") : "Unable to load your activity";
      const detail = network.online ? raw : RESILIENCE_MESSAGES.offlineCached;
      setError(fallback ? RESILIENCE_MESSAGES.offlineCached : detail);
      setToast({ tone: "error", title: "Couldn't refresh activity", message: detail });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [cacheKey, network.online]);

  useEffect(() => {
    void load();
  }, [load]);

  const tabs = useMemo(() => {
    if (!session) return [];
    const items: { id: ActivityTab; label: string }[] = [{ id: "overview", label: "Overview" }];
    if (session.views.includes("estimates")) items.push({ id: "estimates", label: "Estimates" });
    if (session.views.includes("balance") || session.views.includes("checkout") || session.views.includes("receipts")) {
      items.push({ id: "billing", label: "Billing" });
    }
    if (session.views.includes("service_plans") || session.views.includes("service_history")) {
      items.push({ id: "history", label: "History" });
    }
    return items;
  }, [session]);

  const activeTab = tabs.some((t) => t.id === tab) ? tab : "overview";

  async function pay(invoiceId: string) {
    try {
      const { url } = await withFreshSession(account.session, account.onSession, (s) =>
        customerCheckout(s, account.orgId, invoiceId),
      );
      setToast({ tone: "success", title: "Checkout ready", message: "Opening payment link…" });
      await Linking.openURL(url);
    } catch (err) {
      const detail = err instanceof Error ? err.message.replace(/^\d+:\s*/, "") : "Checkout failed";
      setError(detail);
      setToast({ tone: "error", title: "Checkout failed", message: detail });
    }
  }

  const noticeToast = (
    <StatusToast
      visible={Boolean(toast)}
      tone={toast?.tone ?? "success"}
      title={toast?.title ?? ""}
      message={toast?.message}
      onDismiss={() => setToast(null)}
    />
  );

  if (loading) {
    return (
      <View style={styles.root}>
        <LoadingState label="Loading your activity…" />
        {noticeToast}
      </View>
    );
  }

  if (!session) {
    return (
      <View style={styles.root}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.emptyContent}>
          <EmptyState
            colors={colors}
            icon="cloud-offline-outline"
            title="Activity unavailable"
            description={error ?? "We could not load your estimates and invoices. Pull to refresh or try again later."}
          />
          <View style={styles.section}>
            <PrimaryButton colors={colors} label="Try again" onPress={() => void load()} variant="secondary" />
          </View>
        </ScrollView>
        {noticeToast}
      </View>
    );
  }

  const totalDue = session.balance.invoices.reduce((sum, inv) => sum + inv.remaining, 0);
  const firstName = session.customer.name.split(" ")[0];

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      >
      <HeroBanner
        colors={colors}
        eyebrow={session.org.name}
        title={`Hello, ${firstName}`}
        subtitle="Estimates, invoices, and service history for your account."
        searchPlaceholder={searchPlaceholder}
        onSearchPress={onOpenSearch}
        searchFonts={searchFonts}
      />

      {cached || !network.online ? (
        <OfflineBanner
          state={network.online ? "degraded" : "offline"}
          message={error ?? RESILIENCE_MESSAGES.offlineCached}
          queued={network.pending.total}
          onRetry={() => void load()}
        />
      ) : null}
      {error && !cached && network.online ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <SegmentedTabs colors={colors} tabs={tabs} active={activeTab} onChange={(id) => setTab(id as ActivityTab)} />

      <View style={styles.section}>
        {activeTab === "overview" ? (
          <>
            <View style={styles.statsRow}>
              <StatCard
                colors={colors}
                label="Estimates"
                value={String(session.estimates.length)}
                hint="Pending review"
                accent={session.estimates.length ? "warning" : undefined}
              />
              <StatCard
                colors={colors}
                label="Balance"
                value={formatMoney(totalDue)}
                hint={totalDue > 0 ? "Outstanding" : "All paid"}
                accent={totalDue > 0 ? "primary" : "success"}
              />
            </View>
            {session.servicePlans.length > 0 ? (
              <Card colors={colors} elevated>
                <Text style={styles.cardTitle}>Maintenance plan</Text>
                {session.servicePlans.map((plan) => (
                  <View key={plan.id}>
                    <Text style={styles.meta}>{plan.planName}</Text>
                    <ProgressBar
                      colors={colors}
                      progress={plan.visitsIncluded ? (plan.visitsCompleted / plan.visitsIncluded) * 100 : 0}
                      label={`${plan.visitsCompleted} of ${plan.visitsIncluded} visits used`}
                    />
                  </View>
                ))}
              </Card>
            ) : null}
            {session.estimates.length > 0 ? (
              <PrimaryButton colors={colors} label="Review estimates" onPress={() => setTab("estimates")} variant="accent" />
            ) : null}
            {totalDue > 0 && session.checkout.available ? (
              <PrimaryButton colors={colors} label="Pay outstanding balance" onPress={() => setTab("billing")} />
            ) : null}
          </>
        ) : null}

        {activeTab === "estimates" && session.views.includes("estimates") ? (
          session.estimates.length === 0 ? (
            <EmptyState colors={colors} icon="checkmark-done-outline" title="All caught up" description="No estimates waiting for your approval." />
          ) : (
            session.estimates.map((estimate) => (
              <EstimateCard
                key={estimate.id}
                colors={colors}
                estimate={estimate}
                customerName={session.customer.name}
                onChanged={() => void load()}
                onNotice={setToast}
                onApprove={async (body) => {
                    await withFreshSession(account.session, account.onSession, (s) =>
                      customerApproveEstimate(s, account.orgId, estimate.id, body),
                    );
                  }}
                  onDecline={async () => {
                    await withFreshSession(account.session, account.onSession, (s) =>
                      customerDeclineEstimate(s, account.orgId, estimate.id),
                    );
                  }}
              />
            ))
          )
        ) : null}

        {activeTab === "billing" ? (
          <>
            {session.views.includes("balance") ? (
              session.balance.invoices.length === 0 ? (
                <EmptyState colors={colors} icon="wallet-outline" title="No balance due" description="You're all paid up. Thank you!" />
              ) : (
                session.balance.invoices.map((invoice) => (
                  <Card key={invoice.id} colors={colors} elevated>
                    <Text style={styles.cardTitle}>Invoice {invoice.number}</Text>
                    <Text style={styles.amount}>{formatMoney(invoice.remaining)} remaining</Text>
                  </Card>
                ))
              )
            ) : null}
            {session.views.includes("checkout") && session.checkout.available ? (
              session.balance.invoices.map((invoice) => (
                <Card key={`pay-${invoice.id}`} colors={colors} elevated>
                  <Text style={styles.cardTitle}>Pay invoice {invoice.number}</Text>
                  <Text style={styles.amount}>{formatMoney(invoice.remaining)}</Text>
                  <PrimaryButton colors={colors} label="Pay now" onPress={() => void pay(invoice.id)} variant="accent" />
                </Card>
              ))
            ) : session.views.includes("checkout") ? (
              <Text style={styles.meta}>{session.balance.paymentInstructions}</Text>
            ) : null}
            {session.views.includes("receipts") ? (
              <>
                <Text style={styles.sectionLabel}>Receipts</Text>
                {session.receipts.length === 0 ? (
                  <Text style={styles.meta}>No receipts yet.</Text>
                ) : (
                  session.receipts.map((receipt) => (
                    <Card key={receipt.id} colors={colors}>
                      <Text style={styles.cardTitle}>Invoice {receipt.number}</Text>
                      <Text style={[styles.amount, { color: colors.success }]}>{formatMoney(receipt.total)} paid</Text>
                    </Card>
                  ))
                )}
              </>
            ) : null}
          </>
        ) : null}

        {activeTab === "history" ? (
          <>
            {session.views.includes("service_plans") ? (
              <>
                <Text style={styles.sectionLabel}>Maintenance plans</Text>
                {session.servicePlans.length === 0 ? (
                  <EmptyState colors={colors} icon="shield-checkmark-outline" title="No active plan" description="Ask NNACT about preventive maintenance contracts." />
                ) : (
                  session.servicePlans.map((plan) => (
                    <Card key={plan.id} colors={colors} elevated>
                      <Text style={styles.cardTitle}>{plan.planName}</Text>
                      <ProgressBar
                        colors={colors}
                        progress={plan.visitsIncluded ? (plan.visitsCompleted / plan.visitsIncluded) * 100 : 0}
                        label={`${plan.visitsCompleted} of ${plan.visitsIncluded} visits used`}
                      />
                    </Card>
                  ))
                )}
              </>
            ) : null}
            {session.views.includes("service_history") ? (
              <>
                <Text style={styles.sectionLabel}>Service visits</Text>
                {session.serviceHistory.length === 0 ? (
                  <EmptyState colors={colors} icon="calendar-outline" title="No visits yet" description="Your completed service visits will appear here." />
                ) : (
                  session.serviceHistory.map((job) => (
                    <Card key={job.id} colors={colors}>
                      <Text style={styles.cardTitle}>{job.title}</Text>
                      <Text style={styles.meta}>
                        {job.status.replaceAll("_", " ")}
                        {job.scheduledAt ? ` · ${new Date(job.scheduledAt).toLocaleDateString()}` : ""}
                      </Text>
                    </Card>
                  ))
                )}
              </>
            ) : null}
          </>
        ) : null}
      </View>

      <View style={{ height: 24 }} />
      </ScrollView>
      {noticeToast}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    scroll: { flex: 1, backgroundColor: colors.background },
    content: { paddingBottom: spacing.lg },
    emptyContent: { flexGrow: 1, justifyContent: "center" },
    section: { paddingHorizontal: spacing.lg },
    statsRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
    errorBanner: { marginHorizontal: spacing.lg, marginBottom: spacing.sm, color: colors.danger, fontSize: 13, fontFamily: fonts.regular },
    estimateHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    pendingBadge: { backgroundColor: colors.accentMuted, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
    pendingBadgeText: { color: colors.warning, fontSize: 10, fontFamily: fonts.bold, textTransform: "uppercase" },
    cardTitle: { color: colors.foreground, fontSize: 16, fontFamily: fonts.bold },
    cardSubtitle: { color: colors.mutedForeground, fontSize: 13, fontFamily: fonts.regular, marginTop: 4, marginBottom: spacing.sm },
    amount: { color: colors.primary, fontSize: 20, fontFamily: fonts.extraBold, marginTop: 4, marginBottom: spacing.sm },
    meta: { color: colors.mutedForeground, fontSize: 13, fontFamily: fonts.regular, marginTop: 4 },
    sectionLabel: { color: colors.foreground, fontSize: 15, fontFamily: fonts.bold, marginBottom: spacing.sm, marginTop: spacing.sm },
    row: { flexDirection: "row", gap: spacing.sm },
    rowBtn: { flex: 1 },
  });
