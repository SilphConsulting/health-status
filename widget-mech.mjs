const STATUS_URL = "https://silphconsulting.github.io/health-status/status.json";
const d = await new Request(STATUS_URL).loadJSON();
const STEEL = "#9aa7b0", ORANGE = "#ff8a1f", LED = "#5dff8f", RED = "#ff4d3d", INK = "#e6ebee", DIM = "#5b6770", TRACK = "#262d33";
function mono(sz, b) { return b ? Font.boldMonospacedSystemFont(sz) : Font.regularMonospacedSystemFont(sz); }
function mul(a, b) { return a / (1 / b); }
function lvl(p) { return p > 85 ? RED : (p > 60 ? ORANGE : LED); }
const w = new ListWidget();
const g = new LinearGradient();
g.colors = [new Color("#1a1f24"), new Color("#0b0d0f")];
g.locations = [0, 1];
w.backgroundGradient = g;
w.setPadding(12, 14, 12, 14);
function txt(st, s, sz, c, b) {
  const x = st.addText(s);
  x.font = mono(sz, b);
  x.textColor = new Color(c);
  x.lineLimit = 1;
  x.minimumScaleFactor = 0.6;
  return x;
}
function bar(p, wd, ht, c) {
  const dc = new DrawContext();
  dc.size = new Size(wd, ht);
  dc.opaque = false;
  dc.respectScreenScale = true;
  dc.setFillColor(new Color(TRACK));
  dc.fillRect(new Rect(0, 0, wd, ht));
  dc.setFillColor(new Color(c));
  dc.fillRect(new Rect(0, 0, mul(Math.max(0, Math.min(100, p)) / 100, wd), ht));
  return dc.getImage();
}
function segs(done, total, wd, ht) {
  const dc = new DrawContext();
  dc.size = new Size(wd, ht);
  dc.opaque = false;
  dc.respectScreenScale = true;
  const gap = 3;
  const sw = (wd - mul(gap, total - 1)) / total;
  for (let i = 0; i < total; i++) {
    const c = i < done ? LED : (i == done ? ORANGE : TRACK);
    dc.setFillColor(new Color(c));
    dc.fillRect(new Rect(mul(i, sw + gap), 0, sw, ht));
  }
  return dc.getImage();
}
const df = new DateFormatter();
df.dateFormat = "HH:mm";
const ageMin = Math.round((Date.now() / 1000 - d.updated) / 60);
const stale = ageMin > 15;

const head = w.addStack();
head.centerAlignContent();
txt(head, "HEALTH PWA-SILPH BUILD", 11, ORANGE, true);
head.addSpacer();
txt(head, stale ? "STALE " + ageMin + "m" : df.string(new Date(mul(d.updated, 1000))), 10, stale ? RED : DIM, true);
w.addSpacer(6);

const job = w.addStack();
job.centerAlignContent();
if (d.current) {
  txt(job, "JOB " + d.current.n + "/" + d.jobs_total, 22, INK, true);
  job.addSpacer();
  if (d.current.eta_min != null) txt(job, "T-" + d.current.eta_min + " MIN", 14, ORANGE, true);
} else {
  txt(job, d.jobs_done + "/" + d.jobs_total + " DONE", 22, INK, true);
}
if (d.current) txt(w, d.current.name.toUpperCase().slice(0, 44), 10, STEEL, false);
w.addSpacer(5);
const sg = w.addImage(segs(d.jobs_done, d.jobs_total, 300, 6));
sg.imageSize = new Size(300, 6);
w.addSpacer(9);

const row = w.addStack();
const gpuP = d.gpu ? d.gpu.util : 0;
const plan = d.plan || {};
const claudeP = plan.weekly_pct != null ? plan.weekly_pct : 0;
const cols = [
  ["GPU", gpuP + "%", gpuP, d.gpu ? Math.round(mul(d.gpu.vram_used / d.gpu.vram_total, 100)) + "% VRAM" : ""],
  ["RAM", d.ram.pct + "%", d.ram.pct, ""],
  ["CLAUDE WK", claudeP + "%", claudeP, plan.weekly_reset ? "RESETS " + plan.weekly_reset.toUpperCase() : ""]
];
for (let i = 0; i < cols.length; i++) {
  const c = cols[i];
  const col = row.addStack();
  col.layoutVertically();
  txt(col, c[0], 9, DIM, true);
  txt(col, c[1], 17, lvl(c[2]), true);
  const b = col.addImage(bar(c[2], 86, 5, lvl(c[2])));
  b.imageSize = new Size(86, 5);
  txt(col, c[3] || " ", 8, STEEL, false);
  if (i < cols.length - 1) row.addSpacer();
}
w.addSpacer(6);

const foot = w.addStack();
foot.centerAlignContent();
const m = d.active_model ? d.active_model.replace("claude-", "CLAUDE ").replace("qwen36-moe-64k:latest", "LOCAL QWEN") : "IDLE";
txt(foot, m.toUpperCase(), 9, STEEL, false);
foot.addSpacer();
if (d.blockers.length) txt(foot, "! " + d.blockers.length + " NEEDS YOU", 10, RED, true);
else txt(foot, "ALL CLEAR", 10, LED, true);

w.refreshAfterDate = new Date(Date.now() + 900000);
if (config.runsInWidget) Script.setWidget(w); else w.presentMedium();
Script.complete();
