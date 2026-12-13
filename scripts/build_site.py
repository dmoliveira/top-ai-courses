#!/usr/bin/env python3
from __future__ import annotations

import json
import re
from collections import defaultdict
from html import escape
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "data" / "courses.json"
DOCS_DIR = ROOT / "docs"
DATA_OUT = DOCS_DIR / "data" / "courses.json"
TOPICS_DIR = DOCS_DIR / "topics"
PROVIDERS_DIR = DOCS_DIR / "providers"
COURSES_DIR = DOCS_DIR / "courses"

ALLOWED_PRICE_MODELS = {"free", "freemium", "paid"}
ALLOWED_LEVELS = {"Beginner", "Intermediate", "Advanced"}
TOPIC_THRESHOLD = 1
PROVIDER_THRESHOLD = 2


def read_data() -> dict:
    return json.loads(DATA_PATH.read_text())


def slugify(value: str) -> str:
    return re.sub(r"(^-|-$)", "", re.sub(r"[^a-z0-9]+", "-", value.lower()))


def pretty_price(model: str) -> str:
    return {
        "free": "Free",
        "freemium": "Free to start",
        "paid": "Paid",
    }[model]


def count_label(value: int, singular: str, plural: str | None = None) -> str:
    return f"{value} {singular if value == 1 else (plural or singular + 's')}"


def schema_duration(value: str) -> str | None:
    match = re.fullmatch(r"(\d+)(?:\+)?\s+(hour|hours|week|weeks|month|months)", value.strip())
    if not match:
        return None
    amount = int(match.group(1))
    unit = match.group(2)
    if "hour" in unit:
        return f"PT{amount}H"
    if "week" in unit:
        return f"P{amount}W"
    return f"P{amount}M"


def path_to_url(base_url: str, page_path: str) -> str:
    return f"{base_url}/{page_path}" if page_path else f"{base_url}/"


def rel_prefix(depth: int) -> str:
    return "../" * depth if depth else "./"


def page_link(page_path: str, depth: int) -> str:
    return f"{rel_prefix(depth)}{page_path}" if page_path else f"{rel_prefix(depth)}index.html"


def page_shell(*, title: str, description: str, canonical: str, structured_data: list[dict], body_class: str, depth: int, page_path: str, content: str, site_name: str, brand_name: str) -> str:
    prefix = rel_prefix(depth)
    hero_image = path_to_url(SITE["base_url"], "assets/hero-banner.svg")
    structured_scripts = "\n".join(
        f'    <script type="application/ld+json">{json.dumps(item, ensure_ascii=False)}</script>'
        for item in structured_data
    )
    return f"""<!doctype html>
<html lang=\"en\">
  <head>
    <meta charset=\"utf-8\" />
    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />
    <title>{escape(title)}</title>
    <meta name=\"description\" content=\"{escape(description)}\" />
    <link rel=\"canonical\" href=\"{escape(canonical)}\" />
    <meta property=\"og:type\" content=\"website\" />
    <meta property=\"og:title\" content=\"{escape(title)}\" />
    <meta property=\"og:description\" content=\"{escape(description)}\" />
    <meta property=\"og:url\" content=\"{escape(canonical)}\" />
    <meta property=\"og:image\" content=\"{escape(hero_image)}\" />
    <meta name=\"twitter:card\" content=\"summary_large_image\" />
    <meta name=\"twitter:title\" content=\"{escape(title)}\" />
    <meta name=\"twitter:description\" content=\"{escape(description)}\" />
    <link rel=\"stylesheet\" href=\"{prefix}styles.css\" />
{structured_scripts}
  </head>
  <body class=\"{body_class}\" data-page-path=\"{escape(page_path)}\">
    <a class=\"skip-link\" href=\"#main-content\">Skip to content</a>
    {topbar(depth, brand_name)}
    {content}
    {footer(depth, site_name)}
    <script src=\"{prefix}app.js\"></script>
  </body>
</html>
"""


def topbar(depth: int, brand_name: str) -> str:
    return f"""
    <div class=\"topbar-shell\">
      <div class=\"topbar\">
        <a class=\"brand-link\" href=\"{page_link('', depth)}\" aria-label=\"{escape(brand_name)} home\">
          <span class=\"brand-mark\" aria-hidden=\"true\"><span></span><span></span><span></span></span>
          <span class=\"brand-text\">{escape(brand_name)}</span>
        </a>
        <nav class=\"topbar-nav\" aria-label=\"Primary navigation\">
          <a href=\"{page_link('', depth)}#directory\">Directory</a>
          <a href=\"{page_link('free-ai-courses.html', depth)}\">Free AI courses</a>
          <a href=\"{page_link('paid-ai-courses.html', depth)}\">Paid AI courses</a>
          <a href=\"{page_link('methodology.html', depth)}\">Methodology</a>
        </nav>
        <div class=\"topbar-actions\">
          <div class=\"theme-toggle\" role=\"group\" aria-label=\"Theme selector\">
            <button data-theme-option=\"auto\" class=\"theme-button\" aria-label=\"Use automatic theme\">Auto</button>
            <button data-theme-option=\"light\" class=\"theme-button\" aria-label=\"Use light theme\">Light</button>
            <button data-theme-option=\"dark\" class=\"theme-button\" aria-label=\"Use dark theme\">Dark</button>
          </div>
        </div>
      </div>
    </div>
    """


