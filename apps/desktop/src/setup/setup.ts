import type { BranchList, SetupState } from "../main/ipc.types.js";
import type { SyncProgress } from "../main/desktop-sync.types.js";
import type { StepId } from "./setup.types.js";

const bridge = window.nnactSetup;
const stepEl = document.getElementById("step") as HTMLElement;
const dotsEl = document.querySelector(".dots") as HTMLOListElement;
const PROGRESS_STEPS: StepId[] = ["welcome", "signin", "branch", "download", "ready"];

const VAN = `<svg class="van" viewBox="0 0 92 52" aria-hidden="true">
  <rect x="4" y="10" width="58" height="30" rx="5" fill="#ffd400"/>
  <path d="M62 18h14l10 12v10H62z" fill="#ffd400"/>
  <path d="M65 21h10l7 9H65z" fill="#cfe8f5"/>
  <rect x="10" y="16" width="18" height="10" rx="2" fill="#cfe8f5"/>
  <rect x="4" y="30" width="82" height="4" fill="#151515" opacity=".12"/>
  <text x="33" y="28" font-family="Segoe UI,sans-serif" font-size="8" font-weight="700" fill="#151515" text-anchor="middle">NNACT</text>
  <circle cx="22" cy="42" r="7" fill="#151515"/><circle cx="22" cy="42" r="3" fill="#e7e4dc"/>
  <circle cx="70" cy="42" r="7" fill="#151515"/><circle cx="70" cy="42" r="3" fill="#e7e4dc"/>
</svg>`;

let state: SetupState;

function h(html: string): void {
  stepEl.innerHTML = html;
  // Restart the entrance animation on each step.
  stepEl.style.animation = "none";
  void stepEl.offsetWidth;
  stepEl.style.animation = "";
  const focusTarget = stepEl.querySelector<HTMLElement>("[data-autofocus]") ?? stepEl.querySelector<HTMLElement>("h1");
  focusTarget?.setAttribute("tabindex", focusTarget.tagName === "H1" ? "-1" : "0");
  focusTarget?.focus();
}

function escapeText(value: string): string {
  const span = document.createElement("span");
  span.textContent = value;
  return span.innerHTML;
}

function markProgress(step: StepId): void {
  const at = PROGRESS_STEPS.indexOf(step === "server" ? "welcome" : step);
  dotsEl.innerHTML = PROGRESS_STEPS.map((_, index) => {
    if (index === at) return `<li aria-current="step"><span class="sr-only">Step ${index + 1} of ${PROGRESS_STEPS.length}</span></li>`;
    return `<li${index < at ? ' data-state="done"' : ""}></li>`;
  }).join("");
}

function on(selector: string, handler: () => void): void {
  stepEl.querySelector(selector)?.addEventListener("click", handler);
}

function show(step: StepId): void {
  markProgress(step);
  if (step === "welcome") welcome();
  else if (step === "server") server();
  else if (step === "signin") signIn();
  else if (step === "branch") void branch();
  else if (step === "download") void download();
  else ready();
}

function welcome(): void {
  h(`<h1>Welcome to NNACT Pro</h1>
    <p>Run your company from this computer, even when the internet drops. Setup takes a minute: sign in with your browser, pick your branch, and we'll bring your data here.</p>
    <div class="server">Connecting to <strong>${escapeText(state.serverHost)}</strong> <button type="button" id="change-server">Change</button></div>
    <div class="actions"><button type="button" class="primary" id="next" data-autofocus>Get started</button></div>`);
  on("#change-server", () => show("server"));
  on("#next", () => show(state.signedIn ? "branch" : "signin"));
}

function server(): void {
  h(`<h1>Your company's server</h1>
    <p>Only change this if your company runs NNACT Pro on its own server. Your administrator has the addresses.</p>
    <form id="server-form" novalidate>
      <label class="field">Console address<input name="web" type="url" inputmode="url" autocomplete="url" required placeholder="https://pro.example.com" data-autofocus /></label>
      <label class="field">API address<input name="api" type="url" inputmode="url" required placeholder="https://api.pro.example.com" /></label>
      <p class="message" id="message" role="status"></p>
      <div class="actions"><button type="button" class="quiet" id="back">Back</button><button type="submit" class="primary">Save</button></div>
    </form>`);
  on("#back", () => show("welcome"));
  stepEl.querySelector("#server-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.target as HTMLFormElement);
    const result = await bridge.setServer(String(form.get("web") ?? ""), String(form.get("api") ?? ""));
    const message = stepEl.querySelector("#message") as HTMLElement;
    if (!result.ok) {
      message.dataset.tone = "error";
      message.textContent = result.error;
      return;
    }
    state = await bridge.state();
    show("welcome");
  });
}

const SIGN_IN_ERRORS: Record<string, string> = {
  cancelled: "Sign-in was cancelled.",
  declined: "Sign-in was cancelled in the browser. Nothing was shared.",
  timeout: "We didn't hear back from your browser. Try again.",
  exchange_failed: "That sign-in didn't go through. Try again.",
  offline: "We couldn't reach NNACT Pro. Signing in the first time needs the internet.",
};

