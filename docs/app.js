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

const byId = id => document.getElementById(id);
const saved = new Set();
let temporary = false;

function initShortlist() {
  const buttons = [];
  function refresh() {
    if (temporary) return;
    try {
      const ids = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
      saved.clear();
      if (Array.isArray(ids)) for (const id of ids) saved.add(id);
    } catch { /* A shortlist still works without persistence. */ }
    for (const update of buttons) update();
    window.dispatchEvent(new Event("shortlist"));
  }
  for (const node of document.querySelectorAll("[data-save-detail], [data-course-card]")) {
    const slug = node.dataset.slug || node.dataset.saveDetail;
    const title = (node.querySelector("h3") || document.querySelector("h1")).textContent;
    const actions = node.querySelector(".card-actions") || node;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "page-button save-course";
    button.setAttribute("aria-label", `Save ${title}`);
    function update() {
      const active = saved.has(slug);
      button.textContent = active ? "★ Saved" : "☆ Save";
      button.setAttribute("aria-pressed", String(active));
    }
    buttons.push(update);
    button.onclick = () => {
      if (saved.has(slug)) saved.delete(slug);
      else saved.add(slug);
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify([...saved]));
      } catch {
        temporary = true;
        const note = document.createElement("p");
        note.id = "save-status";
        note.setAttribute("role", "status");
        byId("save-status")?.remove();
        actions.after(note);
        note.textContent = "Storage is unavailable. Your shortlist lasts until you leave this page.";
      }
      update();
      window.dispatchEvent(new Event("shortlist"));
      if (node.hidden) byId("saved-only")?.focus();
    };
    actions.append(button);
  }
  if (!buttons.length) return;
  refresh();
  window.addEventListener("storage", event => {
    if (!event.key || event.key === SAVED_KEY) refresh();
  });
  window.addEventListener("pageshow", event => { if (event.persisted) refresh(); });
}

function initComparison(courses, params) {
  const tray = byId("compare-tray");
  const dialog = byId("comparison");
  const open = byId("compare-open");
  const grid = byId("compare-grid");
  const message = byId("compare-message");
  const link = byId("compare-link");
  const bySlug = new Map(courses.map(course => [course.slug, course]));
  const selected = new Set();
  for (const slug of (params.get("compare") || "").split(",")) {
    if (bySlug.has(slug) && selected.size < 3) selected.add(slug);
  }
  function sync() {
    tray.hidden = !selected.size;
    open.disabled = selected.size < 2;
    byId("compare-count").textContent = selected.size === 1 ? "Pick another course" : `${selected.size} of 3 selected`;
    for (const { slug, compare } of courses) {
      const active = selected.has(slug);
      compare.setAttribute("aria-pressed", String(active));
      compare.disabled = !active && selected.size === 3;
      compare.textContent = active ? "✓ Compare" : "Compare";
    }
    const url = new URL(location.href);
    if (selected.size) url.searchParams.set("compare", [...selected].join(","));
    else url.searchParams.delete("compare");
    if (url.hash === "#comparison") url.hash = "";
    if (url.href !== location.href) history.replaceState(history.state, "", url);
  }
  function present() {
    const items = Array.from(selected, slug => bySlug.get(slug));
    grid.replaceChildren();
    grid.style.setProperty("--count", items.length);
    message.textContent = "";
    link.hidden = true;
    const fields = [
      ["Course", course => course.card.querySelector("h3 a").cloneNode(true)],
      ["Time", course => `${course.card.querySelector(".meta-cluster span:last-child").textContent} · ${course.card.dataset.pace}`],
      ["Level", course => course.level],
      ["Cost", course => course.card.dataset.cost],
      ["Certificate", course => course.card.dataset.credential],
      ["Prerequisites", course => course.card.dataset.requirements],
      ["Skills", course => course.card.dataset.skills],
      ["Best for", course => course.card.querySelector(".small-copy").textContent.replace("Best for: ", "")],
      ["Provider", course => {
        const anchor = course.card.querySelector(".compact-link").cloneNode(true);
        anchor.textContent = `${course.card.querySelector(".meta-cluster span").textContent} ↗`;
        return anchor;
      }],
    ];
    for (const [name, value] of fields) {
      const row = document.createElement("section");
      const heading = document.createElement("h3");
      heading.textContent = name;
      row.append(heading);
      for (const course of items) {
        const cell = document.createElement("div");
        const label = document.createElement("strong");
        label.textContent = course.title;
        if (name !== "Course") cell.append(label);
        cell.append(value(course));
        if (name === "Course") {
          const remove = document.createElement("button");
          remove.className = "page-button remove-course";
          remove.textContent = "Remove";
          remove.setAttribute("aria-label", `Remove ${course.title} from comparison`);
          remove.onclick = () => {
            selected.delete(course.slug);
            sync();
            if (selected.size > 1) present();
            else {
              dialog.close();
              byId("compare-reset").focus();
            }
          };
          cell.append(remove);
        }
        row.append(cell);
      }
      grid.append(row);
    }
    if (!dialog.open) dialog.showModal();
    else byId("compare-close").focus();
    dialog.scrollTop = 0;
  }
  for (const course of courses) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "page-button compare-course";
    button.setAttribute("aria-label", `Compare ${course.title}`);
    button.onclick = () => {
      if (!selected.delete(course.slug)) selected.add(course.slug);
      sync();
    };
    course.card.querySelector(".card-actions").append(button);
    course.compare = button;
  }
  byId("compare-reset").onclick = () => {
    selected.clear();
    sync();
    byId("directory-count").focus();
  };
  open.onclick = present;
  byId("compare-close").onclick = () => dialog.close();
  byId("compare-copy").onclick = async () => {
    const url = new URL(location.pathname, location.href);
    url.searchParams.set("compare", [...selected].join(","));
    url.hash = "comparison";
    try {
      await navigator.clipboard.writeText(url.href);
      message.textContent = "Comparison link copied.";
    } catch {
      message.textContent = "Select and copy this comparison link:";
      link.value = url.href;
      link.hidden = false;
      link.select();
    }
  };
  const shared = location.hash === "#comparison";
  sync();
  if (shared && selected.size > 1) present();
}

