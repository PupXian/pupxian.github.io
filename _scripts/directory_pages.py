"""Generate Jekyll inputs from the published lists. No network, plug-ins or commits."""
import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "_data"
OUT = ROOT / "directory-build"
MARK = "<!-- Built by _scripts/directory_pages.py -->"


def load(name):
    return json.loads((DATA / (name + ".json")).read_text(encoding="utf-8-sig"))


def dump(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def slugify(label):
    letters = unicodedata.normalize("NFKD", label).encode("ascii", "ignore").decode()
    return re.sub("[^a-z0-9]+", "-", letters.lower()).strip("-")


def group(rows):
    result = defaultdict(list)
    for row in rows:
        for category in row["categories"]:
            result[category].append(row)
    return dict(sorted(result.items(), key=lambda pair: pair[0].casefold()))


def slugs(groups, overrides):
    found, used = {}, set()
    for name in groups:
        slug = overrides.get(name, slugify(name))
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug) or slug in used:
            raise ValueError(f"Missing, invalid or duplicate slug for {name!r}. Assign a unique slug in _data/seo.json.")
        used.add(slug)
        found[name] = slug
    return found


def source(path, template, **props):
    attrs = dict(layout="pupxian", permalink=path, prefix="../" * len(path.strip("/").split("/")), **props)
    front = "".join(f"{key}: {dump(value)}\n" for key, value in attrs.items())
    # Only names generated here can be cleaned by the next run.
    output = OUT / (path.strip("/").replace("/", "-") + ".html")
    if output.exists() and MARK not in output.read_text(encoding="utf-8"):
        raise ValueError(f"Refusing to overwrite {output}")
    output.write_text("---\n" + front + "---\n" + MARK + "\n{% include " + template + ".html %}\n", encoding="utf-8")


seo, pages, topics = load("seo"), load("pages"), load("topics")
origin = seo["origin"].rstrip("/")
if not re.fullmatch(r"https://[A-Za-z0-9.-]+", origin) or not urlsplit(origin).hostname:
    raise ValueError("Set seo.origin to an HTTPS origin without a path.")
brand = pages["brand"]
shops, hypno, events, clubs, links = map(load, ["shops", "hypno", "events", "clubs", "links"])
categories, formats = group(shops), group(hypno)
shop_slugs = slugs(categories, seo.get("categorySlugs", {}))
format_slugs = slugs(formats, seo["formatSlugs"])
meta = {}
site_id = origin + "/#website"
home = (pages["shops"]["title"], "/")
root = (brand, "/")
countries = sorted({code.upper() for row in shops for code in row.get("countries", [])})
routes = {"shops": [], "hypno": format_slugs, "meta": meta, "countries": countries}


def register(path, label, title, description, area, items=(), parents=(), kind="CollectionPage"):
    if path in meta or not re.fullmatch(r"/(?:[a-z0-9-]+/)*", path):
        raise ValueError(f"Invalid or duplicate page URL {path!r}")
    url = origin + path
    image = origin + "/assets/px/share/" + area + ".png"
    name = title + " | " + brand
    web = {"@type": "WebSite", "@id": site_id, "name": brand, "url": origin + "/", "inLanguage": "en"}
    entry = {"@type": kind, "@id": url + "#page", "url": url, "name": name,
             "description": description, "isPartOf": {"@id": site_id}, "inLanguage": "en",
             "isFamilyFriendly": False, "image": image}
    graph = [web, entry]
    trail = []
    if parents:
        crumb_id = url + "#breadcrumb"
        entry["breadcrumb"] = {"@id": crumb_id}
        for i, (text, link) in enumerate([*parents, (label, path)], 1):
            trail.append({"@type": "ListItem", "position": i, "name": text, "item": origin + link})
        graph.append({"@type": "BreadcrumbList", "@id": crumb_id, "itemListElement": trail})
    if items:
        entries = [{"@type": "ListItem", "position": i, "name": row.get("label") or row["name"], "url": row["url"]}
                   for i, row in enumerate(items, 1)]
        entry["mainEntity"] = {"@type": "ItemList", "numberOfItems": len(entries),
                               "name": label, "itemListElement": entries}
    obj = {"@context": "https://schema.org", "@graph": graph}
    meta[path] = {"title": name, "description": description, "canonical": url, "image": image,
                  "imageLabel": brand + " — " + pages[area]["title"] + " (18+)",
                  "crumbs": [{"name": t, "path": p[1:]} for t, p in parents], "label": label,
                  "schema": dump(obj).replace("<", r"\u003c").replace(">", r"\u003e").replace("&", r"\u0026")}


