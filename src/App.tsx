import { Onboarding } from "./components/Onboarding";
import { lazy, Suspense } from "react";
import { findPeptide } from "./data/peptides";
import { useOnboardingOpen } from "./lib/onboarding";
import { href, useRoute } from "./lib/router";
import { BackupPage } from "./pages/BackupPage";
import { ComparePage } from "./pages/ComparePage";
import { GlossaryPage } from "./pages/GlossaryPage";
import { BodyPage } from "./pages/BodyPage";
import { HomePage } from "./pages/HomePage";
import { InsightsPage } from "./pages/InsightsPage";
import { LevelsPage } from "./pages/LevelsPage";
import { CyclesPage } from "./pages/CyclesPage";
import { PlusPage } from "./pages/PlusPage";
import { ReportPage } from "./pages/ReportPage";
import { SpendPage } from "./pages/SpendPage";
import { SymptomsPage } from "./pages/SymptomsPage";
import { LibraryPage } from "./pages/LibraryPage";
import { NewsPage } from "./pages/NewsPage";
import { PeptideDetailPage } from "./pages/PeptideDetailPage";
import { SchedulesPage } from "./pages/SchedulesPage";
import { SettingsPage } from "./pages/SettingsPage";
import { StackDetailPage } from "./pages/StackDetailPage";
import { StacksPage } from "./pages/StacksPage";
import { findStack } from "./data/stacks";
import { TrackerPage } from "./pages/TrackerPage";
import { VialsPage } from "./pages/VialsPage";
import { Icon, type IconName } from "./components/Icon";

// Loaded lazily, and compiled out completely in store builds (__CONVERTER__ is a build-time constant).
const CalculatorPage = __CONVERTER__ ? lazy(() => import("./pages/CalculatorPage").then((m) => ({ default: m.CalculatorPage }))) : null;
const VialGuidesPage = __CONVERTER__ ? lazy(() => import("./pages/VialGuidesPage").then((m) => ({ default: m.VialGuidesPage }))) : null;
const VialGuideRoute = __CONVERTER__ ? lazy(() => import("./pages/VialGuideRoute").then((m) => ({ default: m.VialGuideRoute }))) : null;
// Label dose steps show dose amounts, so they stay out of store builds along with the converter.
const TitrationPage = __CONVERTER__ ? lazy(() => import("./pages/TitrationPage").then((m) => ({ default: m.TitrationPage }))) : null;
const MixingPage = __CONVERTER__ ? lazy(() => import("./pages/MixingPage").then((m) => ({ default: m.MixingPage }))) : null;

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
        <Suspense fallback={null}>{page}</Suspense>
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
