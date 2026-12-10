#!/usr/bin/env python3
"""Writes status.json for the Health PWA status page. No patient data, no secrets."""
import json, sqlite3, subprocess, time, datetime, os
HERE=os.path.dirname(os.path.abspath(__file__))
BUDGET_USD=20.0
# ESTIMATE ONLY: USD per million tokens, Sonnet-class list prices (unverified for this model). Edit to match your plan.
RATES={'input':3.0,'output':15.0,'cache_read':0.30,'cache_write':3.75}
def sh(c):
    try: return subprocess.run(c,shell=True,capture_output=True,text=True,timeout=15).stdout.strip()
    except Exception: return ""
# GPU / RAM
g=sh("/usr/lib/wsl/lib/nvidia-smi --query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu --format=csv,noheader,nounits").split(",")
gpu={"util":int(g[0]),"vram_used":int(g[1]),"vram_total":int(g[2]),"temp":int(g[3])} if len(g)==4 else None
m=[l for l in open('/proc/meminfo')]; mi={l.split(':')[0]:int(l.split()[1]) for l in m}
ram={"pct":round(100*(1-mi['MemAvailable']/mi['MemTotal']))}
# models
loaded=sh("ollama ps | tail -n +2 | awk '{print $1}'").split()
c=sqlite3.connect('file:/root/.hermes/state.db?mode=ro',uri=True)
month=datetime.datetime.now().replace(day=1,hour=0,minute=0,second=0).timestamp()
rows=c.execute("select model,billing_provider,sum(api_call_count),sum(input_tokens),sum(output_tokens),sum(cache_read_tokens),sum(cache_write_tokens),sum(coalesce(actual_cost_usd,estimated_cost_usd,0)) from session_model_usage where last_seen>=? group by 1,2",(month,)).fetchall()
usage=[dict(model=r[0],provider=r[1],calls=r[2],input=r[3],output=r[4],cache_read=r[5],cache_write=r[6],cost=round(r[7] or 0,2)) for r in rows]
cloud=[u for u in usage if u["provider"]=="anthropic"]
for u in cloud:
    if not u["cost"]: u["cost"]=round(sum(u[k]*RATES[k] for k in RATES)/1e6,2)
cloud_cost=round(sum(u["cost"] for u in cloud),2)
last=c.execute("select model,max(last_seen) from session_model_usage group by 1 order by 2 desc limit 1").fetchone()
active=last[0] if last and time.time()-last[1]<600 else None

# Real Claude plan usage via the same OAuth usage endpoint Claude Code reads. Read-only. Token is never written out.
def plan_usage(fallback):
    import urllib.request
    from zoneinfo import ZoneInfo
    tz=ZoneInfo("America/New_York")
    def when(iso):
        t=datetime.datetime.fromisoformat(iso).astimezone(tz)
        return t.strftime("%a %-I:%M %p")
    try:
        tok=json.load(open('/root/.hermes/auth.json'))['credential_pool']['anthropic'][0]['access_token']
        r=urllib.request.Request('https://api.anthropic.com/api/oauth/usage',headers={'Authorization':'Bearer '+tok,'anthropic-beta':'oauth-2025-04-20','User-Agent':'hermes-status/1.0'})
        u=json.loads(urllib.request.urlopen(r,timeout=15).read().decode())
        wk,se=u["seven_day"],u["five_hour"]
        return {"weekly_pct":round(wk["utilization"]),"session_pct":round(se["utilization"]),
                "weekly_reset":when(wk["resets_at"]),"session_reset":when(se["resets_at"]),
                "as_of":datetime.datetime.now(tz).strftime("%b %-d %-I:%M %p"),"live":True}
    except Exception as e:
        fb=dict(fallback or {}); fb["live"]=False; return fb

# jobs (maintained by Hermes in jobs.json)
jobs=json.load(open(os.path.join(HERE,"jobs.json")))
done=sum(1 for j in jobs["jobs"] if j["status"]=="done")
cur=next((j for j in jobs["jobs"] if j["status"]=="running"),None)
eta=None
if cur and cur.get("started") and cur.get("est_minutes"):
    eta=max(0,round(cur["est_minutes"]-(time.time()-cur["started"])/60))
out={"updated":int(time.time()),"gpu":gpu,"ram":ram,"ollama_loaded":loaded,"active_model":active,
 "usage_month":usage,"cloud_cost_month":cloud_cost,"cloud_tokens_month":sum(u["input"]+u["output"]+u["cache_read"]+u["cache_write"] for u in cloud),
 "budget_usd":BUDGET_USD,"jobs_total":len(jobs["jobs"]),"jobs_done":done,
 "current":{"n":jobs["jobs"].index(cur)+1,"name":cur["name"],"eta_min":eta} if cur else None,
 "plan":plan_usage(jobs.get("plan")),"headline":jobs.get("headline",""),"blockers":jobs.get("blockers",[]),"log":jobs.get("log",[])[-6:],
 "jobs":[{"name":j["name"],"status":j["status"]} for j in jobs["jobs"]]}
json.dump(out,open(os.path.join(HERE,"status.json"),"w"),indent=1)
print("ok",cloud_cost,done,len(jobs["jobs"]))
