const THEME_KEY = "top-ai-courses-theme";
const SAVED_KEY = "top-ai-courses-saved";
const COMPLETE_KEY = "top-ai-courses-completed";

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
const completed = new Set();
let temporary = false;

function directoryState() {
  const current = new URLSearchParams(location.search);
  const params = new URLSearchParams();
  for (const key of ["q", "price", "level", "topic", "provider", "pace", "certificate", "saved", "unfinished", "page", "compare", "hours", "diff"]) {
    if (current.get(key)) params.set(key, current.get(key));
  }
  return params;
}

function initCourseLinks(courses) {
  // Resolve context only for the link being followed, including new-tab actions.
  function prepare(event) {
    const link = event.target.closest('a[href^="./courses/"]');
    if (!link) return;
    const params = directoryState();
    params.set("via", link.closest("#comparison") ? "compare" : link.closest("#study-plan") ? "plan" : "directory");
    link.setAttribute("href", `${link.getAttribute("href").split("?")[0]}?${params}`);
  }
  const directory = byId("directory");
  for (const type of ["click", "auxclick", "contextmenu"]) directory.addEventListener(type, prepare, true);

  const match = /^#(course|plan)-(.+)$/.exec(location.hash);
  if (!match) return;
  const course = courses.find(item => item.slug === match[2]);
  if (!course) return;
  let target;
  if (match[1] === "plan" && !byId("study-plan").hidden) {
    const row = Array.from(byId("plan-order").children).find(item => item.dataset.slug === course.slug);
    if (row) {
      row.closest("details").open = true;
      target = row.querySelector("a");
    }
  } else if (!course.card.hidden) target = course.card.querySelector("h3 a");
  target ??= byId("directory-count");
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "center" });
  history.replaceState(history.state, "", location.pathname + location.search);
}

function initReturnLink(slug) {
  const via = new URLSearchParams(location.search).get("via");
  if (!["compare", "plan", "directory"].includes(via)) return;
  const back = document.querySelector(".crumbs a");
  const url = new URL("../index.html", location.href);
  url.search = directoryState();
  url.hash = via === "compare" ? "comparison" : `${via === "plan" ? "plan" : "course"}-${slug}`;
  back.href = url.href;
  back.textContent = via === "compare" ? "Back to comparison" : via === "plan" ? "Back to study plan" : "Back to results";
}

function initShortlist() {
  const buttons = [];
  function store(key, entries, actions) {
    try {
      localStorage.setItem(key, JSON.stringify([...entries]));
    } catch {
      temporary = true;
      const note = document.createElement("p");
      note.id = "save-status";
      note.setAttribute("role", "status");
      byId("save-status")?.remove();
      (byId("directory-controls") || actions).after(note);
      note.textContent = "Storage is unavailable. Your study plan lasts until you leave this page.";
    }
  }
  function refresh() {
    if (temporary) return;
    for (const [key, entries] of [[SAVED_KEY, saved], [COMPLETE_KEY, completed]]) {
      try {
        const ids = JSON.parse(localStorage.getItem(key) || "[]");
        entries.clear();
        if (Array.isArray(ids)) for (const id of ids) entries.add(id);
      } catch { /* A shortlist still works without persistence. */ }
    }
    syncButtons();
  }
  function syncButtons() {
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
    const label = document.createElement("label");
    label.className = "course-check";
    const check = document.createElement("input");
    check.type = "checkbox";
    check.setAttribute("aria-label", `Completed: ${title}`);
    label.append(check, "Completed");
    check.onchange = () => {
      if (check.checked) completed.add(slug);
      else completed.delete(slug);
      store(COMPLETE_KEY, completed, actions);
      window.dispatchEvent(new Event("shortlist"));
      if (node.hidden && !byId("plan-order")?.contains(document.activeElement)) byId("unfinished-only")?.focus();
    };
    function update() {
      const active = saved.has(slug);
      if (button.getAttribute("aria-pressed") !== String(active)) {
        button.textContent = active ? "★ Saved" : "☆ Save";
        button.setAttribute("aria-pressed", String(active));
        label.hidden = !active;
      }
      if (check.checked !== completed.has(slug)) check.checked = completed.has(slug);
    }
    buttons.push(update);
    button.onclick = () => {
      if (saved.has(slug)) saved.delete(slug);
      else saved.add(slug);
      store(SAVED_KEY, saved, actions);
      update();
      window.dispatchEvent(new Event("shortlist"));
      if (node.hidden) byId("saved-only")?.focus();
    };
    actions.append(button, label);
    if (node.dataset.saveDetail) {
      initReturnLink(slug);
      const plan = document.createElement("a");
      plan.href = "../index.html?saved=1#directory";
      plan.className = "text-link";
      plan.textContent = "My study plan →";
      actions.append(plan);
    }
  }
  if (!buttons.length) return;
  refresh();
  window.addEventListener("storage", event => {
    if (!event.key || event.key === SAVED_KEY || event.key === COMPLETE_KEY) refresh();
  });
  window.addEventListener("pageshow", event => { if (event.persisted) refresh(); });
  return (slugs, finished = []) => {
    saved.clear();
    for (const slug of slugs) saved.add(slug);
    store(SAVED_KEY, saved, byId("study-plan"));
    if (finished.length) {
      for (const slug of finished) completed.add(slug);
      store(COMPLETE_KEY, completed, byId("study-plan"));
    }
    syncButtons();
  };
}

