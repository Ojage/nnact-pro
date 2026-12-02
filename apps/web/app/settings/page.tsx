"use client";

import * as React from "react";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  CircleHelp,
  Clock3,
  Coins,
  CreditCard,
  ExternalLink,
  FileText,
  GitBranch,
  Globe2,
  Hash,
  MapPin,
  MessageSquare,
  Percent,
  Plug,
  ReceiptText,
  RotateCcw,
  Save,
  Search,
  Settings2,
  Smartphone,
  Users,
} from "lucide-react";
import { api, type BranchAccessDTO, type BranchRecordDTO, type BusinessSettingsDTO, type OrgSettingsDTO } from "@/lib/api";
import { CURRENCY_CATALOG, CURRENCY_CODES, DEFAULT_CURRENCY, formatMoney, type CurrencyCode } from "@nnact/shared";
import { normalizeServiceAreas, validateBusinessHours } from "@/lib/business-settings-form";
import { estimateDocumentHtml, invoiceDocumentHtml } from "@/lib/document-data";
import { DocumentPreviewWorkbench, type DocumentPreviewItem } from "@/components/document-preview-workbench";
import { MessageTemplatesEditor } from "@/components/settings/message-templates-editor";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormSelect, type FormSelectOption } from "@/components/ui/form-select";
import { InfoTip } from "@/components/ui/info-tip";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { TeamMemberCreatedDialog } from "@/components/team-member-created-dialog";
import { UserAvatar } from "@/components/user-avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { SmsSettingsEditor } from "@/components/settings/sms-settings-editor";
import { buildTeamMemberDefaultPassword } from "@nnact/shared";
import type { CreateTeamMemberResponseDTO } from "@nnact/shared";
import { cn } from "@/lib/utils";
import type { SettingsProps, Tab, TabMeta, User } from "./page.types";

const TABS: TabMeta[] = [
  { id: "company", label: "Company profile", description: "Legal identity, public contact details and document branding.", icon: Building2, keywords: ["organization", "logo", "brand", "address", "signature", "stamp"] },
  { id: "branches", label: "Branches", description: "Create locations and control which staff can work in each one.", icon: GitBranch, keywords: ["locations", "access", "territory"] },
  { id: "team", label: "Team & access", description: "Manage staff accounts, roles and branch permissions.", icon: Users, keywords: ["users", "people", "roles", "staff", "invite"] },
  { id: "hours", label: "Business hours", description: "Set the days and times customers can normally book work.", icon: Clock3, keywords: ["schedule", "open", "closed", "timezone"] },
  { id: "areas", label: "Service areas", description: "Define the cities, ZIP codes and territories your team serves.", icon: MapPin, keywords: ["location", "zip", "city", "coverage", "territory"] },
  { id: "invoice", label: "Invoices", description: "Control due terms, reminders and the customer invoice view.", icon: ReceiptText, keywords: ["billing", "payment", "due", "message", "terms"] },
  { id: "estimate", label: "Estimates", description: "Configure estimate validity, approvals, deposits and options.", icon: FileText, keywords: ["quote", "proposal", "approval", "options", "deposit"] },
  { id: "payments", label: "Payments", description: "Choose how customers can pay and which methods appear online.", icon: CreditCard, keywords: ["card", "cash", "check", "tips", "partial"] },
  { id: "taxes", label: "Taxes & discounts", description: "Maintain tax profiles, fallback rates and reusable discounts.", icon: Percent, keywords: ["vat", "rate", "tax", "discount"] },
  { id: "currency", label: "Currency", description: "Set the currency symbol and formatting used across money fields.", icon: Coins, keywords: ["money", "symbol", "format"] },
  { id: "numbering", label: "Numbering", description: "Control the invoice and estimate number sequences.", icon: Hash, keywords: ["sequence", "prefix", "number"] },
  { id: "messages", label: "Message templates", description: "Edit the reusable messages sent to customers.", icon: MessageSquare, keywords: ["email", "sms", "template", "content"] },
  { id: "portal", label: "Customer portal", description: "Choose what customers can see and do in the self-service portal.", icon: Globe2, keywords: ["portal", "customer", "history", "approval"] },
  { id: "sms", label: "SMS provider", description: "Connect and verify the provider used for text messages.", icon: Smartphone, keywords: ["text", "messaging", "provider", "phone"] },
];

const TAB_GROUPS: { label: string; tabs: Tab[] }[] = [
  { label: "Organization", tabs: ["company", "branches", "team"] },
  { label: "Operations", tabs: ["hours", "areas"] },
  { label: "Sales & billing", tabs: ["invoice", "estimate", "payments", "taxes", "currency", "numbering"] },
  { label: "Customer experience", tabs: ["messages", "portal", "sms"] },
];

