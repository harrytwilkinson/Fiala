import { Onboarding } from "./components/Onboarding";
import { Suspense } from "react";
import { findPeptide } from "./data/peptides";
import { useOnboardingOpen } from "./lib/onboarding";
import { href, useRoute } from "./lib/router";
import { ScreenBoundary, lazyScreen } from "./lib/screens";
import { HomePage } from "./pages/HomePage";
import { LibraryPage } from "./pages/LibraryPage";
import { PeptideDetailPage } from "./pages/PeptideDetailPage";
import { findStack } from "./data/stacks";
import { Icon, type IconName } from "./components/Icon";

// Today, the library and each peptide are in the first download. Everything else follows in the background.
const BackupPage = lazyScreen(() => import("./pages/BackupPage").then((m) => m.BackupPage));
const BodyPage = lazyScreen(() => import("./pages/BodyPage").then((m) => m.BodyPage));
const ComparePage = lazyScreen(() => import("./pages/ComparePage").then((m) => m.ComparePage));
const CyclesPage = lazyScreen(() => import("./pages/CyclesPage").then((m) => m.CyclesPage));
const GlossaryPage = lazyScreen(() => import("./pages/GlossaryPage").then((m) => m.GlossaryPage));
const InsightsPage = lazyScreen(() => import("./pages/InsightsPage").then((m) => m.InsightsPage));
const LevelsPage = lazyScreen(() => import("./pages/LevelsPage").then((m) => m.LevelsPage));
const NewsPage = lazyScreen(() => import("./pages/NewsPage").then((m) => m.NewsPage));
const PlusPage = lazyScreen(() => import("./pages/PlusPage").then((m) => m.PlusPage));
const ReportPage = lazyScreen(() => import("./pages/ReportPage").then((m) => m.ReportPage));
const SchedulesPage = lazyScreen(() => import("./pages/SchedulesPage").then((m) => m.SchedulesPage));
const SettingsPage = lazyScreen(() => import("./pages/SettingsPage").then((m) => m.SettingsPage));
const SpendPage = lazyScreen(() => import("./pages/SpendPage").then((m) => m.SpendPage));
const StackDetailPage = lazyScreen(() => import("./pages/StackDetailPage").then((m) => m.StackDetailPage));
const StacksPage = lazyScreen(() => import("./pages/StacksPage").then((m) => m.StacksPage));
const SymptomsPage = lazyScreen(() => import("./pages/SymptomsPage").then((m) => m.SymptomsPage));
const TrackerPage = lazyScreen(() => import("./pages/TrackerPage").then((m) => m.TrackerPage));
const VialsPage = lazyScreen(() => import("./pages/VialsPage").then((m) => m.VialsPage));

// Compiled out completely in store builds (__CONVERTER__ is a build-time constant).
const CalculatorPage = __CONVERTER__ ? lazyScreen(() => import("./pages/CalculatorPage").then((m) => m.CalculatorPage)) : null;
const VialGuidesPage = __CONVERTER__ ? lazyScreen(() => import("./pages/VialGuidesPage").then((m) => m.VialGuidesPage)) : null;
const VialGuideRoute = __CONVERTER__ ? lazyScreen(() => import("./pages/VialGuideRoute").then((m) => m.VialGuideRoute)) : null;
// Label dose steps show dose amounts, so they stay out of store builds along with the converter.
const TitrationPage = __CONVERTER__ ? lazyScreen(() => import("./pages/TitrationPage").then((m) => m.TitrationPage)) : null;
const MixingPage = __CONVERTER__ ? lazyScreen(() => import("./pages/MixingPage").then((m) => m.MixingPage)) : null;

const TABS = ([
  { path: "", label: "Today", icon: "dial" },
  { path: "library", label: "Library", icon: "library" },
  { path: "calculator", label: "Convert", icon: "syringe" },
  { path: "news", label: "News", icon: "news" },
  { path: "tracker", label: "Track", icon: "pulse" },
] satisfies { path: string; label: string; icon: IconName }[]).filter((t) => t.path !== "calculator" || __CONVERTER__);