function initPlanImport(courses, saveOrder) {
  const fileInput = byId("plan-file");
  const message = byId("import-status");
  const catalog = new Map(courses.map(course => [course.card.querySelector(".compact-link").href, course.slug]));
  fileInput.onchange = async () => {
    const file = fileInput.files[0];
    if (!file) return;
    fileInput.value = "";
    if (file.size > 256 * 1024) {
      message.textContent = "Choose a study plan smaller than 256 KiB.";
      return;
    }
    let text;
    try {
      text = await file.text();
    } catch {
      message.textContent = "Could not read this file. Choose it again.";
      return;
    }
    // Use the provider links as identifiers. Imported text never becomes page content.
    const incoming = new Set();
    const finished = new Set();
    let recognized = false;
    for (const [index, line] of text.split(/\r?\n/).entries()) {
      if (!line.trimStart().startsWith("- [")) continue;
      const match = /^- \[([ xX])\] \[.+\]\(<([^>]+)>\)$/.exec(line.trim());
      const slug = match && catalog.get(match[2]);
      if (!slug) {
        message.textContent = `Line ${index + 1} is not a recognized course. Nothing imported.`;
        return;
      }
      recognized = true;
      if (!saved.has(slug)) incoming.add(slug);
      if (match[1] !== " " && !completed.has(slug)) finished.add(slug);
    }
    if (!incoming.size && !finished.size) {
      message.textContent = recognized ? "Your study plan is already up to date." : "No course checkboxes found.";
      return;
    }
    saveOrder([...saved, ...incoming], [...finished]);
    message.textContent = `Added ${incoming.size} · Marked complete: ${finished.size}.` +
      (temporary ? " Changes last for this page only." : "");
  };
}

function courseHours(duration, pace) {
  const hours = /^(\d+)(?:[-–](\d+)|(\+))? hours?$/.exec(duration);
  if (hours) return { min: Number(hours[1]), max: hours[3] ? Infinity : Number(hours[2] || hours[1]) };
  const length = /^(\d+) (weeks?|months?)$/.exec(duration);
  const weekly = /^(\d+)(?:[-–](\d+))? hours?\/week$/.exec(pace);
  if (!length || !weekly) return null;
  const weeks = Number(length[1]) * (length[2].startsWith("month") ? 52 / 12 : 1);
  return { min: weeks * Number(weekly[1]), max: weeks * Number(weekly[2] || weekly[1]) };
}