function signIn(error?: string): void {
  h(`<h1>Sign in with your browser</h1>
    <p>Your browser opens NNACT Pro, where you sign in as usual and approve <strong>${escapeText(state.deviceName)}</strong>. Your password never passes through this app.</p>
    ${error ? `<p class="message" data-tone="error" role="alert">${escapeText(error)}</p>` : ""}
    <div class="actions"><button type="button" class="quiet" id="back">Back</button><button type="button" class="primary" id="go" data-autofocus>Sign in with browser</button></div>`);
  on("#back", () => show("welcome"));
  on("#go", async () => {
    h(`<h1>Finish in your browser</h1>
      <p>Approve the sign-in in the browser tab that just opened, then come back here.</p>
      <div class="waiting"><span class="spinner" aria-hidden="true"></span>Waiting for your browser…</div>
      <div class="actions"><button type="button" class="quiet" id="cancel">Cancel</button></div>`);
    on("#cancel", () => void bridge.cancelSignIn());
    const outcome = await bridge.signIn();
    if (outcome.ok) {
      state = await bridge.state();
      show("branch");
    } else {
      signIn(SIGN_IN_ERRORS[outcome.reason]);
    }
  });
}

async function branch(): Promise<void> {
  h(`<h1>Choose your branch</h1><div class="waiting"><span class="spinner" aria-hidden="true"></span>Loading your branches…</div>`);
  let list: BranchList;
  try {
    list = await bridge.branches();
  } catch {
    h(`<h1>Choose your branch</h1>
      <p class="message" data-tone="error" role="alert">We couldn't load your branches. Check your connection.</p>
      <div class="actions"><button type="button" class="primary" id="retry" data-autofocus>Try again</button></div>`);
    on("#retry", () => void branch());
    return;
  }
  if (list.branches.length === 1 && list.branches[0]) {
    await bridge.chooseBranch(list.branches[0].publicId);
    state = await bridge.state();
    show("download");
    return;
  }
  const items = list.branches
    .map(
      (item, index) => `<li><label><input type="radio" name="branch" value="${escapeText(item.publicId)}"${item.isDefault || (index === 0 && !list.branches.some((b) => b.isDefault)) ? " checked" : ""} />
        <span>${escapeText(item.name)}</span>${item.isDefault ? "<small>Your usual branch</small>" : ""}</label></li>`,
    )
    .join("");
  h(`<h1>Choose your branch</h1>
    <p>This computer keeps <strong>${escapeText(list.orgName)}</strong>'s data for one branch, so it works offline. You can switch later.</p>
    <form id="branch-form"><fieldset class="plain"><legend class="sr-only">Branch</legend><ul class="branches">${items}</ul></fieldset>
    <div class="actions"><button type="submit" class="primary" data-autofocus>Continue</button></div></form>`);
  stepEl.querySelector("#branch-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const chosen = new FormData(event.target as HTMLFormElement).get("branch");
    if (typeof chosen !== "string") return;
    await bridge.chooseBranch(chosen);
    state = await bridge.state();
    show("download");
  });
}

/** Rows rarely reveal a total up front, so progress eases toward the flag and lands on "done". */
function progressFraction(progress: SyncProgress): number {
  if (progress.phase === "done") return 1;
  return Math.min(0.9, 1 - Math.exp(-progress.pulled / 400) * 0.92);
}

async function download(): Promise<void> {
  h(`<h1>Bringing your data here</h1>
    <p>Downloading <strong>${escapeText(state.branchName ?? "your branch")}</strong> so you can keep working without the internet.</p>
    <div class="road">${VAN}<span class="flag">Ready</span></div>
    <div class="count" id="count" role="status" aria-live="polite">Starting…</div>`);
  const road = stepEl.querySelector(".road") as HTMLElement;
  const van = road.querySelector(".van") as SVGElement;
  const count = stepEl.querySelector("#count") as HTMLElement;
  road.style.setProperty("--progress", "0.04");
  van.dataset.moving = "true";
  const stop = bridge.onProgress((progress) => {
    road.style.setProperty("--progress", String(progressFraction(progress)));
    count.textContent = progress.phase === "uploading" ? "Sending your changes…" : `${progress.pulled.toLocaleString()} records received`;
  });
  const result = await bridge.download();
  stop();
  van.dataset.moving = "false";
  if (result.phase === "done") {
    road.style.setProperty("--progress", "1");
    count.textContent = `${result.pulled.toLocaleString()} records ready on this computer`;
    setTimeout(() => show("ready"), 900);
    return;
  }
  const reason = result.phase === "offline" ? "The connection dropped. We'll pick up where we stopped." : (result.message ?? "Something interrupted the download.");
  count.insertAdjacentHTML(
    "afterend",
    `<p class="message" data-tone="error" role="alert">${escapeText(reason)}</p><div class="actions"><button type="button" class="primary" id="retry" data-autofocus>Try again</button></div>`,
  );
  on("#retry", () => void download());
}

function ready(): void {
  h(`<h1>You're all set${state.personName ? `, ${escapeText(state.personName.split(" ")[0] ?? "")}` : ""}</h1>
    <p>${escapeText(state.branchName ?? "Your branch")} is on this computer. When the internet drops, keep working: your changes wait here and sync on their own when you're back online.</p>
    <div class="actions"><button type="button" class="primary" id="open" data-autofocus>Open NNACT Pro</button></div>`);
  on("#open", () => void bridge.finish());
}

void bridge.state().then((initial) => {
  state = initial;
  show("welcome");
});
