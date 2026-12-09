// Scriptable widget: set URL below to your status.json address
const URL="https://silphconsulting.github.io/health-status/status.json";
const d=await new Request(URL).loadJSON();
const w=new ListWidget();w.backgroundColor=new Color("#0b1210");
const t=(s,sz,c)=>{const x=w.addText(s);x.font=Font.semiboldSystemFont(sz);x.textColor=new Color(c||"#e8f1ee");return x};
t("Health PWA",13,"#7f9690");
t(d.current?`Job ${d.current.n}/${d.jobs_total}`:`${d.jobs_done}/${d.jobs_total} done`,20);
if(d.current){t(d.current.name.slice(0,34),11,"#7f9690");if(d.current.eta_min!=null)t(`~${d.current.eta_min} min left`,12,"#f5b94a")}
w.addSpacer(4);
t(`GPU ${d.gpu?d.gpu.util:"-"}%  RAM ${d.ram.pct}%`,12);
t(`Claude ~$${d.cloud_cost_month.toFixed(2)}/$${d.budget_usd}`,12,"#2fd6a3");
if(d.blockers.length)t(`${d.blockers.length} needs you`,12,"#ff6b6b");
w.refreshAfterDate=new Date(Date.now()+15*60000);
if(config.runsInWidget)Script.setWidget(w);else w.presentSmall();
Script.complete();
