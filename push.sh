#!/bin/bash
cd /root/Projects/health-status || exit 1
python3 gen_status.py >/dev/null 2>&1 || exit 1
git add status.json jobs.json
git diff --cached --quiet && exit 0
git commit -q -m "status $(date +%H:%M)" && git push -q origin main
