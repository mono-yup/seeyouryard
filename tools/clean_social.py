#!/usr/bin/env python3
"""Weekly cleanup of posted social media under /social/.

Reads every GHL bulk-upload CSV in social-posts/. For each seeyouryardreno.com/social/... file
they link (imageUrls, videoUrls, thumbnailUrl), finds its LATEST scheduled post time. A file is
deleted only when that latest post is more than KEEP_DAYS days ago. Files no CSV mentions are
never touched, so media for posts not yet in a CSV is safe.
Usage: python3 tools/clean_social.py [--dry-run]
"""
import csv, glob, os, re, sys
from datetime import datetime, timedelta, timezone

KEEP_DAYS = 7
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = re.compile(r"https://(?:www\.)?seeyouryardreno\.com/(social/[^\s,\"]+)")
PT = timezone(timedelta(hours=-8))  # GHL times are Pacific; an hour off doesn't matter here


def main(dry):
    last = {}
    for path in glob.glob(os.path.join(ROOT, "social-posts", "*.csv")):
        with open(path, newline="", encoding="utf-8-sig") as f:
            for row in csv.reader(f):
                if not row or not re.match(r"\d{4}-\d{2}-\d{2}", row[0]):
                    continue
                when = datetime.strptime(row[0].strip()[:16], "%Y-%m-%d %H:%M").replace(tzinfo=PT)
                for cell in row[1:]:
                    for rel in URL.findall(cell):
                        last[rel] = max(last.get(rel, when), when)
    cutoff = datetime.now(PT) - timedelta(days=KEEP_DAYS)
    gone = []
    for rel, when in sorted(last.items()):
        p = os.path.join(ROOT, rel)
        if when < cutoff and os.path.isfile(p):
            gone.append(rel)
            if not dry:
                os.remove(p)
    for d, _, files in os.walk(os.path.join(ROOT, "social"), topdown=False):
        if not files and not os.listdir(d) and not dry:
            os.rmdir(d)
    print(f"{'Would delete' if dry else 'Deleted'} {len(gone)} file(s) whose last post was before {cutoff:%Y-%m-%d}")
    for g in gone:
        print("  " + g)


if __name__ == "__main__":
    main("--dry-run" in sys.argv)