function initDirectory() {
  const count = byId("directory-count");
  const empty = byId("directory-empty");
  const savedOnly = byId("saved-only");
  const previous = byId("page-prev");
  const next = byId("page-next");
  const filters = {
    q: byId("search"), price: byId("price-filter"), level: byId("level-filter"),
    topic: byId("topic-filter"), provider: byId("provider-filter"),
    pace: byId("pace-filter"), certificate: byId("credential-filter"),
  };
  const params = new URLSearchParams(location.search);
  const pageSize = 12;
  let page = Math.max(1, parseInt(params.get("page"), 10) || 1);
  let onlySaved = params.get("saved") === "1";
  const courses = Array.from(document.querySelectorAll("#course-grid [data-course-card]"), card => {
    const { slug, topics, keywords, level, price, provider, credential, requirements } = card.dataset;
    const text = `${card.textContent} ${topics} ${keywords} ${requirements}`.toLowerCase().replaceAll("-", " ");
    const title = card.querySelector("h3").textContent;
    const pace = card.dataset.pace === "Self-paced" ? "self" : "weekly";
    return { card, slug, title, topics: topics.split(" "), level, price, provider, text, pace, credential };
  });

  function draw() {
    const words = filters.q.value.toLowerCase().split(/[\s-]+/).filter(Boolean);
    const matches = courses.filter(course =>
      (!onlySaved || saved.has(course.slug))
      && (!filters.price.value || filters.price.value === course.price)
      && (!filters.level.value || filters.level.value === course.level)
      && (!filters.provider.value || filters.provider.value === course.provider)
      && (!filters.pace.value || filters.pace.value === course.pace)
      && (!filters.certificate.value || filters.certificate.value === course.credential)
      && (!filters.topic.value || course.topics.includes(filters.topic.value))
      && words.every(word => course.text.includes(word))
    );
    const pages = Math.max(1, Math.ceil(matches.length / pageSize));
    page = Math.min(page, pages);
    const start = (page - 1) * pageSize;
    const visible = new Set(matches.slice(start, start + pageSize));
    for (const course of courses) {
      const hidden = !visible.has(course);
      if (course.card.hidden !== hidden) course.card.hidden = hidden;
    }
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
  initShortlist();
  initComparison(courses, params);
  window.addEventListener("shortlist", draw);
  draw();
}

initTheme();
const topbar = document.querySelector(".topbar-shell");
new ResizeObserver(() => {
  document.documentElement.style.setProperty("--topbar-offset", `${topbar.offsetHeight}px`);
}).observe(topbar);
if (document.getElementById("directory-controls")) initDirectory();
else initShortlist();
