/*!
 * Asset Factory — Storyboard & Costing Studio
 * © 2026 A. Markantonatos. All rights reserved. Unauthorised distribution is prohibited.
 * Author: A. Markantonatos · Asset Factory (Melbourne). This notice must not be removed.
 *
 * engine.js — domain constants, costing model, QU generator, job schema.
 * Durations are in SECONDS throughout.
 */
(function (global) {
  "use strict";

  // ---- editable defaults (Admin calculator can override; persisted to localStorage) ----
  const DEFAULT_RATES = {
    // video base fees (AUD ex-GST)
    videoNoModel: 337,
    videoWithModel: 589,
    showMe: 370,
    fitting2Model: 825,
    wbShared: 159,
    wbInfographic: 130,
    templateSetup: 110,
    // per-additional-feature (provisional — Craig sign-off)
    perFeature: 75,
    featureBase: 4,          // features included before per-feature kicks in
    // model hiring (additive method, per your agency terms)
    modelHourly: 225,
    agencyFeePct: 0.15,      // on base
    superPct: 0.12,          // on base
    minBookingHours: 2,
    // model usage blocks (separate from hire)
    modelBlockUnrecognisable: 1800,
    modelBlockRecognisable: 3200,
    gstPct: 0.10
  };

  const CATEGORIES = ["Electronics", "Accessories", "Homewares", "Fashion", "Baby / Childcare"];
  const RIGS = ["Eclipse", "Overhead UB Camera", "Horizontal", "Vertical", "Live"];
  const ANGLES = ["Front", "3/4 Left", "3/4 Right", "Side — Left", "Side — Right", "Back",
    "Top-down / Overhead", "Low angle", "Detail / Macro", "Hero", "Scale / in-hand", "Packaging"];
  const CONTRACTS = ["Term agreement", "Product lifetime", "Ecom / other", "In perpetuity"];
  const MODEL_KINDS = ["None", "Recognisable", "Nose-down / unrecognisable", "Hand / wrist", "Two models (fitting)"];
  const DAYPARTS = ["Hourly", "Half day (4h)", "Full day (8h)"];

  // treatment -> {min,max seconds, beats:[[title,desc,angle]...]}
  const TREATMENTS = {
    "Product Summary": { min: 20, max: 30, beats: [["Hero","Product hero","Hero"],["Part 1","Key part / feature 1","Detail / Macro"],["Part 2","Key part / feature 2","Detail / Macro"],["In use","In-use moment","Front"],["End card","End card / logo","Hero"]] },
    "Product Summary + Infographics": { min: 20, max: 40, beats: [["Hero","Product hero","Hero"],["Callout 1","Feature callout 1","Detail / Macro"],["Callout 2","Feature callout 2","Detail / Macro"],["In use","In-use moment","Front"],["Spec","Spec infographic","Detail / Macro"]] },
    "Product Feature": { min: 30, max: 60, beats: [["Hook","Open on the problem / hook","Front"],["Reveal","Product reveal","Hero"],["Feature 1","Feature 1 in use","Detail / Macro"],["Feature 2","Feature 2 in use","Detail / Macro"],["Feature 3","Feature 3 in use","Detail / Macro"],["Feature 4","Feature 4 in use","Detail / Macro"],["Payoff","Payoff / CTA","Hero"]] },
    "Show Me": { min: 30, max: 60, beats: [["Hero","Product hero on table","Hero"],["Scale","Rotate & show scale","Scale / in-hand"],["Feature","Key feature close-up","Detail / Macro"],["In use","In-use moment","Front"],["End card","End card / logo","Hero"]] },
    "Unboxing": { min: 20, max: 90, beats: [["Sealed","Sealed box, front","Top-down / Overhead"],["Open","Opening the box","Top-down / Overhead"],["Contents","Contents laid out","Top-down / Overhead"],["Hero","First-look hero item","Hero"],["Recap","What-you-get recap","Hero"]] },
    "How to Use": { min: 20, max: 120, beats: [["Setup","Setup / starting state","Top-down / Overhead"],["Step 1","Step 1","Top-down / Overhead"],["Step 2","Step 2","Top-down / Overhead"],["Step 3","Step 3","Top-down / Overhead"],["Step 4","Step 4","Top-down / Overhead"],["Adjust","Adjustment / ergonomics","Detail / Macro"],["Final","Correct final state","Hero"]] },
    "Try On / Fitting": { min: 20, max: 40, beats: [["Model A","Model A — size / height","Front"],["Movement","Movement / drape","3/4 Left"],["Detail","Fabric / fit detail","Detail / Macro"],["Model B","Model B — contrast size","Front"],["Styled","Full styled look","Hero"]] },
    "Lifestyle": { min: 20, max: 40, beats: [["Scene","Product in scene","Front"],["Use","In-use lifestyle moment","Front"],["Detail","Hero detail","Detail / Macro"],["Context","Context / environment","Front"],["End card","End card / logo","Hero"]] },
    "WB + Infographic": { min: 30, max: 90, beats: [["MAIN","MAIN packshot","Front"],["Angle 2","Angle 2","3/4 Left"],["Angle 3","Angle 3","3/4 Right"],["Angle 4","Angle 4","Side — Left"],["Infographic","Infographic from MAIN","Detail / Macro"]] },
    "WB + Infographic (ghost mannequin)": { min: 30, max: 120, beats: [["MAIN","Ghost-mannequin MAIN","Front"],["Back","Back view","Back"],["Detail","Fabric / stitch detail","Detail / Macro"],["Flat","Flatlay","Top-down / Overhead"],["Infographic","Size / fit infographic","Detail / Macro"]] }
  };
  const CAT_TREAT = {
    "Electronics": ["Product Summary","Product Summary + Infographics","Product Feature","Show Me","How to Use","Unboxing","WB + Infographic"],
    "Accessories": ["Product Summary","Product Summary + Infographics","Show Me","WB + Infographic","Lifestyle"],
    "Homewares": ["How to Use","Show Me","Product Feature","Product Summary","WB + Infographic"],
    "Fashion": ["Try On / Fitting","Lifestyle","WB + Infographic (ghost mannequin)","Show Me"],
    "Baby / Childcare": ["How to Use","Product Summary","Show Me","Lifestyle"]
  };
  const DEFAULT_RIG = { "Unboxing":"Overhead UB Camera","Try On / Fitting":"Live","Lifestyle":"Live","WB + Infographic (ghost mannequin)":"Horizontal" };

  // ---------- rates persistence ----------
  const RATE_KEY = "af_rates_v1";
  function getRates() {
    try { const s = JSON.parse(localStorage.getItem(RATE_KEY)); return Object.assign({}, DEFAULT_RATES, s || {}); }
    catch (e) { return Object.assign({}, DEFAULT_RATES); }
  }
  function setRates(r) { localStorage.setItem(RATE_KEY, JSON.stringify(r)); }
  function resetRates() { localStorage.removeItem(RATE_KEY); }

  // ---------- QU number ----------
  function quNumber(drop, n) {
    const d = String(parseInt(drop || 0, 10)).padStart(2, "0");
    const nn = String(parseInt(n || 1, 10)).padStart(2, "0");
    return `QU-${d}${nn}_AMZN_AF_AU`;
  }

  // ---------- model hire (additive: agency & super on base, then GST) ----------
  function modelHire(kind, hours, rates) {
    rates = rates || getRates();
    let h = parseFloat(hours || 0);
    if (kind === "Half day (4h)") h = 4;
    else if (kind === "Full day (8h)") h = 8;
    else h = Math.max(rates.minBookingHours, h || 0);   // hourly enforces 2h min
    const base = rates.modelHourly * h;
    const agency = base * rates.agencyFeePct;
    const sup = base * rates.superPct;
    const exGst = base + agency + sup;
    const incGst = exGst * (1 + rates.gstPct);
    return { hours: h, base, agency, sup, exGst: round2(exGst), incGst: round2(incGst) };
  }

  // ---------- treatment base fee ----------
  function treatmentFee(treatment, opts, rates) {
    rates = rates || getRates(); opts = opts || {};
    const withModel = !!opts.withModel;
    let fee = 0;
    switch (treatment) {
      case "Show Me": fee = rates.showMe; break;
      case "Try On / Fitting": fee = rates.fitting2Model; break;
      case "WB + Infographic":
      case "WB + Infographic (ghost mannequin)": fee = rates.wbInfographic; break;
      default: fee = withModel ? rates.videoWithModel : rates.videoNoModel;
    }
    // extra features beyond base
    const feats = Math.max(0, (opts.featureCount || 0) - rates.featureBase);
    const featureFee = feats * rates.perFeature;
    return { base: fee, featureFee, features: feats };
  }

  // ---------- full job costing ----------
  function costJob(job, rates) {
    rates = rates || getRates();
    const withModel = job.modelKind && job.modelKind !== "None" && job.modelKind !== "Hand / wrist";
    const featureCount = (job.features || "").split(/\n+/).filter(x => x.trim()).length;
    const t = treatmentFee(job.treatment, { withModel, featureCount }, rates);
    const setup = job.templateSetup ? rates.templateSetup : 0;

    // model hire (optional, from selector)
    let hire = { exGst: 0, incGst: 0, hours: 0 };
    if (job.modelHire && job.modelHire.kind && job.modelKind !== "None") {
      hire = modelHire(job.modelHire.kind, job.modelHire.hours, rates);
    }
    // usage block (optional)
    let block = 0;
    if (job.modelBlock === "unrecognisable") block = rates.modelBlockUnrecognisable;
    else if (job.modelBlock === "recognisable") block = rates.modelBlockRecognisable;

    const subtotal = t.base + t.featureFee + setup + hire.exGst + block;
    const gst = subtotal * rates.gstPct;
    return {
      treatmentBase: t.base, featureFee: t.featureFee, extraFeatures: t.features,
      setup, modelHireExGst: hire.exGst, modelHireHours: hire.hours, modelBlock: block,
      subtotal: round2(subtotal), gst: round2(gst), total: round2(subtotal + gst),
      warnings: costWarnings(job, rates)
    };
  }

  function costWarnings(job, rates) {
    const w = [];
    if (job.modelKind === "Recognisable")
      w.push("Recognisable talent — confirm agency usage rights & term (no perpetual rights by default).");
    const feats = (job.features || "").split(/\n+/).filter(x => x.trim()).length;
    if (feats > rates.featureBase)
      w.push(`Per-additional-feature rate is provisional ($${rates.perFeature}/feature) — needs Craig sign-off.`);
    if (["Unboxing"].includes(job.treatment))
      w.push("Unboxing has no separately-agreed rate — long runtimes carry unpriced edit time.");
    return w;
  }

  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function money(n) { return "$" + (Math.round(n * 100) / 100).toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  // ---------- job schema ----------
  function newJob() {
    return {
      schema: 1, author: "A. Markantonatos",
      drop: "", quIndex: 1, qu: "",
      job: "", asin: "", bcode: "", category: "", treatment: "", refs: "",
      pain: "", features: "", props: "",
      modelKind: "None",
      modelHire: { kind: "Hourly", hours: 2 },
      modelBlock: "none", templateSetup: false,
      beats: [], clips: [], models: [],
      modified: new Date().toISOString()
    };
  }

  function loadSkeleton(job, treatment) {
    const t = TREATMENTS[treatment]; if (!t) return job;
    job.treatment = treatment;
    const n = t.beats.length;
    const target = Math.max(t.min, Math.min(t.max, 7 + n * 5));
    const each = Math.max(1, Math.round(target / n));
    job.beats = t.beats.map(b => ({ title: b[0], desc: b[1], angle: b[2], image: "", image_name: "" }));
    const rig = DEFAULT_RIG[treatment] || "Eclipse";
    const durs = Array(n).fill(each); durs[n - 1] = Math.max(1, target - each * (n - 1));
    job.clips = t.beats.map((b, i) => ({ beat: i, feature: b[0], machine: rig, detail: b[1], seconds: durs[i] }));
    return job;
  }
  function totalSeconds(job) { return (job.clips || []).reduce((a, c) => a + (parseInt(c.seconds, 10) || 0), 0); }

  global.AFEngine = {
    DEFAULT_RATES, CATEGORIES, RIGS, ANGLES, CONTRACTS, MODEL_KINDS, DAYPARTS,
    TREATMENTS, CAT_TREAT, DEFAULT_RIG,
    getRates, setRates, resetRates,
    quNumber, modelHire, treatmentFee, costJob, money, round2,
    newJob, loadSkeleton, totalSeconds
  };
})(window);