const primaryAction = "border-transparent bg-[#1a73e8] text-white hover:bg-[#1765cc] dark:bg-[#8ab4f8] dark:text-[#202124] dark:hover:bg-[#aecbfa]";
const uploadAction = "inline-flex min-h-9 cursor-pointer items-center rounded-[4px] bg-[#1a73e8] px-3 text-sm font-medium text-white hover:bg-[#1765cc] dark:bg-[#8ab4f8] dark:text-[#202124] dark:hover:bg-[#aecbfa]";
const fieldControl = "h-9 rounded-[4px]";

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>("company");
  const [query, setQuery] = useState("");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    const section = new URLSearchParams(window.location.search).get("section") as Tab | null;
    if (TABS.some((item) => item.id === section)) setTab(section!);
  }, []);

  const activeTab = TABS.find((item) => item.id === tab)!;
  const ActiveIcon = activeTab.icon;
  const showsDirtyStatus = tab !== "team" && tab !== "branches" && tab !== "sms";
  const visibleGroups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return TAB_GROUPS;
    return TAB_GROUPS
      .map((group) => ({
        ...group,
        tabs: group.tabs.filter((id) => {
          const item = TABS.find((candidate) => candidate.id === id);
          if (!item) return false;
          return [item.label, item.description, ...item.keywords].some((value) => value.toLowerCase().includes(needle));
        }),
      }))
      .filter((group) => group.tabs.length > 0);
  }, [query]);

  const selectTab = (next: Tab) => {
    if (next === tab) return;
    if (dirty && !window.confirm("Discard unsaved business settings?")) return;
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set("section", next);
    window.history.replaceState({}, "", url);
  };

  return (
    <div className="min-w-0">
      <header className="mb-5 flex flex-col gap-4 border-b border-[var(--shell-border)] pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-[8px] bg-[#e8f0fe] text-[#1967d2] dark:bg-[#1f3a5f] dark:text-[#8ab4f8]">
            <Settings2 className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-fg-muted">Admin console</p>
            <h1 className="mt-0.5 text-[28px] font-normal leading-tight tracking-[-0.02em] text-fg">Settings</h1>
            <p className="mt-1 max-w-2xl text-sm text-fg-muted">Configure the business rules behind invoices, estimates, payments, customer documents and team access.</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium",
            dirty && showsDirtyStatus
              ? "border-[#f9ab00]/40 bg-[#fef7e0] text-[#b06000] dark:border-[#fdd663]/30 dark:bg-[#3d3212] dark:text-[#fdd663]"
              : "border-[var(--shell-border)] bg-[var(--shell-panel)] text-fg-muted",
          )}>
            {dirty && showsDirtyStatus ? <AlertCircle className="size-3.5" aria-hidden="true" /> : <CheckCircle2 className="size-3.5" aria-hidden="true" />}
            {showsDirtyStatus ? (dirty ? "Unsaved changes" : "Settings synced") : "Saved per section"}
          </span>
          <Button variant="secondary" size="sm" asChild>
            <Link href="/help/faq"><CircleHelp className="size-4" aria-hidden="true" />Help</Link>
          </Button>
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[268px_minmax(0,1fr)]">
        <aside className="min-w-0 lg:sticky lg:top-4" data-tour="settings-navigation">
          <div className="rounded-[8px] border border-[var(--shell-border)] bg-[var(--shell-panel)] p-3 lg:hidden">
            <label className="grid gap-1.5 text-sm font-medium text-fg">
              <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-fg-dim">Settings section</span>
              <FormSelect
                native
                ariaLabel="Settings section"
                value={tab}
                onChange={(value) => selectTab(value as Tab)}
                options={TABS.map((item) => ({ value: item.id, label: item.label }))}
              />
            </label>
          </div>
          <div className="hidden overflow-hidden rounded-[8px] border border-[var(--shell-border)] bg-[var(--shell-panel)] lg:block">
            <div className="border-b border-[var(--shell-border)] p-3">
              <label className="relative block">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-fg-dim" aria-hidden="true" />
                <Input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search settings"
                  aria-label="Search settings"
                  className="h-9 pl-8 text-sm"
                />
              </label>
            </div>
            <nav aria-label="Settings" className="p-2">
              {visibleGroups.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-fg-muted">No settings match “{query}”.</p>
              ) : visibleGroups.map((group) => (
                <div key={group.label} className="mb-3 last:mb-0">
                  <p className="px-3 pb-1.5 pt-2 text-[11px] font-medium uppercase tracking-[0.1em] text-fg-dim">{group.label}</p>
                  <div className="grid gap-0.5">
                    {group.tabs.map((id) => {
                      const item = TABS.find((candidate) => candidate.id === id)!;
                      const Icon = item.icon;
                      const active = tab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-current={active ? "page" : undefined}
                          onClick={() => selectTab(id)}
                          className={cn(
                            "group flex min-h-9 w-full items-center gap-2.5 rounded-r-full px-3 py-1.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--console-info-fg)]",
                            active
                              ? "bg-[#e8f0fe] font-medium text-[#1967d2] dark:bg-[#1f3a5f] dark:text-[#8ab4f8]"
                              : "text-fg-muted hover:bg-[#f1f3f4] hover:text-fg dark:hover:bg-[#2d2f31]",
                          )}
                        >
                          <Icon className={cn("size-4 shrink-0", active ? "opacity-100" : "opacity-70 group-hover:opacity-100")} aria-hidden="true" />
                          <span className="min-w-0 truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <div className="mt-3 border-t border-[var(--shell-border)] pt-3">
                <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-fg-dim">Connections</p>
                <Link
                  href="/integrations"
                  className="flex min-h-9 items-center gap-2.5 rounded-r-full px-3 py-1.5 text-sm text-fg-muted transition-colors hover:bg-[#f1f3f4] hover:text-fg dark:hover:bg-[#2d2f31]"
                >
                  <Plug className="size-4 shrink-0 opacity-70" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">Integrations</span>
                  <ExternalLink className="size-3.5 shrink-0 opacity-50" aria-hidden="true" />
                </Link>
              </div>
            </nav>
          </div>
        </aside>

        <div className="min-w-0">
          <div className="mb-4 flex items-start gap-3">
            <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-[#f1f3f4] text-[#5f6368] dark:bg-[#2d2f31] dark:text-[#bdc1c6]">
              <ActiveIcon className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-xl font-normal leading-tight text-fg">{activeTab.label}</h2>
              <p className="mt-1 max-w-2xl text-sm text-fg-muted">{activeTab.description}</p>
            </div>
          </div>

          {tab === "sms" ? (
            <SmsSettingsEditor />
          ) : tab === "team" ? (
            <TeamTab />
          ) : tab === "branches" ? (
            <BranchesTab />
          ) : (
            <BusinessSettingsTab tab={tab} onDirtyChange={setDirty} />
          )}
        </div>
      </div>
    </div>
  );
}

function BusinessSettingsTab({ tab, onDirtyChange }: { tab: Exclude<Tab, "team" | "branches">; onDirtyChange: (dirty: boolean) => void }) {
  const [org, setOrg] = useState<OrgSettingsDTO | null>(null);
  const [form, setForm] = useState<OrgSettingsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [signatureBusy, setSignatureBusy] = useState(false);
  const [stampBusy, setStampBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ReturnType<typeof validateBusinessHours>>({});

  useEffect(() => {
    let cancelled = false;
    api.org()
      .then((row) => {
        if (cancelled) return;
        setOrg(row);
        setForm(row);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load organization settings");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const dirty = Boolean(org && form && JSON.stringify(org) !== JSON.stringify(form));

  useEffect(() => {
    onDirtyChange(dirty);
    const warn = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      onDirtyChange(false);
    };
  }, [dirty, onDirtyChange]);

  const updateOrg = <K extends keyof OrgSettingsDTO>(key: K, value: OrgSettingsDTO[K]) => {
    setForm((prev) => prev ? { ...prev, [key]: value } : prev);
  };

  const updateSettings = (next: BusinessSettingsDTO) => {
    setForm((prev) => prev ? { ...prev, businessSettings: next } : prev);
  };

  const uploadLogo = async (file: File) => {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Choose a PNG, JPEG, or WebP logo image.");
      return false;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Choose a logo smaller than 2 MB.");
      return false;
    }
    setLogoBusy(true);
    setError(null);
    setMessage(null);
    try {
      const row = await api.uploadOrgLogo(file);
      setOrg((current) => current ? { ...current, logoUrl: row.logoUrl } : row);
      setForm((current) => current ? { ...current, logoUrl: row.logoUrl } : row);
      setMessage("Company logo uploaded and added to customer documents.");
      return true;
    } catch {
      setError("The logo could not be uploaded. Check the image and try again.");
      return false;
    } finally {
      setLogoBusy(false);
    }
  };

  const removeLogo = async () => {
    setLogoBusy(true);
    setError(null);
    setMessage(null);
    try {
      const row = await api.deleteOrgLogo();
      setOrg((current) => current ? { ...current, logoUrl: null } : row);
      setForm((current) => current ? { ...current, logoUrl: null } : row);
      setMessage("Company logo removed. Customer documents will use the branded initials.");
    } catch {
      setError("The logo could not be removed. Please try again.");
    } finally {
      setLogoBusy(false);
    }
  };

  const validateBrandingImage = (file: File, label: string) => {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError(`Choose a PNG, JPEG, or WebP ${label} image.`);
      return false;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError(`Choose a ${label} image smaller than 2 MB.`);
      return false;
    }
    return true;
  };

  const uploadSignature = async (file: File) => {
    if (!validateBrandingImage(file, "signature")) return false;
    setSignatureBusy(true);
    setError(null);
    setMessage(null);
    try {
      const row = await api.uploadOrgSignature(file);
      setOrg((current) => current ? { ...current, signatureUrl: row.signatureUrl } : row);
      setForm((current) => current ? { ...current, signatureUrl: row.signatureUrl } : row);
      setMessage("Signature image uploaded. It will appear on PDF estimates and invoices.");
      return true;
    } catch {
      setError("The signature could not be uploaded. Check the image and try again.");
      return false;
    } finally {
      setSignatureBusy(false);
    }
  };

  const removeSignature = async () => {
    setSignatureBusy(true);
    setError(null);
    setMessage(null);
    try {
      const row = await api.deleteOrgSignature();
      setOrg((current) => current ? { ...current, signatureUrl: null } : row);
      setForm((current) => current ? { ...current, signatureUrl: null } : row);
      setMessage("Signature image removed from customer documents.");
    } catch {
      setError("The signature could not be removed. Please try again.");
    } finally {
      setSignatureBusy(false);
    }
  };

  const uploadStamp = async (file: File) => {
    if (!validateBrandingImage(file, "stamp")) return false;
    setStampBusy(true);
    setError(null);
    setMessage(null);
    try {
      const row = await api.uploadOrgStamp(file);
      setOrg((current) => current ? { ...current, stampUrl: row.stampUrl } : row);
      setForm((current) => current ? { ...current, stampUrl: row.stampUrl } : row);
      setMessage("Stamp image uploaded. It will appear on PDF estimates and invoices.");
      return true;
    } catch {
      setError("The stamp could not be uploaded. Check the image and try again.");
      return false;
    } finally {
      setStampBusy(false);
    }
  };

  const removeStamp = async () => {
    setStampBusy(true);
    setError(null);
    setMessage(null);
    try {
      const row = await api.deleteOrgStamp();
      setOrg((current) => current ? { ...current, stampUrl: null } : row);
      setForm((current) => current ? { ...current, stampUrl: null } : row);
      setMessage("Stamp image removed from customer documents.");
    } catch {
      setError("The stamp could not be removed. Please try again.");
    } finally {
      setStampBusy(false);
    }
  };

  const save = async () => {
    if (!form) return;
    const nextFieldErrors = validateBusinessHours(form.businessSettings.businessHours);
    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) {
      setError("Fix the highlighted business hours before saving.");
      return;
    }
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const row = await api.patchOrg({
        name: form.name,
        timezone: form.timezone,
        logoUrl: form.logoUrl || null,
        brandColor: form.brandColor || "#22C55E",
        documentFooter: form.documentFooter || null,
        publicEmail: form.publicEmail || null,
        publicPhone: form.publicPhone || null,
        publicAddress: form.publicAddress || null,
        registrationNumber: form.registrationNumber || null,
        documentCategory: form.documentCategory || null,
        signatoryName: form.signatoryName || null,
        signatoryTitle: form.signatoryTitle || null,
        signatureUrl: form.signatureUrl || null,
        stampUrl: form.stampUrl || null,
        documentTerms: form.documentTerms ?? [],
        removeOpenFieldProAttribution: form.removeOpenFieldProAttribution,
        businessSettings: form.businessSettings,
      });
      setOrg(row);
      setForm(row);
      setMessage("Business settings saved.");
    } catch (err) {
      setError("Could not save settings. Your changes are still here; check the fields and try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]" aria-busy="true" aria-label="Loading settings">
        <div className="rounded-[8px] border border-[var(--shell-border)] bg-[var(--shell-panel)] p-5 sm:p-6">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-2 h-4 w-72 max-w-full" />
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-16 rounded-[6px]" />)}
          </div>
        </div>
        <Skeleton className="h-64 rounded-[8px]" />
      </div>
    );
  }

  if (!org || !form) {
    return (
      <div role="alert" className="flex items-start gap-3 rounded-[8px] border border-red/30 bg-red/5 p-4">
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-red" aria-hidden="true" />
        <div>
          <p className="text-sm font-medium text-fg">Settings could not be loaded</p>
          <p className="mt-1 text-sm text-fg-muted">{error ?? "Check your connection and try again."}</p>
        </div>
      </div>
    );
  }

  const settings = form.businessSettings;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
      <section className="min-w-0 overflow-hidden rounded-[8px] border border-[var(--shell-border)] bg-[var(--shell-panel)]">
        <div className="px-5 py-5 sm:px-6 sm:py-6">
          {tab === "company" && (
            <CompanySection
              form={form}
              updateOrg={updateOrg}
              updateSettings={updateSettings}
              logoBusy={logoBusy}
              signatureBusy={signatureBusy}
              stampBusy={stampBusy}
              onUploadLogo={uploadLogo}
              onRemoveLogo={removeLogo}
              onUploadSignature={uploadSignature}
              onRemoveSignature={removeSignature}
              onUploadStamp={uploadStamp}
              onRemoveStamp={removeStamp}
            />
          )}
          {tab === "hours" && <BusinessHoursSection settings={settings} updateSettings={updateSettings} errors={fieldErrors} />}
          {tab === "areas" && <ServiceAreasSection settings={settings} updateSettings={updateSettings} />}
          {tab === "invoice" && <InvoiceSection settings={settings} updateSettings={updateSettings} />}
          {tab === "estimate" && <EstimateSection settings={settings} updateSettings={updateSettings} />}
          {tab === "payments" && <PaymentsSection settings={settings} updateSettings={updateSettings} />}
          {tab === "taxes" && <TaxesSection settings={settings} updateSettings={updateSettings} />}
          {tab === "messages" && <MessageTemplatesEditor settings={settings} updateSettings={updateSettings} companyName={org.name} />}
          {tab === "numbering" && <NumberingSection settings={settings} updateSettings={updateSettings} />}
          {tab === "currency" && <CurrencySection settings={settings} updateSettings={updateSettings} />}
          {tab === "portal" && <PortalSection settings={settings} updateSettings={updateSettings} />}

          {(message || error) ? (
            <div
              aria-live="polite"
              role={error ? "alert" : "status"}
              className={cn(
                "mt-5 flex items-start gap-2 rounded-[4px] border px-3 py-2.5 text-sm",
                error
                  ? "border-red/30 bg-red/5 text-red"
                  : "border-[#34a853]/30 bg-[#e6f4ea] text-[#137333] dark:border-[#81c995]/25 dark:bg-[#173b25] dark:text-[#81c995]",
              )}
            >
              {error ? <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
              <span>{error ?? message}</span>
            </div>
          ) : null}
        </div>

        <footer className="sticky bottom-0 z-10 flex flex-col gap-3 border-t border-[var(--shell-border)] bg-[var(--shell-panel)] px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span className={cn("inline-flex items-center gap-1.5 text-xs", dirty ? "text-[#b06000] dark:text-[#fdd663]" : "text-fg-muted")}>
            {dirty ? <AlertCircle className="size-3.5" aria-hidden="true" /> : <CheckCircle2 className="size-3.5" aria-hidden="true" />}
            {saving ? "Saving changes…" : dirty ? "Unsaved changes" : "All changes saved"}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => { setForm(org); setError(null); setMessage(null); setFieldErrors({}); }}
              disabled={saving || !dirty}
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              Reset
            </Button>
            <Button size="sm" className={primaryAction} onClick={save} disabled={saving || !dirty}>
              <Save className="size-4" aria-hidden="true" />
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </footer>
      </section>

      <aside className="min-w-0 xl:sticky xl:top-4">
        <SettingsPreview form={form} tab={tab} />
      </aside>
    </div>
  );
}

function CompanySection({ form, updateOrg, updateSettings, logoBusy, signatureBusy, stampBusy, onUploadLogo, onRemoveLogo, onUploadSignature, onRemoveSignature, onUploadStamp, onRemoveStamp }: {
  form: OrgSettingsDTO;
  updateOrg: <K extends keyof OrgSettingsDTO>(key: K, value: OrgSettingsDTO[K]) => void;
  updateSettings: (settings: BusinessSettingsDTO) => void;
  logoBusy: boolean;
  signatureBusy: boolean;
  stampBusy: boolean;
  onUploadLogo: (file: File) => Promise<boolean>;
  onRemoveLogo: () => Promise<void>;
  onUploadSignature: (file: File) => Promise<boolean>;
  onRemoveSignature: () => Promise<void>;
  onUploadStamp: (file: File) => Promise<boolean>;
  onRemoveStamp: () => Promise<void>;
}) {
  const settings = form.businessSettings;
  const [localLogo, setLocalLogo] = useState<string | null>(null);
  const [localSignature, setLocalSignature] = useState<string | null>(null);
  const [localStamp, setLocalStamp] = useState<string | null>(null);

  useEffect(() => () => {
    if (localLogo) URL.revokeObjectURL(localLogo);
    if (localSignature) URL.revokeObjectURL(localSignature);
    if (localStamp) URL.revokeObjectURL(localStamp);
  }, [localLogo, localSignature, localStamp]);

  const chooseLogo = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const previewUrl = URL.createObjectURL(file);
    setLocalLogo(previewUrl);
    const uploaded = await onUploadLogo(file);
    if (uploaded) setLocalLogo(null);
  };

  const chooseSignature = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const previewUrl = URL.createObjectURL(file);
    setLocalSignature(previewUrl);
    const uploaded = await onUploadSignature(file);
    if (uploaded) setLocalSignature(null);
  };

  const chooseStamp = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const previewUrl = URL.createObjectURL(file);
    setLocalStamp(previewUrl);
    const uploaded = await onUploadStamp(file);
    if (uploaded) setLocalStamp(null);
  };

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="flex flex-wrap items-center gap-4 rounded-[8px] border border-[var(--shell-border)] bg-[var(--shell-canvas)] p-4 md:col-span-2">
        {localLogo || form.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={localLogo ?? form.logoUrl ?? ""} alt={`${form.name} logo preview`} className="h-20 w-20 rounded-[8px] border border-[var(--shell-border)] bg-white object-contain p-2" />
        ) : (
          <div className="grid h-20 w-20 place-items-center rounded-[8px] text-xl font-black text-white" style={{ backgroundColor: form.brandColor }}>{form.name.slice(0, 2).toUpperCase()}</div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-fg">Company logo</p>
          <p className="mt-1 text-xs text-fg-muted">PNG, JPEG, or WebP up to 2 MB. It appears on invoices and estimates automatically.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <label className={uploadAction}>
              {logoBusy ? "Uploading…" : form.logoUrl ? "Replace logo" : "Upload logo"}
              <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload company logo" onChange={chooseLogo} disabled={logoBusy} />
            </label>
            {form.logoUrl ? <Button type="button" size="sm" variant="secondary" onClick={onRemoveLogo} disabled={logoBusy}>Remove logo</Button> : null}
          </div>
        </div>
      </div>
      <TextField label="Company name" name="organization" autoComplete="organization" value={form.name} onChange={(value) => updateOrg("name", value)} />
      <TextField label="Timezone" name="timezone" value={form.timezone} onChange={(value) => {
        updateOrg("timezone", value);
        updateSettings({ ...settings, businessHours: { ...settings.businessHours, timezone: value } });
      }} />
      <label className="grid gap-1.5 text-sm font-medium text-fg">
        Brand color
        <div className="flex gap-2">
          <Input name="brandColor" value={form.brandColor} onChange={(event) => updateOrg("brandColor", event.target.value)} />
          <input
            aria-label="Brand color picker"
            type="color"
            value={form.brandColor}
            onChange={(event) => updateOrg("brandColor", event.target.value)}
            className="h-10 w-14 rounded-lg border border-[var(--shell-border)] bg-[var(--shell-canvas)] p-1"
          />
        </div>
      </label>
      <div>
        <TextField label="Hosted logo URL (optional)" name="logoUrl" type="url" autoComplete="url" value={form.logoUrl ?? ""} onChange={(value) => updateOrg("logoUrl", value || null)} placeholder="https://example.com/logo.png" />
        <p className="mt-1 text-xs text-fg-dim">You can paste an existing hosted image instead of uploading a file.</p>
      </div>
      <TextField label="Public email" name="email" type="email" autoComplete="email" value={form.publicEmail ?? ""} onChange={(value) => updateOrg("publicEmail", value || null)} />
      <TextField label="Public phone" name="tel" type="tel" autoComplete="tel" value={form.publicPhone ?? ""} onChange={(value) => updateOrg("publicPhone", value || null)} />
      <div className="md:col-span-2">
        <TextField label="Public address" name="street-address" autoComplete="street-address" value={form.publicAddress ?? ""} onChange={(value) => updateOrg("publicAddress", value || null)} />
      </div>
      <div className="md:col-span-2">
        <TextArea
          label="Document footer"
          value={form.documentFooter ?? ""}
          onChange={(value) => updateOrg("documentFooter", value || null)}
        />
        <p className="mt-1 text-xs text-fg-dim">Shown at the bottom of invoices, estimates, and PDF downloads.</p>
      </div>
      <label className="flex items-center gap-2 text-sm text-fg-muted md:col-span-2">
        <input
          type="checkbox"
          checked={form.removeOpenFieldProAttribution}
          onChange={(event) => updateOrg("removeOpenFieldProAttribution", event.target.checked)}
        />
        Remove NNACT Pro attribution on customer-facing documents
      </label>

      <div className="md:col-span-2 rounded-[8px] border border-[var(--shell-border)] bg-[var(--shell-canvas)] p-4">
        <p className="text-sm font-semibold text-fg">Document appearance</p>
        <p className="mt-1 text-xs text-fg-muted">These fields control the printed estimate and invoice layout, including the signatory block at the bottom.</p>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextField label="Business registration number" name="registrationNumber" value={form.registrationNumber ?? ""} onChange={(value) => updateOrg("registrationNumber", value || null)} placeholder="TPPRR/RC/BUA/2024/B/09" />
          <TextField label="Document category line" name="documentCategory" value={form.documentCategory ?? ""} onChange={(value) => updateOrg("documentCategory", value || null)} placeholder="HOME APPLIANCE REPAIRS AND MAINTENANCE" />
          <TextField label="Signatory name" name="signatoryName" value={form.signatoryName ?? ""} onChange={(value) => updateOrg("signatoryName", value || null)} placeholder="Nkeng Arrey A" />
          <TextField label="Signatory title" name="signatoryTitle" value={form.signatoryTitle ?? ""} onChange={(value) => updateOrg("signatoryTitle", value || null)} placeholder="Authorized Signatory" />
          <div className="md:col-span-2">
            <TextArea
              label="Terms & conditions (one per line)"
              value={(form.documentTerms ?? []).join("\n")}
              onChange={(value) => updateOrg("documentTerms", value.split("\n").map((line) => line.trim()).filter(Boolean))}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-[8px] border border-[var(--shell-border)] bg-[var(--shell-canvas)] p-4 md:col-span-2">
        {localSignature || form.signatureUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={localSignature ?? form.signatureUrl ?? ""} alt="Signature preview" className="h-16 max-w-[220px] rounded-lg border border-[var(--shell-border)] bg-white object-contain p-2" />
        ) : (
          <div className="grid h-16 w-40 place-items-center rounded-lg border border-dashed border-[var(--shell-border)] bg-white text-xs text-fg-dim">No signature</div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-fg">Signature image</p>
          <p className="mt-1 text-xs text-fg-muted">Upload a PNG of the authorized signatory&apos;s signature. It appears on the Signature line in PDFs.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <label className={uploadAction}>
              {signatureBusy ? "Uploading…" : form.signatureUrl ? "Replace signature" : "Upload signature"}
              <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseSignature} disabled={signatureBusy} />
            </label>
            {form.signatureUrl ? <Button type="button" size="sm" variant="secondary" onClick={onRemoveSignature} disabled={signatureBusy}>Remove signature</Button> : null}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-[8px] border border-[var(--shell-border)] bg-[var(--shell-canvas)] p-4 md:col-span-2">
        {localStamp || form.stampUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={localStamp ?? form.stampUrl ?? ""} alt="Stamp preview" className="h-24 w-24 rounded-lg border border-[var(--shell-border)] bg-white object-contain p-2" />
        ) : (
          <div className="grid h-24 w-24 place-items-center rounded-lg border border-dashed border-[var(--shell-border)] bg-white text-xs text-fg-dim">No stamp</div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-fg">Official stamp</p>
          <p className="mt-1 text-xs text-fg-muted">Upload a PNG of your company stamp. It overlays the signatory block on PDFs, matching your printed estimates.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <label className={uploadAction}>
              {stampBusy ? "Uploading…" : form.stampUrl ? "Replace stamp" : "Upload stamp"}
              <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseStamp} disabled={stampBusy} />
            </label>
            {form.stampUrl ? <Button type="button" size="sm" variant="secondary" onClick={onRemoveStamp} disabled={stampBusy}>Remove stamp</Button> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

const WORK_DAYS = [
  ["sun", "Sun"], ["mon", "Mon"], ["tue", "Tue"], ["wed", "Wed"],
  ["thu", "Thu"], ["fri", "Fri"], ["sat", "Sat"],
] as const;

function BusinessHoursSection({ settings, updateSettings, errors }: SettingsProps & { errors: ReturnType<typeof validateBusinessHours> }) {
  const hours = settings.businessHours;
  const updateHours = (next: Partial<typeof hours>) => updateSettings({ ...settings, businessHours: { ...hours, ...next } });

  return (
    <div className="grid gap-6">
      <fieldset>
        <legend className="text-sm font-medium text-fg">Work days</legend>
        <p className="mt-1 text-sm text-fg-muted">Choose the days customers can normally schedule service.</p>
        <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-7">
          {WORK_DAYS.map(([value, label]) => (
            <label key={value} className={`grid min-h-10 cursor-pointer place-items-center rounded-[4px] border px-2 text-sm font-medium transition-colors ${hours.workDays.includes(value) ? "border-[#1a73e8] bg-[#e8f0fe] text-[#1967d2] dark:border-[#8ab4f8] dark:bg-[#1f3a5f] dark:text-[#8ab4f8]" : "border-[var(--shell-border)] text-fg-muted hover:bg-[var(--shell-canvas)]"}`}>
              <input
                className="sr-only"
                type="checkbox"
                checked={hours.workDays.includes(value)}
                onChange={(event) => updateHours({ workDays: event.target.checked ? [...hours.workDays, value] : hours.workDays.filter((day) => day !== value) })}
              />
              {label}
            </label>
          ))}
        </div>
        {errors.workDays && <p className="mt-2 text-sm text-red">{errors.workDays}</p>}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-medium text-fg">
          Opening time
          <Input name="openingTime" type="time" value={hours.startTime} onChange={(event) => updateHours({ startTime: event.target.value })} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-fg">
          Closing time
          <Input aria-invalid={Boolean(errors.endTime)} aria-describedby={errors.endTime ? "closing-time-error" : undefined} name="closingTime" type="time" value={hours.endTime} onChange={(event) => updateHours({ endTime: event.target.value })} />
          {errors.endTime && <span id="closing-time-error" className="text-sm text-red">{errors.endTime}</span>}
        </label>
      </div>
      <p className="rounded-lg border border-[var(--shell-border)] bg-[var(--shell-canvas)] p-3 text-sm text-fg-muted">Times use <strong className="text-fg">{hours.timezone}</strong>, synchronized with the Company timezone.</p>
    </div>
  );
}

function ServiceAreasSection({ settings, updateSettings }: SettingsProps) {
  const [draft, setDraft] = useState("");
  const addAreas = () => {
    const next = normalizeServiceAreas([...settings.serviceAreas, ...draft.split(",")]);
    updateSettings({ ...settings, serviceAreas: next });
    setDraft("");
  };

  return (
    <div>
      <p className="text-sm text-fg-muted">Add ZIP codes, cities, counties, or named territories. Separate several entries with commas.</p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Input
          aria-label="Service area"
          name="serviceArea"
          placeholder="50309 or Des Moines"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addAreas(); } }}
        />
        <Button type="button" variant="secondary" disabled={!draft.trim() || settings.serviceAreas.length >= 50} onClick={addAreas}>Add area</Button>
      </div>
      {settings.serviceAreas.length === 0 ? (
        <div className="mt-5 rounded-[8px] border border-dashed border-[var(--shell-border)] p-6 text-center text-sm text-fg-muted">No service areas added. Add the places your team serves.</div>
      ) : (
        <ul className="mt-5 flex flex-wrap gap-2" aria-label="Configured service areas">
          {settings.serviceAreas.map((area) => (
            <li key={area} className="flex items-center gap-2 rounded-lg border border-[var(--shell-border)] bg-[var(--shell-canvas)] px-3 py-2 text-sm text-fg">
              <span className="break-words">{area}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6 text-fg-dim hover:text-destructive"
                aria-label={`Remove ${area}`}
                onClick={() => updateSettings({ ...settings, serviceAreas: settings.serviceAreas.filter((item) => item !== area) })}
              >
                ×
              </Button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-fg-dim">{settings.serviceAreas.length} of 50 areas</p>
    </div>
  );
}

function InvoiceSection({ settings, updateSettings }: SettingsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <p className="rounded-lg border border-[var(--shell-border)] bg-[var(--shell-canvas)] px-3 py-2 text-xs text-fg-muted md:col-span-2">Your company logo and name are always included. Change the logo under Company settings.</p>
      <SelectField label="Due term" value={settings.invoice.dueTerm} onChange={(value) => updateSettings({ ...settings, invoice: { ...settings.invoice, dueTerm: value as BusinessSettingsDTO["invoice"]["dueTerm"] } })}>
        <option value="on_receipt">Due on receipt</option>
        <option value="work_start">Due at start of work</option>
        <option value="work_completion">Due on completion</option>
        <option value="net_days">Net days</option>
      </SelectField>
      <NumberField label="Net days" info={'How many days the customer has to pay after the invoice is sent. Only used when the due term is set to "Net days".'} value={settings.invoice.netDays} onChange={(value) => updateSettings({ ...settings, invoice: { ...settings.invoice, netDays: value } })} />
      <SelectField label="Customer view format" info={'\"Email optimized\" reads best on phones and in email clients. \"Envelope\" is tuned for printing and mailing.'} value={settings.invoice.format} onChange={(value) => updateSettings({ ...settings, invoice: { ...settings.invoice, format: value as BusinessSettingsDTO["invoice"]["format"] } })}>
        <option value="email">Email optimized</option>
        <option value="envelope">Envelope / print optimized</option>
      </SelectField>
      <TextField label="Reminder days" info="Comma-separated list of days after the due date at which the customer gets a reminder email. Example: 3, 7, 14." value={settings.invoice.reminderDays.join(", ")} onChange={(value) => updateSettings({ ...settings, invoice: { ...settings.invoice, reminderDays: splitCsv(value).map((item) => Number(item)).filter(Number.isFinite) } })} />
      <TextArea label="Default invoice message" value={settings.invoice.defaultMessage} onChange={(value) => updateSettings({ ...settings, invoice: { ...settings.invoice, defaultMessage: value } })} />
      <TextArea label="Payment instructions" value={settings.invoice.paymentInstructions} onChange={(value) => updateSettings({ ...settings, invoice: { ...settings.invoice, paymentInstructions: value } })} />
      <VisibilityGroup
        title="Customer invoice view"
        values={settings.invoice.visibility}
        labels={{
          showBusinessInfo: "Business contact details",
          showCustomerInfo: "Customer info",
          showJobInfo: "Job info",
          showLineItems: "Line items",
          showLineItemPrices: "Line-item prices",
          showPayments: "Payments",
          showBalance: "Balance",
        }}
        onChange={(visibility) => updateSettings({ ...settings, invoice: { ...settings.invoice, visibility } })}
      />
    </div>
  );
}

function EstimateSection({ settings, updateSettings }: SettingsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <p className="rounded-lg border border-[var(--shell-border)] bg-[var(--shell-canvas)] px-3 py-2 text-xs text-fg-muted md:col-span-2">Your company logo and name are always included. Change the logo under Company settings.</p>
      <NumberField label="Default expiration days" info="How long an estimate stays valid. Once expired, customers can no longer approve it from the portal." value={settings.estimate.expirationDays} onChange={(value) => updateSettings({ ...settings, estimate: { ...settings.estimate, expirationDays: value } })} />
      <SelectField label="Approval mode" info={'\"Single option\" lets the customer approve one total. \"Multiple options\" presents Good / Better / Best tiers so they can pick a level of service.'} value={settings.estimate.approvalMode} onChange={(value) => updateSettings({ ...settings, estimate: { ...settings.estimate, approvalMode: value as BusinessSettingsDTO["estimate"]["approvalMode"] } })}>
        <option value="single_option">Single option approval</option>
        <option value="multiple_options">Multiple option approval</option>
      </SelectField>
      <SelectField label="Deposit mode" info="An optional upfront payment collected when the estimate is approved. Fixed charges a flat amount; Percent charges a share of the total." value={settings.estimate.depositMode} onChange={(value) => updateSettings({ ...settings, estimate: { ...settings.estimate, depositMode: value as BusinessSettingsDTO["estimate"]["depositMode"] } })}>
        <option value="none">No deposit</option>
        <option value="fixed">Fixed amount</option>
        <option value="percent">Percent</option>
      </SelectField>
      <NumberField label="Deposit value" info={'Amount or percentage collected upfront. Only used when a deposit mode other than "No deposit" is selected.'} value={settings.estimate.depositValue} onChange={(value) => updateSettings({ ...settings, estimate: { ...settings.estimate, depositValue: value } })} />
      <TextField label="Option labels" info="The names shown on the Good / Better / Best tiers when approval mode is set to multiple options." value={settings.estimate.optionLabels.join(", ")} onChange={(value) => {
        const labels = splitCsv(value);
        updateSettings({ ...settings, estimate: { ...settings.estimate, optionLabels: [labels[0] || "Good", labels[1] || "Better", labels[2] || "Best"] } });
      }} />
      <label className="flex items-center gap-2 text-sm text-fg-muted">
        <input
          type="checkbox"
          checked={settings.estimate.signatureRequired}
          onChange={(event) => updateSettings({ ...settings, estimate: { ...settings.estimate, signatureRequired: event.target.checked } })}
        />
        Require customer signature
        <InfoTip label="About customer signature">Collects an e-signature before the estimate can be approved.</InfoTip>
      </label>
      <SelectField label="Customer view format" info={'\"Email optimized\" reads best on phones and in email clients. \"Envelope\" is tuned for printing and mailing.'} value={settings.estimate.format} onChange={(value) => updateSettings({ ...settings, estimate: { ...settings.estimate, format: value as BusinessSettingsDTO["estimate"]["format"] } })}>
        <option value="email">Email optimized</option>
        <option value="envelope">Envelope / print optimized</option>
      </SelectField>
      <TextArea label="Default estimate message" value={settings.estimate.defaultMessage} onChange={(value) => updateSettings({ ...settings, estimate: { ...settings.estimate, defaultMessage: value } })} />
      <VisibilityGroup
        title="Customer estimate view"
        values={settings.estimate.visibility}
        labels={{
          showBusinessInfo: "Business contact details",
          showCustomerInfo: "Customer info",
          showJobInfo: "Job info",
          showLineItems: "Line items",
          showLineItemPrices: "Line-item prices",
          showOptionSummary: "Good / Better / Best summary",
        }}
        onChange={(visibility) => updateSettings({ ...settings, estimate: { ...settings.estimate, visibility } })}
      />
    </div>
  );
}

function PaymentsSection({ settings, updateSettings }: SettingsProps) {
  const set = (key: keyof BusinessSettingsDTO["payments"], value: boolean) =>
    updateSettings({ ...settings, payments: { ...settings.payments, [key]: value } });
  const payments = settings.payments;
  const methodRows = [
    { id: "online" as const, label: "Pay online", enabled: payments.onlinePaymentsEnabled },
    { id: "cash" as const, label: "Cash", enabled: payments.allowManualCash },
    { id: "check" as const, label: "Check", enabled: payments.allowManualCheck },
    { id: "card" as const, label: "Card", enabled: payments.allowManualCard },
  ];
  const enabledMethods = methodRows.filter((row) => row.enabled).map((row) => row.label);
  const noneEnabled = enabledMethods.length === 0;

  return (
    <div className="grid gap-6">
      <CheckboxGrid
        values={settings.payments}
        labels={{
          onlinePaymentsEnabled: "Online payments enabled",
          allowManualCash: "Cash payments",
          allowManualCheck: "Check payments",
          allowManualCard: "Manual card payments",
          allowPartialPayments: "Partial payments",
          tipsEnabled: "Tips",
        }}
        onChange={set}
      />

      <div
        role="status"
        aria-live="polite"
        className={`rounded-[8px] border p-4 ${noneEnabled ? "border-red/30 bg-red/5" : "border-[var(--shell-border)] bg-[var(--shell-canvas)]"}`}
      >
        <p className="text-sm font-semibold text-fg">Customer-facing methods</p>
        <p className="mt-1 text-sm text-fg-muted">
          {noneEnabled
            ? "No payment methods are enabled for customers. Enable online payments or at least one manual method so invoices can be settled."
            : `Customers can pay by ${enabledMethods.join(", ")}.`}
        </p>
        <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {methodRows.map((row) => (
            <li key={row.id} className="flex items-center justify-between rounded-lg border border-[var(--shell-border)] bg-surface-300 px-3 py-2 text-sm">
              <span className="text-fg">{row.label}</span>
              <span className={`text-xs font-medium ${row.enabled ? "text-green" : "text-fg-dim"}`}>
                {row.enabled ? "shown" : "hidden"}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {!payments.allowPartialPayments && (
        <div role="alert" className="rounded-[8px] border border-yellow/40 bg-yellow/10 p-4">
          <p className="text-sm font-semibold text-fg">Partial payments are disabled</p>
          <p className="mt-1 text-sm text-fg-muted">
            Customers must pay the full balance at once. If you collect deposits or accept progress payments, enable partial payments.
          </p>
        </div>
      )}
    </div>
  );
}

function TaxesSection({ settings, updateSettings }: SettingsProps) {
  const taxes = settings.taxes;
  const profiles = taxes.taxProfiles ?? [];
  const discounts = taxes.discounts ?? [];
  const setTaxes = (next: typeof taxes) => updateSettings({ ...settings, taxes: next });

  const addProfile = () => {
    const id = `tp-${Math.random().toString(36).slice(2, 10)}`;
    setTaxes({
      ...taxes,
      taxProfiles: [
        ...profiles,
        { id, name: "New tax profile", rateBps: 0, isDefault: profiles.length === 0 },
      ],
    });
  };
  const patchProfile = (id: string, patch: Partial<BusinessSettingsDTO["taxes"]["taxProfiles"][number]>) =>
    setTaxes({ ...taxes, taxProfiles: profiles.map((profile) => (profile.id === id ? { ...profile, ...patch } : profile)) });
  const removeProfile = (id: string) => {
    const remaining = profiles.filter((profile) => profile.id !== id);
    if (remaining.length > 0 && remaining.every((profile) => !profile.isDefault)) remaining[0] = { ...remaining[0], isDefault: true };
    setTaxes({ ...taxes, taxProfiles: remaining });
  };

  const addDiscount = () => {
    const id = `dc-${Math.random().toString(36).slice(2, 10)}`;
    setTaxes({ ...taxes, discounts: [...discounts, { id, name: "New discount", type: "fixed", value: 0 }] });
  };
  const patchDiscount = (id: string, patch: Partial<BusinessSettingsDTO["taxes"]["discounts"][number]>) =>
    setTaxes({ ...taxes, discounts: discounts.map((discount) => (discount.id === id ? { ...discount, ...patch } : discount)) });
  const removeDiscount = (id: string) => setTaxes({ ...taxes, discounts: discounts.filter((discount) => discount.id !== id) });

  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm text-fg-muted">
          <input checked={taxes.taxEnabled} onChange={(event) => setTaxes({ ...taxes, taxEnabled: event.target.checked })} type="checkbox" />
          Enable taxes
          <InfoTip label="About taxes">Turns tax collection on for new estimates and invoices. Existing paperwork keeps its original amounts.</InfoTip>
        </label>
        <label className="flex items-center gap-2 text-sm text-fg-muted">
          <input checked={taxes.discountsEnabled} onChange={(event) => setTaxes({ ...taxes, discountsEnabled: event.target.checked })} type="checkbox" />
          Enable discounts
          <InfoTip label="About discounts">Lets you offer fixed or percentage discounts when building estimates and invoices.</InfoTip>
        </label>
      </div>

      <section className="rounded-[8px] border border-[var(--shell-border)] bg-[var(--shell-canvas)] p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-fg">Tax profiles</h3>
            <p className="text-xs text-fg-muted">Named rates applied to estimates and invoices. The default profile is used when none is selected.</p>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={addProfile}>Add profile</Button>
        </div>
        {profiles.length === 0 ? (
          <p className="text-xs text-fg-muted">No profiles yet — add one to charge tax. The legacy single-rate field below still applies when no profile exists.</p>
        ) : (
          <div className="grid gap-2">
            {profiles.map((profile) => (
              <div key={profile.id} className="grid gap-3 rounded-lg bg-[var(--shell-canvas)] p-3 sm:grid-cols-[auto_1fr_auto_auto] sm:items-end">
                <label className="flex items-center gap-1.5 text-xs text-fg-muted sm:pb-2" title="Use as the default profile">
                  <input
                    type="radio"
                    name="default-tax-profile"
                    checked={profile.isDefault}
                    onChange={() => setTaxes({ ...taxes, taxProfiles: profiles.map((p) => ({ ...p, isDefault: p.id === profile.id })) })}
                  />
                  Default
                </label>
                <TextField label="Name" value={profile.name} onChange={(value) => patchProfile(profile.id, { name: value })} />
                <NumberField label="Rate %" value={Math.round((profile.rateBps / 100) * 100) / 100} onChange={(value) => patchProfile(profile.id, { rateBps: Math.max(0, Math.min(10_000, Math.round(value * 100))) })} />
                <Button type="button" size="sm" variant="danger" onClick={() => removeProfile(profile.id)}>Remove</Button>
              </div>
            ))}
          </div>
        )}
        <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextField label="Fallback tax label" info={'Name shown on invoices when no named tax profile applies, e.g. "Sales tax".'} value={taxes.taxLabel} onChange={(value) => setTaxes({ ...taxes, taxLabel: value })} />
          <NumberField label="Fallback rate (basis points)" info="One basis point is 0.01%, so 725 = 7.25%. Used when no named profile applies." value={taxes.defaultTaxRateBps} onChange={(value) => setTaxes({ ...taxes, defaultTaxRateBps: Math.max(0, Math.min(10_000, Math.round(value))) })} />
        </div>
      </section>

      <section className="rounded-[8px] border border-[var(--shell-border)] bg-[var(--shell-canvas)] p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-fg">Saved discounts</h3>
            <p className="text-xs text-fg-muted">Reusable fixed or percentage discounts selectable on estimates and invoices.</p>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={addDiscount}>Add discount</Button>
        </div>
        {discounts.length === 0 ? (
          <p className="text-xs text-fg-muted">No saved discounts yet — add one to offer it from the estimate and invoice editors.</p>
        ) : (
          <div className="grid gap-2">
            {discounts.map((discount) => (
              <div key={discount.id} className="grid gap-3 rounded-lg bg-[var(--shell-canvas)] p-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
                <TextField label="Name" value={discount.name} onChange={(value) => patchDiscount(discount.id, { name: value })} />
                <SelectField label="Type" value={discount.type} onChange={(value) => patchDiscount(discount.id, { type: value as "fixed" | "percent", value: 0 })}>
                  <option value="fixed">Fixed amount</option>
                  <option value="percent">Percent off</option>
                </SelectField>
                {discount.type === "fixed" ? (
                  <NumberField label="Amount $" value={Math.round(discount.value) / 100} onChange={(value) => patchDiscount(discount.id, { value: Math.max(0, Math.round(value * 100)) })} />
                ) : (
                  <NumberField label="Percent %" value={Math.round(discount.value) / 100} onChange={(value) => patchDiscount(discount.id, { value: Math.max(0, Math.min(10_000, Math.round(value * 100))) })} />
                )}
                <Button type="button" size="sm" variant="danger" onClick={() => removeDiscount(discount.id)}>Remove</Button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function NumberingSection({ settings, updateSettings }: SettingsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <TextField label="Invoice prefix" value={settings.numbering.invoicePrefix} onChange={(value) => updateSettings({ ...settings, numbering: { ...settings.numbering, invoicePrefix: value } })} />
      <NumberField label="Next invoice number" info="The number the next invoice will get. Raise it to skip ahead or fix duplicate numbering." value={settings.numbering.invoiceNextNumber} onChange={(value) => updateSettings({ ...settings, numbering: { ...settings.numbering, invoiceNextNumber: value } })} />
      <TextField label="Estimate prefix" value={settings.numbering.estimatePrefix} onChange={(value) => updateSettings({ ...settings, numbering: { ...settings.numbering, estimatePrefix: value } })} />
      <NumberField label="Next estimate number" info="The number the next estimate will get. Raise it to skip ahead or fix duplicate numbering." value={settings.numbering.estimateNextNumber} onChange={(value) => updateSettings({ ...settings, numbering: { ...settings.numbering, estimateNextNumber: value } })} />
    </div>
  );
}

function PortalSection({ settings, updateSettings }: SettingsProps) {
  const set = (key: keyof BusinessSettingsDTO["portal"], value: boolean) =>
    updateSettings({ ...settings, portal: { ...settings.portal, [key]: value } });
  return (
    <CheckboxGrid
      values={settings.portal}
      labels={{
        enabled: "Customer portal enabled",
        showSponsorSlot: "Show sponsor slot when allowed",
        allowEstimateApproval: "Allow estimate approval",
        allowInvoicePayment: "Allow invoice payment",
        allowServiceHistory: "Show service history",
      }}
      onChange={set}
    />
  );
}

function CurrencySection({ settings, updateSettings }: SettingsProps) {
  const currency: CurrencyCode = settings.currency;
  const selectCurrency = (code: string) => updateSettings({ ...settings, currency: code as CurrencyCode });
  const samples = [
    { label: "Invoice total", cents: 42_700 },
    { label: "Partial payment", cents: 10_000 },
    { label: "Small service fee", cents: 1_250 },
  ];
  return (
    <div className="grid gap-6">
      <SelectField label="Display currency" value={currency} onChange={selectCurrency}>
        {CURRENCY_CODES.map((code) => (
          <option key={code} value={code}>
            {code} — {CURRENCY_CATALOG[code].name}
          </option>
        ))}
      </SelectField>
      <section className="rounded-[8px] border border-[var(--shell-border)] bg-[var(--shell-canvas)] p-4">
        <h3 className="text-sm font-semibold text-fg">Formatting preview</h3>
        <p className="mt-1 text-xs text-fg-muted">
          Amounts below show how money renders on estimates, invoices, emails, and payments.
        </p>
        <ul className="mt-3 grid gap-2">
          {samples.map((sample) => (
            <li key={sample.label} className="flex items-center justify-between rounded-lg bg-[var(--shell-canvas)] px-3 py-2 text-sm">
              <span className="text-fg-muted">{sample.label}</span>
              <strong className="text-fg">{formatMoney(sample.cents, currency)}</strong>
            </li>
          ))}
        </ul>
      </section>
      <p className="rounded-lg border border-[var(--shell-border)] bg-[var(--shell-canvas)] p-3 text-sm text-fg-muted">
        Amounts are stored in cents and grouped per the currency's conventions. New organizations start with{" "}
        <strong className="text-fg">{CURRENCY_CATALOG[DEFAULT_CURRENCY].symbol} ({DEFAULT_CURRENCY})</strong> — change it here at any time.
      </p>
    </div>
  );
}

const ROLE_SUMMARY: { role: string; label: string; description: string }[] = [
  { role: "owner", label: "Owner", description: "Full access: settings, team, finances, and every workflow." },
  { role: "dispatcher", label: "Dispatcher", description: "Runs the schedule, dispatch board, jobs, and customer records." },
  { role: "secretary", label: "Secretary", description: "Office records: customers, appointments, invoices, and estimates. Submits expenses and bills but does not approve them." },
  { role: "technician", label: "Technician", description: "Sees and closes out the jobs assigned to them." },
];

/** Pulls { error, hint } out of an ApiError body for inline display. */
function teamErrorMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  const colon = message.indexOf(": ");
  const body = colon >= 0 ? message.slice(colon + 2) : message;
  try {
    const parsed = JSON.parse(body) as { error?: string; hint?: string };
    return parsed.error ? (parsed.hint ? `${parsed.error} ${parsed.hint}` : parsed.error) : message;
  } catch {
    return body || message;
  }
}

/** Inline-editable text/tel/email cell that commits on blur or Enter. */
function EditableField({
  value,
  onSave,
  disabled,
  type = "text",
  placeholder,
  className,
}: {
  value: string;
  onSave: (next: string) => void;
  disabled?: boolean;
  type?: "text" | "email" | "tel";
  placeholder?: string;
  className?: string;
}) {
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setDraft(value);
  }, [value, focused]);

  const commit = () => {
    setFocused(false);
    const next = draft.trim();
    if (next !== value) onSave(next);
  };

  if (disabled) {
    return (
      <span className={className}>
        <span className={value ? "text-fg" : "text-fg-dim"}>{value || "—"}</span>
      </span>
    );
  }

  return (
    <Input
      type={type}
      value={draft}
      placeholder={placeholder}
      className={className}
      onFocus={() => setFocused(true)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setDraft(value);
          e.currentTarget.blur();
        }
      }}
    />
  );
}

function BranchesTab() {
  const [branches, setBranches] = useState<BranchRecordDTO[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [me, setMe] = useState<{ id: string; role: string } | null>(null);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [access, setAccess] = useState<BranchAccessDTO | null>(null);
  const [newBranchName, setNewBranchName] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [savingAccess, setSavingAccess] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.myBranches(), api.users(), api.me()])
      .then(([scope, rows, self]) => {
        if (cancelled) return;
        setBranches(scope.branches);
        setUsers(rows);
        setMe(self);
        const first = rows.find((row) => row.role !== "owner");
        setSelectedUserId(first?.id ?? "");
      })
      .catch((err) => {
        if (!cancelled) setError(teamErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!selectedUserId) {
      setAccess(null);
      return;
    }
    let cancelled = false;
    setError(null);
    api.getBranchAccess(selectedUserId)
      .then((row) => { if (!cancelled) setAccess(row); })
      .catch((err) => { if (!cancelled) setError(teamErrorMessage(err)); });
    return () => { cancelled = true; };
  }, [selectedUserId]);

  const isOwner = me?.role === "owner";
  const manageableUsers = users.filter((row) => row.role !== "owner");

  const refreshBranches = async () => {
    const scope = await api.myBranches();
    setBranches(scope.branches);
  };

  const handleCreateBranch = async (event: React.FormEvent) => {
    event.preventDefault();
    setCreating(true);
    setNotice(null);
    setError(null);
    try {
      const created = await api.createBranch(newBranchName.trim());
      await refreshBranches();
      setNewBranchName("");
      setNotice(`${created.name} is ready.${created.isDefault ? "" : " Assign staff to it below or switch to it from the branch menu."}`);
    } catch (err) {
      setError(teamErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleSaveAccess = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!access) return;
    setSavingAccess(true);
    setNotice(null);
    setError(null);
    try {
      const updated = await api.patchBranchAccess(selectedUserId, {
        branchAccess: access.branchAccess,
        branchIds: access.branchAccess === "specific" ? access.branchIds : [],
      });
      setAccess(updated);
      setNotice("Branch access updated.");
    } catch (err) {
      setError(teamErrorMessage(err));
    } finally {
      setSavingAccess(false);
    }
  };

  if (loading) return <div className="space-y-3">{Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-14 rounded-[8px]" />)}</div>;
  if (!isOwner) return <Card className="border-amber/30 bg-amber/5"><CardContent className="p-4"><p className="text-sm text-fg-muted">Only owners can add branches or change branch access.</p></CardContent></Card>;

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Add a branch</CardTitle>
          <p className="text-sm text-fg-muted">Each company starts with a Main Branch. Add one for every location that works as its own unit.</p>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto]" onSubmit={(event) => void handleCreateBranch(event)}>
            <TextField label="Branch name" name="branchName" value={newBranchName} onChange={setNewBranchName} placeholder="Buea North" />
            <div className="flex items-end">
              <Button type="submit" disabled={creating || !newBranchName.trim()}>{creating ? "Adding…" : "Add branch"}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Company branches</CardTitle>
          <p className="text-sm text-fg-muted">Branch names are unique within a company. The default branch cannot be removed.</p>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow><TableHead>Branch</TableHead><TableHead>URL id</TableHead><TableHead>Status</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {branches.map((branch) => (
              <TableRow key={branch.id}>
                <TableCell className="font-medium">{branch.name}</TableCell>
                <TableCell className="font-mono text-xs text-fg-muted">{branch.id}</TableCell>
                <TableCell>{branch.isDefault ? "Default" : "Active"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>User branch access</CardTitle>
          <p className="text-sm text-fg-muted">Choose all branches or restrict a member to selected branches. Owners always keep access to every branch.</p>
        </CardHeader>
        <CardContent>
          {manageableUsers.length === 0 ? (
            <p className="text-sm text-fg-muted">Add a team member before assigning branch access.</p>
          ) : (
            <form className="grid gap-5" onSubmit={(event) => void handleSaveAccess(event)}>
              <div className="grid gap-4 md:grid-cols-2">
                <SelectField
                  label="Team member"
                  value={selectedUserId}
                  onChange={setSelectedUserId}
                  options={manageableUsers.map((row) => ({ value: row.id, label: `${row.name} · ${row.role}` }))}
                />
                <SelectField
                  label="Access"
                  value={access?.branchAccess ?? "all"}
                  onChange={(value) => setAccess((current) => current ? { ...current, branchAccess: value as BranchAccessDTO["branchAccess"] } : current)}
                  options={[
                    { value: "all", label: "All branches" },
                    { value: "specific", label: "Specific branches" },
                  ]}
                />
              </div>
              {access?.branchAccess === "specific" ? (
                <fieldset className="grid gap-3">
                  <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-fg-dim">Allowed branches</legend>
                  <div className="grid gap-3 md:grid-cols-2">
                    {branches.map((branch) => (
                      <label key={branch.id} className="flex items-center gap-3 rounded-lg border border-[var(--shell-border)] bg-[var(--shell-canvas)] p-3 text-sm text-fg">
                        <Checkbox
                          checked={access.branchIds.includes(branch.id)}
                          onCheckedChange={(checked) => setAccess((current) => {
                            if (!current) return current;
                            const branchIds = checked
                              ? Array.from(new Set([...current.branchIds, branch.id]))
                              : current.branchIds.filter((id) => id !== branch.id);
                            return { ...current, branchIds };
                          })}
                        />
                        {branch.name}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : null}
              <div>
                <Button type="submit" disabled={savingAccess || !access}>{savingAccess ? "Saving…" : "Save branch access"}</Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {(notice || error) && (
        <p aria-live="polite" role={error ? "alert" : "status"} className={`text-sm ${error ? "text-red" : "text-green"}`}>{error ?? notice}</p>
      )}
    </div>
  );
}

function TeamTab() {
  const [users, setUsers] = useState<User[]>([]);
  const [me, setMe] = useState<{ id: string; role: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"dispatcher" | "secretary" | "technician">("technician");
  const [inviting, setInviting] = useState(false);
  const [createdMember, setCreatedMember] = useState<CreateTeamMemberResponseDTO | null>(null);
  const [showCreatedDialog, setShowCreatedDialog] = useState(false);
  const passwordPreview = inviteName.trim() ? buildTeamMemberDefaultPassword(inviteName) : null;

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.users(), api.me()])
      .then(([rows, self]) => {
        if (cancelled) return;
        setUsers(rows);
        setMe(self);
      })
      .catch(() => { if (!cancelled) setError("Failed to load the team."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const isOwner = me?.role === "owner";
  const activeOwners = users.filter((u) => u.role === "owner");
  const isLastOwner = (u: User) => u.role === "owner" && activeOwners.length === 1;

  const roleDisabledReason = (u: User) => {
    if (u.id === me?.id) return "You cannot change your own role. Ask another owner.";
    if (isLastOwner(u)) return "The final owner cannot be demoted. Promote another team member first.";
    return undefined;
  };
  const deleteDisabledReason = (u: User) => {
    if (u.id === me?.id) return "You cannot remove your own account. Another owner must do it.";
    if (isLastOwner(u)) return "The final owner cannot be removed. Promote another team member first.";
    return undefined;
  };

  const handleRoleChange = async (id: string, role: string) => {
    setSavingId(id);
    setNotice(null);
    setError(null);
    try {
      await api.patchUser(id, { role });
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, role } : u)));
    } catch (err) {
      setError(teamErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  const handleUserPatch = async (
    id: string,
    patch: { name?: string; email?: string; phone?: string | null; title?: string | null; about?: string | null },
  ) => {
    setSavingId(id);
    setNotice(null);
    setError(null);
    try {
      const updated = await api.patchUser(id, patch);
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...updated } : u)));
      setNotice("Team member updated.");
    } catch (err) {
      setError(teamErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setConfirmDelete(null);
    setNotice(null);
    setError(null);
    try {
      await api.deleteUser(id);
      setUsers((prev) => prev.filter((u) => u.id !== id));
    } catch (err) {
      setError(teamErrorMessage(err));
    }
  };

  const handleAvatarChange = async (id: string, file: File) => {
    setSavingId(id);
    setNotice(null);
    setError(null);
    try {
      const updated = await api.uploadUserAvatar(id, file);
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...updated } : u)));
      setNotice("Profile picture updated.");
    } catch (err) {
      setError(teamErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  const handleAvatarRemove = async (id: string) => {
    setSavingId(id);
    setNotice(null);
    setError(null);
    try {
      const updated = await api.deleteUserAvatar(id);
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...updated } : u)));
      setNotice("Profile picture removed.");
    } catch (err) {
      setError(teamErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  const handleInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    setInviting(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api.createTeamMember({
        name: inviteName.trim(),
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setUsers((prev) => [...prev, result.user]);
      setCreatedMember(result);
      setShowCreatedDialog(true);
      setInviteName("");
      setInviteEmail("");
      setInviteRole("technician");
    } catch (err) {
      setError(teamErrorMessage(err));
    } finally {
      setInviting(false);
    }
  };

  if (loading) return <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-[8px]" />)}</div>;
  if (error && users.length === 0) return <Card className="border-red/30 bg-red/5"><CardContent className="p-4"><p className="text-sm text-red">{error}</p></CardContent></Card>;

  return (
    <div className="grid gap-6">
      <TeamMemberCreatedDialog
        open={showCreatedDialog}
        result={createdMember}
        onClose={() => {
          setShowCreatedDialog(false);
          setCreatedMember(null);
        }}
      />

      {isOwner ? (
        <Card>
          <CardHeader>
            <CardTitle>Add team member</CardTitle>
            <p className="text-sm text-fg-muted">
              Creates a dispatcher or technician account with a temporary password ({`firstname@${new Date().getFullYear()}`}).
              They must set a new password when they first sign in.
            </p>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4 md:grid-cols-2" onSubmit={(event) => void handleInvite(event)}>
              <TextField label="Full name" name="memberName" value={inviteName} onChange={setInviteName} placeholder="Grace Nkweta" />
              <TextField label="Email" name="memberEmail" type="email" autoComplete="email" value={inviteEmail} onChange={setInviteEmail} placeholder="grace@company.com" />
              <div className="md:col-span-2">
                <SelectField
                  label="Role"
                  value={inviteRole}
                  onChange={(value) => setInviteRole(value as "dispatcher" | "secretary" | "technician")}
                  options={[
                    { value: "technician", label: "Technician — field app & assigned jobs" },
                    { value: "secretary", label: "Secretary — office records, invoices & estimates" },
                    { value: "dispatcher", label: "Dispatcher — schedule, dispatch, customers" },
                  ]}
                />
              </div>
              {passwordPreview ? (
                <p className="md:col-span-2 rounded-lg border border-[var(--shell-border)] bg-[var(--shell-canvas)] px-3 py-2 text-sm text-fg-muted">
                  Temporary password will be <span className="font-mono font-semibold text-fg">{passwordPreview}</span> — copy and share after adding.
                </p>
              ) : null}
              <div className="md:col-span-2">
                <Button type="submit" disabled={inviting || !inviteName.trim() || !inviteEmail.trim()}>
                  {inviting ? "Adding…" : "Add team member"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Roles & permissions</CardTitle>
          <p className="text-sm text-fg-muted">Only owners can change roles or remove team members. The final owner can never be demoted or removed, and you cannot change your own role.</p>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {ROLE_SUMMARY.map((role) => (
            <div key={role.role} className="rounded-lg border border-[var(--shell-border)] bg-[var(--shell-canvas)] p-3">
              <p className="text-sm font-semibold text-fg">{role.label}</p>
              <p className="mt-1 text-xs text-fg-muted">{role.description}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow><TableHead>Name</TableHead><TableHead>Job title</TableHead><TableHead>Email</TableHead><TableHead>Phone</TableHead><TableHead>Role</TableHead><TableHead className="w-24">Actions</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {users.map((u) => {
              const roleReason = roleDisabledReason(u);
              const deleteReason = deleteDisabledReason(u);
              const isSelf = u.id === me?.id;
              return (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-3">
                      {isOwner ? (
                        <label
                          className="relative cursor-pointer"
                          title={savingId === u.id ? "Saving…" : "Change profile picture"}
                          aria-label={`Change ${u.name}'s profile picture`}
                        >
                          <UserAvatar name={u.name} src={u.profilePictureUrl} className="h-10 w-10" />
                          <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--shell-border)] bg-surface-300 text-[10px] text-fg-muted">
                            ✎
                          </span>
                          <input
                            type="file"
                            hidden
                            accept="image/png,image/jpeg,image/webp"
                            disabled={savingId === u.id}
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              if (file) void handleAvatarChange(u.id, file);
                              event.currentTarget.value = "";
                            }}
                          />
                        </label>
                      ) : (
                        <UserAvatar name={u.name} src={u.profilePictureUrl} className="h-10 w-10" />
                      )}
                      <div className="min-w-0">
                        {isOwner ? (
                          <EditableField
                            value={u.name}
                            onSave={(v) => handleUserPatch(u.id, { name: v })}
                            placeholder="Full name"
                            className="h-8 w-full min-w-40"
                          />
                        ) : (
                          <span className="text-fg">{u.name}</span>
                        )}
                        {isSelf ? <span className="ml-2 rounded-full bg-accent/15 px-2 py-0.5 text-xs font-medium text-accent">You</span> : null}
                        {isOwner && u.profilePictureUrl ? (
                          <button
                            type="button"
                            onClick={() => handleAvatarRemove(u.id)}
                            disabled={savingId === u.id}
                            className="mt-1 block text-[10px] font-medium text-fg-dim underline-offset-2 hover:text-destructive hover:underline disabled:opacity-50"
                          >
                            Remove photo
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {isOwner ? (
                      <EditableField
                        value={u.title ?? ""}
                        onSave={(v) => handleUserPatch(u.id, { title: v || null })}
                        placeholder="Job title (optional)"
                        className="h-8 w-full min-w-36 text-fg-muted"
                      />
                    ) : (
                      <span className="text-fg-muted">{u.title ?? "—"}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {isOwner ? (
                      <EditableField
                        type="email"
                        value={u.email}
                        onSave={(v) => handleUserPatch(u.id, { email: v })}
                        placeholder="email@company.com"
                        className="h-8 w-full min-w-48 text-fg-muted"
                      />
                    ) : (
                      <span className="text-fg-muted">{u.email}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {isOwner ? (
                      <EditableField
                        type="tel"
                        value={u.phone ?? ""}
                        onSave={(v) => handleUserPatch(u.id, { phone: v || null })}
                        placeholder="e.g. 651 385 746"
                        className="h-8 w-full min-w-36 text-fg-muted"
                      />
                    ) : (
                      <span className="text-fg-muted">{u.phone ?? "—"}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <FormSelect
                      value={u.role}
                      onChange={(value) => handleRoleChange(u.id, value)}
                      disabled={savingId === u.id || Boolean(roleReason)}
                      size="sm"
                      triggerClassName="h-8 text-xs"
                      options={[
                        { value: "owner", label: "Owner" },
                        { value: "dispatcher", label: "Dispatcher" },
                        { value: "secretary", label: "Secretary" },
                        { value: "technician", label: "Technician" },
                      ]}
                    />
                    {roleReason ? <p className="mt-1 max-w-56 text-xs text-fg-dim">{roleReason}</p> : null}
                  </TableCell>
                  <TableCell>
                    {confirmDelete === u.id ? (
                      <div className="flex gap-2">
                        <Button type="button" size="sm" variant="danger" onClick={() => handleDelete(u.id)}>Confirm</Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmDelete(null)}>Cancel</Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-fg-muted hover:text-destructive"
                        onClick={() => setConfirmDelete(u.id)}
                        disabled={Boolean(deleteReason)}
                        title={deleteReason}
                      >
                        Delete
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      {(notice || error) && (
        <p aria-live="polite" role={error ? "alert" : "status"} className={`text-sm ${error ? "text-red" : "text-green"}`}>{error ?? notice}</p>
      )}
    </div>
  );
}

function SettingsPreview({ form, tab }: { form: OrgSettingsDTO; tab: Exclude<Tab, "team" | "branches"> }) {
  if (tab === "invoice" || tab === "estimate") {
    const invoiceHtml = invoiceDocumentHtml({
      invoice: {
        number: `${form.businessSettings.numbering.invoicePrefix}-${form.businessSettings.numbering.invoiceNextNumber}`,
        status: "sent",
        total: 42_700,
        dueAt: new Date(Date.now() + form.businessSettings.invoice.netDays * 86_400_000).toISOString(),
        createdAt: new Date().toISOString(),
        payments: [{ amount: 10_000 }],
      },
      customer: { name: "Taylor Morgan", email: "taylor@example.test", phone: "(515) 555-0142" },
      job: { title: "Refrigerator cooling repair", description: "Replaced the failed evaporator fan and confirmed normal cabinet temperature." },
      lineItems: [
        { description: "Diagnostic visit", quantity: 1, unitPrice: 12_900 },
        { description: "Evaporator fan motor", quantity: 1, unitPrice: 21_900 },
        { description: "Installation labor", quantity: 1, unitPrice: 7_900 },
      ],
      org: form,
    });
    const optionLabels = form.businessSettings.estimate.optionLabels;
    const estimateOptions = [
      { id: "good", label: optionLabels[0] || "Good", lineItems: [{ description: "Repair failed fan motor", quantity: 1, unitPrice: 34_800 }] },
      { id: "better", label: optionLabels[1] || "Better", lineItems: [{ description: "Fan motor repair plus maintenance", quantity: 1, unitPrice: 42_700 }] },
      { id: "best", label: optionLabels[2] || "Best", lineItems: [{ description: "Premium repair with extended coverage", quantity: 1, unitPrice: 58_900 }] },
    ];
    const estimateBase = {
      id: "settings-preview-estimate",
      number: `${form.businessSettings.numbering.estimatePrefix}-${form.businessSettings.numbering.estimateNextNumber}`,
      total: estimateOptions[0].lineItems[0].unitPrice,
      accepted: false,
      status: "sent",
      expiresAt: new Date(Date.now() + form.businessSettings.estimate.expirationDays * 86_400_000).toISOString(),
      createdAt: new Date().toISOString(),
      options: estimateOptions,
    };
    const estimateVariants = estimateOptions.map((option) => ({
      id: option.id,
      label: option.label,
      html: estimateDocumentHtml({
        estimate: { ...estimateBase, selectedOptionId: option.id },
        customer: { name: "Taylor Morgan", email: "taylor@example.test", phone: "(515) 555-0142" },
        job: { title: "Refrigerator cooling repair", description: "Choose the repair scope that fits the customer’s needs." },
        lineItems: estimateOptions[0].lineItems,
        org: form,
      }),
    }));
    const documents: DocumentPreviewItem[] = [
      { id: "invoice", label: "Invoice", html: invoiceHtml },
      { id: "estimate", label: "Estimate", html: estimateVariants[0].html, variants: estimateVariants },
    ];
    return <DocumentPreviewWorkbench documents={documents} initialDocumentId={tab} compact fileName={`${tab}-preview.html`} />;
  }

  const workDays = WORK_DAYS.filter(([value]) => form.businessSettings.businessHours.workDays.includes(value)).map(([, label]) => label).join(", ");
  return (
    <section className="overflow-hidden rounded-[8px] border border-[var(--shell-border)] bg-[var(--shell-panel)]">
      <header className="border-b border-[var(--shell-border)] px-4 py-3">
        <h3 className="text-sm font-medium text-fg">{tab === "hours" || tab === "areas" ? "Operations summary" : "Live preview"}</h3>
        <p className="mt-0.5 text-xs text-fg-muted">What customers and staff see with the current settings.</p>
      </header>
      <div className="p-4">
        <div className="rounded-[8px] border border-[var(--shell-border)] bg-[var(--shell-canvas)] p-4">
          <div className="flex items-center gap-3 border-b border-[var(--shell-border)] pb-4">
            <div className="grid h-10 w-10 place-items-center rounded-[8px] text-xs font-bold text-white" style={{ background: form.brandColor }}>{form.name.slice(0, 2).toUpperCase()}</div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-fg">{form.name}</p>
              <p className="truncate text-xs text-fg-muted">{form.publicPhone || "No phone"} · {form.publicEmail || "No email"}</p>
            </div>
          </div>
          {tab === "hours" ? (
            <div className="mt-4 grid gap-2 text-sm text-fg-muted">
              <p><strong className="text-fg">Work days:</strong> {workDays || "None selected"}</p>
              <p><strong className="text-fg">Hours:</strong> {form.businessSettings.businessHours.startTime}–{form.businessSettings.businessHours.endTime}</p>
              <p><strong className="text-fg">Timezone:</strong> {form.businessSettings.businessHours.timezone}</p>
            </div>
          ) : tab === "areas" ? (
            <div className="mt-4 text-sm text-fg-muted">
              <p><strong className="text-fg">{form.businessSettings.serviceAreas.length}</strong> configured service areas</p>
              <p className="mt-2 break-words">{form.businessSettings.serviceAreas.join(", ") || "No service areas added yet."}</p>
            </div>
          ) : tab === "payments" ? (
            <div className="mt-4 grid gap-2 text-sm text-fg-muted">
              <p><strong className="text-fg">Online payments:</strong> {form.businessSettings.payments.onlinePaymentsEnabled ? "enabled" : "disabled"}</p>
              <p><strong className="text-fg">Manual methods:</strong> {[
                form.businessSettings.payments.allowManualCash ? "Cash" : null,
                form.businessSettings.payments.allowManualCheck ? "Check" : null,
                form.businessSettings.payments.allowManualCard ? "Card" : null,
              ].filter(Boolean).join(", ") || "none enabled"}</p>
              <p><strong className="text-fg">Partial payments:</strong> {form.businessSettings.payments.allowPartialPayments ? "allowed" : "blocked — full balance required"}</p>
              <p><strong className="text-fg">Tips:</strong> {form.businessSettings.payments.tipsEnabled ? "enabled" : "disabled"}</p>
            </div>
          ) : tab === "currency" ? (
            <div className="mt-4 grid gap-2 text-sm text-fg-muted">
              <p><strong className="text-fg">Currency:</strong> {form.businessSettings.currency} — {CURRENCY_CATALOG[form.businessSettings.currency].name}</p>
              <p><strong className="text-fg">Sample invoice:</strong> {formatMoney(42_700, form.businessSettings.currency)}</p>
              <p><strong className="text-fg">Sample balance due:</strong> {formatMoney(32_700, form.businessSettings.currency)}</p>
              <p><strong className="text-fg">Sample payment:</strong> {formatMoney(10_000, form.businessSettings.currency)}</p>
            </div>
          ) : (
            <div className="mt-4 grid gap-2 text-xs text-fg-muted">
              <p>Invoice terms: {form.businessSettings.invoice.dueTerm === "net_days" ? `Net ${form.businessSettings.invoice.netDays}` : form.businessSettings.invoice.dueTerm.replaceAll("_", " ")}</p>
              <p>Invoice number: {form.businessSettings.numbering.invoicePrefix}-{form.businessSettings.numbering.invoiceNextNumber}</p>
              <p>Estimate: expires in {form.businessSettings.estimate.expirationDays} days · {form.businessSettings.estimate.approvalMode.replaceAll("_", " ")}</p>
              <p>Payments: {form.businessSettings.payments.onlinePaymentsEnabled ? "online enabled" : "manual only"} · partial {form.businessSettings.payments.allowPartialPayments ? "allowed" : "blocked"}</p>
              <p>Tax: {form.businessSettings.taxes.taxEnabled ? `${form.businessSettings.taxes.taxLabel} ${form.businessSettings.taxes.defaultTaxRateBps / 100}%` : "disabled"}</p>
              <p>Portal: {form.businessSettings.portal.enabled ? "enabled" : "disabled"} · sponsor slot {form.businessSettings.portal.showSponsorSlot ? "allowed" : "hidden"}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function FieldLabel({ label, info }: { label: React.ReactNode; info?: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1">
      {label}
      {info ? <InfoTip label={`About ${label}`}>{info}</InfoTip> : null}
    </span>
  );
}

function TextField({ label, value, onChange, placeholder, info, ...inputProps }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  info?: React.ReactNode;
} & Pick<React.InputHTMLAttributes<HTMLInputElement>, "name" | "type" | "autoComplete">) {
  return (
    <label className="grid gap-1.5 text-sm font-medium text-fg">
      <FieldLabel label={label} info={info} />
      <Input {...inputProps} className={fieldControl} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
    </label>
  );
}

function NumberField({ label, value, onChange, info }: { label: string; value: number; onChange: (value: number) => void; info?: React.ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium text-fg">
      <FieldLabel label={label} info={info} />
      <Input type="number" className={fieldControl} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

function TextArea({ label, value, onChange, info }: { label: string; value: string; onChange: (value: string) => void; info?: React.ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm text-fg-muted md:col-span-2">
      <FieldLabel label={label} info={info} />
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={4}
        className="min-h-24 rounded-[4px] border border-[var(--shell-border)] bg-[var(--shell-panel)] px-3 py-2 text-sm text-fg transition-colors placeholder:text-fg-dim hover:border-fg-muted focus-visible:border-[var(--shell-focus)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--shell-focus)]"
      />
    </label>
  );
}

function optionsFromChildren(children: React.ReactNode): FormSelectOption[] {
  return React.Children.toArray(children).flatMap((child) => {
    if (!React.isValidElement<{ value?: string; children?: React.ReactNode; disabled?: boolean }>(child)) {
      return [];
    }
    if (child.type !== "option") return [];
    return [{
      value: String(child.props.value ?? ""),
      label: child.props.children ?? child.props.value ?? "",
      disabled: child.props.disabled,
    }];
  });
}

function SelectField({
  label,
  value,
  onChange,
  children,
  options,
  info,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children?: React.ReactNode;
  options?: FormSelectOption[];
  info?: React.ReactNode;
}) {
  const id = React.useId();
  const resolved = options ?? optionsFromChildren(children);
  const allowEmpty = resolved.some((option) => option.value === "");

  return (
    <div className="grid gap-1.5 text-sm font-medium text-fg">
      <FieldLabel label={<label htmlFor={id}>{label}</label>} info={info} />
      <FormSelect
        id={id}
        value={value}
        onChange={onChange}
        options={resolved.filter((option) => option.value !== "")}
        allowEmpty={allowEmpty}
        emptyLabel={
          resolved.find((option) => option.value === "")?.label?.toString() ?? undefined
        }
      />
    </div>
  );
}

function CheckboxGrid<T extends object>({ values, labels, onChange }: { values: T; labels: { [K in keyof T]: string }; onChange: (key: keyof T, value: boolean) => void }) {
  return (
    <div className="grid grid-cols-1 gap-1 rounded-[8px] border border-[var(--shell-border)] p-2 md:grid-cols-2">
      {(Object.keys(labels) as (keyof T)[]).map((key) => (
        <label key={String(key)} className="flex min-h-10 cursor-pointer items-center gap-3 rounded-[4px] px-3 py-2 text-sm text-fg-muted transition-colors hover:bg-[var(--shell-canvas)] hover:text-fg">
          <input
            type="checkbox"
            className="size-4 shrink-0 accent-[#1a73e8] dark:accent-[#8ab4f8]"
            checked={Boolean(values[key])}
            onChange={(event) => onChange(key, event.target.checked)}
          />
          <span>{labels[key]}</span>
        </label>
      ))}
    </div>
  );
}

function VisibilityGroup<T extends object>({ title, values, labels, onChange }: { title: string; values: T; labels: { [K in keyof T]: string }; onChange: (values: T) => void }) {
  return (
    <div className="md:col-span-2">
      <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.1em] text-fg-dim">{title}</p>
      <CheckboxGrid values={values} labels={labels} onChange={(key, value) => onChange({ ...values, [key]: value })} />
    </div>
  );
}

function splitCsv(value: string) {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}
