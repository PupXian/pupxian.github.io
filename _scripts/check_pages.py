"""Check the Jekyll output before publishing a new Pages artifact."""
import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser

root = Path(__file__).resolve().parents[1]
output = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "_site"
routes = json.loads((root / "_data/routes.json").read_text(encoding="utf-8"))
sitemap = ET.parse(output / "sitemap.xml")
urls = [node.text for node in sitemap.findall("{*}url/{*}loc")]
if sorted(urls) != routes["sitemap"] or not urls:
    raise SystemExit("The published sitemap does not match the generated pages.")
rules = RobotFileParser()
rules.parse((output / "robots.txt").read_text(encoding="utf-8").splitlines())
blocked = set()
for path, page in routes["meta"].items():
    url = page["canonical"]
    for bot in ("Googlebot", "bingbot", "OAI-SearchBot", "Claude-SearchBot"):
        if not rules.can_fetch(bot, url):
            blocked.add(bot)
    html = (output / path.strip("/") / "index.html").read_text(encoding="utf-8")
    head = html.partition("</head>")[0]
    if f'rel="canonical" href="{url}"' not in head or 'content="noindex' in head:
        raise SystemExit(f"Missing canonical or unintended noindex on {path}")
    if not (output / urlsplit(page["image"]).path.lstrip("/")).is_file():
        raise SystemExit(f"Missing share image on {path}")
    data = head.partition('<script type="application/ld+json">')[2].partition('</script>')[0]
    if not data or json.loads(data) != json.loads(page["schema"]):
        raise SystemExit(f"Check the structured data on {path}")
if blocked:
    print("::warning::robots.txt limits search access for " + ", ".join(sorted(blocked)))
print(f"Checked sitemap, search access, canonical URLs, share images and JSON-LD for {len(urls)} pages.")