export function App() {
  const { path, query } = useRoute();
  const onboardingOpen = useOnboardingOpen();
  const [section = "", id] = path;
  // Stacks live under the Library tab.
  const tab =
    section === "stacks" || section === "glossary" ? "library" : section === "plus" ? "tracker" : section === "guides" || section === "mixing" ? "calculator" : section === "settings" || section === "backup" ? "" : section;
  // Remount pages when the query changes so prefilled values are applied.
  const key = `${path.join("/")}?${query.toString()}`;

  let page;
  switch (section) {
    case "library": {
      const peptide = id ? findPeptide(id) : undefined;
      page =
        id === "compare" ? (
          <ComparePage a={query.get("a") ?? undefined} b={query.get("b") ?? undefined} />
        ) : peptide ? (
          <PeptideDetailPage peptide={peptide} />
        ) : (
          <LibraryPage />
        );
      break;
    }
    case "stacks": {
      const stack = id ? findStack(id) : undefined;
      page = stack ? <StackDetailPage stack={stack} /> : <StacksPage />;
      break;
    }
    case "calculator":
      page = __CONVERTER__ && CalculatorPage ? <CalculatorPage blend={query.get("blend") ?? undefined} /> : <HomePage />;
      break;
    case "mixing":
      page = __CONVERTER__ && MixingPage ? <MixingPage /> : <HomePage />;
      break;
    case "guides":
      if (!__CONVERTER__ || !VialGuidesPage || !VialGuideRoute) page = <HomePage />;
      else page = id ? <VialGuideRoute id={id} /> : <VialGuidesPage />;
      break;
    case "tracker": {
      const q = (k: string) => query.get(k) ?? undefined;
      if (id === "vials") page = <VialsPage prefill={{ peptide: q("peptide"), vialMg: q("vialMg"), waterMl: q("waterMl") }} />;
      else if (id === "body") page = <BodyPage />;
      else if (id === "symptoms") page = <SymptomsPage />;
      else if (id === "schedules") page = <SchedulesPage prefill={{ peptide: q("peptide") }} />;
      else page = <TrackerPage prefill={{ peptide: q("peptide"), amount: q("amount"), unit: q("unit"), schedule: q("schedule") }} />;
      break;
    }
    case "plus":
      page = id === "report" ? <ReportPage /> : id === "insights" ? <InsightsPage /> : id === "spend" ? <SpendPage /> : id === "levels" ? <LevelsPage peptideId={query.get("peptide") ?? undefined} /> : id === "cycles" ? <CyclesPage /> : id === "steps" && TitrationPage ? <TitrationPage /> : <PlusPage sessionId={query.get("session_id") ?? undefined} />;
      break;
    case "glossary":
      page = <GlossaryPage />;
      break;
    case "news":
      page = <NewsPage peptideId={query.get("peptide") ?? undefined} />;
      break;
    case "backup":
      page = <BackupPage />;
      break;
    case "settings":
      page = <SettingsPage />;
      break;
    default:
      page = <HomePage />;
  }

  return (
    <>
      {/* inert: keep focus and screen readers inside the walkthrough while it is open */}
      <main key={key} inert={onboardingOpen}>
        <ScreenBoundary>
          <Suspense fallback={null}>{page}</Suspense>
        </ScreenBoundary>
      </main>
      <nav className="tabbar no-print" aria-label="Main" inert={onboardingOpen}>
        {TABS.map((t) => (
          <a key={t.path} href={href(t.path)} className={tab === t.path ? "active" : ""} aria-current={tab === t.path ? "page" : undefined}>
            <Icon name={t.icon} />
            {t.label}
          </a>
        ))}
      </nav>
      {onboardingOpen && <Onboarding />}
    </>
  );
}
