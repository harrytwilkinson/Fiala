/**
 * When each entry's main facts (approval status, warnings, state of the evidence) were last compared with outside sources.
 * Every entry has a month, because library-checks.html says so. Before you add an entry, check it and list its sources in
 * sources.ts; when you check one again, change its month.
 */
export const CHECKED: Record<string, string> = Object.fromEntries(
  [
    ["2026-12", "semaglutide tirzepatide retatrutide cagrilintide liraglutide dulaglutide exenatide survodutide efpeglenatide"],
    ["2026-12", "setmelanotide tesamorelin sermorelin cjc-1295 ipamorelin aod-9604 fragment-176-191 kisspeptin-10 gonadorelin"],
    ["2026-12", "bpc-157 tb-500 thymosin-beta-4 thymosin-alpha-1 kpv mots-c semax epitalon dsip dihexa rusfertide enlicitide"],
    ["2026-12", "pegcetacoplan glepaglutide apraglutide desirudin oxytocin"],
    ["2026-12", "ghk-cu pt-141 melanotan-ii selank mazdutide hexarelin ghrp-2 ghrp-6 igf-1-lr3 ll-37 vip elamipretide pramlintide"],
    ["2026-12", "igf-1-des mk-677 mgf follistatin-344 afamelanotide pe-22-28 teriparatide pinealon cerebrolysin humanin foxo4-dri"],
    ["2026-12", "ara-290 glutathione 5-amino-1mq albiglutide amycretin lixisenatide pemvidutide petrelintide insulin-analogs"],
    ["2026-12", "glucagon dasiglucagon somatropin somapacitan mecasermin pegvisomant melanotan-i acetyl-hexapeptide-8"],
    ["2026-12", "acetyl-octapeptide-3 acetyl-tetrapeptide-5 carnosine syn-ake hexapeptide-9 nonapeptide-1 oligopeptide-1"],
    ["2026-12", "palmitoyl-hexapeptide-12 palmitoyl-pentapeptide-4 palmitoyl-tetrapeptide-7 palmitoyl-tripeptide-1"],
    ["2026-12", "palmitoyl-tripeptide-38 pentapeptide-18 tripeptide-10-citrulline difelikefalin cetrorelix ganirelix goserelin"],
    ["2026-12", "histrelin leuprolide nafarelin triptorelin hcg corticotropin cosyntropin octreotide lanreotide pasireotide"],
    ["2026-12", "abaloparatide calcitonin-salmon palopegteriparatide parathyroid-hormone vosoritide etelcalcetide teduglutide"],
    ["2026-12", "linaclotide plecanatide larazotide pn-943 secretin sincalide angiotensin-ii bivalirudin eptifibatide nesiritide"],
    ["2026-12", "vasopressin selepressin desmopressin terlipressin bacitracin lipoglycopeptides daptomycin echinocandins"],
    ["2026-12", "polymyxins vancomycin enfuvirtide murepavadin brilacidin degarelix lu-177-dotatate lu-177-psma ga-68-dotatate"],
    ["2026-12", "motixafortide balixafortide ltx-315 trofinetide nnz-2591 davunetide ziconotide cyclosporine thymulin nangibotide"],
    ["2026-12", "ecallantide icatibant zilucoplan"],
  ].flatMap(([month, ids]) => ids.split(" ").map((id) => [id, month])),
);

/** e.g. "December 2026", or null if the entry hasn't been checked. */
export function checkedIn(id: string): string | null {
  const month = CHECKED[id];
  return month ? new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) : null;
}
