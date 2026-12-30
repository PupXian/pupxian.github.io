"""Generate _data/updates.json for Jekyll from the two independent lists on the main line."""

import json
import subprocess
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

SHOPS = "_data/shops.json"
LINKS = "_data/links.json"
OUTPUT = Path("_data/updates.json")
ZONE = ZoneInfo("Europe/Amsterdam")


def git(*args):
    return subprocess.check_output(["git", *args])


def key(url):
    """Treat www, a trailing slash and the default port as spelling differences."""
    parts = urlsplit(url)
    if (parts.scheme not in ("http", "https") or not parts.hostname
            or parts.username is not None or "\\" in url or any(c.isspace() for c in url)):
        raise ValueError("Invalid web address")
    default_port = 443 if parts.scheme == "https" else 80
    port = None if parts.port == default_port else parts.port
    return (parts.scheme, parts.hostname.removeprefix("www."), port,
            parts.path.removesuffix("/"), parts.query, parts.fragment)


def snapshot(raw, source):
    """Reject the entire snapshot if a bad row might look like a removed entry."""
    rows = json.loads(raw.decode("utf-8-sig"))
    if not isinstance(rows, list) or (source == SHOPS and not rows):
        raise ValueError(f"Invalid list in {source}")
    fields = ("categories", "countries", "aliases") if source == SHOPS else ("categories",)
    records = {}
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError("Expected a JSON object")
        for field in ("name", "url"):
            if not isinstance(row.get(field), str) or not row[field].strip():
                raise ValueError(f"Missing {field}")
        for field in fields:
            labels = row.get(field, [] if field == "aliases" else None)
            if not isinstance(labels, list) or any(not isinstance(s, str) or not s.strip() for s in labels):
                raise ValueError(f"Invalid {field}")
        address = key(row["url"])
        if address in records or not row["categories"]:
            raise ValueError("Duplicate address or missing category")
        records[address] = {field: row[field] for field in ("name", "url", *fields) if field in row}
    return records


def unique_names(records):
    counts = Counter(s["name"].casefold() for s in records.values())
    return {s["name"].casefold(): address for address, s in records.items()
            if counts[s["name"].casefold()] == 1}


def changes(day, before, after):
    """Match addresses first. Only use names if unique in both snapshots."""
    pairs = {address: address for address in before.keys() & after.keys()}
    old_names, new_names = unique_names(before), unique_names(after)
    for name in old_names.keys() & new_names.keys():
        old, new = old_names[name], new_names[name]
        if old not in after and new not in before:
            pairs[old] = new

    added = [{k: after[a][k] for k in ("name", "url", "categories")}
             for a in after.keys() - set(pairs.values())]
    removed = [{"name": before[a]["name"]} for a in before.keys() - pairs.keys()]
    changed = []
    for old, new in pairs.items():
        a, b = before[old], after[new]
        details = []
        if a["name"] != b["name"]:
            details.append(f"Renamed from {a['name']}")
        if old != new:
            details.append("Updated website address")
        for field, label in (("categories", "category"), ("countries", "country"), ("aliases", "alias")):
            left, right = set(a.get(field, [])), set(b.get(field, []))
            details.extend(f"Added {label} {s}" for s in sorted(right - left))
            details.extend(f"Removed {label} {s}" for s in sorted(left - right))
        if details:
            changed.append({"name": b["name"], "url": b["url"], "details": details})

    for group in (added, removed, changed):
        group.sort(key=lambda s: (s["name"].casefold(), s["name"], s.get("url", "")))
    if added or removed or changed:
        return {"date": day, "added": added, "removed": removed, "changed": changed}


def history(source):
    # Validate HEAD explicitly, even if a later commit deleted the entire file.
    current = snapshot(git("show", f"HEAD:{source}"), source)
    log = git("log", "--first-parent", "--reverse", "--format=%H %ct",
              "--diff-filter=AMT", "HEAD", "--", source).decode().splitlines()
    if not log:
        raise SystemExit(f"No Git history found for {source}")

    baseline = last = day = None
    updates = []
    for index, line in enumerate(log):
        revision, timestamp = line.split()
        try:
            records = current if index == len(log) - 1 else snapshot(git("show", f"{revision}:{source}"), source)
        except ValueError:
            print(f"Skipping invalid historical {source} at {revision[:12]}", file=sys.stderr)
            continue
        date = datetime.fromtimestamp(int(timestamp), ZONE).date().isoformat()
        # Follow Git order even if a commit clock runs backwards.
        date = max(date, day or date)
        if baseline is None:
            baseline = records  # The initial import is silent, later edits that day still count.
        elif date != day:
            updates.append(changes(day, baseline, last))
            baseline = last
        day, last = date, records
    updates.append(changes(day, baseline, last))
    return [entry for entry in reversed(updates) if entry]


if __name__ == "__main__":
    if git("rev-parse", "--is-shallow-repository").strip() == b"true":
        raise SystemExit("Full Git history required. Set fetch-depth to 0 in actions/checkout.")

    # Each file starts on its own first commit. A later links import must not reset shop history.
    days = {}
    for kind, source in (("shops", SHOPS), ("links", LINKS)):
        for changeset in history(source):
            date = changeset.pop("date")
            days.setdefault(date, {"date": date})[kind] = changeset
    entries = [days[d] for d in sorted(days, reverse=True)]
    OUTPUT.write_text(json.dumps(entries, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Generated {OUTPUT} with {len(entries)} days of updates.")