function weeksAt(hours, budget) {
  if (!hours) return "Hours not listed";
  const low = Math.ceil(hours.min / budget);
  const high = Math.ceil(hours.max / budget);
  if (!Number.isFinite(high)) return `At least ${low} ${low === 1 ? "week" : "weeks"}`;
  if (low !== high) return `About ${low}–${high} weeks`;
  return `About ${low} ${low === 1 ? "week" : "weeks"}`;
}

function remainingTime(plan, budget) {
  const remaining = plan.filter(course => !completed.has(course.slug));
  if (!remaining.length) return "All courses complete.";
  const total = { min: 0, max: 0 };
  let unknown = 0;
  for (const { hours } of remaining) {
    if (!hours) unknown++;
    else {
      total.min += hours.min;
      total.max += hours.max;
    }
  }
  if (unknown === remaining.length) return "No hour estimates for the remaining courses.";
  const extra = unknown ? ` Plus ${unknown} ${unknown === 1 ? "course" : "courses"} without hour estimates.` : "";
  return `${weeksAt(total, budget)} remaining.${extra}`;
}

function exportPlan(courses, budget) {
  const lines = ["# My AI study plan", "", `At ${budget} hours/week: ${remainingTime(courses, budget)}`, ""];
  for (const { card, title, slug } of courses) {
    const link = card.querySelector(".compact-link").href;
    const duration = card.querySelector(".meta-cluster span:last-child").textContent;
    lines.push(`- [${completed.has(slug) ? "x" : " "}] [${title}](<${link}>)`,
      `  - ${duration} · ${card.dataset.pace} · ${card.dataset.cost}`,
      `  - Skills: ${card.dataset.skills}`, "");
  }
  const download = document.createElement("a");
  download.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" }));
  download.download = "ai-study-plan.md";
  download.click();
  setTimeout(() => URL.revokeObjectURL(download.href), 1000);
}

