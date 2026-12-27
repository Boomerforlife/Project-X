"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { ExamId } from "@/contracts";
import { TierBadge } from "@/components/billing/TierBadge";
import { LevelMark } from "@/components/xp/LevelPanel";
import { PixelBar } from "@/components/ui/Primitives";
import { ThemeToggle } from "@/components/theme/Theme";
import { Icon, type IconName } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { COPY } from "@/lib/copy";
import { signOut, updateUser, useDemo } from "@/lib/demo/store";
import { referralsEnabled } from "@/lib/api/referrals";
import { useAuthStatus } from "@/lib/session/store";
import { EXAMS } from "@/lib/exams";
import { level, xpState } from "@/lib/demo/progress";
import type { DemoState } from "@/lib/demo/types";
import { routes } from "@/lib/routes";
import { availableExams } from "@/lib/session/exams";
import { DATA_SOURCE } from "@/lib/site";
import { isDashboardPath, startSiteTour } from "@/lib/tour/steps";
import { ALL_EXAMS_LINK, examSections, isActive, navItems, tabItems, type AuthView, type ExamSection, type NavItem, type NavTrack } from "./nav";

const SIGNUP_LABEL = DATA_SOURCE === "api" ? "Sign up" : "Try the demo";
const SIGN_OUT_LABEL = DATA_SOURCE === "mock" ? "Sign out of demo" : "Sign out";

/** Auth state as the header sees it: "loading" until the session is known (render only what is true for everyone). */
export function useAuthView() {
  const s = useDemo();
  const view: AuthView = s === null ? "loading" : s.user ? "signedIn" : "signedOut";
  const track: NavTrack = s?.user ? (s.user.cuet ? "cuet" : EXAMS[s.user.exam].track) : "jee";
  return { s, view, track } as const;
}

