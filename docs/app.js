const THEME_KEY = "top-ai-courses-theme";
const SAVED_KEY = "top-ai-courses-saved";

function initTheme() {
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  const buttons = document.querySelectorAll(".theme-button");
  let theme = "auto";
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (["light", "dark"].includes(saved)) theme = saved;
  } catch { /* Use the system preference. */ }

  function apply() {
    document.documentElement.dataset.theme = theme === "auto" ? (system.matches ? "dark" : "light") : theme;
    for (const button of buttons) {
      const active = button.dataset.themeOption === theme;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    }
  }

  for (const button of buttons) {
    button.addEventListener("click", () => {
      theme = button.dataset.themeOption;
      apply();
      try { localStorage.setItem(THEME_KEY, theme); } catch { /* Page only. */ }
    });
  }
  system.addEventListener("change", apply);
  apply();
}

function initDirectory() {
  const byId = id => document.getElementById(id);
  const count = byId("directory-count");
  const empty = byId("directory-empty");
  const savedOnly = byId("saved-only");
  const previous = byId("page-prev");
  const next = byId("page-next");
  const filters = {
    q: byId("search"), price: byId("price-filter"), level: byId("level-filter"),
    topic: byId("topic-filter"), provider: byId("provider-filter"),
  };
  const params = new URLSearchParams(location.search);
  const pageSize = 12;
  let page = Math.max(1, parseInt(params.get("page"), 10) || 1);
  let onlySaved = params.get("saved") === "1";
  let saved = new Set();
  try {
    const ids = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
    if (Array.isArray(ids)) saved = new Set(ids);
  } catch { /* A shortlist still works without persistence. */ }

  const courses = Array.from(document.querySelectorAll("#course-grid [data-course-card]"), card => {
    const { slug, topics, keywords, level, price, provider } = card.dataset;
    const text = `${card.textContent} ${topics} ${keywords}`.toLowerCase().replaceAll("-", " ");
    const title = card.querySelector("h3").textContent;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "page-button save-course";
    function updateButton() {
      const active = saved.has(slug);
      button.textContent = active ? "★ Saved" : "☆ Save";
      button.setAttribute("aria-label", `Save ${title}`);
      button.setAttribute("aria-pressed", String(active));
    }
    button.addEventListener("click", () => {
      if (saved.has(slug)) saved.delete(slug);
      else saved.add(slug);
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify([...saved]));
      } catch {
        byId("save-status").textContent = "Storage is unavailable. Your shortlist lasts until you leave this page.";
      }
      updateButton();
      draw();
      if (card.hidden) savedOnly.focus();
    });
    updateButton();
    card.querySelector(".card-actions").append(button);
    return { card, slug, topics: topics.split(" "), level, price, provider, text };
  });

  function draw() {
    const words = filters.q.value.toLowerCase().split(/[\s-]+/).filter(Boolean);
    const matches = courses.filter(course =>
      (!onlySaved || saved.has(course.slug))
      && (!filters.price.value || filters.price.value === course.price)
      && (!filters.level.value || filters.level.value === course.level)
      && (!filters.provider.value || filters.provider.value === course.provider)
      && (!filters.topic.value || course.topics.includes(filters.topic.value))
      && words.every(word => course.text.includes(word))
    );
    const pages = Math.max(1, Math.ceil(matches.length / pageSize));
    page = Math.min(page, pages);
    const start = (page - 1) * pageSize;
    const visible = new Set(matches.slice(start, start + pageSize));
    for (const course of courses) course.card.hidden = !visible.has(course);
    const savedCount = courses.filter(course => saved.has(course.slug)).length;
    savedOnly.textContent = `★ Saved (${savedCount})`;
    savedOnly.setAttribute("aria-pressed", String(onlySaved));
    count.textContent = matches.length
      ? `Showing ${start + 1}–${start + visible.size} of ${matches.length} ${matches.length === 1 ? "course" : "courses"}`
      : "No matching courses";
    empty.hidden = matches.length > 0;
    empty.textContent = onlySaved && !savedCount
      ? "Your shortlist is empty. Turn off Saved and select ☆ Save on a course."
      : "Try a different search or clear the filters.";
    byId("directory-pagination").hidden = pages === 1;
    previous.disabled = page === 1;
    next.disabled = page === pages;
    byId("page-status").textContent = `Page ${page} of ${pages}`;

    const url = new URL(location.href);
    const state = { saved: onlySaved ? "1" : "", page: page > 1 ? String(page) : "" };
    for (const [key, control] of Object.entries(filters)) state[key] = control.value.trim();
    for (const [key, value] of Object.entries(state)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (url.href !== location.href) history.replaceState(history.state, "", url);
  }

  function resetPage() {
    page = 1;
    draw();
  }
  for (const [key, control] of Object.entries(filters)) {
    control.value = params.get(key) || "";
    if (control.selectedIndex === -1) control.value = "";
    control.addEventListener(key === "q" ? "input" : "change", resetPage);
  }
  savedOnly.addEventListener("click", () => {
    onlySaved = !onlySaved;
    resetPage();
  });
  byId("clear-filters").addEventListener("click", () => {
    for (const control of Object.values(filters)) control.value = "";
    onlySaved = false;
    resetPage();
    filters.q.focus();
  });
  for (const button of [previous, next]) {
    button.addEventListener("click", () => {
      page += button === previous ? -1 : 1;
      draw();
      count.focus({ preventScroll: true });
      count.scrollIntoView({ block: "start" });
    });
  }
  byId("directory-controls").hidden = savedOnly.hidden = false;
  draw();
}

initTheme();
const topbar = document.querySelector(".topbar-shell");
new ResizeObserver(() => {
  document.documentElement.style.setProperty("--topbar-offset", `${topbar.offsetHeight}px`);
}).observe(topbar);
if (document.getElementById("directory-controls")) initDirectory();
