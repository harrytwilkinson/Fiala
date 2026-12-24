// Where the main facts in each library entry came from. These are the pages an entry was checked against, so when an
// entry changes, change its sources too. Every entry needs at least one (src/data/sources.test.ts checks).
// Kept free of app imports so the static page builder can use it too.

import type { Peptide } from "./peptides.ts";
import { US_COMPOUNDING_ALLOWED, US_COMPOUNDING_REFUSED } from "./warnings.ts";

export interface Source {
  title: string;
  url: string;
}
type Row = [title: string, url: string];

const pubmed = (id: number) => `https://pubmed.ncbi.nlm.nih.gov/${id}/`;
const pmc = (id: number) => `https://pmc.ncbi.nlm.nih.gov/articles/PMC${id}/`;
const dailymed = (setid: string) => `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${setid}`;
const fdaLabel = (path: string) => `https://www.accessdata.fda.gov/drugsatfda_docs/label/${path}.pdf`;
const fda = (path: string) => `https://www.fda.gov/${path}`;
const ema = (name: string) => `https://www.ema.europa.eu/en/medicines/human/EPAR/${name}`;
const trial = (id: string) => `https://clinicaltrials.gov/study/${id}`;

// Used by several entries.
const FDA_BULK: Row = ["FDA: compounding ingredients that may carry significant safety risks", fda("drugs/human-drug-compounding/certain-bulk-drug-substances-use-compounding-may-present-significant-safety-risks")];
const GH_REVIEW: Row = ["Review of peptides that raise growth hormone", pmc(13322892)];
const GHS_REVIEW: Row = ["Review of the safety of growth hormone secretagogues", pmc(5632578)];
const PEPTIDE_REVIEW: Row = ["Review: peptides used for body composition, “Popularity Without Proof”", pmc(13824577)];
const MECASERMIN: Row = ["US label for Increlex (mecasermin)", dailymed("d5b2b0e1-c523-468d-9a0b-4ae4e4a8dbce")];
const UK_TANNING: Row = ["UK regulator (MHRA) on melanotan products", "https://assets.publishing.service.gov.uk/media/669fbd3aa3c2a28abb50d55a/Final_Redaction_FOI_24_274.pdf"];
const SKIN_REVIEW: Row = ["Review of anti-ageing skincare peptides (2020)", "https://www.mdpi.com/2079-9284/7/4/91"];
const SKIN_TRIALS: Row = ["Review of trials of skincare peptides (2017)", "https://www.mdpi.com/2079-9284/4/2/16"];
const SKIN_AGEING_REVIEW: Row = ["Review of peptides for skin ageing", pmc(11762834)];
const SKIN_SAFETY: Row = ["Expert panel safety assessment of palmitoyl peptides (2018)", "https://pure.psu.edu/en/publications/safety-assessment-of-tripeptide-1-hexapeptide-12-their-metal-salt/"];