/** Where a sign-in should come back to: the current page, except the landing and auth pages. */
function useReturnPath(): string | null {
  const pathname = usePathname() ?? "/";
  if (pathname === "/" || /^\/(login|signup|onboarding)\//.test(pathname)) return null;
  return pathname;
}

export function DesktopNav({ hidden = [] }: { hidden?: readonly string[] }) {
  const pathname = usePathname() ?? "/";
  const { view, track } = useAuthView();
  const nav = navItems(view, { track });
  return (
    <ul className="hidden items-center lg:flex xl:gap-0.5">
      {nav.filter((item) => !item.menuOnly).map((item) => {
        // Progress also lights up on the leaderboard, which is reached from its level mark (as on the phone tab bar).
        const match = item.id === "progress" ? [...item.match, "/leaderboard"] : item.match;
        const active = isActive(pathname, match, nav);
        const accent = item.id === "accelerated";
        if (item.examsMenu) return <li key={item.id}><ExamsMenu label={item.label} sections={examSections(hidden)} active={active} pathname={pathname} /></li>;
        return (
          <li key={item.id}>
            <Link
              href={item.href}
              data-tour={`nav-${item.id}`}
              aria-current={active ? "page" : undefined}
              aria-label={item.short ? item.label : undefined}
              title={item.short ? item.label : undefined}
              className={cn(
                "relative block whitespace-nowrap rounded-md px-1 py-2 text-sm transition-colors min-[1100px]:px-1.5 xl:px-2",
                accent ? "font-medium text-plus hover:opacity-80" : active ? "text-fg" : "text-fg-muted hover:text-fg",
              )}
            >
              {item.short ? (
                <>
                  <span className="xl:hidden">{item.short}</span>
                  <span className="hidden xl:inline">{item.label}</span>
                </>
              ) : (
                item.label
              )}
              {active && <span aria-hidden className={cn("absolute inset-x-1.5 -bottom-[10px] h-0.5 xl:inset-x-2", accent ? "bg-plus" : "bg-fg")} />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * "Entrance exams" in the desktop header: a disclosure listing every live exam section with its chapter-practice and
 * past-paper links. The panel stays in the HTML while closed (`hidden`), so crawlers see every exam's links.
 */
function ExamsMenu({ label, sections, active, pathname }: { label: string; sections: ExamSection[]; active: boolean; pathname: string }) {
  const { open, setOpen, ref, btn } = usePopover();
  const id = useId();
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }
  return (
    <div ref={ref} className="relative">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={cn("relative flex items-center gap-1 rounded-md px-3 py-2 text-sm transition-colors", active || open ? "text-fg" : "text-fg-muted hover:text-fg")}
      >
        {label}
        <Icon name="chevronDown" className={cn("size-3.5 text-fg-muted transition-transform motion-reduce:transition-none", open && "rotate-180")} />
        {active && <span aria-hidden className="absolute inset-x-3 -bottom-[13px] h-0.5 bg-fg" />}
      </button>
      <div id={id} hidden={!open} className="rise absolute left-0 top-12 z-50 w-[25rem] rounded-xl border border-line-strong bg-surface p-1.5 shadow-[var(--shadow-pop)]">
        <ul className="flex flex-col">
          {sections.map((s) => (
            <li key={s.id} className="rounded-lg px-3 py-2.5 [&+&]:border-t [&+&]:border-line">
              <Link href={s.links[0]!.href} onClick={() => setOpen(false)} className="group block">
                <span className="block font-display text-base font-semibold group-hover:underline">{s.name}</span>
                <span className="block text-xs text-fg-muted">{s.note}</span>
              </Link>
              <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                {s.links.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={() => setOpen(false)}
                    aria-current={pathname === l.href ? "page" : undefined}
                    className="text-sm text-fg-soft hover:text-fg hover:underline"
                  >
                    {l.label} <span aria-hidden>→</span>
                  </Link>
                ))}
              </span>
            </li>
          ))}
        </ul>
        <Link
          href={ALL_EXAMS_LINK.href}
          onClick={() => setOpen(false)}
          aria-current={pathname === ALL_EXAMS_LINK.href ? "page" : undefined}
          className="mt-1 flex min-h-10 items-center justify-between rounded-lg border-t border-line px-3 text-sm text-fg-soft hover:text-fg"
        >
          {ALL_EXAMS_LINK.label} <span aria-hidden>→</span>
        </Link>
      </div>
    </div>
  );
}

/** Closes a popover on outside click / Escape and returns focus to its trigger. */
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return { open, setOpen, ref, btn };
}

/** CUET UG in the exam switcher. It is not a JEE/NEET `ExamId`: choosing it sets the account's target exam to CUET. */
const CUET_CHOICE = { id: "cuet", name: "CUET UG", pattern: "Central universities: languages, domain subjects and the General Test" } as const;

export function ExamSwitcher({ compact = false }: { compact?: boolean }) {
  const s = useDemo();
  const router = useRouter();
  const { open, setOpen, ref, btn } = usePopover();
  const id = useId();
  if (!s?.user) return null;
  const cuet = Boolean(s.user.cuet);
  const exam = cuet ? CUET_CHOICE : EXAMS[s.user.exam];
  const choices = DATA_SOURCE === "api" ? [...availableExams(), CUET_CHOICE] : availableExams();
  const choose = (e: ExamId | "cuet") => {
    setOpen(false);
    if (e === exam.id) return;
    void updateUser(e === "cuet" ? { cuet: true } : { exam: e });
    // CUET's pages are a separate app from JEE/NEET's: moving between them opens the new exam's Home.
    if ((e === "cuet") !== cuet) router.push(e === "cuet" ? "/dashboard/cuet/" : "/dashboard/");
  };
  return (
    <div ref={ref} className="relative">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`Target exam: ${exam.name}. Change exam`}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-line px-2.5 text-sm text-fg-soft transition-colors hover:border-line-strong hover:text-fg",
          compact && "h-11",
        )}
      >
        <span aria-hidden className="size-1.5 rounded-full bg-ok" />
        {exam.name}
        <Icon name="chevronDown" className="size-3.5 text-fg-muted" />
      </button>
      {open && (
        <div id={id} className="rise absolute right-0 top-11 z-50 w-72 rounded-xl border border-line-strong bg-surface p-1.5 shadow-[var(--shadow-pop)]">
          <p className="px-2.5 pb-1.5 pt-1 text-xs text-fg-muted">Preparing for</p>
          {choices.map((e) => (
            <button
              key={e.id}
              aria-pressed={e.id === exam.id}
              type="button"
              onClick={() => choose(e.id)}
              className={cn("flex w-full items-start gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-surface-2", e.id === exam.id && "bg-surface-2")}
            >
              <span className={cn("mt-1 grid size-4 shrink-0 place-items-center rounded-full border", e.id === exam.id ? "border-fg" : "border-line-strong")}>
                {e.id === exam.id && <span className="size-2 rounded-full bg-fg" />}
              </span>
              <span>
                <span className="block text-sm font-medium">{e.name}</span>
                <span className="block text-xs text-fg-muted">{e.pattern}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden className="pixel-corners grid size-8 place-items-center bg-fg font-pixel text-[0.7rem] text-bg">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Account links shared by the desktop avatar menu and the phone menu. */
const ACCOUNT_LINKS: { href: string; label: string; icon: IconName }[] = [
  { href: routes.account, label: COPY.account, icon: "settings" },
];

/** Who is signed in and how far along they are. Opens the page where the level is explained. */
function LevelIdentity({ s, onNavigate }: { s: DemoState; onNavigate?: () => void }) {
  const xp = xpState(s);
  const lv = level(xp.total);
  const cuet = Boolean(s.user?.cuet);
  return (
    <Link href={cuet ? routes.leaderboard : routes.progress} onClick={onNavigate} className="block rounded-lg px-2.5 py-2 hover:bg-surface-2">
      <span className="flex items-baseline justify-between gap-3 text-xs text-fg-muted">
        <LevelMark level={lv.level} />
        <span className="tabular-nums">{lv.toNext.toLocaleString("en-IN")} XP to level {lv.level + 1}</span>
      </span>
      <PixelBar value={lv.into / lv.span} segments={20} className="mt-2 h-1.5" colorClass="bg-mathematics" label={`Progress to level ${lv.level + 1}`} />
    </Link>
  );
}

/** CUET UG has no Accelerated Learning item, so its study plan stays in the account menus. */
const CUET_PLAN_LINK = { href: `${routes.studyPlan}?exam=cuet`, label: COPY.studyPlan, icon: "list" as const };

const INVITE_LINK = { href: routes.invite, label: "Invite friends", icon: "user" as const };

/** ACCOUNT_LINKS plus "Invite friends" while the API says referrals are on (cached per tab, see lib/api/referrals). */
function useAccountLinks() {
  const { status } = useAuthStatus();
  const { track } = useAuthView();
  const [invite, setInvite] = useState(false);
  useEffect(() => {
    if (status !== "ready") return;
    let live = true;
    void referralsEnabled().then((on) => live && setInvite(on));
    return () => {
      live = false;
    };
  }, [status]);
  const links = [...(track === "cuet" ? [CUET_PLAN_LINK] : []), ...ACCOUNT_LINKS];
  if (!invite) return links;
  const at = links.findIndex((l) => l.href === routes.account);
  return [...links.slice(0, at), INVITE_LINK, ...links.slice(at)];
}

/** "Site tour" in the account menus. The tour runs on Home, so from any other page it goes there first. */
function useReplayTour() {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const { track } = useAuthView();
  return () => {
    const here = isDashboardPath(pathname);
    startSiteTour({ defer: !here });
    if (!here) router.push(track === "cuet" ? "/dashboard/cuet/" : "/dashboard/");
  };
}

function AccountMenu() {
  const s = useDemo();
  const router = useRouter();
  const accountLinks = useAccountLinks();
  const replayTour = useReplayTour();
  const { open, setOpen, ref, btn } = usePopover();
  const id = useId();
  if (!s?.user) return null;
  const lv = level(xpState(s).total).level;
  return (
    <div ref={ref} className="relative">
      <button ref={btn} data-tour="account" type="button" aria-expanded={open} aria-controls={id} aria-label={`Account menu, level ${lv}`} onClick={() => setOpen((o) => !o)} className="flex h-9 items-center gap-2 rounded-md pl-0.5 pr-1.5 hover:bg-surface-2">
        <Avatar name={s.user.name} />
        <span data-tour="nav-leaderboard">
          <LevelMark level={lv} />
        </span>
      </button>
      {open && (
        <div id={id} className="rise absolute right-0 top-11 z-50 w-72 rounded-xl border border-line-strong bg-surface p-1.5 shadow-[var(--shadow-pop)]">
          <div className="border-b border-line pb-1.5">
            <div className="px-2.5 pb-1 pt-1.5">
              <p className="truncate text-sm font-medium">{s.user.name}</p>
              <p className="text-xs text-fg-muted">
                {DATA_SOURCE === "mock" ? "Demo account · " : ""}
                {s.user.cuet ? CUET_CHOICE.name : EXAMS[s.user.exam].name}
              </p>
            </div>
            <LevelIdentity s={s} onNavigate={() => setOpen(false)} />
          </div>
          <div className="py-1">
            <Link href={routes.leaderboard} onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-fg-soft hover:bg-surface-2 hover:text-fg">
              <Icon name="trophy" className="size-4 text-fg-muted" />
              {COPY.leaderboard}
            </Link>
            {accountLinks.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-fg-soft hover:bg-surface-2 hover:text-fg">
                <Icon name={l.icon} className="size-4 text-fg-muted" />
                {l.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                // The tour hands focus back here when it ends.
                btn.current?.focus();
                replayTour();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-fg-soft hover:bg-surface-2 hover:text-fg"
            >
              <Icon name="info" className="size-4 text-fg-muted" />
              Site tour
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              signOut();
              router.push("/");
            }}
            className="flex w-full items-center gap-2.5 rounded-lg border-t border-line px-2.5 py-2 text-sm text-fg-soft hover:bg-surface-2 hover:text-fg"
          >
            <Icon name="logout" className="size-4 text-fg-muted" />
            {SIGN_OUT_LABEL}
          </button>
        </div>
      )}
    </div>
  );
}

/** Right side of the desktop header. A neutral placeholder while the session loads, so nothing flashes. */
export function HeaderActions() {
  const { view } = useAuthView();
  const back = useReturnPath();
  return (
    <div className="hidden items-center gap-1.5 lg:flex">
      <ThemeToggle />
      {view === "loading" ? (
        <span aria-hidden className="skeleton h-8 w-32" />
      ) : view === "signedIn" ? (
        <>
          <TierBadge className="mr-1" />
          <ExamSwitcher />
          <AccountMenu />
        </>
      ) : (
        <>
          <Link href={routes.login(back)} className="inline-flex h-9 items-center rounded-md px-3 text-sm text-fg-soft hover:bg-surface-2 hover:text-fg">
            Log in
          </Link>
          <Link href={routes.signup(back)} className="pixel-corners inline-flex h-9 items-center bg-fg px-3 text-sm font-medium text-bg hover:bg-fg-soft">
            {SIGNUP_LABEL}
          </Link>
        </>
      )}
    </div>
  );
}

const noopSubscribe = () => () => {};

/**
 * Phone and tablet header controls. Visitors: a visible Sign up button and the menu. Signed-in students: the menu holds
 * the account items (the five main destinations are in the bottom tab bar).
 */
export function MobileNav({ hidden = [] }: { hidden?: readonly string[] }) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const { s, view, track } = useAuthView();
  const back = useReturnPath();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const accountLinks = useAccountLinks();
  const replayTour = useReplayTour();
  const buttonRef = useRef<HTMLButtonElement>(null);
  // The panel is portalled because the header's backdrop-filter would otherwise trap position:fixed inside it.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const nav = navItems(view, { track });
  // Signed in, the main destinations live in the tab bar; the menu lists only what is not there.
  const menuNav = view === "signedIn" ? nav.filter((n) => n.desktopOnly) : nav;

  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="flex items-center gap-1.5 lg:hidden">
      {view === "signedOut" && (
        <Link href={routes.signup(back)} className="pixel-corners inline-flex h-9 items-center bg-fg px-3 text-sm font-medium text-bg hover:bg-fg-soft">
          {SIGNUP_LABEL}
        </Link>
      )}
      {view === "signedIn" && s && (
        <>
          {/* The menu shows it too: the narrowest phones have no room for both. */}
          <TierBadge className="max-[400px]:hidden" />
          <Link href={routes.leaderboard} data-tour="nav-leaderboard" aria-label={`Level ${level(xpState(s).total).level}. Open the leaderboard`} className="inline-flex h-11 items-center gap-1.5 rounded-md px-1.5 hover:bg-surface-2">
            <Icon name="trophy" className="size-4 text-mathematics" />
            <span aria-hidden className="font-pixel text-[0.6rem] tabular-nums text-mathematics">LV {level(xpState(s).total).level}</span>
          </Link>
        </>
      )}
      <button
        ref={buttonRef}
        data-tour={view === "signedIn" ? "account" : undefined}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((o) => !o)}
        className="-mr-2 grid size-11 place-items-center rounded-md text-fg hover:bg-surface-2"
      >
        <svg viewBox="0 0 20 20" className="size-5" aria-hidden shapeRendering="crispEdges">
          {open ? (
            <path d="M4 4h2v2H4zM6 6h2v2H6zM8 8h4v4H8zM12 6h2v2h-2zM14 4h2v2h-2zM6 12h2v2H6zM4 14h2v2H4zM12 12h2v2h-2zM14 14h2v2h-2z" fill="currentColor" />
          ) : (
            <path d="M3 5h14v2H3zM3 9h14v2H3zM3 13h14v2H3z" fill="currentColor" />
          )}
        </svg>
      </button>
      {mounted &&
        createPortal(
          <div id={panelId} hidden={!open} className="fixed inset-x-0 bottom-0 top-14 z-40 overflow-y-auto border-t border-line bg-bg">
            <nav aria-label="Menu" className="mx-auto max-w-6xl px-4 py-4">
              {s?.user && (
                <div className="mb-4 rounded-xl border border-line bg-surface p-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={s.user.name} />
                    <div>
                      <p className="text-sm font-medium">{s.user.name}</p>
                      {DATA_SOURCE === "mock" ? <p className="text-xs text-fg-muted">Demo account</p> : <TierBadge className="mt-1" />}
                    </div>
                  </div>
                  <ExamSwitcher compact />
                </div>
                <LevelIdentity s={s} onNavigate={() => setOpen(false)} />
                </div>
              )}
              <ul className="flex flex-col">
                {menuNav.map((item) =>
                  item.examsMenu ? (
                    <MenuExams key={item.id} label={item.label} sections={examSections(hidden)} pathname={pathname} />
                  ) : (
                    <MenuRow key={item.id} href={item.href} label={item.label} active={isActive(pathname, item.match, nav)} />
                  ),
                )}
                {view === "signedIn" && accountLinks.map((l) => <MenuRow key={l.href} href={l.href} label={l.label} active={pathname.startsWith(l.href.split("?")[0]!)} />)}
                {view === "signedIn" && (
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        buttonRef.current?.focus();
                        replayTour();
                      }}
                      className="flex h-14 w-full items-center border-b border-line text-left font-display text-xl text-fg-soft"
                    >
                      Site tour
                    </button>
                  </li>
                )}
                <MenuRow href="/resources/" label="Resources" active={pathname.startsWith("/resources/")} subtle />
              </ul>
              <div className="mt-4 flex min-h-12 items-center justify-between rounded-xl border border-line px-3">
                <span className="text-sm text-fg-soft">Theme</span>
                <ThemeToggle className="size-11" />
              </div>
              {s?.user ? (
                <button
                  type="button"
                  onClick={() => {
                    signOut();
                    router.push("/");
                  }}
                  className="mt-4 flex h-12 w-full items-center justify-center rounded-md border border-line-strong"
                >
                  {SIGN_OUT_LABEL}
                </button>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <Link href={routes.login(back)} className="flex h-12 items-center justify-center rounded-md border border-line-strong">
                    Log in
                  </Link>
                  <Link href={routes.signup(back)} className="flex h-12 items-center justify-center rounded-md bg-fg font-medium text-bg">
                    {SIGNUP_LABEL}
                  </Link>
                </div>
              )}
            </nav>
          </div>,
          document.body,
        )}
    </div>
  );
}

function MenuRow({ href, label, active, subtle = false }: { href: string; label: string; active: boolean; subtle?: boolean }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn("flex h-14 items-center justify-between border-b border-line", subtle ? "text-base text-fg-muted" : "font-display text-xl", active ? "text-fg" : !subtle && "text-fg-soft")}
      >
        {label}
        {active && <span aria-hidden className="font-pixel text-xs text-fg-subtle">●</span>}
      </Link>
    </li>
  );
}

/** The phone menu's "Entrance exams" group: one row per live exam, with its chapter-practice and past-paper links. */
function MenuExams({ label, sections, pathname }: { label: string; sections: ExamSection[]; pathname: string }) {
  return (
    <li className="border-b border-line pb-3 pt-1">
      <p className="pb-1 pt-2 text-xs uppercase tracking-wider text-fg-muted">{label}</p>
      <ul className="flex flex-col">
        {sections.map((s) => {
          const here = pathname === `/${s.id}` || pathname.startsWith(`/${s.id}/`);
          return (
            <li key={s.id} className="py-2">
              <Link href={s.links[0]!.href} aria-current={pathname === s.links[0]!.href ? "page" : undefined} className={cn("flex items-baseline justify-between font-display text-xl", here ? "text-fg" : "text-fg-soft")}>
                {s.name}
                {here && <span aria-hidden className="font-pixel text-xs text-fg-subtle">●</span>}
              </Link>
              <p className="text-xs text-fg-muted">{s.note}</p>
              <span className="mt-1 flex flex-wrap gap-x-5">
                {s.links.map((l) => (
                  <Link key={l.href} href={l.href} aria-current={pathname === l.href ? "page" : undefined} className="inline-flex min-h-11 items-center text-sm text-fg-soft hover:text-fg">
                    {l.label} <span aria-hidden className="ml-1">→</span>
                  </Link>
                ))}
              </span>
            </li>
          );
        })}
      </ul>
      <Link href={ALL_EXAMS_LINK.href} aria-current={pathname === ALL_EXAMS_LINK.href ? "page" : undefined} className="inline-flex min-h-11 items-center text-sm text-fg-soft hover:text-fg">
        {ALL_EXAMS_LINK.label} <span aria-hidden className="ml-1">→</span>
      </Link>
    </li>
  );
}

/**
 * Signed-in phones and tablets: the five main destinations as a bottom tab bar (owner decision 2026-11-28, replacing the
 * hamburger for these items). Never rendered in the practice player or the CBT, which have no site header.
 */
export function BottomTabs() {
  const pathname = usePathname() ?? "/";
  const { view, track } = useAuthView();
  const signedIn = view === "signedIn";
  useEffect(() => {
    if (!signedIn) return;
    document.documentElement.dataset.tabbar = "1";
    return () => {
      delete document.documentElement.dataset.tabbar;
    };
  }, [signedIn]);
  if (!signedIn) return null;
  const nav: NavItem[] = tabItems(track);
  return (
    <nav data-chrome aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md supports-[backdrop-filter]:bg-bg/85 lg:hidden">
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {nav.map((item) => {
          const active = isActive(pathname, item.match, nav);
          return (
            <li key={item.id}>
              <Link
                href={item.href}
                data-tour={`nav-${item.id}`}
                aria-current={active ? "page" : undefined}
                className={cn("relative flex h-16 flex-col items-center justify-center gap-1 text-[0.7rem] transition-colors", active ? "text-fg" : "text-fg-muted hover:text-fg")}
              >
                {active && <span aria-hidden className="absolute inset-x-5 top-0 h-0.5 bg-fg" />}
                <Icon name={item.icon} className="size-5" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
