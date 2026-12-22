const DATA_URL = "../data/courses.json";
export const SELECTED_UNITS_SESSION_KEY = "icb3215_selected_units";

const PROGRAM_ALIASES = {
  cs: ["cs", "computer science", "bsc computer science"],
  csf: [
    "csf",
    "computer security and forensics",
    "computer security & forensics",
    "bsc computer security and forensics",
    "bsc computer security & forensics"
  ],
  se: ["se", "software engineering", "bsc software engineering"],
  it: ["it", "information technology", "bsc information technology"]
};

const state = {
  programs: [],
  units: [],
  selectedUnitsMap: new Map() // unitCode -> full unit object
};

export function normalizeProgramKey(value) {
  const cleaned = String(value || "")
    .trim()
    .toLowerCase()
    .replaceAll("&", "and")
    .replace(/\s+/g, " ");

  for (const [key, aliases] of Object.entries(PROGRAM_ALIASES)) {
    const normalizedAliases = aliases.map((a) =>
      a.replaceAll("&", "and").replace(/\s+/g, " ")
    );
    if (normalizedAliases.includes(cleaned)) return key;
  }
  return cleaned;
}

function loadSessionSelection() {
  state.selectedUnitsMap.clear();
  try {
    const raw = JSON.parse(sessionStorage.getItem(SELECTED_UNITS_SESSION_KEY) || "[]");
    if (Array.isArray(raw)) {
      raw.forEach((entry) => {
        if (entry && entry.code) {
          state.selectedUnitsMap.set(entry.code, entry);
        }
      });
    }
  } catch {
    state.selectedUnitsMap.clear();
  }
}

function saveSessionSelection() {
  sessionStorage.setItem(
    SELECTED_UNITS_SESSION_KEY,
    JSON.stringify([...state.selectedUnitsMap.values()])
  );
}

export function clearSelectedUnits() {
  state.selectedUnitsMap.clear();
  sessionStorage.removeItem(SELECTED_UNITS_SESSION_KEY);
}