function initPlan(courses, saveOrder) {
  const order = byId("plan-order");
  const next = byId("plan-next");
  const status = byId("order-status");
  const index = new Map(courses.map(course => [course.slug, course]));
  const rows = new Map();
  const hours = byId("weekly-hours");
  hours.value = new URLSearchParams(location.search).get("hours") || "5";
  if (!hours.value) hours.value = "5";
  let plan = [];
  function estimate() {
    const budget = Number(hours.value);
    byId("plan-estimate").textContent = remainingTime(plan, budget);
    for (const course of plan) {
      const time = rows.get(course).querySelector("small");
      const label = completed.has(course.slug) ? "" : weeksAt(course.hours, budget);
      if (time.textContent !== label) time.textContent = label;
      time.hidden = !label;
    }
  }
  hours.onchange = () => {
    const url = new URL(location.href);
    if (hours.value === "5") url.searchParams.delete("hours");
    else url.searchParams.set("hours", hours.value);
    history.replaceState(history.state, "", url);
    estimate();
  };
  function move(course, offset) {
    const from = plan.indexOf(course);
    const to = from + offset;
    if (from < 0 || to < 0 || to >= plan.length) return;
    const ids = plan.map(item => item.slug);
    [ids[from], ids[to]] = [ids[to], ids[from]];
    saveOrder(ids);
    const buttons = rows.get(course).querySelectorAll("button");
    const moved = buttons[offset < 0 ? 0 : 1];
    (moved.disabled ? rows.get(course).querySelector("button:enabled") : moved).focus();
    status.textContent = `${course.title} moved to ${to + 1} of ${plan.length}.`;
  }
  function makeRow(course) {
    const row = document.createElement("li");
    row.dataset.slug = course.slug;
    row.onkeydown = event => {
      if (!event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
      if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      const active = document.activeElement;
      move(course, event.key === "ArrowUp" ? -1 : 1);
      if (!active.disabled) active.focus();
    };
    const body = document.createElement("div");
    const link = course.card.querySelector("h3 a").cloneNode(true);
    const label = course.card.querySelector(".course-check").cloneNode(true);
    label.hidden = false;
    label.querySelector("input").onchange = () => course.card.querySelector(".course-check input").click();
    body.append(link, label);
    for (const [label, symbol, offset] of [["earlier", "↑", -1], ["later", "↓", 1]]) {
      const button = document.createElement("button");
      button.className = "page-button";
      button.textContent = symbol;
      button.setAttribute("aria-label", `Move ${course.title} ${label}`);
      button.setAttribute("aria-keyshortcuts", offset < 0 ? "Alt+ArrowUp" : "Alt+ArrowDown");
      button.onclick = () => move(course, offset);
      body.append(button);
    }
    row.append(body, document.createElement("small"));
    return row;
  }
  function sync() {
    const focused = order.contains(document.activeElement) ? document.activeElement : null;
    plan = Array.from(saved, slug => index.get(slug)).filter(Boolean);
    const pending = plan.find(course => !completed.has(course.slug));
    next.hidden = !pending;
    if (pending) {
      next.setAttribute("href", pending.card.querySelector("h3 a").getAttribute("href"));
      next.textContent = `Up next: ${pending.title} →`;
    }
    status.textContent = "";
    const ordered = plan.map((course, i) => {
      if (!rows.has(course)) rows.set(course, makeRow(course));
      const row = rows.get(course);
      const [earlier, later] = row.querySelectorAll("button");
      earlier.disabled = !i;
      later.disabled = i === plan.length - 1;
      row.querySelector("input").checked = completed.has(course.slug);
      return row;
    });
    if (order.children.length !== ordered.length || ordered.some((row, i) => order.children[i] !== row)) {
      order.replaceChildren(...ordered);
    }
    estimate();
    if (focused && (document.activeElement !== focused || focused.disabled)) {
      const fallback = focused.isConnected ? focused.closest("li").querySelector("a") : byId("saved-only");
      (focused.isConnected && !focused.disabled ? focused : fallback).focus({ preventScroll: true });
    }
  }
  byId("plan-export").onclick = () => exportPlan(plan, Number(hours.value));
  initPlanImport(courses, saveOrder);
  window.addEventListener("shortlist", sync);
  sync();
}

function initComparison(courses, params) {
  const tray = byId("compare-tray");
  const dialog = byId("comparison");
  const open = byId("compare-open");
  const grid = byId("compare-grid");
  const message = byId("compare-message");
  const link = byId("compare-link");
  const add = byId("compare-add");
  const picker = byId("compare-picker");
  const differences = byId("compare-differences");
  differences.checked = params.get("diff") === "1";
  const hours = byId("compare-hours");
  const budget = byId("weekly-hours");
  hours.append(...Array.from(budget.options, option => option.cloneNode(true)));
  const names = [...courses].sort((a, b) => a.title.localeCompare(b.title));
  let copyId = 0;
  function invalidateLink() {
    copyId++;
    link.hidden = true;
    message.textContent = "";
  }
  function showDifferences() {
    for (const row of grid.querySelectorAll("[data-same]")) {
      row.hidden = differences.checked && !differences.disabled;
    }
  }
  const estimateRow = document.createElement("section");
  function updateEstimates() {
    const heading = document.createElement("h3");
    heading.textContent = `At ${hours.value} h/week`;
    const values = new Set();
    estimateRow.replaceChildren(heading);
    for (const slug of selected) {
      const course = bySlug.get(slug);
      const cell = document.createElement("div");
      const label = document.createElement("strong");
      label.textContent = course.title;
      const value = weeksAt(course.hours, Number(hours.value));
      values.add(value);
      cell.append(label, value);
      estimateRow.append(cell);
    }
    estimateRow.toggleAttribute("data-same", values.size === 1);
    estimateRow.hidden = false;
    showDifferences();
  }
  differences.onchange = () => {
    invalidateLink();
    showDifferences();
    updateUrl();
  };
  hours.onchange = () => {
    budget.value = hours.value;
    budget.dispatchEvent(new Event("change"));
    invalidateLink();
    updateEstimates();
  };
  const bySlug = new Map(courses.map(course => [course.slug, course]));
  const selected = new Set();
  function syncSaved() {
    for (const button of grid.querySelectorAll("[data-plan-slug]")) {
      const active = saved.has(button.dataset.planSlug);
      button.textContent = active ? "★ Saved" : "☆ Save";
      button.setAttribute("aria-pressed", String(active));
    }
  }
  window.addEventListener("shortlist", syncSaved);
  for (const slug of (params.get("compare") || "").split(",")) {
    if (bySlug.has(slug) && selected.size < 3) selected.add(slug);
  }
  function sync() {
    tray.hidden = !selected.size;
    open.textContent = selected.size === 1 ? "Add another" : "Compare";
    byId("compare-count").textContent = `${selected.size} of 3 selected`;
    for (const { slug, compare } of courses) {
      const active = selected.has(slug);
      if (compare.getAttribute("aria-pressed") !== String(active)) {
        compare.setAttribute("aria-pressed", String(active));
        compare.textContent = active ? "✓ Compare" : "Compare";
      }
      compare.disabled = !active && selected.size === 3;
    }
    updateUrl();
  }
  function updateUrl() {
    const url = new URL(location.href);
    if (selected.size) url.searchParams.set("compare", [...selected].join(","));
    else url.searchParams.delete("compare");
    if (selected.size && differences.checked) url.searchParams.set("diff", "1");
    else url.searchParams.delete("diff");
    if (url.hash === "#comparison") url.hash = "";
    if (url.href !== location.href) history.replaceState(history.state, "", url);
  }
  function present() {
    const items = Array.from(selected, slug => bySlug.get(slug));
    add.hidden = items.length === 3;
    if (!add.hidden) {
      picker.replaceChildren(new Option("Choose another course…", ""));
      for (const course of names) {
        if (!selected.has(course.slug)) picker.add(new Option(course.title, course.slug));
      }
    }
    differences.disabled = items.length === 1;
    differences.parentElement.hidden = differences.disabled;
    grid.classList.toggle("single", items.length === 1);
    hours.value = budget.value;
    grid.replaceChildren();
    grid.style.setProperty("--count", items.length);
    invalidateLink();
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
      const distinct = new Set();
      for (const course of items) {
        const cell = document.createElement("div");
        const label = document.createElement("strong");
        label.textContent = course.title;
        if (name !== "Course") cell.append(label);
        const content = value(course);
        distinct.add(content instanceof Node ? content.textContent : content);
        cell.append(content);
        if (name === "Course") {
          const save = document.createElement("button");
          save.className = "page-button";
          save.dataset.planSlug = course.slug;
          save.setAttribute("aria-label", `Save ${course.title} to study plan`);
          save.onclick = () => {
            course.card.querySelector(".save-course").click();
            message.textContent = saved.has(course.slug) ? "Added to study plan." : "Removed from study plan.";
            if (temporary) message.textContent += " Changes last for this page only.";
          };
          const remove = document.createElement("button");
          remove.className = "page-button remove-course";
          remove.textContent = "Remove";
          remove.setAttribute("aria-label", `Remove ${course.title} from comparison`);
          remove.onclick = () => {
            selected.delete(course.slug);
            sync();
            if (selected.size) {
              present();
              picker.focus();
            }
            else {
              dialog.close();
              byId("directory-count").focus();
            }
          };
          const actions = document.createElement("div");
          actions.className = "comparison-actions";
          actions.append(save, remove);
          cell.append(actions);
        }
        row.append(cell);
      }
      if (name !== "Course" && name !== "Provider" && distinct.size === 1) row.dataset.same = "";
      grid.append(row);
      if (name === "Time") grid.append(estimateRow);
    }
    updateEstimates();
    syncSaved();
    if (!dialog.open) dialog.showModal();
    else byId("compare-close").focus();
    dialog.scrollTop = 0;
  }
  add.onsubmit = event => {
    event.preventDefault();
    const item = bySlug.get(picker.value);
    if (!item || selected.has(item.slug) || selected.size >= 3) return;
    selected.add(item.slug);
    sync();
    present();
    (add.hidden ? hours : picker).focus();
    message.textContent = `Added ${item.title}. ${selected.size} of 3 selected.`;
  };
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
  dialog.addEventListener("close", invalidateLink);
  byId("compare-copy").onclick = async () => {
    const request = ++copyId;
    const url = new URL(location.pathname, location.href);
    url.searchParams.set("compare", [...selected].join(","));
    if (differences.checked) url.searchParams.set("diff", "1");
    if (hours.value !== "5") url.searchParams.set("hours", hours.value);
    url.hash = "comparison";
    try {
      await navigator.clipboard.writeText(url.href);
      if (request !== copyId || !dialog.open) return;
      message.textContent = "Comparison link copied.";
    } catch {
      if (request !== copyId || !dialog.open) return;
      message.textContent = "Select and copy this comparison link:";
      link.value = url.href;
      link.hidden = false;
      link.select();
    }
  };
  const shared = location.hash === "#comparison";
  sync();
  if (shared && selected.size) present();
}