def footer(depth: int, site_name: str) -> str:
    return f"""
    <footer class=\"footer\">
      <p>{escape(site_name)} helps you compare high-signal AI courses without relying on thin affiliate-style listicles.</p>
      <p>
        Made by <a href=\"{escape(SITE['author_url'])}\" target=\"_blank\" rel=\"noreferrer\">{escape(SITE['author_name'])}</a>
        · <a href=\"{page_link('', depth)}\">Home</a>
        · <a href=\"{page_link('methodology.html', depth)}\">Methodology</a>
        · <a href=\"{page_link('support.html', depth)}\">About</a>
        · <a href=\"{escape(SITE['github_url'])}\" target=\"_blank\" rel=\"noreferrer\">GitHub</a>
      </p>
    </footer>
    """


def crumbs(items: list[tuple[str, str]], depth: int) -> str:
    links = "".join(
        f'<li><a href="{page_link(path, depth)}">{escape(label)}</a></li>' if path else f'<li>{escape(label)}</li>'
        for label, path in items[:-1]
    )
    current = f"<li aria-current=\"page\">{escape(items[-1][0])}</li>"
    return f'<nav class="crumbs" aria-label="Breadcrumb"><ol>{links}{current}</ol></nav>'


def breadcrumb_schema(items: list[tuple[str, str]]) -> dict:
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {
                "@type": "ListItem",
                "position": idx,
                "name": label,
                "item": path_to_url(SITE["base_url"], path),
            }
            for idx, (label, path) in enumerate(items, start=1)
        ],
    }


def item_list_schema(name: str, description: str, items: list[dict], page_path: str) -> dict:
    return {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "name": name,
        "description": description,
        "url": path_to_url(SITE["base_url"], page_path),
        "itemListOrder": "https://schema.org/ItemListOrderAscending",
        "numberOfItems": len(items),
        "itemListElement": [
            {
                "@type": "ListItem",
                "position": idx,
                "url": path_to_url(SITE["base_url"], f"courses/{course['slug']}.html"),
                "name": course["name"],
            }
            for idx, course in enumerate(items, start=1)
        ],
    }


def topic_options() -> str:
    return "".join(
        f'<option value="{slug}">{escape(topic["name"])}</option>'
        for slug, topic in sorted(TOPICS.items())
    )


def provider_options() -> str:
    return "".join(
        f'<option value="{slug}">{escape(provider["name"])}</option>'
        for slug, provider in sorted(PROVIDERS.items())
    )


def course_schema(course: dict) -> dict:
    provider_url = course["partner_url"] if course["partner_url"] != course["course_url"] else course["platform_url"]
    schema = {
        "@context": "https://schema.org",
        "@type": "Course",
        "name": course["name"],
        "description": course["summary"],
        "provider": {
            "@type": "Organization",
            "name": course["partner_name"],
            "sameAs": provider_url,
        },
        "educationalLevel": course["level"],
        "inLanguage": course["language"],
        "isAccessibleForFree": course["price_model"] != "paid",
        "url": path_to_url(SITE["base_url"], f"courses/{course['slug']}.html"),
    }
    if duration := schema_duration(course["duration"]):
        schema["timeRequired"] = duration
    return schema


def topic_map(data: dict) -> dict:
    return {topic["slug"]: topic for topic in data["topics"]}


def provider_map(data: dict) -> dict:
    return {provider["slug"]: provider for provider in data["providers"]}


def course_card(course: dict, depth: int, *, searchable: bool = False) -> str:
    course_href = page_link(f"courses/{course['slug']}.html", depth)
    attributes = f' data-slug="{escape(course["slug"])}"'
    if searchable:
        fields = {
            "slug": course["slug"],
            "price": course["price_model"],
            "level": course["level"],
            "provider": course["platform_slug"],
            "topics": " ".join(course["topics"]),
            "keywords": " ".join([course["partner_name"], *course["skills"]]),
            "pace": course["commitment"],
            "credential": course["certificate"],
            "cost": course["price_summary"],
            "requirements": course["prerequisites"],
            "skills": ", ".join(course["skills"]),
        }
        attributes = "".join(f' data-{key}="{escape(value)}"' for key, value in fields.items())
    topic_tags = "".join(
        f'<a class="tag" href="{page_link(f"topics/{slug}.html", depth)}">{escape(TOPICS[slug]["name"])}</a>'
        for slug in course["topics"][:3]
    )
    return f"""
    <article class=\"course-card\" data-course-card{attributes}>
      <div class=\"card-top\">
        <div>
          <p class=\"rank-label\">Rank #{course['rank']}</p>
          <h3><a href=\"{course_href}\">{escape(course['name'])}</a></h3>
        </div>
        <span class=\"pill pill-{course['price_model']}\">{escape(pretty_price(course['price_model']))}</span>
      </div>
      <p class=\"card-summary\">{escape(course['summary'])}</p>
      <div class=\"meta-cluster\">
        <span>{escape(course['platform_name'])}</span>
        <span>{escape(course['level'])}</span>
        <span>{escape(course['duration'])}</span>
      </div>
      <div class=\"tag-row\">{topic_tags}</div>
      <p class=\"muted small-copy\"><strong>Best for:</strong> {escape(course['best_for'])}</p>
      <div class=\"card-actions\">
        <a class=\"text-link\" href=\"{course_href}\">View details</a>
        <a class=\"hero-secondary compact-link\" href=\"{escape(course['course_url'])}\" target=\"_blank\" rel=\"noreferrer\">Official page</a>
      </div>
    </article>
    """