OUT.mkdir(exist_ok=True)
for old in OUT.glob("*.html"):
    if MARK in old.read_text(encoding="utf-8"):
        old.unlink()

register("/", pages["shops"]["title"], seo["shopTitle"],
         seo["shopDescription"].format(count=len(shops), categories=len(categories)), "shops", shops)
for name, items in categories.items():
    path = "/shops/" + shop_slugs[name] + "/"
    routes["shops"].append({"name": name, "slug": shop_slugs[name], "count": len(items)})
    source(path, "shop-directory", shop_category=name)
    names = ", ".join(row["name"] for row in items[:3])
    desc = f"Browse {len(items)} shops listed under {name}, including {names}. Filter by country and visit each shop directly."
    if len(items) == 1:
        desc = f"Explore {name} in the Pup Xian directory. View the current listing for {items[0]['name']} and browse related shop categories."
    register(path, name, name + " shops", desc, "shops", items, [home])

register("/hypno/", "Hypno", seo["hypnoTitle"], seo["hypnoDescription"], "hypno", hypno, [root])
for name, items in formats.items():
    path = "/hypno/" + format_slugs[name] + "/"
    source(path, "hypno-directory", hypno=True, hypno_format=name)
    desc = seo["formatDescriptions"].get(name, f"Explore {name} in the Pup Xian hypnosis directory for adults.")
    register(path, name, "Hypno " + name.lower(), desc, "hypno", items, [root, ("Hypno", "/hypno/")])

travel = "/travel-events/"
register(travel, pages["travel"]["title"], seo["travelTitle"], seo["travelDescription"].format(events=len(events), clubs=len(clubs)),
         "travel", events + clubs, [root])
for mode, label, rows in (("events", "Events", events), ("clubs", "Clubs & bars", clubs)):
    path = travel + mode + "/"
    desc = seo[mode + "Description"]
    source(path, "other", content_page=True, topic="travel", travel_mode=mode, travel_heading=label, travel_description=desc)
    register(path, label, "Kink " + label.lower(), desc, "travel", rows, [root, (pages["travel"]["title"], travel)])

hub = "/other-content/"
folders = [{"name": t["title"], "url": origin + hub + t["topic"] + "/"} for t in topics]
register(hub, pages["other"]["title"], seo["otherTitle"], seo["otherDescription"], "other", folders, [root])
for t in topics:
    path = hub + t["topic"] + "/"
    if not (ROOT / ("content-" + t["topic"] + ".html")).exists():
        raise ValueError("Missing source for " + path)
    rows = [r for r in links if r.get("topic", "community") == t["topic"]]
    if t["topic"] == "diy":
        rows += load("recipes")
    text = seo.get("topics", {}).get(t["topic"], {})
    register(path, t["title"], text.get("title", t["title"]), text.get("description", t["description"]),
             "other", rows, [root, (pages["other"]["title"], hub)])
register("/updates/", "Updates", "Directory updates", seo["updatesDescription"], "shops", parents=[root], kind="WebPage")
register("/about/", "About", "About the directory", seo["aboutDescription"], "shops", parents=[root], kind="AboutPage")
routes["sitemap"] = [origin + path for path in sorted(meta)]
(DATA / "routes.json").write_text(dump(routes) + "\n", encoding="utf-8")
print(f"Generated {len(categories)} shop categories, {len(formats)} Hypno formats and two travel sections. Sitemap contains {len(meta)} URLs.")
