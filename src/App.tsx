import { Arrived } from "./components/Arrived";
import { Onboarding } from "./components/Onboarding";
import { Suspense } from "react";
import { findPeptide } from "./data/peptides";
import { useOnboardingOpen } from "./lib/onboarding";
import { useRoute } from "./lib/router";
import { ScreenBoundary, lazyScreen } from "./lib/screens";
import { HomePage } from "./pages/HomePage";
import { LibraryPage } from "./pages/LibraryPage";
import { PeptideDetailPage } from "./pages/PeptideDetailPage";
import { findStack } from "./data/stacks";
import { SaveProblem } from "./components/SaveProblem";
import { TabBar } from "./components/TabBar";

// Today, the library and each peptide are in the first download. Everything else follows in the background.
const BackupPage = lazyScreen(() => import("./pages/BackupPage").then((m) => m.BackupPage));
const BodyPage = lazyScreen(() => import("./pages/BodyPage").then((m) => m.BodyPage));
const ComparePage = lazyScreen(() => import("./pages/ComparePage").then((m) => m.ComparePage));
const GlossaryPage = lazyScreen(() => import("./pages/GlossaryPage").then((m) => m.GlossaryPage));
const NewsPage = lazyScreen(() => import("./pages/NewsPage").then((m) => m.NewsPage));
const SchedulesPage = lazyScreen(() => import("./pages/SchedulesPage").then((m) => m.SchedulesPage));
const SettingsPage = lazyScreen(() => import("./pages/SettingsPage").then((m) => m.SettingsPage));
const StackDetailPage = lazyScreen(() => import("./pages/StackDetailPage").then((m) => m.StackDetailPage));
const StacksPage = lazyScreen(() => import("./pages/StacksPage").then((m) => m.StacksPage));
const SymptomsPage = lazyScreen(() => import("./pages/SymptomsPage").then((m) => m.SymptomsPage));
const TrackerPage = lazyScreen(() => import("./pages/TrackerPage").then((m) => m.TrackerPage));
const VialsPage = lazyScreen(() => import("./pages/VialsPage").then((m) => m.VialsPage));

// Compiled out completely where a flavour leaves them out (build-time constants, see vite.config.ts).
const CalculatorPage = __CONVERTER__ ? lazyScreen(() => import("./pages/CalculatorPage").then((m) => m.CalculatorPage)) : null;
const VialGuidesPage = __FULL__ ? lazyScreen(() => import("./pages/VialGuidesPage").then((m) => m.VialGuidesPage)) : null;
const VialGuideRoute = __FULL__ ? lazyScreen(() => import("./pages/VialGuideRoute").then((m) => m.VialGuideRoute)) : null;
const TitrationPage = __PLUS__ && __FULL__ ? lazyScreen(() => import("./pages/TitrationPage").then((m) => m.TitrationPage)) : null;
const MixingPage = __FULL__ ? lazyScreen(() => import("./pages/MixingPage").then((m) => m.MixingPage)) : null;
const CyclesPage = __PLUS__ ? lazyScreen(() => import("./pages/CyclesPage").then((m) => m.CyclesPage)) : null;
const InsightsPage = __PLUS__ ? lazyScreen(() => import("./pages/InsightsPage").then((m) => m.InsightsPage)) : null;
const LevelsPage = __PLUS__ ? lazyScreen(() => import("./pages/LevelsPage").then((m) => m.LevelsPage)) : null;
const PlusPage = __PLUS__ ? lazyScreen(() => import("./pages/PlusPage").then((m) => m.PlusPage)) : null;
const ReportPage = __PLUS__ ? lazyScreen(() => import("./pages/ReportPage").then((m) => m.ReportPage)) : null;
const SpendPage = __PLUS__ ? lazyScreen(() => import("./pages/SpendPage").then((m) => m.SpendPage)) : null;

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
      page = __FULL__ && MixingPage ? <MixingPage /> : <HomePage />;
      break;
    case "guides":
      if (!__FULL__ || !VialGuidesPage || !VialGuideRoute) page = <HomePage />;
      else page = id ? <VialGuideRoute id={id} /> : <VialGuidesPage />;
      break;
    case "tracker": {
      const q = (k: string) => query.get(k) ?? undefined;
      if (id === "vials") page = <VialsPage prefill={{ peptide: q("peptide"), vialMg: q("vialMg"), waterMl: q("waterMl") }} />;
      else if (id === "body") page = <BodyPage />;
      else if (id === "symptoms") page = <SymptomsPage />;
      else if (id === "schedules") page = <SchedulesPage prefill={{ peptide: q("peptide") }} />;
      else page = <TrackerPage prefill={{ peptide: q("peptide"), amount: q("amount"), unit: q("unit"), schedule: q("schedule"), due: q("due"), vial: q("vial") }} />;
      break;
    }
    case "plus":
      if (id === "report" && ReportPage) page = <ReportPage />;
      else if (id === "insights" && InsightsPage) page = <InsightsPage />;
      else if (id === "spend" && SpendPage) page = <SpendPage />;
      else if (id === "levels" && LevelsPage) page = <LevelsPage peptideId={query.get("peptide") ?? undefined} />;
      else if (id === "cycles" && CyclesPage) page = <CyclesPage />;
      else if (id === "steps" && TitrationPage) page = <TitrationPage />;
      else page = PlusPage ? <PlusPage sessionId={query.get("session_id") ?? undefined} /> : <HomePage />;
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
      <SaveProblem />
      {/* inert: keep focus and screen readers inside the walkthrough while it is open */}
      <main key={key} inert={onboardingOpen}>
        <ScreenBoundary>
          <Suspense fallback={null}>
            {page}
            <Arrived />
          </Suspense>
        </ScreenBoundary>
      </main>
      <TabBar active={tab} inert={onboardingOpen} />
      {onboardingOpen && <Onboarding />}
    </>
  );
}