def course_list(cards: list[str], empty_message: str = "") -> str:
    grid = "".join(cards)
    empty = f'<div id="directory-empty" class="empty-state" hidden><strong>{escape(empty_message)}</strong></div>' if empty_message else ""
    return f'<div id="course-grid" class="course-grid">{grid}</div>{empty}'


def topic_section_cards(topic_counts: dict[str, list[dict]]) -> str:
    blocks = []
    for slug, courses in sorted(topic_counts.items(), key=lambda item: (-len(item[1]), TOPICS[item[0]]["name"])):
        blocks.append(
            f'''<article class="feature-card">
              <p class="section-kicker">{count_label(len(courses), 'course')}</p>
              <h3><a href="./topics/{slug}.html">{escape(TOPICS[slug]['name'])}</a></h3>
              <p class="muted">{escape(TOPICS[slug]['intro'])}</p>
            </article>'''
        )
    return "".join(blocks)


def provider_section_cards(provider_counts: dict[str, list[dict]]) -> str:
    blocks = []
    for slug, courses in sorted(provider_counts.items(), key=lambda item: (-len(item[1]), PROVIDERS[item[0]]["name"])):
        target = f"./providers/{slug}.html" if len(courses) >= PROVIDER_THRESHOLD else courses[0]["course_url"]
        external = len(courses) < PROVIDER_THRESHOLD
        blocks.append(
            f'''<article class="feature-card">
              <p class="section-kicker">{count_label(len(courses), 'pick')}</p>
              <h3><a href="{escape(target)}"{' target="_blank" rel="noreferrer"' if external else ''}>{escape(PROVIDERS[slug]['name'])}</a></h3>
              <p class="muted">{escape(PROVIDERS[slug]['intro'])}</p>
            </article>'''
        )
    return "".join(blocks)


