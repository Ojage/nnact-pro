"use client";

import { useMemo } from "react";
import {
  BookCheck,
  Building2,
  ClipboardList,
  Inbox,
  LineChart,
  Mail,
  Megaphone,
  Radar,
  RefreshCw,
  Rocket,
  Search,
  ShieldBan,
  Swords,
  Target,
  TrendingUp,
} from "lucide-react";
import { GROWTH_OPEN_LIFECYCLES, GROWTH_PROSPECT_LIFECYCLE } from "@nnact/shared";
import { PrefetchLink as Link } from "@/components/prefetch-link";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useGrowthAnalyticsOverviewQuery,
  useGrowthCampaignsQuery,
  useGrowthIntelligenceOverviewQuery,
  useGrowthProspectsQuery,
  useGrowthSenderHealthQuery,
} from "@/lib/redux/api";
import { StatusText, humanize } from "@/components/console/status-chip";
import { requestLearn } from "@/lib/walkthroughs/events";
import {
  Banner,
  ColumnChart,
  ConsolePage,
  Facts,
  MeterList,
  Panel,
  ProductTiles,
  ResourceList,
  ServiceOverviewHero,
  SummaryCards,
  ToolbarButton,
  illustrationSrc,
  monthlySeries,
  type ProductTile,
} from "@/components/console";

const viewAll = "text-sm font-medium text-[var(--shell-accent-text)] hover:underline";