const SOURCES: Record<string, Row[]> = {
  // ---------- Metabolic & weight ----------
  semaglutide: [
    ["US label for Wegovy", dailymed("ee06186f-2aa3-4990-a760-757579d8f77b")],
    ["US label for Ozempic", dailymed("e6da837c-0da0-41d6-973c-5559bf764367")],
  ],
  tirzepatide: [
    ["US label for Zepbound", dailymed("487cd7e7-434c-4925-99fa-aa80b1cc776b")],
    ["European Medicines Agency: Mounjaro", ema("mounjaro")],
  ],
  retatrutide: [
    ["Lilly: phase 3 results, 2026", "https://investor.lilly.com/news-releases/news-release-details/lillys-triple-agonist-retatrutide-successful-two-additional"],
    ["HCPLive on the July 2026 phase 3 results", "https://www.hcplive.com/view/retatrutide-meets-phase-3-weight-loss-endpoints-in-2-obesity-trials"],
  ],
  cagrilintide: [
    ["Novo Nordisk: FDA approval of Glemway", "https://www.novonordisk.com/news-and-media/news-and-ir-materials/FDA-approves-Novos-Glemway-CagriSema-the-first-dual-GLP-1-and-amylin-peptide-combination-treatment-for-weight-loss.html"],
    ["Healio on the Glemway approval", "https://www.healio.com/news/endocrinology/20261218/fda-approves-glemway-a-combination-of-two-peptides-for-treatment-of-obesity"],
  ],
  liraglutide: [["US label for Saxenda, 2026", fdaLabel("2026/206321s025lbl")]],
  dulaglutide: [["US label for Trulicity, 2026", fdaLabel("2026/125469s065lbl")]],
  exenatide: [
    ["European Medicines Agency: Byetta", ema("byetta")],
    ["European Medicines Agency: Bydureon", ema("bydureon")],
  ],
  survodutide: [
    ["American College of Cardiology on the SYNCHRONIZE-1 trial", "https://www.acc.org/latest-in-cardiology/journal-scans/2026/06/15/17/15/synchronize-1"],
    ["AJMC on the trial in type 2 diabetes", "https://www.ajmc.com/view/dual-agonist-survodutide-delivers-up-to-13-1-weight-loss-in-t2d"],
  ],
  efpeglenatide: [["Korea JoongAng Daily on the approval in South Korea", "https://www.koreajoongangdaily.com/business/koreas-first-glp1-obesity-drug-wins-approval-with-less-weight-loss-but-fewer-side-effects/12910491"]],
  setmelanotide: [["US label for Imcivree", dailymed("70c3ccf7-4df0-4c75-ba07-fede9970c8d9")]],
  mazdutide: [
    ["Mazdutide: first approval", pubmed(41028652)],
    ["Trial in Chinese adults with obesity (GLORY-1)", pubmed(40421736)],
  ],
  pramlintide: [["MedlinePlus: pramlintide", "https://medlineplus.gov/druginfo/meds/a605031.html"]],
  lixisenatide: [
    ["US label for Soliqua, 2026", fdaLabel("2026/208673s023lbl")],
    ["European Medicines Agency: Lyxumia", ema("lyxumia")],
  ],
  albiglutide: [["European Medicines Agency: Eperzan", ema("eperzan")]],
  amycretin: [
    ["Novo Nordisk: phase 2 results, June 2026", "https://www.novonordisk-us.com/media/news-archive/news-details.html?id=916560"],
    ["Novo Nordisk annual report, where it's called zenagamtide", "https://annualreport.novonordisk.com/2025/strategic-aspirations/innovation-and-therapeutic-focus.html"],
  ],
  pemvidutide: [
    ["AJMC on its FDA Breakthrough Therapy status", "https://www.ajmc.com/view/pemvidutide-for-mash-earns-fda-breakthrough-therapy-designation"],
    ["Altimmune: 48-week phase 2 results", "https://www.nasdaq.com/articles/altimmune-reports-positive-48-week-phase-2b-data-pemvidutide-mash"],
  ],
  petrelintide: [
    ["Pharmacy Times on the ZUPREME-1 trial", "https://www.pharmacytimes.com/view/petrelintide-yields-up-to-10-7-weight-loss-with-mild-gi-effects"],
    ["HCPLive on the ZUPREME-2 trial", "https://www.hcplive.com/view/zupreme-2-petrelintide-outperforms-placebo-for-weight-loss-in-t2d-and-obesity"],
    ["Zealand Pharma: petrelintide", "https://www.zealandpharma.com/pipeline/petrelintide/"],
  ],
  "5-amino-1mq": [
    ["Original mouse study", pmc(5826726)],
    ["28-day mouse study", pmc(11622326)],
  ],
  "insulin-analogs": [["US label for Humalog", dailymed("ce8354f4-bf07-4923-8755-47f3163662e4")]],
  dasiglucagon: [["US label for Zegalogue", dailymed("14704879-872c-4967-8779-04a3bbdfb4e6")]],
  glucagon: [
    ["US label for Baqsimi", dailymed("32ba41fa-4158-40af-8cb2-03693c248994")],
    ["US label for Gvoke, 2023", fdaLabel("2023/212097Orig1s013lbl")],
  ],

  // ---------- Growth hormone axis, muscle ----------
  tesamorelin: [
    ["US label for Egrifta WR", dailymed("839334d3-8c1d-4c26-9036-2ab524a6ea75")],
    ["US label for Egrifta SV", dailymed("3d783378-b02d-4f19-99dd-0fc91a042224")],
  ],
  sermorelin: [
    ["Review of its use in children", pubmed(18031173)],
    ["US Federal Register: why Geref was discontinued", "https://www.federalregister.gov/documents/2013/03/04/2013-04827/determination-that-geref-sermorelin-acetate-injection-05-milligrams-basevial-and-10-milligrams"],
  ],
  "cjc-1295": [["Study in healthy adults (2006)", pubmed(16352683)], FDA_BULK],
  ipamorelin: [["Study in healthy volunteers (1999)", pubmed(10496658)], PEPTIDE_REVIEW, FDA_BULK],
  "aod-9604": [["Review of obesity medicines, including its trials", pmc(3584306)], GH_REVIEW],
  "fragment-176-191": [["Study in obese mice (2001)", pubmed(11713213)], GH_REVIEW],
  hexarelin: [
    ["Dose study in healthy men", pubmed(8954038)],
    ["Study of repeated injections", pubmed(11888836)],
    GHS_REVIEW,
  ],
  "ghrp-2": [
    ["Pralmorelin (GHRP-2) drug profile", pubmed(15230633)],
    ["Study on detecting it in sports testing", pubmed(20552695)],
  ],
  "ghrp-6": [["Study in healthy men (1995)", pubmed(7617137)], GHS_REVIEW, GH_REVIEW],
  "mk-677": [
    ["Randomised trial in healthy older adults", pubmed(18981485)],
    ["FDA briefing document, 2024", fda("media/182087/download")],
    GHS_REVIEW,
  ],
  somatropin: [["US label for Norditropin", dailymed("1058e17c-9261-459c-a3e6-fae38d196c14")]],
  somapacitan: [
    ["HCPLive on the February 2026 approvals", "https://www.hcplive.com/view/fda-approves-3-new-pediatric-indications-for-once-weekly-somapacitan-beco-sogroya-"],
    ["European Medicines Agency: Sogroya", "https://www.ema.europa.eu/en/medicines/human/variation/sogroya"],
  ],
  mecasermin: [MECASERMIN],
  "igf-1-lr3": [["US label for mecasermin, the approved form of IGF-1", MECASERMIN[1]]],
  "igf-1-des": [
    ["Review (1996)", pubmed(8930132)],
    ["Rat study (1991)", pubmed(1996625)],
  ],
  mgf: [
    ["Review: is MGF a separate peptide in the body?", pmc(2840678)],
    ["Study in bone cancer cells", pmc(4509376)],
  ],
  "follistatin-344": [["Follistatin gene therapy trial in 6 people", pmc(4426808)]],
  pegvisomant: [
    ["US label for Somavert", dailymed("3cbb485b-6df1-49ce-8747-592b395b1988")],
    ["European Medicines Agency: Somavert", ema("somavert")],
  ],
  octreotide: [["US label for Sandostatin", dailymed("4e2c9856-1836-49f0-9472-4dbeeb408f39")]],
  lanreotide: [["US label for Somatuline Depot", dailymed("6e4a41fd-a753-4362-87ee-8cc56ed3660d")]],
  pasireotide: [["US label for Signifor LAR", dailymed("a0aad470-3f38-af97-e053-2995a90a383a")]],

  // ---------- Tissue repair, immune ----------
  "bpc-157": [
    ["Systematic review of studies in people", pubmed(42885452)],
    ["Review: “Regeneration or Risk?”", pmc(12446177)],
  ],
  "tb-500": [PEPTIDE_REVIEW, ["Review of peptides in healthy ageing", pmc(13095733)]],
  "thymosin-beta-4": [["Review of peptides in healthy ageing", pmc(13095733)], PEPTIDE_REVIEW],
  "thymosin-alpha-1": [["Trial in adults with sepsis (TESTS)", pmc(11780596)]],
  kpv: [
    ["Study in mice with colitis", pmc(2431115)],
    ["Second study in mice with bowel inflammation", pubmed(18092346)],
  ],
  "ll-37": [
    ["Trial in 148 people with leg ulcers", pmc(9298190)],
    ["Trial in diabetic foot ulcers", pmc(10514151)],
  ],
  vip: [
    ["Scottish Medicines Consortium: Invicorp", "https://scottishmedicines.org.uk/medicines-advice/aviptadilphentolamine-mesilate-invicorp-fullsubmission-128417/"],
    ["Large COVID-19 trial (TESICO)", "https://www.thelancet.com/journals/lanres/article/PIIS2213-2600(23)00147-9/fulltext"],
  ],
  "ara-290": [
    ["Trial in people with sarcoidosis (2013)", pmc(3883966)],
    ["Review", pmc(5741312)],
  ],
  thymulin: [
    ["Review", pmc(2688715)],
    ["Study of zinc and thymulin", pmc(2364880)],
  ],
  cyclosporine: [["US label for Neoral", dailymed("94461af3-11f1-4670-95d4-2965b9538ae3")]],
  icatibant: [["US label for Firazyr", dailymed("ed6657ca-ab68-477a-9968-e12dc928b540")]],
  ecallantide: [["Prescribing information for Kalbitor (Drugs.com copy)", "https://www.drugs.com/pro/kalbitor.html"]],
  zilucoplan: [["US label for Zilbrysq", dailymed("9f1d53d6-e495-4a3a-8bb9-680a15d25034")]],
  nangibotide: [
    ["Fierce Biotech on the phase 2 results", "https://www.fiercebiotech.com/biotech/inotrems-phase-2b-data-sparks-hope-septic-shock-treatment"],
    ["Inotrem: phase 3 plan agreed with the FDA", "https://www.biospace.com/inotrem-successfully-reaches-agreement-with-the-fda-for-a-phase-3-registration-trial-for-nangibotide-in-septic-shock"],
  ],
  pegcetacoplan: [
    ["US label for Empaveli", dailymed("c23d89e9-b00b-4520-e053-2995a90a95af")],
    ["European Medicines Agency: Syfovre", ema("syfovre")],
  ],
  difelikefalin: [
    ["MedlinePlus: difelikefalin", "https://medlineplus.gov/druginfo/meds/a622055.html"],
    ["US label for Korsuva (DrugCentral copy)", "https://drugcentral.org/label/0c7b81f2-0fd3-47cb-8b0f-185e07f19c87/view"],
  ],

  // ---------- Skin & cosmetic ----------
  "ghk-cu": [
    ["Systematic review of GHK-Cu on the skin", pmc(13604022)],
    ["Review of the evidence and safety gaps", pmc(13610439)],
  ],
  "melanotan-i": [["Australian regulator's warning", "https://www.tga.gov.au/alert/melanotan-illegal-therapeutic-goods"], UK_TANNING],
  "melanotan-ii": [
    ["Case report and review: kidney damage", pmc(7148395)],
    ["Case report: melanoma", pubmed(24355990)],
    ["Case report: priapism", pmc(7930850)],
    UK_TANNING,
  ],
  afamelanotide: [
    ["US label for Scenesse", dailymed("94f53286-11dd-7fbb-e053-2a95a90a7c48")],
    ["EU product information for Scenesse", "https://www.ema.europa.eu/en/documents/product-information/scenesse-epar-product-information_en.pdf"],
  ],
  glutathione: [
    ["FDA on injected skin-lightening products", fda("ForConsumers/ConsumerUpdates/ucm460788.htm")],
    ["Philippine FDA warning on injected glutathione", "https://www.fda.gov.ph/?p=2129"],
  ],
  "acetyl-hexapeptide-8": [
    ["Placebo-controlled trial in 60 people (2013)", pubmed(23607739)],
    ["Split-face study with no significant change", pmc(10665711)],
    ["Systematic review", pmc(13504718)],
  ],
  "acetyl-octapeptide-3": [
    ["Microneedle patch study in 24 people", pmc(11291098)],
    ["Review", "https://www.mdpi.com/2079-9284/11/4/118"],
  ],
  "acetyl-tetrapeptide-5": [SKIN_REVIEW],
  carnosine: [
    ["Face cream study on donated skin", pmc(6262686)],
    ["Systematic review", pubmed(29858687)],
  ],
  "syn-ake": [["Study of a serum with two other ingredients", pmc(13636123)]],
  "hexapeptide-9": [["Safety review that covers hexapeptide-9", pmc(13054063)]],
  "nonapeptide-1": [["Review of peptides that reduce melanin", pmc(12263694)]],
  "oligopeptide-1": [
    ["Critical review (2023)", pubmed(37452558)],
    ["Study in 29 women, with no comparison group", pubmed(22527430)],
    ["Pilot trial", pmc(13184420)],
  ],
  "palmitoyl-hexapeptide-12": [["Study of how it behaves in skin", pmc(11920943)], SKIN_SAFETY],
  "palmitoyl-pentapeptide-4": [SKIN_TRIALS, ["Small trial on crow's feet", pmc(10005804)]],
  "palmitoyl-tetrapeptide-7": [SKIN_REVIEW, SKIN_SAFETY],
  "palmitoyl-tripeptide-1": [SKIN_REVIEW, SKIN_SAFETY],
  "palmitoyl-tripeptide-38": [SKIN_REVIEW, SKIN_AGEING_REVIEW],
  "pentapeptide-18": [SKIN_TRIALS, ["Review of Argireline and related peptides", pmc(12193160)]],
  "tripeptide-10-citrulline": [
    ["Lab study (2008)", pubmed(18377618)],
    ["Randomised study with Argireline (2017)", pubmed(28150423)],
  ],

  // ---------- Hormones, fertility, sexual health ----------
  "pt-141": [["US label for Vyleesi", dailymed("f1d0c1b5-2f39-4bad-a6a4-0066e3ad5dcf")]],
  "kisspeptin-10": [["Review of kisspeptin in human health", pmc(4063702)], ["Study in people with low sex hormones", pmc(4255107)], FDA_BULK],
  gonadorelin: [
    ["Study of pulsed treatment in men", pmc(12336735)],
    ["Comparison with standard hormone injections", pmc(11927256)],
  ],
  oxytocin: [["US label for Pitocin", dailymed("969d5b35-0add-4c23-9605-6a5b6ab65c95")]],
  hcg: [
    ["FDA: questions and answers on hCG for weight loss", fda("drugs/medication-health-fraud/questions-and-answers-hcg-products-weight-loss")],
    ["US label for Novarel", dailymed("ac6918ff-9dc3-40d9-8619-54b26e4bdfc8")],
  ],
  cetrorelix: [["US label for Cetrotide", dailymed("aca7768e-28a7-4027-b1d8-e66247665f79")]],
  ganirelix: [["US label for ganirelix", dailymed("32fb74ff-993a-49fe-8943-e029372b863e")]],
  goserelin: [["US label for Zoladex", dailymed("294b168b-6e5f-4db9-bf70-d599271458b3")]],
  histrelin: [["US label for Supprelin LA", dailymed("d8fb000e-3cc9-4803-b71d-2cc597661977")]],
  leuprolide: [
    ["US label for Lupron Depot", dailymed("cbc8f94e-7330-4465-05ad-16d64493a5dd")],
    ["US label for Lupron, 2025", fdaLabel("2025/019943s040s041,020011s047s048lbl")],
  ],
  nafarelin: [
    ["US label for Synarel", dailymed("d0aa57cb-d2f4-46d7-af43-7c8b06aa81a6")],
    ["MedlinePlus: nafarelin", "https://medlineplus.gov/druginfo/meds/a601082.html"],
  ],
  triptorelin: [
    ["US label for Triptodur", dailymed("f41380e7-b830-432d-a5f5-a872932f107e")],
    ["US label for Trelstar, 2023", fdaLabel("2023/020715s047,021288s042,022437s022lbl")],
  ],
  corticotropin: [["US label for Acthar Gel", dailymed("7b48ddec-e815-45f4-9ca0-5c0daaf56f30")]],
  cosyntropin: [["US label for Cortrosyn", dailymed("746856e9-3930-4f6a-b8e6-a03845d6dd0b")]],

  // ---------- Bone ----------
  teriparatide: [
    ["US label for Forteo", dailymed("aae667c5-381f-4f92-93df-2ed6158d07b0")],
    ["Review: why the bone cancer warning was removed", pmc(9465003)],
  ],
  abaloparatide: [["US label for Tymlos", dailymed("712143d9-e21e-4013-bb3b-3426a21060a8")]],
  "calcitonin-salmon": [["US label for Miacalcin", dailymed("753ecc6a-07be-4fc6-9032-cc6ad116a662")]],
  palopegteriparatide: [["US label for Yorvipath", dailymed("a1fa23fd-c434-443e-9a17-5750578c8602")]],
  "parathyroid-hormone": [
    ["FDA notice on the end of supply", fda("media/189952/download")],
    ["European Medicines Agency: Natpar", ema("natpar")],
  ],
  vosoritide: [
    ["BioMarin: application for full US approval", "https://www.biomarin.com/news/press-releases/u-s-food-and-drug-administration-accepts-biomarins-supplemental-new-drug-application-for-full-approval-of-voxzogo-vosoritide-for-children-with-achondroplasia/"],
    ["European Medicines Agency: Voxzogo", ema("voxzogo")],
  ],
  etelcalcetide: [["US label for Parsabiv", dailymed("cd270093-c6a8-4596-a4ab-e6aa0a2c8a0c")]],

  // ---------- Digestive ----------
  teduglutide: [["US label for Gattex", dailymed("66b69c1e-b25c-44d3-b5ff-1c1de9a516fa")]],
  glepaglutide: [["European Medicines Agency: Zeydovio", ema("zeydovio")]],
  apraglutide: [
    ["AJMC on its application to the FDA", "https://www.ajmc.com/view/ironwood-announces-rolling-apraglutide-nda-submission-for-short-bowel-syndrome"],
    ["Barchart on the FDA's request for another trial", "https://www.barchart.com/story/news/31893796/ironwood-shares-tank-on-regulatory-update-for-apraglutide"],
  ],
  linaclotide: [["US label for Linzess", dailymed("09beda19-56d6-4a56-afdc-9a77b70b2ef3")]],
  plecanatide: [["US label for Trulance", dailymed("fe2895bf-71a6-493a-b0ca-e06b2dfefc82")]],
  larazotide: [["Celiac Disease Foundation on the end of the trial", "https://celiac.org/2022/06/21/9-meters-discontinues-phase-3-clinical-trial-for-potential-celiac-disease-drug-larazotide/"]],
  "pn-943": [
    ["BioSpace on the phase 2 results (2022)", "https://www.biospace.com/article/protagonist-forges-on-with-ulcerative-colitis-drug-despite-missing-key-endpoint-/"],
    ["Record of the trial", "https://ctv.veeva.com/study/pn-943-in-adults-with-moderate-to-severe-active-ulcerative-colitis-uc"],
  ],
  secretin: [["US label for ChiRhoStim", dailymed("b4dfe70f-0a86-4488-9ba1-dcd8f86cbfcd")]],
  sincalide: [["US label for Kinevac", dailymed("1408aabb-6982-48e5-ae9f-504ec43b0003")]],

  // ---------- Heart & blood ----------
  rusfertide: [
    ["ASCO Post on the FDA approval", "https://ascopost.com/articles/2026/08-august/fda-approves-rusfertide-for-erythrocytosis-in-adults-with-polycythemia-vera/"],
    ["AACR: rusfertide approved for polycythemia vera", "https://www.aacr.org/patients-caregivers/progress-against-cancer/first-in-class-drug-rusfertide-approved-for-polycythemia-vera/"],
  ],
  enlicitide: [
    ["TCTMD on the FDA approval", "https://www.tctmd.com/news/fda-approves-enlicitide-oral-pcsk9-inhibitor-ldl-lowering"],
    ["AJMC on the FDA approval", "https://www.ajmc.com/view/fda-approves-enlicitide-first-oral-pcsk9-for-high-cholesterol"],
  ],
  "angiotensin-ii": [
    ["US label for Giapreza", dailymed("c265d69a-3efe-4107-9a9e-e6fd3d531c48")],
    ["European Medicines Agency: assessment of Giapreza", "https://www.ema.europa.eu/en/documents/assessment-report/giapreza-epar-public-assessment-report_en.pdf"],
  ],
  bivalirudin: [["US label for bivalirudin", dailymed("50975be1-6d1f-497c-b989-1825a0fae1a7")]],
  desirudin: [["US label for Iprivask, 2014", fdaLabel("2014/021271s006lbl")]],
  eptifibatide: [["US label for eptifibatide", dailymed("3e7e7cd3-8efa-4d91-a5ab-7fd78b0cc65e")]],
  nesiritide: [["American College of Cardiology on the ASCEND-HF trial", "https://www.acc.org/latest-in-cardiology/clinical-trials/2014/08/20/14/29/ascend-hf"]],
  selepressin: [["Trial in septic shock (SEPSIS-ACT)", pmc(6802260)]],
  vasopressin: [
    ["US label for Vasostrict", dailymed("d162d386-105d-e916-e053-2995a90a350c")],
    ["Trial against noradrenaline (VASST, 2008)", pubmed(18305265)],
  ],
  desmopressin: [["US label for desmopressin tablets", dailymed("9fba5e90-f541-4588-a5e9-b56198f17e87")]],
  terlipressin: [["US label for Terlivaz", dailymed("3a35b86c-f451-4fac-8499-43019e4da354")]],
  elamipretide: [
    ["FDA: accelerated approval for Barth syndrome", fda("news-events/press-announcements/fda-grants-accelerated-approval-first-treatment-barth-syndrome")],
    ["FDA: summary of the trials", fda("drugs/drug-trials-snapshots/drug-trials-snapshots-forzinity")],
  ],

  // ---------- Infections ----------
  bacitracin: [
    ["US Federal Register: why the injection was withdrawn", "https://www.federalregister.gov/documents/2022/09/15/2022-19995/determination-that-bacitracin-for-injection-10000-unitsvial-and-50000-unitsvial-was-withdrawn-from"],
  ],
  lipoglycopeptides: [
    ["US label for Dalvance", dailymed("4b4674d8-4d1e-4728-8465-d42ada33fa5c")],
    ["US label for Orbactiv", dailymed("ff09a726-9f9b-4e30-b509-396781293220")],
    ["US label for Vibativ, 2020", fdaLabel("2020/022110s016lbl")],
  ],
  daptomycin: [["US label for daptomycin", dailymed("7e9a1b82-f2ba-b2a4-619c-bea7768263e1")]],
  echinocandins: [
    ["US label for Rezzayo", dailymed("90073508-6dca-4d27-aa5a-ed837737c35b")],
    ["US label for micafungin, 2021", fdaLabel("2021/212156Orig1s000Lbl")],
  ],
  polymyxins: [["US label for polymyxin B", dailymed("132fe072-9c9a-4c56-9004-c27ee6a467ae")]],
  vancomycin: [["US label for vancomycin", dailymed("60bee69b-be70-412c-9e83-a24a0a8a5e7b")]],
  enfuvirtide: [
    ["Genentech: end of supply in the US", "https://www.gene.com/media/statements/ps_081924"],
    ["MedlinePlus: enfuvirtide", "https://medlineplus.gov/druginfo/meds/a603023.html"],
  ],
  murepavadin: [
    ["BioSpace on the halted phase 3 trials (2019)", "https://www.biospace.com/polyphor-plunges-after-it-halts-enrollment-in-two-pneumonia-trials-due-to-safety-concerns"],
    ["First study in people of the inhaled form", "https://www.pari.com/eflow-technology-partnering/news-publications/spexis-reports-solid-safety-and-pharmacokinetics-results-from-first-in-human-study-with-inhaled-murepavadin-a-novel-macrocycle-compound/"],
  ],
  brilacidin: [
    ["Company results in mouth sores (2017)", "https://www.biospace.com/innovation-pharmaceuticals-reports-positive-topline-results-from-phase-ii-placebo-controlled-trial-of-brilacidin-for-the-prevention-of-oral-mucositis-in-head-and-neck-cancer-patients"],
    ["Record of the COVID-19 trial", "https://ctv.veeva.com/study/a-study-to-evaluate-the-efficacy-and-safety-of-brilacidin-in-hospitalized-participants-with-covid19"],
  ],

  // ---------- Cancer & imaging ----------
  degarelix: [["US label for Firmagon", dailymed("ab11dd8a-0fd9-4013-89ab-e114557c7e4b")]],
  "lu-177-dotatate": [["US label for Lutathera", dailymed("72d1a024-00b7-418a-b36e-b2cb48f2ab55")]],
  "lu-177-psma": [
    ["FDA: approval widened, July 2026", fda("drugs/resources-information-approved-drugs/fda-approves-lutetium-lu-177-vipivotide-tetraxetan-androgen-receptor-pathway-inhibitor-therapy")],
    ["FDA: approval widened, 2025", fda("drugs/resources-information-approved-drugs/fda-expands-pluvictos-metastatic-castration-resistant-prostate-cancer-indication")],
    ["US label for Pluvicto, 2026", fdaLabel("2026/215833s037lbl")],
  ],
  "ga-68-dotatate": [["US label for Netspot", dailymed("b2b3be70-17d8-4093-896c-f1c54a2cf242")]],
  motixafortide: [["US label for Aphexda", dailymed("f7cdc584-ebf0-a68e-e053-6294a90a9ea9")]],
  balixafortide: [["OncLive on the phase 3 result", "https://www.onclive.com/view/balixafortide-plus-eribulin-fails-to-improve-orr-in-advanced-her2-negative-breast-cancer"]],
  "ltx-315": [
    ["CancerNetwork on the melanoma trial, 2026", "https://www.cancernetwork.com/view/intratumoral-ruxotemitide-combo-yields-activity-in-advanced-melanoma"],
    ["Lytix Biopharma: final phase 2 results", "https://news.cision.com/lytix-biopharma-asa/r/lytix-biopharma-asa-reports-promising-final-phase-ii-results-for-ruxotemitide--ltx-315--in-combinati,c4337432"],
  ],

  // ---------- Brain, nerves, sleep, longevity ----------
  semax: [
    ["Study in 110 people after a stroke", pubmed(29798983)],
    ["Review of peptides studied for stroke", pmc(10218113)],
  ],
  selank: [
    ["Trial against medazepam in 62 people", pubmed(18454096)],
    ["Study of its immune effects in anxiety", pubmed(18577961)],
  ],
  cerebrolysin: [
    ["Cochrane review: stroke", "https://www.cochrane.org/CD007026/STROKE_cerebrolysin-acute-ischaemic-stroke"],
    ["Cochrane review, full text (2023)", pmc(10565895)],
  ],
  dihexa: [["The 2014 paper on how it works, since retracted", pmc(4201273)]],
  "pe-22-28": [["Mouse study", pubmed(28955242)]],
  dsip: [
    ["Double-blind study in 16 people with insomnia (1992)", pubmed(1299794)],
    ["Study in severe insomnia (1987)", pubmed(3622582)],
  ],
  epitalon: [["Review", pmc(11943447)]],
  pinealon: [
    ["Review by its main research group", pmc(7795577)],
    ["Cell study", pubmed(21978084)],
  ],
  "mots-c": [
    ["Trial of CB4211, a lab-made relative of MOTS-c", trial("NCT03998514")],
    ["Review of peptides from mitochondria in liver disease", pmc(12788896)],
  ],
  humanin: [
    ["Systematic review: humanin in ageing", pmc(10135985)],
    ["Review of peptides from mitochondria", pmc(9057581)],
  ],
  "foxo4-dri": [
    ["Original mouse study", pmc(5556182)],
    ["Review of FOXO4 in ageing cells (2026)", pmc(13404206)],
  ],
  trofinetide: [
    ["US label for Daybue", dailymed("67e6f2d9-21f6-466f-9def-826c6a4b8257")],
    ["European Medicines Agency: Daybu", ema("Daybu")],
  ],
  "nnz-2591": [
    ["Record of the phase 3 trial", trial("NCT07281079")],
    ["NeurologyLive on the phase 2 results", "https://www.neurologylive.com/view/published-phase-2-data-highlight-potential-nnz-2591-phelan-mcdermid-syndrome"],
  ],
  davunetide: [
    ["Review of treatments for progressive supranuclear palsy", pmc(5802400)],
    ["Later analysis of the trial's data", pubmed(38252447)],
  ],
  ziconotide: [["US label for Prialt", dailymed("b025d8ed-937d-4597-9ad1-0b2f6e0ee5b1")]],
};