def build_home(data: dict) -> tuple[str, str]:
    courses = sorted(data["courses"], key=lambda item: item["rank"])
    free_count = sum(course["price_model"] != "paid" for course in courses)
    paid_count = sum(course["price_model"] == "paid" for course in courses)
    provider_count = len({course["platform_slug"] for course in courses})
    topic_counts = group_by_topic(courses)
    provider_counts = group_by_provider(courses)
    cards = [course_card(course, 0, searchable=True) for course in courses]
    topic_select = topic_options()
    provider_select = provider_options()
    featured = courses[:6]
    title = f"Top AI Courses Online: Best Free & Paid AI Courses ({SITE['year']})"
    description = "Explore the best AI courses online for 2026, including free AI courses, paid certificates, machine learning programs, prompt engineering classes, and AI engineering tracks."
    content = f"""
    <header class=\"hero\">
      <div class=\"hero-copy\">
        <p class="section-kicker">Reviewed May {SITE['year']} · {provider_count} platforms</p>
        <h1>Find your next <span class="headline-accent-primary">AI course</span></h1>
        <p class="hero-description">Compare {len(courses)} courses by skill, time and cost. Save a shortlist as you go.</p>
      </div>
      <nav class="quick-links" aria-label="Course collections">
        <a class="tag" href="./free-ai-courses.html">{free_count} free or free to start →</a>
        <a class="tag" href="./paid-ai-courses.html">{paid_count} paid →</a>
        <a class="tag" href="./topics/ai-engineering.html">AI engineering →</a>
      </nav>
    </header>
    <main id=\"main-content\">
      <section class=\"panel section-panel\" id=\"directory\">
        <div class=\"section-head\">
          <h2>Course directory</h2>
          <button id="saved-only" class="page-button" type="button" aria-pressed="false" hidden>Saved (0)</button>
        </div>
        <div id=\"directory-controls\" class=\"controls controls-wide\" hidden>
          <input id=\"search\" type=\"search\" placeholder=\"Search courses or skills…\" aria-label=\"Search AI courses\" />
          <select id=\"price-filter\" aria-label=\"Filter by price\"><option value=\"\">All prices</option><option value=\"free\">Free</option><option value=\"freemium\">Free to start</option><option value=\"paid\">Paid</option></select>
          <select id=\"level-filter\" aria-label=\"Filter by level\"><option value=\"\">All levels</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select>
          <select id=\"topic-filter\" aria-label=\"Filter by topic\"><option value=\"\">All topics</option>{topic_select}</select>
          <select id=\"provider-filter\" aria-label=\"Filter by provider\"><option value=\"\">All providers</option>{provider_select}</select>
          <select id="pace-filter" aria-label="Filter by commitment"><option value="">All schedules</option><option value="short">Up to 2 hours</option><option value="day">Up to 10 hours</option><option value="self">Self-paced</option><option value="weekly">Weekly hours</option></select>
          <select id="credential-filter" aria-label="Filter by certificate"><option value="">Any certificate</option><option value="Yes">Certificate offered</option><option value="Optional paid certificate">Optional paid certificate</option><option value="No">No certificate</option></select>
          <button id=\"clear-filters\" class=\"page-button quiet-button\" type=\"button\">Clear</button>
        </div>
        <section class="study-plan" id="study-plan" aria-labelledby="plan-heading" hidden>
          <div>
            <h3 id="plan-heading">My study plan</h3>
            <span id="plan-summary" role="status"></span>
            <progress aria-label="Saved courses completed" id="plan-progress" value="0" max="1"></progress>
          </div>
          <label class="course-check"><input type="checkbox" id="unfinished-only"> Hide completed</label>
          <button class="page-button" id="plan-export" type="button">Download all saved (.md)</button>
          <div class="plan-sequence">
            <a class="text-link" id="plan-next"></a>
            <div class="plan-budget">
              <label>Study time
                <select id="weekly-hours">
                  <option value="2">2 hours/week</option>
                  <option value="5" selected>5 hours/week</option>
                  <option value="10">10 hours/week</option>
                  <option value="15">15 hours/week</option>
                </select>
              </label>
              <span id="plan-estimate" role="status"></span>
            </div>
            <p class="muted" id="estimate-note">Estimates use listed hours or weekly commitments, with 52 weeks per year. Lesson counts alone don’t give a duration.</p>
            <details>
              <summary>Arrange study order</summary>
              <p class="muted">Use the arrow buttons or Alt + ↑/↓ on a row. Saved results follow this order.</p>
              <ol id="plan-order"></ol>
              <span role="status" id="order-status"></span>
            </details>
          </div>
        </section>
        <details id="restore-plan" hidden>
          <summary>Import a study plan (.md)</summary>
          <p class="muted">Choose a plan downloaded here. New courses go at the end in file order. Checked courses become complete. Your existing order and completed courses are kept.</p>
          <label>Study plan file <input id="plan-file" type="file" accept=".md,text/markdown"></label>
          <p id="import-status" role="status"></p>
        </details>
        <p id="directory-count" class="muted" role="status" tabindex="-1">Showing all {len(courses)} curated courses.</p>
        {course_list(cards, 'No courses match. Try a different search or clear the filters.')}
        <div id=\"directory-pagination\" class=\"pagination-bar\" hidden>
          <button id=\"page-prev\" class=\"page-button\">← Prev</button>
          <span id=\"page-status\" class=\"muted\">Page 1 of 1</span>
          <button id=\"page-next\" class=\"page-button\">Next →</button>
        </div>
        <div id="compare-tray" hidden>
          <span id="compare-count" role="status"></span>
          <button class="page-button" id="compare-open" type="button" aria-haspopup="dialog">Compare</button>
          <button class="page-button" id="compare-reset" type="button" aria-label="Clear comparison">Clear</button>
        </div>
        <dialog id="comparison" aria-labelledby="compare-title">
          <div class="compare-head">
            <h2 id="compare-title">Compare courses</h2>
            <button type="button" class="page-button" id="compare-copy">Copy link</button>
            <button type="button" class="page-button" id="compare-close" autofocus>Close</button>
          </div>
          <form id="compare-add">
            <select id="compare-picker" aria-label="Add a course from the full directory" required></select>
            <button class="page-button" type="submit">Add course</button>
          </form>
          <div class="compare-options">
            <label>Study time <select id="compare-hours"></select></label>
            <label><input type="checkbox" id="compare-differences"> Differences only</label>
          </div>
          <p id="compare-message" role="status"></p>
          <input id="compare-link" aria-label="Comparison link" readonly hidden>
          <div id="compare-grid"></div>
        </dialog>
      </section>

      <div class=\"two-col-grid\">
        <section class=\"panel section-panel\">
          <div class="section-head compact-head"><h2>Browse by topic</h2></div>
          <div class=\"feature-grid\">{topic_section_cards(topic_counts)}</div>
        </section>
        <section class=\"panel section-panel\">
          <div class="section-head compact-head"><h2>Platforms and schools</h2></div>
          <div class=\"feature-grid\">{provider_section_cards(provider_counts)}</div>
        </section>
      </div>

      <section class=\"panel section-panel\">
        <div class=\"section-head compact-head\"><div><p class=\"section-kicker\">Guided entry paths</p><h2>Where to start if you already know your goal</h2></div></div>
        <div class=\"feature-grid\">
          <article class=\"feature-card\"><p class=\"section-kicker\">Beginner + free</p><h3><a href=\"./free-ai-courses.html\">Start with free AI courses</a></h3><p class=\"muted\">Best for testing interest before paying for a certificate or subscription.</p></article>
          <article class=\"feature-card\"><p class=\"section-kicker\">Career path</p><h3><a href=\"./paid-ai-courses.html\">Choose a guided paid path</a></h3><p class=\"muted\">Best for learners who want structure, pacing, and stronger credential value.</p></article>
          <article class=\"feature-card\"><p class=\"section-kicker\">Technical build</p><h3><a href=\"./topics/ai-engineering.html\">Focus on AI engineering</a></h3><p class=\"muted\">Best for developers building production systems, APIs, evaluation, and LLM workflows.</p></article>
          <article class=\"feature-card\"><p class=\"section-kicker\">Strong first picks</p><h3>{escape(featured[0]['name'])}, {escape(featured[2]['name'])}, and {escape(featured[4]['name'])}</h3><p class=\"muted\">A balanced starting trio for ML fundamentals, prompting speed, and open LLM practice.</p></article>
        </div>
      </section>

      <section class=\"panel section-panel faq-panel\">
        <div class=\"section-head compact-head\"><div><p class=\"section-kicker\">FAQ</p><h2>What to know before choosing an AI course online</h2></div></div>
        <div class=\"faq-list\">
          <article><h3>Are free AI courses enough?</h3><p class=\"muted\">For many learners, yes. Free AI courses are strong for fundamentals, experimentation, and prompt engineering. Paid courses help most when you want a more guided path, certificates, or deeper projects.</p></article>
          <article><h3>How should beginners start?</h3><p class=\"muted\">Beginners usually do best starting with AI fundamentals or machine learning before moving into deeper LLM and AI engineering tracks.</p></article>
          <article><h3>Why not list hundreds of courses?</h3><p class=\"muted\">This site favors signal over clutter. The goal is to make the shortlist genuinely useful rather than inflate page count with thin entries.</p></article>
        </div>
      </section>
    </main>
    """
    structured = [
        {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "name": title,
            "url": path_to_url(SITE["base_url"], ""),
            "description": description,
            "isPartOf": {"@type": "WebSite", "name": SITE["site_name"], "url": path_to_url(SITE["base_url"], "")},
        },
        item_list_schema("Featured AI courses online", description, featured, ""),
    ]
    return page_shell(title=title, description=description, canonical=path_to_url(SITE["base_url"], ""), structured_data=structured, body_class="page-home", depth=0, page_path="", content=content, site_name=SITE["site_name"], brand_name=SITE["brand_name"]), "index.html"


