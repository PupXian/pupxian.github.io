# PupXian

[Webshop list](https://pupxian.github.io/) · [Hypno](https://pupxian.github.io/hypno/) · [Travel & events](https://pupxian.github.io/travel-events/) · [Other content](https://pupxian.github.io/other-content/)

This community directory is for adults aged 18 and over. [Report a broken link](https://github.com/PupXian/pupxian.github.io/issues/new) or contact [PupXian on Telegram](https://t.me/pupxian).

## Installing this update

Version 27 includes the search changes from version 26. Extract the GitHub ZIP and merge its contents into the root of your existing repository. Replace the matching files. The archive leaves the current content lists, fonts and other unchanged files in the repository.

1. Include the hidden `.github/workflows/pages.yml` file. In Finder, press **Command + Shift + .** to show hidden files. When using the GitHub web editor, check that the workflow appears in the changes before committing.
2. Keep the existing `.github/scripts/shop_updates.py`, `.github/actions/alphabetical.php` and all existing JSON lists. Commit the merged files together to `main`. Keep the offline preview outside the repository.
3. Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The **Publish PupXian** workflow runs both Python generators before Jekyll and checks the output before deployment. You can run it again from the Actions tab.
4. After deployment, check the [sitemap](https://pupxian.github.io/sitemap.xml), [Army listings](https://pupxian.github.io/shops/army/), [audio listings](https://pupxian.github.io/hypno/audio/) and [updates](https://pupxian.github.io/updates/). If the category links are missing, check the workflow and Pages source first.

## Search and sharing

This release opens the public directory to indexing. That includes About, public device settings and the update history. The directory retains its 18+ labels. The two legacy pages point to their replacements and stay outside the sitemap.

- The build makes a permanent URL for each shop category, Hypno format, Events and Clubs & bars. Topic pages and the main lists have their own HTML, titles, descriptions, canonical links and JSON-LD. The four social share images are in `assets/px/share/`.
- Add or remove categories in the list JSON as usual. The build updates the menu, counts, pages and sitemap together. If you rename a category, set its new label to the previous URL slug under `categorySlugs` in `_data/seo.json` to preserve bookmarks. For example, `"categorySlugs": {"New label": "old-label"}`. Use a unique slug for each label. Use `formatSlugs` for Hypno.
- For optional verification via an HTML tag, copy only the public verification token from the tag's `content` attribute into `googleVerification` or `bingVerification` in `_data/seo.json`. Keep unused fields empty. Deploy again, then verify the site and submit `https://pupxian.github.io/sitemap.xml` in the relevant webmaster console. Keep passwords and API keys out of the repository.
- The default rule in `robots.txt` allows search crawlers. Specific rules ask GPTBot and ClaudeBot to stay out. Crawler preferences are public guidance, not access control. If the domain changes, update the origin in `_data/seo.json` and the sitemap reference in `robots.txt`.
- Check site search impressions and clicks separately from on-site page views. A category visit now opens its own page and can register an additional page view.

## Visit statistics

The shared layout loads the GoatCounter script once per page. The old travel redirect and the standalone legacy settings page skip it. The site does not send search terms, filter selections, saved items or outbound clicks as analytics events.

Set `analytics.enabled` in `_data/pages.json` to `false` and deploy to turn off both the script and the analytics paragraph under Privacy. Set it back to `true` to enable them again. The public counter address is in `_layouts/pupxian.html`.

To exclude your own visits after deployment, open `https://pupxian.github.io/#toggle-goatcounter` in a new tab in each browser profile you use. Check that the message says tracking is disabled. Opening that address again toggles it back on.

## Navigation

Travel & events has its own page at `/travel-events/` with Events and Clubs & bars. The old `/other-content/travel/` address redirects there. For hotels and group directories use [Other content → Stays & groups](https://pupxian.github.io/other-content/stays/). Travel & events and Other content share saved links.

Updates and About open at `/updates/` and `/about/`. Existing shop category bookmarks such as `/#rubber--latex` still work with JavaScript enabled. Shop searches, filters and view preferences stay in your browser when choosing a category in the same tab.

## Where to edit

| File | Content |
| --- | --- |
| [events.json](_data/events.json) | Events, recurring parties, festivals and organisers |
| [clubs.json](_data/clubs.json) | Clubs and bars |
| [links.json](_data/links.json) | Guides, checklists, tests, DIY links, manuals, stays and groups, apps and communities |
| [recipes.json](_data/recipes.json) | Expandable DIY recipes with author, original link, ingredients and steps |
| [settings.json](_data/settings.json) | Personal device settings, shared with the legacy Edge-O-Matic page |
| [seo.json](_data/seo.json) | Public site origin, optional verification tokens, search text and URL slugs |
| [topics.json](_data/topics.json) | Six Other content topics, introductions, search terms and section order |
| [pages.json](_data/pages.json) | Menu text, main banners, Travel & events filters and labels, Hypno formats and notes, About, disclaimer, contacts and the analytics switch |
| [history.json](_data/history.json) | Archived announcements from the original Markdown page |
| [shops.json](_data/shops.json) | Webshops and country codes |
| [hypno.json](_data/hypno.json) | Hypno links, formats and descriptions |

Use a comma between entries in a JSON list. Add each URL just once across Other content and Travel & events. The build checks the files before publishing. Do not edit `_data/updates.json`, which the build generates.

## Adding an event or club

Append an object like this one to the relevant list. Both lists are sorted by name when the site builds. Only `name` and `url` are required.

```json
{
  "name": "Example gathering",
  "url": "https://example.org/programme/",
  "city": "Antwerp",
  "country": "BE",
  "description": "A social for local gear groups.",
  "labels": ["Social"],
  "series": "Example network",
  "aliases": ["EG"]
}
```

Link directly to the organiser’s programme or venue. Dates live there. Use a two-letter code such as `NL`, `DE` or `GB`. Omit the country for a travelling series. The filters and counts update automatically. Use `series` to connect related events in search. To add a hotel or group locator, set `topic` to `stays` in `links.json`.

### Event labels

Set `labels` on each entry in `_data/events.json`. The three filters are separate. A combined event appears under **All** and **Social + NSFW**. An event without labels appears only under **All**.

| JSON value | Programme |
| --- | --- |
| `["Social"]` | Meetups, contests or dancing without advertised adult play |
| `["Social", "NSFW"]` | Social activities with a separate play space, party or session |
| `["NSFW"]` | Adult play or nudity is a focus of the event or part of the shared space |

Use the organiser’s programme to choose a label. Leave it out if in doubt. Event labels describe the activities. External sites may contain adult material. To edit the filter titles and explanation, see the `travel` entry in `_data/pages.json`.

## Adding a link or category

Keep `links.json`, `shops.json` and `hypno.json` in alphabetical order by name. Each list has its own categories.

```json
{
  "name": "Example project",
  "url": "https://example.org/project/",
  "categories": ["Electronics"],
  "topic": "diy",
  "description": "Open hardware files for makers."
}
```

Set `topic` to `guides`, `lists`, `diy`, `settings`, `stays` or `community`. An entry without a topic goes to Community & apps. The first category becomes the heading, unless you set `section`. Each new heading appears automatically without adding a menu item. To adjust display order use `sectionOrder` in `topics.json`. Change the order of the topic objects to rearrange the overview. Keep the existing topic identifiers because each has its own permanent page.

A shop also needs `countries`. Use an empty array when the country is unknown. A Hypno entry can include `type` and `description`. New formats appear when assigned to an entry.

## Adding recipes and settings

Copy an existing recipe and keep the author and original source URL visible. Use `section` to place it under a DIY heading. The source credit and any changes you made go in `credit`. Include the original limitations in `notice`. Keep quantities as strings with units.

For device settings, copy a profile in `settings.json`. Give it a unique, stable `id` such as `nogasm-home` and set the name, description and groups. Each group has a title and a `values` object of labels and values. The Edge-O-Matic identifier is retained for existing bookmarks. All settings are public. Keep credentials and device identifiers out of the file.

## Updates

The Pages build reads Git history for shops, Hypno, links, events, clubs and recipes. It groups changes by day in Amsterdam time and generates the update feed in the build directory. This does not create another commit. Changes to personal settings, text and layout stay out of the automatic feed. Older entries live in `history.json`.

Validation and preview from a full checkout with PHP, Python 3 and Jekyll installed

```sh
php .github/actions/alphabetical.php
python3 .github/scripts/shop_updates.py
python3 _scripts/directory_pages.py
jekyll build --safe
python3 _scripts/check_pages.py _site
python3 -m http.server 4000 --bind 127.0.0.1 --directory _site
```

Open [the local site](http://127.0.0.1:4000/). Rerun the generators and rebuild after changing a list. The generated inputs `_data/updates.json`, `_data/routes.json` and `directory-build/`, and the compiled output `_site/`, belong only in the build workspace. Keep them out of commits.
