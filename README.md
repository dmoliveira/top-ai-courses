# Top AI Courses Online

[![Updated 2026](https://img.shields.io/badge/updated-2026-blue)](./docs/data/courses.json)
[![Free and Paid](https://img.shields.io/badge/courses-free%20%2B%20paid-success)](./docs/)
[![GitHub Pages Ready](https://img.shields.io/badge/GitHub%20Pages-ready-black)](./docs/)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE)

SEO-focused static directory of the **best AI courses online**, covering both **free** and **paid** picks across generative AI, machine learning, prompt engineering, LLMs, and AI engineering.

Created by **[Diego Marinho](https://dmoliveira.github.io/my-cv-public/cv/human/)**.

## What this includes

- curated directory of high-signal AI courses
- free, paid, and free-to-audit filtering
- shareable filters and pagination, plus a shortlist saved in the current browser
- schedule and certificate filters, and a two- or three-course comparison with a shareable link
- Choose **Add another** to compare across filters. Change study hours to see estimates side by side, or hide matching details with **Differences only**. Shared comparisons retain both settings.
- save from a topic, provider or detail page and return to **Saved** in the directory
- mark saved courses complete, hide finished courses and download a Markdown study plan with links, schedules and skills for every saved course across pages
- save directly from a comparison and arrange your study order in **Saved**. The next unfinished course and Markdown export follow that order, even when the directory is filtered.
- check off courses directly in **Arrange study order**, even on another results page. Course details link back to the selected card, study plan row or open comparison with your filters restored.
- Saved results follow your plan order. Use **Alt + ↑/↓** on a plan row to move it. On another browser, open **Saved → Import a study plan** and select the downloaded Markdown file. Imports append new courses and merge checked boxes without reopening earlier work.
- Filter for courses that fit in 2 or 10 hours. In **Saved**, choose a weekly study budget to estimate remaining weeks across your whole plan. The Markdown export includes the estimate. Durations use listed hours or weekly commitments, with 52 weeks per year. Open-ended estimates stay open-ended and courses without hours are counted separately.
- topic landing pages and selective provider landing pages
- course detail pages with editorial notes, skills, prerequisites, and pricing context
- methodology, sitemap, robots.txt, JSON-LD, and canonical tags
- static site ready for **GitHub Pages** from `/docs`

## Open the site locally

Rebuild the site first:

```bash
python3 scripts/build_site.py
```

Then serve `/docs` locally. The directory filters the generated cards directly;
the published JSON is available for reuse and is not needed to browse.

```bash
python3 -m http.server 8000 -d docs
```

- Main site: [http://localhost:8000/index.html](http://localhost:8000/index.html)
- Free AI courses: [http://localhost:8000/free-ai-courses.html](http://localhost:8000/free-ai-courses.html)
- Methodology: [http://localhost:8000/methodology.html](http://localhost:8000/methodology.html)

## Rebuild

```bash
python3 scripts/build_site.py
```

The build script validates the dataset, generates static pages, and checks core SEO/link integrity before writing a success message.