def build_segment_page(slug: str, label: str, intro: str, courses: list[dict]) -> tuple[str, str]:
    title = label
    description = intro
    page_path = f"{slug}.html"
    cards = [course_card(course, 0) for course in courses]
    content = f"""
    <main id=\"main-content\" class=\"narrow page-stack\">
      {crumbs([('Home', 'index.html'), (label, '')], 0)}
      <section class=\"panel section-panel\">
        <p class=\"edition-badge\">Segment page</p>
        <h1>{escape(label)}</h1>
        <p class=\"hero-description\">{escape(intro)}</p>
      </section>
      <section class=\"panel section-panel\">
        <div class=\"section-head compact-head\"><div><p class=\"section-kicker\">{count_label(len(courses), 'course')}</p><h2>Curated picks</h2></div></div>
        <div class=\"course-grid\">{''.join(cards)}</div>
      </section>
    </main>
    """
    structured = [breadcrumb_schema([("Home", ""), (label, page_path)]), item_list_schema(label, description, courses, page_path)]
    return page_shell(title=title, description=description, canonical=path_to_url(SITE["base_url"], page_path), structured_data=structured, body_class="page-listing", depth=0, page_path=page_path, content=content, site_name=SITE["site_name"], brand_name=SITE["brand_name"]), page_path


def build_topic_page(topic: dict, courses: list[dict]) -> tuple[str, str]:
    page_path = f"topics/{topic['slug']}.html"
    title = f"Best {topic['name']} Courses Online ({SITE['year']})"
    description = f"Browse the best {topic['name']} courses online, including free and paid options chosen for practical value, provider quality, and topical depth."
    content = f"""
    <main id=\"main-content\" class=\"narrow page-stack\">
      {crumbs([('Home', 'index.html'), (topic['name'], '')], 1)}
      <section class=\"panel section-panel\">
        <p class=\"edition-badge\">Topic page</p>
        <h1>{escape(topic['name'])} courses online</h1>
        <p class=\"hero-description\">{escape(topic['intro'])}</p>
      </section>
      <section class=\"panel section-panel\">
        <div class=\"section-head compact-head\"><div><p class=\"section-kicker\">{count_label(len(courses), 'pick')}</p><h2>Curated courses in this topic</h2></div></div>
        <div class=\"course-grid\">{''.join(course_card(course, 1) for course in courses)}</div>
      </section>
    </main>
    """
    structured = [breadcrumb_schema([("Home", ""), (topic["name"], page_path)]), item_list_schema(title, description, courses, page_path)]
    return page_shell(title=title, description=description, canonical=path_to_url(SITE["base_url"], page_path), structured_data=structured, body_class="page-listing", depth=1, page_path=page_path, content=content, site_name=SITE["site_name"], brand_name=SITE["brand_name"]), page_path