function escapeText(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

async function fetchCoursesData() {
  if (state.units.length > 0) return;

  const response = await fetch(DATA_URL);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const jsonData = await response.json();
  const programsArray = Array.isArray(jsonData) ? jsonData : [];

  state.programs = programsArray.map((p) => ({
    id: normalizeProgramKey(p.id || p.name),
    name: p.name
  }));

  state.units = programsArray.flatMap((prog) => {
    const programKey = normalizeProgramKey(prog.id || prog.name);
    const programName = prog.name || programKey.toUpperCase();
    return (prog.units || []).map((u) => ({
      code: String(u.code).trim(),
      title: String(u.title).trim(),
      creditHours: Number(u.creditHours ?? u.credits ?? 3),
      year: Number(u.year ?? 1),
      semester: Number(u.semester ?? 1),
      programKey,
      programName
    }));
  });
}

function parseStanding(standingText = "") {
  const yearMatch = standingText.match(/Year\s*(\d+)/i);
  const semMatch = standingText.match(/Semester\s*(\d+)/i);
  return {
    year: yearMatch ? yearMatch[1] : "all",
    semester: semMatch ? semMatch[1] : "all"
  };
}

/**
 * Rendering the Browse Units view inside the provided container element. */
export async function renderCoursesView(container, student, { onRequireLogin } = {}) {
  if (!container) return;

  // Enforce login
  if (!student) {
    container.innerHTML = `
      <section class="page-intro">
        <h1>Sign In Required</h1>
        <p>Please sign in with your registration number to browse and select units for your admitted program.</p>
      </section>
      <button type="button" id="promptSignInBtn" class="btn-primary">Sign In</button>
    `;
    container.querySelector("#promptSignInBtn")?.addEventListener("click", () => {
      if (typeof onRequireLogin === "function") onRequireLogin();
    });
    return;
  }

  const admittedProgramKey = normalizeProgramKey(student.major);
  const { year: defaultYear, semester: defaultSemester } = parseStanding(student.standing);

  container.innerHTML = `
    <section class="page-intro">
      <h1>Programs &amp; Semester Units</h1>
      <p>Showing units for your admitted program: <strong>${escapeText(student.major)}</strong> (${escapeText(student.standing)}).</p>
    </section>

    <section class="filters-bar" aria-label="Filter Units">
      <div class="filter-group">
        <label for="program-select">Admitted Program</label>
        <select id="program-select" name="program" disabled>
          <option value="${escapeText(admittedProgramKey)}">${escapeText(student.major)}</option>
        </select>
      </div>

      <div class="filter-group">
        <label for="year-select">Year of Study</label>
        <select id="year-select" name="year">
          <option value="all">All Years</option>
          <option value="1">Year 1</option>
          <option value="2">Year 2</option>
          <option value="3">Year 3</option>
          <option value="4">Year 4</option>
        </select>
      </div>

      <div class="filter-group">
        <label for="semester-select">Semester</label>
        <select id="semester-select" name="semester">
          <option value="all">All Semesters</option>
          <option value="1">Semester 1</option>
          <option value="2">Semester 2</option>
        </select>
      </div>

      <button type="button" id="reset-filters-btn" class="btn-secondary">Reset</button>
    </section>

    <section class="courses-content">
      <div id="units-container" class="units-grid" aria-live="polite">
        <p class="unit-meta">Loading units...</p>
      </div>

      <aside class="selection-bar" aria-label="Selected Units Summary">
        <p><span id="selected-count">0</span> unit(s) selected &bull; <span id="selected-credits">0</span> credit hour(s)</p>
        <a href="registration.html" id="proceed-registration-btn" class="btn-primary">Proceed to Registration</a>
      </aside>
    </section>
  `;

  const yearSelect = container.querySelector("#year-select");
  const semesterSelect = container.querySelector("#semester-select");
  const resetBtn = container.querySelector("#reset-filters-btn");
  const unitsContainer = container.querySelector("#units-container");
  const selectedCountEl = container.querySelector("#selected-count");
  const selectedCreditsEl = container.querySelector("#selected-credits");
  const proceedBtn = container.querySelector("#proceed-registration-btn");

  if (yearSelect) yearSelect.value = defaultYear;
  if (semesterSelect) semesterSelect.value = defaultSemester;

  loadSessionSelection();

  // Drop any previously selected units that do not belong to the current student's admitted program
  for (const [code, unit] of state.selectedUnitsMap.entries()) {
    if (unit.programKey !== admittedProgramKey) {
      state.selectedUnitsMap.delete(code);
    }
  }
  saveSessionSelection();

  function updateSummary() {
    const selected = [...state.selectedUnitsMap.values()];
    const totalCredits = selected.reduce((sum, u) => sum + Number(u.creditHours || 0), 0);
    if (selectedCountEl) selectedCountEl.textContent = String(selected.length);
    if (selectedCreditsEl) selectedCreditsEl.textContent = String(totalCredits);
  }

  function renderGrid() {
    const yearVal = yearSelect?.value || "all";
    const semVal = semesterSelect?.value || "all";

    const filtered = state.units.filter((unit) => {
      const matchesProg = unit.programKey === admittedProgramKey;
      const matchesYear = yearVal === "all" || unit.year === Number(yearVal);
      const matchesSem = semVal === "all" || unit.semester === Number(semVal);
      return matchesProg && matchesYear && matchesSem;
    });

    unitsContainer.innerHTML = "";

    if (filtered.length === 0) {
      unitsContainer.innerHTML = `<p class="unit-meta">No units match the selected filters.</p>`;
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((unit) => {
      const isSelected = state.selectedUnitsMap.has(unit.code);
      const card = document.createElement("article");
      card.className = `unit-card${isSelected ? " is-selected" : ""}`;

      card.innerHTML = `
        <div>
          <span class="unit-code">${escapeText(unit.code)}</span>
          <h3 class="unit-title">${escapeText(unit.title)}</h3>
          <div class="unit-meta">${escapeText(`Year ${unit.year} · Semester ${unit.semester} · ${unit.creditHours} Credits`)}</div>
        </div>
        <button type="button" class="btn-secondary" aria-pressed="${isSelected}">
          ${isSelected ? "Selected" : "Select Unit"}
        </button>
      `;

      card.querySelector("button").addEventListener("click", () => {
        if (state.selectedUnitsMap.has(unit.code)) {
          state.selectedUnitsMap.delete(unit.code);
        } else {
          state.selectedUnitsMap.set(unit.code, unit);
        }
        saveSessionSelection();
        renderGrid();
        updateSummary();
      });

      fragment.appendChild(card);
    });

    unitsContainer.appendChild(fragment);
  }

  yearSelect?.addEventListener("change", renderGrid);
  semesterSelect?.addEventListener("change", renderGrid);
  resetBtn?.addEventListener("click", () => {
    if (yearSelect) yearSelect.value = defaultYear;
    if (semesterSelect) semesterSelect.value = defaultSemester;
    renderGrid();
  });

  proceedBtn?.addEventListener("click", (e) => {
    if (state.selectedUnitsMap.size === 0) {
      e.preventDefault();
      alert("Please select at least one unit before proceeding to registration.");
      return;
    }
    saveSessionSelection();
  });

  try {
    await fetchCoursesData();
    updateSummary();
    renderGrid();
  } catch (err) {
    unitsContainer.innerHTML = `<p class="unit-meta">Failed to load ${escapeText(DATA_URL)} (${escapeText(err.message)}).</p>`;
  }
}