function initDirectory() {
  const count = byId("directory-count");
  const empty = byId("directory-empty");
  const savedOnly = byId("saved-only");
  const unfinished = byId("unfinished-only");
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
  unfinished.checked = onlySaved && params.get("unfinished") === "1";
  const courses = Array.from(document.querySelectorAll("#course-grid [data-course-card]"), card => {
    const { slug, topics, keywords, level, price, provider, credential, requirements } = card.dataset;
    const text = `${card.textContent} ${topics} ${keywords} ${requirements}`.toLowerCase().replaceAll("-", " ");
    const title = card.querySelector("h3").textContent;
    const pace = card.dataset.pace === "Self-paced" ? "self" : "weekly";
    const hours = courseHours(card.querySelector(".meta-cluster span:last-child").textContent, card.dataset.pace);
    return { card, slug, title, topics: topics.split(" "), level, price, provider, text, pace, hours, credential };
  });

  const catalog = new Map(courses.map(course => [course.slug, course]));
  const grid = byId("course-grid");
  const controls = byId("directory-controls");
  const goals = document.createElement("div");
  goals.className = "course-goals";
  goals.setAttribute("role", "group");
  goals.setAttribute("aria-label", "Quick course filters");
  const routes = [
    ["level", "Beginner", "Start from scratch", "Beginner courses"],
    ["pace", "short", "Try it today", "Up to 2 hours"],
    ["price", "free", "Study for free", "No course fee"],
  ];
  for (const [key, value, title, hint] of routes) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.goal = key;
    const label = document.createElement("strong");
    const note = document.createElement("span");
    label.textContent = title;
    note.textContent = hint;
    button.append(label, note);
    button.onclick = () => {
      filters[key].value = filters[key].value === value ? "" : value;
      resetPage();
    };
    goals.append(button);
  }
  controls.before(goals);
  const more = document.createElement("button");
  more.type = "button";
  more.className = "page-button course-refine";
  const extra = [filters.topic, filters.provider, filters.certificate];
  more.setAttribute("aria-controls", extra.map(el => el.id).join(" "));
  let expanded = extra.some(el => params.has(Object.keys(filters).find(key => filters[key] === el)));
  more.onclick = () => { expanded = !expanded; draw(); };
  filters.topic.before(more);
  more.before(filters.pace, byId("clear-filters"));
  function draw() {
    routes.forEach(([key, value], index) => goals.children[index].setAttribute("aria-pressed", String(filters[key].value === value)));
    extra.forEach(el => { el.hidden = !expanded; });
    const applied = extra.filter(el => el.value).length;
    more.setAttribute("aria-expanded", String(expanded));
    more.textContent = expanded ? "Fewer filters −" : `More filters${applied ? ` (${applied})` : ""} +`;
    const plan = Array.from(saved, slug => catalog.get(slug)).filter(Boolean);
    const done = plan.filter(course => completed.has(course.slug)).length;
    byId("study-plan").hidden = !onlySaved || !plan.length;
    byId("restore-plan").hidden = !onlySaved;
    byId("plan-summary").textContent = `${done} of ${plan.length} saved courses complete`;
    byId("plan-progress").max = plan.length || 1;
    byId("plan-progress").value = done;
    const words = filters.q.value.toLowerCase().split(/[\s-]+/).filter(Boolean);
    const limit = { short: 2, day: 10 }[filters.pace.value];
    const matches = (onlySaved ? plan : courses).filter(course =>
      (!onlySaved || !unfinished.checked || !completed.has(course.slug))
      && (!filters.price.value || filters.price.value === course.price)
      && (!filters.level.value || filters.level.value === course.level)
      && (!filters.provider.value || filters.provider.value === course.provider)
      && (limit ? course.hours?.max <= limit : !filters.pace.value || filters.pace.value === course.pace)
      && (!filters.certificate.value || filters.certificate.value === course.credential)
      && (!filters.topic.value || course.topics.includes(filters.topic.value))
      && words.every(word => course.text.includes(word))
    );
    const pages = Math.max(1, Math.ceil(matches.length / pageSize));
    page = Math.min(page, pages);
    const start = (page - 1) * pageSize;
    const visible = new Set(matches.slice(start, start + pageSize));
    // Preserve reading and tab order, including across filtered pages.
    const ordered = onlySaved ? plan : courses;
    const focused = grid.contains(document.activeElement) ? document.activeElement : null;
    ordered.forEach(({ card }, i) => {
      if (grid.children[i] !== card) grid.insertBefore(card, grid.children[i]);
    });
    for (const course of courses) {
      const hidden = !visible.has(course);
      if (course.card.hidden !== hidden) course.card.hidden = hidden;
    }
    if (focused && document.activeElement !== focused && !focused.closest("[hidden]")) {
      focused.focus({ preventScroll: true });
    }
    savedOnly.textContent = `★ Saved (${plan.length})`;
    savedOnly.setAttribute("aria-pressed", String(onlySaved));
    count.textContent = matches.length
      ? `Showing ${start + 1}–${start + visible.size} of ${matches.length} ${matches.length === 1 ? "course" : "courses"}`
      : "No matching courses";
    empty.hidden = matches.length > 0;
    empty.textContent = onlySaved && !plan.length
      ? "Your shortlist is empty. Turn off Saved and select ☆ Save on a course."
      : onlySaved && unfinished.checked && done === plan.length
      ? "All saved courses complete! Turn off Hide completed to review them."
      : "Try a different search or clear the filters.";
    byId("directory-pagination").hidden = pages === 1;
    previous.disabled = page === 1;
    next.disabled = page === pages;
    byId("page-status").textContent = `Page ${page} of ${pages}`;

    const url = new URL(location.href);
    const state = { saved: onlySaved ? "1" : "", page: page > 1 ? String(page) : "" };
    state.unfinished = onlySaved && unfinished.checked ? "1" : "";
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
  unfinished.addEventListener("change", resetPage);
  byId("clear-filters").addEventListener("click", () => {
    for (const control of Object.values(filters)) control.value = "";
    onlySaved = false;
    unfinished.checked = false;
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
  const saveOrder = initShortlist();
  initPlan(courses, saveOrder);
  initComparison(courses, params);
  window.addEventListener("shortlist", draw);
  draw();
  initCourseLinks(courses);
}

initTheme();
const topbar = document.querySelector(".topbar-shell");
new ResizeObserver(() => {
  document.documentElement.style.setProperty("--topbar-offset", `${topbar.offsetHeight}px`);
}).observe(topbar);
if (document.getElementById("directory-controls")) initDirectory();
else initShortlist();
