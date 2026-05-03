const THEME_KEY = "top-ai-courses-theme";

function syncTopbarOffset() {
  const topbar = document.querySelector(".topbar-shell");
  const height = topbar ? Math.ceil(topbar.getBoundingClientRect().height) : 84;
  document.documentElement.style.setProperty("--topbar-offset", `${height}px`);
}

function applyTheme(theme) {
  const root = document.documentElement;
  const resolved = theme === "auto"
    ? (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")
    : theme;
  root.dataset.theme = resolved;
  document.querySelectorAll(".theme-button").forEach((button) => {
    const active = button.dataset.themeOption === theme;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

function initTheme() {
  let stored = "auto";
  try {
    stored = localStorage.getItem(THEME_KEY) || "auto";
  } catch {
    stored = "auto";
  }
  applyTheme(stored);
  document.querySelectorAll(".theme-button").forEach((button) => {
    button.addEventListener("click", () => {
      const theme = button.dataset.themeOption || "auto";
      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch {
        // ignore storage issues
      }
      applyTheme(theme);
    });
  });
}

async function loadCourses() {
  const response = await fetch("./data/courses.json");
  if (!response.ok) throw new Error(`Failed to load courses: ${response.status}`);
  return response.json();
}

function renderCard(course, topicMap) {
  const topicTags = (course.topics || []).slice(0, 3).map((slug) => {
    const topic = topicMap.get(slug);
    return `<a class="tag" href="./topics/${slug}.html">${topic?.name || slug}</a>`;
  }).join("");
  const priceLabel = course.price_model === "free" ? "Free" : course.price_model === "freemium" ? "Free to start" : "Paid";
  return `
    <article class="course-card" data-course-card>
      <div class="card-top">
        <div>
          <p class="rank-label">Rank #${course.rank}</p>
          <h3><a href="./courses/${course.slug}.html">${course.name}</a></h3>
        </div>
        <span class="pill pill-${course.price_model}">${priceLabel}</span>
      </div>
      <p class="card-summary">${course.summary}</p>
      <div class="meta-cluster">
        <span>${course.platform_name}</span>
        <span>${course.level}</span>
        <span>${course.duration}</span>
      </div>
      <div class="tag-row">${topicTags}</div>
      <p class="muted small-copy"><strong>Best for:</strong> ${course.best_for}</p>
      <div class="card-actions">
        <a class="text-link" href="./courses/${course.slug}.html">View details</a>
        <a class="hero-secondary compact-link" href="${course.course_url}" target="_blank" rel="noreferrer">Official page</a>
      </div>
    </article>
  `;
}

function initDirectory(data) {
  const grid = document.getElementById("course-grid");
  const count = document.getElementById("directory-count");
  const empty = document.getElementById("directory-empty");
  const pagination = document.getElementById("directory-pagination");
  const pagePrev = document.getElementById("page-prev");
  const pageNext = document.getElementById("page-next");
  const pageStatus = document.getElementById("page-status");
  const search = document.getElementById("search");
  const price = document.getElementById("price-filter");
  const level = document.getElementById("level-filter");
  const topic = document.getElementById("topic-filter");
  const provider = document.getElementById("provider-filter");
  const clear = document.getElementById("clear-filters");

  if (!grid || !count || !search || !price || !level || !topic || !provider || !clear) return;

  const topicMap = new Map((data.topics || []).map((item) => [item.slug, item]));
  const courses = [...(data.courses || [])].sort((a, b) => a.rank - b.rank);
  const pageSize = 12;
  let page = 1;

  function filtered() {
    const query = search.value.trim().toLowerCase();
    return courses.filter((course) => {
      const haystack = [
        course.name,
        course.platform_name,
        course.partner_name,
        course.summary,
        course.best_for,
        ...(course.skills || []),
        ...(course.topics || []),
      ].join(" ").toLowerCase();
      return (!query || haystack.includes(query))
        && (!price.value || course.price_model === price.value)
        && (!level.value || course.level === level.value)
        && (!topic.value || (course.topics || []).includes(topic.value))
        && (!provider.value || course.platform_slug === provider.value);
    });
  }

  function draw() {
    const rows = filtered();
    const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
    page = Math.min(page, totalPages);
    const start = (page - 1) * pageSize;
    const slice = rows.slice(start, start + pageSize);
    grid.innerHTML = slice.map((course) => renderCard(course, topicMap)).join("");
    count.textContent = rows.length
      ? `Showing ${start + 1}-${Math.min(start + pageSize, rows.length)} of ${rows.length} curated courses.`
      : "Showing 0 curated courses.";
    if (empty) empty.hidden = rows.length !== 0;
    if (pagination && pagePrev && pageNext && pageStatus) {
      pagination.hidden = rows.length <= pageSize;
      pagePrev.disabled = page === 1;
      pageNext.disabled = page === totalPages;
      pageStatus.textContent = `Page ${page} of ${totalPages}`;
    }
  }

  function resetAndDraw() {
    page = 1;
    draw();
  }

  [search, price, level, topic, provider].forEach((control) => control.addEventListener(control.tagName === "INPUT" ? "input" : "change", resetAndDraw));
  clear.addEventListener("click", () => {
    search.value = "";
    price.value = "";
    level.value = "";
    topic.value = "";
    provider.value = "";
    resetAndDraw();
  });
  pagePrev?.addEventListener("click", () => { if (page > 1) { page -= 1; draw(); } });
  pageNext?.addEventListener("click", () => { page += 1; draw(); });
  draw();
}

window.addEventListener("resize", syncTopbarOffset);
window.addEventListener("load", syncTopbarOffset);

initTheme();
syncTopbarOffset();

if (document.getElementById("directory-controls")) {
  loadCourses().then(initDirectory).catch(() => {
    const count = document.getElementById("directory-count");
    if (count) count.textContent = "Showing the static directory preview. Live filtering is temporarily unavailable.";
  });
}