export default function GrowthOverviewPage() {
  const overviewQuery = useGrowthIntelligenceOverviewQuery();
  const prospectsQuery = useGrowthProspectsQuery({});
  const campaignsQuery = useGrowthCampaignsQuery();
  const analyticsQuery = useGrowthAnalyticsOverviewQuery({ days: 30 });
  const senderHealthQuery = useGrowthSenderHealthQuery();

  const { data, isLoading, isError } = overviewQuery;
  const prospects = useMemo(() => prospectsQuery.data ?? [], [prospectsQuery.data]);
  const campaigns = useMemo(() => campaignsQuery.data ?? [], [campaignsQuery.data]);
  const analytics = analyticsQuery.data;
  const senderHealth = senderHealthQuery.data;

  const { byLifecycle, open, won, perMonth } = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const prospect of prospects) counts[prospect.lifecycle] = (counts[prospect.lifecycle] ?? 0) + 1;
    return {
      byLifecycle: counts,
      open: prospects.filter((prospect) => GROWTH_OPEN_LIFECYCLES.includes(prospect.lifecycle)).length,
      won: counts.WON ?? 0,
      perMonth: monthlySeries(prospects, (prospect) => prospect.createdAt, () => 1, 6),
    };
  }, [prospects]);

  const recentProspects = useMemo(
    () => [...prospects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6),
    [prospects],
  );
  const recentCampaigns = useMemo(
    () => [...campaigns].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5),
    [campaigns],
  );
  const activeCampaigns = campaigns.filter((campaign) => campaign.status === "RUNNING" || campaign.status === "SCHEDULED").length;
  const senderAlerts = senderHealth?.senders.reduce((sum, sender) => sum + sender.alerts.length, 0) ?? 0;
  const coldApprovedSenders = senderHealth?.senders.filter((sender) => sender.coldApproved).length ?? 0;

  const isRefreshing =
    overviewQuery.isFetching ||
    prospectsQuery.isFetching ||
    campaignsQuery.isFetching ||
    analyticsQuery.isFetching ||
    senderHealthQuery.isFetching;
  const refresh = () =>
    void Promise.all([
      overviewQuery.refetch(),
      prospectsQuery.refetch(),
      campaignsQuery.refetch(),
      analyticsQuery.refetch(),
      senderHealthQuery.refetch(),
    ]);

  const tiles: ProductTile[] = [
    { href: "/growth/prospects", icon: Building2, name: "Prospects", description: "Companies you could serve, with contacts.", meta: `${prospects.length} prospects` },
    { href: "/growth/prospects/search", icon: Search, name: "Prospect Search", description: "Find businesses by sector and area." },
    { href: "/growth/knowledge", icon: BookCheck, name: "Project Knowledge", description: "Verified facts outreach is allowed to quote.", meta: data ? `${data.pendingKnowledgeFacts} to review` : undefined },
    { href: "/growth/competitors", icon: Swords, name: "Competitors", description: "Who else serves your market.", meta: data?.suggestedCompetitors ? `${data.suggestedCompetitors} suggested` : undefined },
    { href: "/growth/sectors", icon: Radar, name: "Sector Opportunities", description: "Industries worth targeting.", meta: data ? `${data.sectorsActive} active` : undefined },
    { href: "/growth/campaigns", icon: Megaphone, name: "Campaigns", description: "Plan, approve and schedule outreach.", meta: activeCampaigns ? `${activeCampaigns} active` : undefined },
    { href: "/growth/autopilot", icon: Rocket, name: "Autopilot", description: "What the agent may do on its own." },
    { href: "/growth/inbox", icon: Inbox, name: "Unified Inbox", description: "Replies from every channel in one place." },
    { href: "/growth/pipeline", icon: Target, name: "Pipeline", description: "Prospects by stage, from new to won." },
    { href: "/growth/analytics", icon: LineChart, name: "Growth Analytics", description: "Sends, replies and conversion." },
    { href: "/growth/senders", icon: Mail, name: "Sender Registry", description: "Sending identities and their health.", meta: senderHealth ? `${coldApprovedSenders} cold-ready` : undefined },
    { href: "/growth/suppressions", icon: ShieldBan, name: "Suppression List", description: "Addresses that must never be contacted." },
  ];

  if (isLoading) {
    return (
      <div className="grid gap-6" aria-busy="true" aria-label="Loading growth overview">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <Skeleton className="h-44 rounded-[8px]" />
          <Skeleton className="h-44 rounded-[8px]" />
        </div>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24 rounded-[8px]" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-[8px]" />
      </div>
    );
  }

  return (
    <ConsolePage className="gap-6">
      <div data-tour="growth-overview" className="grid min-w-0 gap-6">
        <ServiceOverviewHero
          title="Growth"
          icon={TrendingUp}
          description="Find the right companies, research them with sources, and reach out only when the facts, senders and approvals are in place."
          meta={
            <>
              {data ? (
                <>
                  <span>Autopilot {humanize(String(data.autopilotMode).toLowerCase())}</span>
                  <span>{data.autopilotPaused ? "Paused — no sends" : "Policy active"}</span>
                </>
              ) : null}
              {analytics ? (
                <span>
                  {analytics.sent} sent in the last {analytics.periodDays} days
                </span>
              ) : null}
              <ToolbarButton
                icon={RefreshCw}
                spinning={isRefreshing}
                disabled={isRefreshing}
                onClick={refresh}
                className="-ml-2.5 h-7"
              >
                Refresh
              </ToolbarButton>
            </>
          }
          quickActions={[
            { label: "Find prospects", href: "/growth/prospects/search", icon: Search },
            { label: "Add a prospect", href: "/growth/new", icon: Building2 },
            { label: "Review knowledge facts", href: "/growth/knowledge", icon: BookCheck },
            { label: "Plan a campaign", href: "/growth/campaigns", icon: Megaphone },
            { label: "Answer the inbox", href: "/growth/inbox", icon: Inbox },
            { label: "View pipeline", href: "/growth/pipeline", icon: Target },
          ]}
          illustration={{
            image: illustrationSrc("growth"),
            icon: Radar,
            title: "Grow with facts, not guesses.",
            copy: "Outreach may only quote approved Project Knowledge facts with verified sources.",
            links: [
              { label: "Start a walkthrough", onClick: () => requestLearn() },
              { label: "Growth questions in the FAQ", href: "/help/faq" },
            ],
          }}
        />

        {isError || !data ? (
          <Banner tone="danger" title="The growth overview could not be loaded." action={<ToolbarButton onClick={() => void overviewQuery.refetch()}>Try again</ToolbarButton>}>
            Check your connection and try again. The sections below still work.
          </Banner>
        ) : (
          <>
            {!data.coldTransportReady || data.autopilotPaused || data.threadsNeedingHuman > 0 || data.pendingKnowledgeFacts > 0 || data.contradictions > 0 ? (
              <ul className="grid gap-2" role="list" aria-label="Growth alerts">
                {!data.coldTransportReady ? (
                  <li>
                    <Banner tone="warning" title="Cold campaign sends are blocked." action={<Link href="/growth/senders" className={viewAll}>Sender registry</Link>}>
                      Cold transport is not configured, so cold campaigns cannot send until a sender is set up.
                    </Banner>
                  </li>
                ) : null}
                {data.autopilotPaused ? (
                  <li>
                    <Banner tone="info" title="Autopilot is paused. Nothing is sent automatically." action={<Link href="/growth/autopilot" className={viewAll}>Autopilot</Link>} />
                  </li>
                ) : null}
                {data.threadsNeedingHuman > 0 ? (
                  <li>
                    <Banner
                      tone="info"
                      title={`${data.threadsNeedingHuman} conversation${data.threadsNeedingHuman === 1 ? "" : "s"} need${data.threadsNeedingHuman === 1 ? "s" : ""} a human reply.`}
                      action={<Link href="/growth/inbox" className={viewAll}>Open inbox</Link>}
                    />
                  </li>
                ) : null}
                {data.pendingKnowledgeFacts > 0 ? (
                  <li>
                    <Banner
                      tone="warning"
                      title={`${data.pendingKnowledgeFacts} knowledge fact${data.pendingKnowledgeFacts === 1 ? "" : "s"} awaiting review.`}
                      action={<Link href="/growth/knowledge" className={viewAll}>Review facts</Link>}
                    />
                  </li>
                ) : null}
                {data.contradictions > 0 ? (
                  <li>
                    <Banner
                      tone="warning"
                      title={`${data.contradictions} knowledge contradiction${data.contradictions === 1 ? "" : "s"} to resolve.`}
                      action={<Link href="/growth/knowledge" className={viewAll}>Resolve</Link>}
                    />
                  </li>
                ) : null}
              </ul>
            ) : null}

            <SummaryCards
              label="Growth at a glance"
              items={[
                {
                  label: "Needs a human reply",
                  icon: Inbox,
                  value: data.threadsNeedingHuman,
                  note: data.threadsNeedingHuman ? "Conversations waiting in the inbox" : "Inbox is clear",
                  attention: data.threadsNeedingHuman > 0,
                  href: "/growth/inbox",
                },
                {
                  label: "Facts awaiting review",
                  icon: BookCheck,
                  value: data.pendingKnowledgeFacts,
                  note: data.contradictions ? `${data.contradictions} contradictions to resolve` : "No contradictions",
                  attention: data.contradictions > 0,
                  href: "/growth/knowledge",
                },
                {
                  label: "Open prospects",
                  icon: Target,
                  value: open,
                  note: `${won} won so far`,
                  href: "/growth/prospects",
                },
                {
                  label: "Open opportunities",
                  icon: LineChart,
                  value: analytics?.opportunitiesOpen ?? 0,
                  note: analytics ? `${analytics.meetings} meetings · ${analytics.won} won` : "No activity in the last 30 days",
                  href: "/growth/pipeline",
                },
              ]}
            />
          </>
        )}

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <Panel title="New prospects per month" description="Companies added in the last six months" actions={<Link href="/growth/analytics" className={viewAll}>Analytics</Link>}>
            <ColumnChart data={perMonth} format={(value) => `${value} prospect${value === 1 ? "" : "s"}`} formatTick={(value) => String(Math.round(value))} integer empty="No prospects were added in the last six months." label="New prospects per month for the last six months" />
          </Panel>
          <Panel title="Prospects by stage" actions={<Link href="/growth/pipeline" className={viewAll}>Pipeline</Link>}>
            <MeterList
              empty="No prospects yet."
              rows={GROWTH_PROSPECT_LIFECYCLE.filter((stage) => byLifecycle[stage]).map((stage) => ({
                id: stage,
                label: humanize(stage.toLowerCase()),
                value: byLifecycle[stage] ?? 0,
                of: prospects.length,
                valueText: String(byLifecycle[stage] ?? 0),
              }))}
            />
          </Panel>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Recently updated prospects" flush actions={<Link href="/growth/prospects" className={viewAll}>View all</Link>}>
            <ResourceList
              empty="No prospects yet. Search for companies to get started."
              rows={recentProspects.map((prospect) => ({
                id: prospect.id,
                href: `/growth/${prospect.id}`,
                primary: prospect.companyName,
                secondary: [prospect.industry, prospect.city].filter(Boolean).join(" · ") || "No details yet",
                status: <StatusText status={prospect.lifecycle} />,
              }))}
            />
          </Panel>

          <Panel title="Campaigns" description={activeCampaigns ? `${activeCampaigns} running or scheduled` : "No active sends"} flush actions={<Link href="/growth/campaigns" className={viewAll}>Campaign studio</Link>}>
            <ResourceList
              empty="No campaigns yet."
              rows={recentCampaigns.map((campaign) => ({
                id: campaign.id,
                href: `/growth/campaigns/${campaign.id}`,
                primary: campaign.name,
                secondary: `${humanize(campaign.purpose.toLowerCase())} · up to ${campaign.dailyLimit} a day`,
                status: <StatusText status={campaign.status} />,
              }))}
            />
          </Panel>

          <Panel title="Outreach activity" description="Recipient outcomes in the last 30 days" actions={<Link href="/growth/analytics" className={viewAll}>Analytics</Link>}>
            {analytics ? (
              <Facts
                termWidth="10rem"
                rows={[
                  ["Sent", <Link key="sent" href="/growth/campaigns" className="text-fg hover:text-[var(--shell-accent-text)] hover:underline">{analytics.sent}</Link>],
                  ["Replied", <Link key="replied" href="/growth/inbox" className="text-fg hover:text-[var(--shell-accent-text)] hover:underline">{analytics.replied}</Link>],
                  ["Meetings", <Link key="meetings" href="/growth/pipeline" className="text-fg hover:text-[var(--shell-accent-text)] hover:underline">{analytics.meetings}</Link>],
                  ["Open opportunities", <Link key="open" href="/growth/pipeline" className="text-fg hover:text-[var(--shell-accent-text)] hover:underline">{analytics.opportunitiesOpen}</Link>],
                  ["Won", <Link key="won" href="/growth/pipeline" className="text-fg hover:text-[var(--shell-accent-text)] hover:underline">{analytics.won}</Link>],
                  ["Suppressed", <Link key="suppressed" href="/growth/suppressions" className="text-fg hover:text-[var(--shell-accent-text)] hover:underline">{analytics.suppressed}</Link>],
                  ["Blocked", <Link key="blocked" href="/growth/campaigns" className="text-fg hover:text-[var(--shell-accent-text)] hover:underline">{analytics.blocked}</Link>],
                  ["Cold transport", analytics.coldTransportReady ? "Ready" : "Not configured"],
                ]}
              />
            ) : (
              <p className="text-sm text-fg-muted">No outreach data yet.</p>
            )}
          </Panel>

          <Panel title="Sender health" description={senderAlerts ? `${senderAlerts} alert${senderAlerts === 1 ? "" : "s"} in the last 30 days` : "No sender alerts"} flush actions={<Link href="/growth/senders" className={viewAll}>Manage senders</Link>}>
            <ResourceList
              empty="No sender identities yet. Add and verify one before campaigns can send."
              rows={(senderHealth?.senders ?? []).slice(0, 5).map((sender) => ({
                id: sender.senderId,
                href: "/growth/senders",
                primary: sender.displayName,
                secondary: `${sender.email} · ${sender.sent30d} sent · ${sender.failed30d} failed`,
                status: <StatusText status={sender.verificationState} />,
                trailing: sender.alerts.length ? `${sender.alerts.length} alert${sender.alerts.length === 1 ? "" : "s"}` : undefined,
              }))}
            />
          </Panel>
        </div>

        <ProductTiles title="Growth products" tiles={tiles} />

        <section aria-labelledby="growth-learn" className="grid gap-2 rounded-[8px] border border-[var(--shell-border)] p-4">
          <h2 id="growth-learn" className="flex items-center gap-2 text-sm font-medium text-fg">
            <ClipboardList className="size-4 text-fg-muted" aria-hidden="true" />
            Learn more
          </h2>
          <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm" role="list">
            <li>
              <button type="button" onClick={() => requestLearn()} className={viewAll}>
                Guided walkthroughs
              </button>
            </li>
            <li>
              <Link href="/help/faq" className={viewAll}>
                Help and FAQ
              </Link>
            </li>
            <li>
              <Link href="/growth/senders" className={viewAll}>
                Set up a verified sender
              </Link>
            </li>
          </ul>
        </section>
      </div>
    </ConsolePage>
  );
}
