/*!
 * Asset Factory — Storyboard & Costing Studio
 * © 2026 A. Markantonatos. All rights reserved. Unauthorised distribution is prohibited.
 * Author: A. Markantonatos · Asset Factory (Melbourne). This notice must not be removed.
 *
 * app.js — UI controller: staff gate, tabs, autosave, CSV, images, catalogue, admin.
 */
(function () {
  "use strict";
  const E = window.AFEngine;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => (s == null ? "" : String(s)).replace(/&/g, "&amp;").replace(/</g, "&lt;");

  // ---- access codes (front-door gate; see README for the security note) ----
  const STAFF_CODE = "AF_STAFF_023";
  const ADMIN_CODE = "Asset23B";
  const GATE_KEY = "af_gate_ok_v1";
  const JOB_KEY = "af_current_job_v1";
  const CAT_KEY = "af_catalogue_v1";

  let job = E.newJob();
  let adminUnlocked = false;

  // ================= GATE =================
  function tryGate() {
    const v = $("gateCode").value.trim();
    if (v === STAFF_CODE) {
      sessionStorage.setItem(GATE_KEY, "1");
      showApp();
    } else {
      $("gateErr").textContent = "Incorrect code.";
    }
  }
  function showApp() {
    $("gate").hidden = true; $("app").hidden = false;
    boot();
  }

  // ================= BOOT =================
  function boot() {
    fillSelect($("f-category"), ["", ...E.CATEGORIES]);
    fillSelect($("f-modelKind"), E.MODEL_KINDS);
    fillSelect($("f-hireKind"), E.DAYPARTS);
    // restore autosaved job
    try {
      const saved = JSON.parse(localStorage.getItem(JOB_KEY));
      if (saved && saved.schema) job = saved;
    } catch (e) {}
    bindInputs();
    renderAll();
    renderCatalogue();
  }

  const FIELD_IDS = ["drop","quIndex","asin","bcode","category","treatment","refs","pain","features","props","modelKind","modelBlock"];
  function bindInputs() {
    FIELD_IDS.forEach((k) => {
      const el = $("f-" + k); if (!el) return;
      el.addEventListener("input", () => {
        job[k] = el.value;
        if (k === "category") { onCategory(); }
        if (k === "treatment") { onTreatment(); }
        if (k === "drop" || k === "quIndex") previewQU();
        if (k === "features") renderCost();
        markDirty();
      });
    });
    $("f-templateSetup").addEventListener("change", (e) => { job.templateSetup = e.target.checked; renderCost(); markDirty(); });
    ["f-hireKind","f-hireHours"].forEach(id => $(id).addEventListener("input", () => {
      job.modelHire = { kind: $("f-hireKind").value, hours: parseFloat($("f-hireHours").value) || 0 };
      renderHire(); renderCost(); markDirty();
    }));
    $("f-modelKind").addEventListener("change", () => { job.modelKind = $("f-modelKind").value; renderHire(); renderCost(); markDirty(); });
    $("f-modelBlock").addEventListener("change", () => { job.modelBlock = $("f-modelBlock").value; renderCost(); markDirty(); });
    $("fileInput").addEventListener("change", openFile);
    $("csvInput").addEventListener("change", importCSV);
  }

  function fillSelect(sel, values) { sel.innerHTML = values.map(v => `<option value="${esc(v)}">${esc(v || "—")}</option>`).join(""); }

  function onCategory() {
    const treats = E.CAT_TREAT[job.category] || [];
    fillSelect($("f-treatment"), ["", ...treats]);
    $("f-treatment").value = job.treatment || "";
  }
  function onTreatment() {
    if (!job.treatment) return;
    if (job.beats.length && !confirm(`Replace the current storyboard with the '${job.treatment}' skeleton?`)) return;
    E.loadSkeleton(job, job.treatment);
    renderBeats(); renderTimeline(); renderCost();
  }

  // ================= QU =================
  function previewQU() {
    const q = E.quNumber($("f-drop").value, $("f-quIndex").value);
    $("quPreview").textContent = q;
  }
  function assignQU() {
    job.drop = $("f-drop").value; job.quIndex = parseInt($("f-quIndex").value, 10) || 1;
    job.qu = E.quNumber(job.drop, job.quIndex); job.job = job.qu;
    $("quPreview").textContent = job.qu; $("quTag").textContent = job.qu;
    markDirty();
  }

  // ================= TABS =================
  function tab(name) {
    document.querySelectorAll(".pane").forEach(p => p.hidden = true);
    document.querySelectorAll(".tab").forEach(t => t.classList.toggle("on", t.dataset.tab === name));
    $("t-" + name).hidden = false;
    if (name === "cost") renderCost();
    if (name === "timeline") renderTimeline();
    if (name === "catalogue") renderCatalogue();
    if (name === "admin") renderAdmin();
    if (name === "models") renderHire();
  }

  // ================= RENDER =================
  function renderAll() {
    FIELD_IDS.forEach(k => { const el = $("f-" + k); if (el && job[k] != null) el.value = job[k]; });
    $("f-templateSetup").checked = !!job.templateSetup;
    if (job.modelHire) { $("f-hireKind").value = job.modelHire.kind || "Hourly"; $("f-hireHours").value = job.modelHire.hours || 2; }
    onCategory(); $("f-treatment").value = job.treatment || "";
    previewQU(); if (job.qu) $("quTag").textContent = job.qu;
    renderBeats(); renderTimeline(); renderModels(); renderHire(); renderCost();
  }

  // ---- storyboard ----
  function renderBeats() {
    const host = $("beatList");
    if (!job.beats.length) { host.innerHTML = `<p class="hint pad">No beats yet. Pick a treatment on Details, or + Add beat.</p>`; return; }
    host.innerHTML = job.beats.map((b, i) => `
      <div class="beat">
        <div class="beat-no">${i + 1}</div>
        <div class="beat-im" onclick="AF.pickImage(${i})">${b.image ? `<img src="${b.image}">` : `<span>+ image</span>`}</div>
        <div class="beat-cx">
          <input class="beat-ti" value="${esc(b.title)}" oninput="AF.beatSet(${i},'title',this.value)">
          <textarea class="beat-ds" rows="2" oninput="AF.beatSet(${i},'desc',this.value)">${esc(b.desc)}</textarea>
        </div>
        <div class="beat-ang">
          <label>Angle</label>
          <select onchange="AF.beatSet(${i},'angle',this.value)">${E.ANGLES.map(a => `<option ${a === b.angle ? "selected" : ""}>${esc(a)}</option>`).join("")}</select>
          <button class="btn btn-sm" onclick="AF.pickImage(${i})">Set image…</button>
          <button class="btn btn-sm btn-warn" onclick="AF.removeBeat(${i})">× remove</button>
        </div>
      </div>`).join("");
  }
  function beatSet(i, k, v) {
    job.beats[i][k] = v;
    if (k === "title" || k === "desc") { job.clips.filter(c => c.beat === i).forEach(c => c[k === "title" ? "feature" : "detail"] = v); renderTimeline(); }
    markDirty();
  }
  function addBeat() {
    const i = job.beats.length;
    job.beats.push({ title: "New beat", desc: "Shot description", angle: "Front", image: "", image_name: "" });
    job.clips.push({ beat: i, feature: "New beat", machine: E.DEFAULT_RIG[job.treatment] || "Eclipse", detail: "Shot description", seconds: 5 });
    renderBeats(); renderTimeline(); markDirty();
  }
  function removeBeat(i) {
    job.beats.splice(i, 1);
    job.clips = job.clips.filter(c => c.beat !== i).map(c => (c.beat > i ? { ...c, beat: c.beat - 1 } : c));
    renderBeats(); renderTimeline(); markDirty();
  }

  // ---- images ----
  let pickIndex = null;
  function pickImage(i) {
    pickIndex = i;
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
    inp.onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => { downscale(r.result, 900, (data) => { job.beats[pickIndex].image = data; job.beats[pickIndex].image_name = f.name; renderBeats(); markDirty(); }); };
      r.readAsDataURL(f);
    };
    inp.click();
  }
  function downscale(dataUrl, max, cb) {
    const img = new Image();
    img.onload = () => {
      let { width: w, height: h } = img;
      const s = Math.min(1, max / Math.max(w, h)); w = Math.round(w * s); h = Math.round(h * s);
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      c.getContext("2d").drawImage(img, 0, 0, w, h);
      cb(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => cb(dataUrl);
    img.src = dataUrl;
  }

  // ---- timeline ----
  const SEGCOL = ["#0e7c86","#1f8a5b","#b8532a","#5b6b8c","#8a5a12","#7a3e6d","#2a6db8","#4a7c59"];
  function renderTimeline() {
    const body = $("tlBody");
    body.innerHTML = job.clips.map((c, i) => `
      <tr>
        <td class="c">${(c.beat != null ? c.beat + 1 : "–")}</td>
        <td>${esc(c.feature)}</td>
        <td><select onchange="AF.clipSet(${i},'machine',this.value)">${E.RIGS.map(r => `<option ${r === c.machine ? "selected" : ""}>${esc(r)}</option>`).join("")}</select></td>
        <td>${esc(c.detail)}</td>
        <td class="c"><input class="secin" type="number" min="1" value="${c.seconds}" oninput="AF.clipSet(${i},'seconds',this.value)"></td>
      </tr>`).join("");
    const tot = E.totalSeconds(job);
    const t = E.TREATMENTS[job.treatment];
    let note = "";
    if (t) { if (tot < t.min) note = ` · below ${t.min}s`; else if (tot > t.max) note = ` · above ${t.max}s`; else note = ` · within ${t.min}–${t.max}s`; }
    $("tlMeter").textContent = `Total ${tot}s · ${job.clips.length} clips${note}`;
    const bar = $("tlBar"); bar.innerHTML = "";
    const T = Math.max(1, tot);
    job.clips.forEach((c, i) => {
      const d = document.createElement("div"); d.className = "seg";
      d.style.width = ((c.seconds / T) * 100) + "%"; d.style.background = SEGCOL[i % SEGCOL.length];
      if ((c.seconds / T) > 0.06) d.innerHTML = `<b>${c.seconds}s</b><span>${esc(c.feature).slice(0, 14)}</span>`;
      bar.appendChild(d);
    });
  }
  function clipSet(i, k, v) {
    if (k === "seconds") v = Math.max(1, parseInt(v, 10) || 1);
    job.clips[i][k] = v; renderTimeline();
    if (k === "seconds") renderCost();
    markDirty();
  }

  // ---- models + hire ----
  function renderModels() {
    const host = $("modelList");
    if (!job.models.length) { host.innerHTML = `<p class="hint pad">No models added.</p>`; return; }
    host.innerHTML = job.models.map((m, i) => `
      <div class="mrow">
        <div class="m-im" onclick="AF.pickModelImg(${i})">${m.image ? `<img src="${m.image}">` : `<span>+ headshot</span>`}</div>
        <div class="m-fields">
          <input placeholder="Name" value="${esc(m.name)}" oninput="AF.modelSet(${i},'name',this.value)">
          <input placeholder="Agency / portfolio link" value="${esc(m.link)}" oninput="AF.modelSet(${i},'link',this.value)">
        </div>
        <textarea placeholder="Physical info" oninput="AF.modelSet(${i},'phys',this.value)">${esc(m.phys)}</textarea>
        <select onchange="AF.modelSet(${i},'contract',this.value)">${E.CONTRACTS.map(c => `<option ${c === m.contract ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
        <button class="btn btn-sm btn-warn" onclick="AF.removeModel(${i})">×</button>
      </div>`).join("");
  }
  function addModel() { job.models.push({ name: "", link: "", phys: "", contract: E.CONTRACTS[0], image: "" }); renderModels(); markDirty(); }
  function removeModel(i) { job.models.splice(i, 1); renderModels(); markDirty(); }
  function modelSet(i, k, v) { job.models[i][k] = v; markDirty(); }
  function pickModelImg(i) {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
    inp.onchange = (e) => { const f = e.target.files[0]; if (!f) return; const r = new FileReader();
      r.onload = () => downscale(r.result, 700, (d) => { job.models[i].image = d; renderModels(); markDirty(); }); r.readAsDataURL(f); };
    inp.click();
  }
  function renderHire() {
    if (!job.modelHire) job.modelHire = { kind: "Hourly", hours: 2 };
    const noModel = !job.modelKind || job.modelKind === "None";
    if (noModel) { $("hireCalc").innerHTML = `<p class="hint">No model selected — no hire fee.</p>`; return; }
    const h = E.modelHire(job.modelHire.kind, job.modelHire.hours);
    $("hireCalc").innerHTML = `
      <div class="hirebox">
        <div class="hrow"><span>Hours</span><b>${h.hours}</b></div>
        <div class="hrow"><span>Base (${E.money(E.getRates().modelHourly)}/h)</span><b>${E.money(h.base)}</b></div>
        <div class="hrow"><span>Agency service fee (15%)</span><b>${E.money(h.agency)}</b></div>
        <div class="hrow"><span>Superannuation (12%)</span><b>${E.money(h.sup)}</b></div>
        <div class="hrow tot"><span>Ex-GST</span><b>${E.money(h.exGst)}</b></div>
        <div class="hrow"><span>Inc-GST</span><b>${E.money(h.incGst)}</b></div>
      </div>`;
  }

  // ---- costing ----
  function renderCost() {
    const c = E.costJob(job);
    $("costOut").innerHTML = `
      <table class="costtable">
        <tr><td>Treatment base (${esc(job.treatment || "—")})</td><td>${E.money(c.treatmentBase)}</td></tr>
        ${c.extraFeatures ? `<tr><td>Extra features × ${c.extraFeatures} @ ${E.money(E.getRates().perFeature)}</td><td>${E.money(c.featureFee)}</td></tr>` : ""}
        ${c.setup ? `<tr><td>Template set-up</td><td>${E.money(c.setup)}</td></tr>` : ""}
        ${c.modelHireExGst ? `<tr><td>Model hire (${c.modelHireHours}h, ex-GST)</td><td>${E.money(c.modelHireExGst)}</td></tr>` : ""}
        ${c.modelBlock ? `<tr><td>Model usage block</td><td>${E.money(c.modelBlock)}</td></tr>` : ""}
        <tr class="sub"><td>Subtotal (ex-GST)</td><td>${E.money(c.subtotal)}</td></tr>
        <tr><td>GST (10%)</td><td>${E.money(c.gst)}</td></tr>
        <tr class="tot"><td>Total (inc-GST)</td><td>${E.money(c.total)}</td></tr>
      </table>`;
    $("costWarn").innerHTML = c.warnings.map(w => `<div class="warn">⚠ ${esc(w)}</div>`).join("");
  }

  // ================= ADMIN =================
  function renderAdmin() {
    $("adminLock").hidden = adminUnlocked;
    $("adminPanel").hidden = !adminUnlocked;
    if (adminUnlocked) renderRateGrid();
  }
  function tryAdmin() {
    if ($("adminCode").value === ADMIN_CODE) { adminUnlocked = true; renderAdmin(); }
    else $("adminErr").textContent = "Incorrect admin code.";
  }
  function lockAdmin() { adminUnlocked = false; $("adminCode").value = ""; renderAdmin(); }
  const RATE_LABELS = {
    videoNoModel: "Base video — no model", videoWithModel: "Base video — with model/lifestyle",
    showMe: "Show Me (hand + infographic)", fitting2Model: "Try On / Fitting (2-model)",
    wbShared: "WB ×4 shared template", wbInfographic: "WB ×1 + infographic",
    templateSetup: "Template set-up (once)", perFeature: "Per additional feature (provisional)",
    featureBase: "Features included in base", modelHourly: "Model hourly rate",
    agencyFeePct: "Agency service fee (0–1)", superPct: "Superannuation (0–1)",
    minBookingHours: "Min booking hours", modelBlockUnrecognisable: "Model block — unrecognisable",
    modelBlockRecognisable: "Model block — recognisable", gstPct: "GST (0–1)"
  };
  function renderRateGrid() {
    const r = E.getRates();
    $("rateGrid").innerHTML = Object.keys(RATE_LABELS).map(k =>
      `<div class="rfld"><label>${esc(RATE_LABELS[k])}</label><input id="rate-${k}" type="number" step="any" value="${r[k]}"></div>`).join("");
  }
  function saveRates() {
    const r = E.getRates();
    Object.keys(RATE_LABELS).forEach(k => { const el = $("rate-" + k); if (el) r[k] = parseFloat(el.value); });
    E.setRates(r); $("rateSaved").textContent = "Saved. Costing updated."; renderCost();
  }
  function resetRates() { E.resetRates(); renderRateGrid(); renderCost(); $("rateSaved").textContent = "Reset to defaults."; }

  // ================= FILE / CSV / CATALOGUE =================
  function markDirty() { localStorage.setItem(JOB_KEY, JSON.stringify(job)); flashSaved(); }
  let flashT;
  function flashSaved() { const d = $("autosaveDot"); d.textContent = "saving…"; clearTimeout(flashT); flashT = setTimeout(() => d.textContent = "saved", 400); }

  function newJob() { if (job.beats.length && !confirm("Start a new job? Current work stays in the catalogue if saved.")) return; job = E.newJob(); renderAll(); markDirty(); }
  function download() {
    const name = (job.qu || job.asin || "storyboard") + ".afjob";
    dl(new Blob([JSON.stringify(job, null, 1)], { type: "application/json" }), name);
  }
  function openFilePicker() { $("fileInput").click(); }
  function openFile(e) {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader(); r.onload = () => { try { job = JSON.parse(r.result); renderAll(); markDirty(); } catch (x) { alert("Could not read that job file."); } };
    r.readAsText(f); e.target.value = "";
  }

  function exportCSV() {
    const rows = job.beats.map((b, i) => {
      const c = job.clips.find(x => x.beat === i) || {};
      return { Beat: i + 1, Title: b.title, ShotDetail: b.desc, Angle: b.angle, Machine: c.machine || "", Seconds: c.seconds || "", Image: b.image_name || "", ASIN: job.asin, QU: job.qu, Treatment: job.treatment };
    });
    const head = Object.keys(rows[0] || { Beat: "" });
    const csv = [head.join(",")].concat(rows.map(r => head.map(h => csvCell(r[h])).join(","))).join("\n");
    dl(new Blob([csv], { type: "text/csv" }), (job.qu || job.asin || "storyboard") + ".csv");
  }
  function csvCell(v) { v = (v == null ? "" : String(v)); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }

  function importCSVPicker() { $("csvInput").click(); }
  function importCSV(e) {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { applyCSV(r.result); e.target.value = ""; };
    r.readAsText(f);
  }
  function applyCSV(text) {
    const rows = parseCSV(text); if (!rows.length) { alert("Empty CSV."); return; }
    const head = rows[0].map(h => h.trim().toLowerCase());
    const idx = (names) => { for (const n of names) { const i = head.indexOf(n); if (i >= 0) return i; } return -1; };
    const iTitle = idx(["title", "beat title", "feature", "feature / function"]);
    const iDetail = idx(["shotdetail", "shot detail", "detail", "desc", "description"]);
    const iAngle = idx(["angle", "camera angle"]);
    const iMachine = idx(["machine", "camera", "camera / machine", "rig"]);
    const iSec = idx(["seconds", "sec", "duration"]);
    const beats = [], clips = [];
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i]; if (!row.length || row.every(c => !c.trim())) continue;
      const title = iTitle >= 0 ? row[iTitle] : ("Beat " + i);
      const detail = iDetail >= 0 ? row[iDetail] : "";
      const angle = iAngle >= 0 ? row[iAngle] : "Front";
      const machine = iMachine >= 0 ? normaliseRig(row[iMachine]) : "Eclipse";
      const sec = iSec >= 0 ? Math.max(1, parseInt(row[iSec], 10) || 5) : 5;
      const bi = beats.length;
      beats.push({ title, desc: detail, angle: E.ANGLES.includes(angle) ? angle : "Front", image: "", image_name: "" });
      clips.push({ beat: bi, feature: title, machine, detail, seconds: sec });
    }
    if (!beats.length) { alert("No beat rows found in CSV."); return; }
    if (job.beats.length && !confirm(`Import ${beats.length} beats from CSV? This replaces the current storyboard.`)) return;
    job.beats = beats; job.clips = clips;
    renderBeats(); renderTimeline(); renderCost(); markDirty();
    alert(`Imported ${beats.length} beats.`);
  }
  function normaliseRig(s) { s = (s || "").trim(); const hit = E.RIGS.find(r => r.toLowerCase() === s.toLowerCase() || s.toLowerCase().startsWith(r.toLowerCase())); return hit || "Eclipse"; }
  function parseCSV(text) {
    const rows = []; let row = [], cur = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else { if (ch === '"') q = true; else if (ch === ",") { row.push(cur); cur = ""; } else if (ch === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; } else if (ch !== "\r") cur += ch; }
    }
    if (cur.length || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }

  // ---- catalogue (browser store) ----
  function getCatalogue() { try { return JSON.parse(localStorage.getItem(CAT_KEY)) || []; } catch (e) { return []; } }
  function saveToCatalogue() {
    if (!job.qu) { if (!confirm("No QU assigned. Save anyway?")) return; }
    const cat = getCatalogue();
    const key = job.qu || job.asin || ("job_" + Date.now());
    const c = E.costJob(job);
    const entry = { key, qu: job.qu, asin: job.asin, treatment: job.treatment, total: c.total, saved: new Date().toISOString(), job: JSON.parse(JSON.stringify(job)) };
    const i = cat.findIndex(x => x.key === key);
    if (i >= 0) cat[i] = entry; else cat.push(entry);
    localStorage.setItem(CAT_KEY, JSON.stringify(cat));
    renderCatalogue(); flashSaved();
  }
  function renderCatalogue() {
    const cat = getCatalogue();
    $("catBody").innerHTML = cat.length ? cat.map((e, i) => `
      <tr><td>${esc(e.qu || "—")}</td><td>${esc(e.asin || "")}</td><td>${esc(e.treatment || "")}</td>
      <td>${E.money(e.total || 0)}</td><td>${(e.saved || "").slice(0, 10)}</td>
      <td><button class="btn btn-sm" onclick="AF.loadCat(${i})">Open</button>
          <button class="btn btn-sm" onclick="AF.dlCat(${i})">Download</button>
          <button class="btn btn-sm btn-warn" onclick="AF.delCat(${i})">×</button></td></tr>`).join("") :
      `<tr><td colspan="6" class="hint pad">No saved jobs yet.</td></tr>`;
  }
  function loadCat(i) { const e = getCatalogue()[i]; if (e && e.job) { job = e.job; renderAll(); tab("details"); markDirty(); } }
  function dlCat(i) { const e = getCatalogue()[i]; if (e) dl(new Blob([JSON.stringify(e.job, null, 1)], { type: "application/json" }), (e.qu || e.asin || "job") + ".afjob"); }
  function delCat(i) { const cat = getCatalogue(); cat.splice(i, 1); localStorage.setItem(CAT_KEY, JSON.stringify(cat)); renderCatalogue(); }
  function exportCatalogueIndex() {
    const cat = getCatalogue();
    const head = ["QU", "ASIN", "Treatment", "Total_incGST", "Saved"];
    const csv = [head.join(",")].concat(cat.map(e => [e.qu, e.asin, e.treatment, e.total, (e.saved || "").slice(0, 10)].map(csvCell).join(","))).join("\n");
    dl(new Blob([csv], { type: "text/csv" }), "AF_catalogue_index.csv");
  }

  function dl(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }

  // ================= EXPOSE =================
  window.AF = {
    tryGate, tab, newJob, openFilePicker, download, exportCSV, importCSVPicker, saveToCatalogue, exportCatalogueIndex,
    assignQU, addBeat, removeBeat, beatSet, pickImage, clipSet, addModel, removeModel, modelSet, pickModelImg,
    tryAdmin, lockAdmin, saveRates, resetRates, loadCat, dlCat, delCat
  };

  // auto-enter if already gated this session
  document.addEventListener("DOMContentLoaded", () => {
    if (sessionStorage.getItem(GATE_KEY) === "1") showApp();
  });
})();