def build_provider_page(provider: dict, courses: list[dict]) -> tuple[str, str]:
    page_path = f"providers/{provider['slug']}.html"
    title = f"Best AI Courses on {provider['name']} ({SITE['year']})"
    description = f"Browse the best AI courses on {provider['name']}, including standout free and paid options for machine learning, generative AI, and AI engineering."
    content = f"""
    <main id=\"main-content\" class=\"narrow page-stack\">
      {crumbs([('Home', 'index.html'), (provider['name'], '')], 1)}
      <section class=\"panel section-panel\">
        <p class=\"edition-badge\">Provider page</p>
        <h1>{escape(provider['name'])} AI courses</h1>
        <p class=\"hero-description\">{escape(provider['intro'])}</p>
        <p class=\"muted\"><a href=\"{escape(provider['website'])}\" target=\"_blank\" rel=\"noreferrer\">Visit provider website →</a></p>
      </section>
      <section class=\"panel section-panel\">
        <div class=\"section-head compact-head\"><div><p class=\"section-kicker\">{count_label(len(courses), 'pick')}</p><h2>Courses worth shortlisting on {escape(provider['name'])}</h2></div></div>
        <div class=\"course-grid\">{''.join(course_card(course, 1) for course in courses)}</div>
      </section>
    </main>
    """
    structured = [breadcrumb_schema([("Home", ""), (provider["name"], page_path)]), item_list_schema(title, description, courses, page_path)]
    return page_shell(title=title, description=description, canonical=path_to_url(SITE["base_url"], page_path), structured_data=structured, body_class="page-listing", depth=1, page_path=page_path, content=content, site_name=SITE["site_name"], brand_name=SITE["brand_name"]), page_path


def build_course_page(course: dict) -> tuple[str, str]:
    page_path = f"courses/{course['slug']}.html"
    title = f"{course['name']} Review & Fit Guide ({SITE['year']})"
    description = f"Read our quick-fit guide for {course['name']}, including pricing model, difficulty, topics covered, best-for notes, and official provider links."
    topic_links = "".join(
        f'<a class="tag" href="../topics/{slug}.html">{escape(TOPICS[slug]["name"])}</a>'
        for slug in course["topics"]
    )
    skills = "".join(f"<li>{escape(skill)}</li>" for skill in course["skills"])
    content = f"""
    <main id=\"main-content\" class=\"narrow page-stack\">
      {crumbs([('Home', 'index.html'), (course['name'], '')], 1)}
      <section class=\"panel section-panel\">
        <p class=\"edition-badge\">Rank #{course['rank']}</p>
        <h1>{escape(course['name'])}</h1>
        <p class=\"hero-description\">{escape(course['summary'])}</p>
        <div class=\"badge-row\">
          <span class=\"badge\">{escape(pretty_price(course['price_model']))}</span>
          <span class=\"badge\">{escape(course['level'])}</span>
          <span class=\"badge\">{escape(course['duration'])}</span>
          <span class=\"badge\">Score {course['editorial_score']}/100</span>
        </div>
        <div class="hero-nav" data-save-detail="{escape(course['slug'])}">
          <a class=\"hero-primary\" href=\"{escape(course['course_url'])}\" target=\"_blank\" rel=\"noreferrer\">Visit official course</a>
          <a class=\"hero-secondary\" href=\"../methodology.html\">Read methodology</a>
        </div>
      </section>
      <section class=\"detail-grid\">
        <article class=\"panel section-panel\">
          <div class=\"section-head compact-head\"><div><p class=\"section-kicker\">Why it stands out</p><h2>Who this course is best for</h2></div></div>
          <p>{escape(course['best_for'])}</p>
          <p class=\"muted\">{escape(course['why_take'])}</p>
          <div class=\"tag-row\">{topic_links}</div>
        </article>
        <aside class=\"panel section-panel\">
          <div class=\"section-head compact-head\"><div><p class=\"section-kicker\">Snapshot</p><h2>Course facts</h2></div></div>
          <dl class=\"detail-list\">
            <div><dt>Platform</dt><dd><a href=\"{escape(course['platform_url'])}\" target=\"_blank\" rel=\"noreferrer\">{escape(course['platform_name'])}</a></dd></div>
            <div><dt>Partner</dt><dd><a href=\"{escape(course['partner_url'])}\" target=\"_blank\" rel=\"noreferrer\">{escape(course['partner_name'])}</a></dd></div>
            <div><dt>Price model</dt><dd>{escape(course['price_summary'])}</dd></div>
            <div><dt>Commitment</dt><dd>{escape(course['commitment'])}</dd></div>
            <div><dt>Certificate</dt><dd>{escape(course['certificate'])}</dd></div>
            <div><dt>Prerequisites</dt><dd>{escape(course['prerequisites'])}</dd></div>
          </dl>
        </aside>
      </section>
      <section class=\"two-col-grid\">
        <article class=\"panel section-panel\">
          <div class=\"section-head compact-head\"><div><p class=\"section-kicker\">Skills</p><h2>What you will practice</h2></div></div>
          <ul class=\"skill-list\">{skills}</ul>
        </article>
        <article class=\"panel section-panel\">
          <div class=\"section-head compact-head\"><div><p class=\"section-kicker\">Pricing note</p><h2>Free vs paid expectations</h2></div></div>
          <p>{escape(course['price_summary'])}</p>
          <p class=\"muted\">{escape(course['free_access_notes'])}</p>
        </article>
      </section>
    </main>
    """
    structured = [breadcrumb_schema([("Home", ""), (course["name"], page_path)]), course_schema(course)]
    return page_shell(title=title, description=description, canonical=path_to_url(SITE["base_url"], page_path), structured_data=structured, body_class="page-detail", depth=1, page_path=page_path, content=content, site_name=SITE["site_name"], brand_name=SITE["brand_name"]), page_path