/** Sources for the wording that several entries share. */
const SHARED: { applies: (p: Peptide) => boolean; source: Row }[] = [
  {
    applies: (p) => /NAION|sight loss in one eye/.test(p.sideEffects.join(" ")),
    source: ["Healio on the FDA's sight-loss (NAION) warning", "https://www.healio.com/news/ophthalmology/20261109/fda-to-require-naion-risk-warning-for-glp1-therapies"],
  },
  {
    applies: (p) => p.id === "semaglutide",
    source: ["UK regulator (MHRA) on semaglutide and sight loss", "https://www.gov.uk/drug-safety-update/semaglutide-wegovy-ozempic-and-rybelsus-risk-of-non-arteritic-anterior-ischemic-optic-neuropathy-naion"],
  },
  {
    applies: (p) => p.regulatory.includes(US_COMPOUNDING_ALLOWED),
    source: ["US Federal Register: policy on compounding six peptides", "https://www.federalregister.gov/documents/2026/12/23/2026-26219/hhs-enforcement-discretion-policy-regarding-503a-compounding-by-pharmacies-using-certain-peptide"],
  },
  {
    applies: (p) => p.regulatory.includes(US_COMPOUNDING_REFUSED),
    source: ["US Federal Register: proposed rule on compounding", "https://www.federalregister.gov/documents/2026/12/15/2026-25439/amendments-to-the-final-rule-regarding-the-list-of-bulk-drug-substances-that-can-be-used-to-compound"],
  },
  { applies: (p) => p.regulatory.includes("WADA"), source: ["World Anti-Doping Agency: the Prohibited List", "https://www.wada-ama.org/en/prohibited-list"] },
];

/** Ids with their own sources, for tests. */
export const SOURCED_IDS = Object.keys(SOURCES);

export function sourcesFor(p: Peptide): Source[] {
  const rows = [...(SOURCES[p.id] ?? []), ...SHARED.filter((s) => s.applies(p)).map((s) => s.source)];
  return rows.map(([title, url]) => ({ title, url }));
}