def simple_page(title: str, description: str, heading: str, intro: str, body: str, page_path: str) -> tuple[str, str]:
    content = f"""
    <main id=\"main-content\" class=\"narrow page-stack\">
      {crumbs([('Home', 'index.html'), (heading, '')], 0)}
      <section class=\"panel section-panel\">
        <h1>{escape(heading)}</h1>
        <p class=\"hero-description\">{escape(intro)}</p>
      </section>
      <section class=\"panel section-panel prose\">{body}</section>
    </main>
    """
    structured = [breadcrumb_schema([("Home", ""), (heading, page_path)])]
    return page_shell(title=title, description=description, canonical=path_to_url(SITE["base_url"], page_path), structured_data=structured, body_class="page-simple", depth=0, page_path=page_path, content=content, site_name=SITE["site_name"], brand_name=SITE["brand_name"]), page_path


def group_by_topic(courses: list[dict]) -> dict[str, list[dict]]:
    grouped: dict[str, list[dict]] = defaultdict(list)
    for course in courses:
        for slug in course["topics"]:
            grouped[slug].append(course)
    return grouped


def group_by_provider(courses: list[dict]) -> dict[str, list[dict]]:
    grouped: dict[str, list[dict]] = defaultdict(list)
    for course in courses:
        grouped[course["platform_slug"]].append(course)
    return grouped


def validate_data(data: dict) -> None:
    required_meta = {"site_name", "brand_name", "tagline", "year", "base_url", "author_name", "author_url", "github_url"}
    missing_meta = required_meta - data["meta"].keys()
    if missing_meta:
        raise ValueError(f"Missing meta fields: {sorted(missing_meta)}")
    topics = topic_map(data)
    providers = provider_map(data)
    slugs = set()
    for course in data["courses"]:
        required_fields = {
            "rank", "name", "slug", "platform_slug", "platform_name", "platform_url", "partner_name", "partner_url", "course_url", "price_model", "price_summary", "level", "duration", "commitment", "certificate", "language", "format", "editorial_score", "best_for", "summary", "why_take", "prerequisites", "skills", "topics", "free_access_notes", "updated",
        }
        missing = required_fields - course.keys()
        if missing:
            raise ValueError(f"{course.get('slug', course.get('name', 'course'))}: missing {sorted(missing)}")
        if course["price_model"] not in ALLOWED_PRICE_MODELS:
            raise ValueError(f"Invalid price model for {course['slug']}: {course['price_model']}")
        if course["level"] not in ALLOWED_LEVELS:
            raise ValueError(f"Invalid level for {course['slug']}: {course['level']}")
        if course["slug"] in slugs:
            raise ValueError(f"Duplicate course slug: {course['slug']}")
        slugs.add(course["slug"])
        for field in ["course_url", "platform_url", "partner_url"]:
            if not str(course[field]).startswith("https://"):
                raise ValueError(f"{course['slug']}: {field} must be https")
        if course["platform_slug"] not in providers:
            raise ValueError(f"{course['slug']}: unknown provider slug {course['platform_slug']}")
        if not course["skills"] or not course["topics"]:
            raise ValueError(f"{course['slug']}: skills and topics cannot be empty")
        for topic in course["topics"]:
            if topic not in topics:
                raise ValueError(f"{course['slug']}: unknown topic {topic}")


def write_file(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content)


def validate_generated(expected_paths: list[str]) -> None:
    files = [DOCS_DIR / path for path in expected_paths]
    href_pattern = re.compile(r'href="([^"]+)"')
    ld_pattern = re.compile(r'<script type="application/ld\+json">(.*?)</script>', re.S)
    titles = set()
    canonicals = set()
    for file in files:
        text = file.read_text()
        for required in ["<title>", 'meta name="description"', 'rel="canonical"', "<h1>"]:
            if required not in text:
                raise ValueError(f"{file.relative_to(ROOT)} missing {required}")
        title_match = re.search(r"<title>(.*?)</title>", text, re.S)
        canonical_match = re.search(r'rel="canonical" href="([^"]+)"', text)
        if not title_match or not canonical_match:
            raise ValueError(f"{file.relative_to(ROOT)} missing title/canonical")
        title = title_match.group(1)
        canonical = canonical_match.group(1)
        if title in titles:
            raise ValueError(f"Duplicate title detected: {title}")
        if canonical in canonicals:
            raise ValueError(f"Duplicate canonical detected: {canonical}")
        titles.add(title)
        canonicals.add(canonical)
        for block in ld_pattern.findall(text):
            json.loads(block)
        for href in href_pattern.findall(text):
            if href.startswith(("https://", "mailto:", "#")):
                continue
            cleaned = href.split("#", 1)[0].split("?", 1)[0]
            target = file if cleaned in {"", "."} else (file.parent / cleaned).resolve()
            if not target.exists():
                raise ValueError(f"Broken internal link in {file.relative_to(ROOT)}: {href}")
    sitemap = (DOCS_DIR / "sitemap.xml").read_text()
    robots = (DOCS_DIR / "robots.txt").read_text()
    if SITE["base_url"] not in sitemap or SITE["base_url"] not in robots:
        raise ValueError("Sitemap or robots missing base URL")


def render_support_page() -> tuple[str, str]:
    body = """
    <h2>About this project</h2>
    <p>This repo is a curated, editorial directory of AI courses online. It is intentionally smaller than giant scraped course aggregators so the recommendations stay usable.</p>
    <h2>Disclosure</h2>
    <p>The site links to official course pages. It is built to help discovery, not to impersonate providers or present proprietary rankings as official course ratings.</p>
    <h2>Update policy</h2>
    <p>Courses can change pricing, syllabus, access, and certificate terms. Use the official provider page to confirm the latest details before enrolling.</p>
    """
    return simple_page(
        title=f"About {SITE['site_name']}",
        description="Learn what this AI course directory covers, how to interpret the recommendations, and why official provider pages still matter.",
        heading="About",
        intro="This project is a curated directory designed for fast AI course discovery and cleaner search-driven comparison.",
        body=body,
        page_path="support.html",
    )


def render_methodology_page() -> tuple[str, str]:
    body = """
    <h2>How courses are shortlisted</h2>
    <p>Courses are selected for provider reputation, practical depth, topical relevance, clarity for the intended audience, and how useful they are for actual learning goals in 2026.</p>
    <h2>How the ranking is interpreted</h2>
    <p>The ranking is editorial, not a claim of official market share or user-review superiority. A high position usually reflects a stronger mix of trust, teaching quality, and broad usefulness.</p>
    <h2>What is not claimed</h2>
    <p>This site does not publish user aggregate ratings, does not guarantee outcomes, and does not claim that one provider is universally best for every learner.</p>
    <h2>How to choose well</h2>
    <p>Pick based on your goal: AI literacy, machine learning fundamentals, prompt engineering speed, LLM depth, or production AI engineering. Cost is only one factor; fit matters more.</p>
    """
    return simple_page(
        title=f"Top AI Courses Methodology ({SITE['year']})",
        description="Read how this site curates and ranks the best AI courses online, including the tradeoffs behind free, paid, short-course, and certificate recommendations.",
        heading="Methodology",
        intro="The site is designed to surface high-signal AI courses quickly, with transparent editorial criteria instead of pretending the list is objective truth.",
        body=body,
        page_path="methodology.html",
    )


def build_site() -> list[str]:
    data = read_data()
    validate_data(data)
    DOCS_DIR.mkdir(exist_ok=True)
    DATA_OUT.parent.mkdir(parents=True, exist_ok=True)
    TOPICS_DIR.mkdir(parents=True, exist_ok=True)
    PROVIDERS_DIR.mkdir(parents=True, exist_ok=True)
    COURSES_DIR.mkdir(parents=True, exist_ok=True)
    DATA_OUT.write_text(json.dumps(data, indent=2, ensure_ascii=False))

    pages: list[tuple[str, str]] = []
    pages.append(build_home(data))

    courses = sorted(data["courses"], key=lambda item: item["rank"])
    free_courses = [course for course in courses if course["price_model"] != "paid"]
    paid_courses = [course for course in courses if course["price_model"] == "paid"]
    pages.append(build_segment_page("free-ai-courses", f"Best Free AI Courses Online ({SITE['year']})", "Browse strong free AI courses and free-to-start picks for machine learning, generative AI, prompt engineering, and LLMs.", free_courses))
    pages.append(build_segment_page("paid-ai-courses", f"Best Paid AI Courses Online ({SITE['year']})", "Browse structured paid AI courses, certificates, and guided programs for learners who want more depth, pacing, or credentials.", paid_courses))
    pages.append(render_methodology_page())
    pages.append(render_support_page())

    for slug, topic_courses in group_by_topic(courses).items():
        if len(topic_courses) >= TOPIC_THRESHOLD:
            pages.append(build_topic_page(TOPICS[slug], topic_courses))

    for slug, provider_courses in group_by_provider(courses).items():
        if len(provider_courses) >= PROVIDER_THRESHOLD:
            pages.append(build_provider_page(PROVIDERS[slug], provider_courses))

    for course in courses:
        pages.append(build_course_page(course))

    written_paths: list[str] = []
    for content, relative_path in pages:
        write_file(DOCS_DIR / relative_path, content)
        written_paths.append(relative_path)

    write_file(DOCS_DIR / ".nojekyll", "")
    write_file(
        DOCS_DIR / "robots.txt",
        f"User-agent: *\nAllow: /\n\nSitemap: {SITE['base_url']}/sitemap.xml\n",
    )
    sitemap_entries = [path_to_url(SITE["base_url"], "" if path == "index.html" else path) for path in written_paths]
    # The catalog records years, not exact page revisions. A rebuild is not an edit.
    sitemap = "\n".join(f"  <url><loc>{escape(url)}</loc></url>" for url in sitemap_entries)
    write_file(DOCS_DIR / "sitemap.xml", f"<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n{sitemap}\n</urlset>\n")

    validate_generated(written_paths)
    return written_paths


SITE = read_data()["meta"]
TOPICS = topic_map(read_data())
PROVIDERS = provider_map(read_data())


if __name__ == "__main__":
    paths = build_site()
    print(f"Built {len(paths)} HTML pages plus sitemap, robots.txt, .nojekyll, and data export.")
