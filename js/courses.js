const DATA_URL = "../data/courses.json";
const STORAGE_KEY = "icb3215_selected_units";

const PROGRAM_ALIASES = {
  cs: ["cs", "computer science", "bsc computer science"],
  csf: ["csf", "computer security and forensics", "bsc computer security and forensics"],
  se: ["se", "software engineering", "bsc software engineering"],
  it: ["it", "information technology", "bsc information technology"],
};

const state = {
  units: [],
  selectedCodes: new Set(),
};

const els = {
  themeToggle: document.getElementById("themeToggle"),
  programSelect: document.getElementById("program-select"),
  yearSelect: document.getElementById("year-select"),
  semesterSelect: document.getElementById("semester-select"),
  resetBtn: document.getElementById("reset-filters-btn"),
  unitsContainer: document.getElementById("units-container"),
  selectedCount: document.getElementById("selected-count"),
  proceedBtn: document.getElementById("proceed-registration-btn"),
};

function initThemeToggle() {
  if (!els.themeToggle) return;
  els.themeToggle.addEventListener("click", () => {
    const html = document.documentElement;
    const current = html.getAttribute("data-theme") || "light";
    const next = current === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    els.themeToggle.setAttribute(
      "aria-label",
      next === "dark" ? "Switch to light mode" : "Switch to dark mode"
    );
  });
}

function loadSavedSelection() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (Array.isArray(raw)) {
      raw.forEach((entry) => {
        const code = typeof entry === "string" ? entry : entry?.code;
        if (code) state.selectedCodes.add(String(code));
      });
    }
  } catch {
    state.selectedCodes.clear();
  }
}

function saveSelection() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...state.selectedCodes]));
}

function normalizeProgramKey(value) {
  const cleaned = String(value || "").trim().toLowerCase();
  for (const [key, aliases] of Object.entries(PROGRAM_ALIASES)) {
    if (aliases.includes(cleaned)) return key;
  }
  return cleaned;
}

function extractUnits(data) {
  const list = [];

  const addUnit = (u, prog = "", yr = null, sem = null) => {
    if (!u || typeof u !== "object") return;
    const code = String(u.code || u.unit_code || u.unitCode || u.id || "").trim();
    const title = String(u.title || u.name || u.unit_name || u.unitName || code).trim();
    if (!code) return;

    const rawProg = u.program || u.program_code || u.programCode || u.course || prog || "";
    const programKey = normalizeProgramKey(rawProg);
    const year = Number(u.year ?? yr ?? 1);
    const semester = Number(u.semester ?? u.sem ?? sem ?? 1);
    const credits = u.credits ?? u.credit_units ?? u.units ?? null;

    list.push({
      code,
      title,
      programKey,
      year: Number.isNaN(year) ? 1 : year,
      semester: Number.isNaN(semester) ? 1 : semester,
      credits,
    });
  };

  if (Array.isArray(data)) {
    data.forEach((item) => {
      if (item && Array.isArray(item.units)) {
        item.units.forEach((u) => addUnit(u, item.program || item.code || item.name, item.year, item.semester));
      } else {
        addUnit(item);
      }
    });
    return list;
  }

  if (data && typeof data === "object") {
    if (Array.isArray(data.units)) {
      data.units.forEach((u) => addUnit(u));
    }

    const containers = data.programs || data.courses || null;
    if (Array.isArray(containers)) {
      containers.forEach((progObj) => {
        const progId = progObj.id || progObj.code || progObj.program || progObj.name || "";
        if (Array.isArray(progObj.units)) {
          progObj.units.forEach((u) => addUnit(u, progId, progObj.year, progObj.semester));
        }
        if (Array.isArray(progObj.years)) {
          progObj.years.forEach((yrObj) => {
            const yrNum = yrObj.year ?? yrObj.level ?? 1;
            if (Array.isArray(yrObj.units)) {
              yrObj.units.forEach((u) => addUnit(u, progId, yrNum, yrObj.semester));
            }
            if (Array.isArray(yrObj.semesters)) {
              yrObj.semesters.forEach((semObj) => {
                const semNum = semObj.semester ?? semObj.sem ?? 1;
                const semUnits = Array.isArray(semObj.units) ? semObj.units : Array.isArray(semObj) ? semObj : [];
                semUnits.forEach((u) => addUnit(u, progId, yrNum, semNum));
              });
            }
          });
        }
      });
    } else if (containers && typeof containers === "object") {
      // Handles object maps like { cs: { "1": { "1": [ ... ] } } } or { cs: [ ... ] }
      Object.entries(containers).forEach(([progKey, progVal]) => {
        if (Array.isArray(progVal)) {
          progVal.forEach((u) => addUnit(u, progKey));
        } else if (progVal && typeof progVal === "object") {
          if (Array.isArray(progVal.units)) {
            progVal.units.forEach((u) => addUnit(u, progKey, progVal.year, progVal.semester));
          }
          Object.entries(progVal).forEach(([yrKey, yrVal]) => {
            if (yrKey === "units") return;
            const yrNum = Number(yrKey.replace(/\D+/g, "")) || null;
            if (Array.isArray(yrVal)) {
              yrVal.forEach((u) => addUnit(u, progKey, yrNum));
            } else if (yrVal && typeof yrVal === "object") {
              Object.entries(yrVal).forEach(([semKey, semUnits]) => {
                const semNum = Number(semKey.replace(/\D+/g, "")) || null;
                if (Array.isArray(semUnits)) {
                  semUnits.forEach((u) => addUnit(u, progKey, yrNum, semNum));
                }
              });
            }
          });
        }
      });
    }
  }

  return list;
}

function getFilteredUnits() {
  const progVal = els.programSelect?.value || "all";
  const yearVal = els.yearSelect?.value || "all";
  const semVal = els.semesterSelect?.value || "all";

  return state.units.filter((unit) => {
    const matchesProg = progVal === "all" || unit.programKey === progVal || !unit.programKey;
    const matchesYear = yearVal === "all" || unit.year === Number(yearVal);
    const matchesSem = semVal === "all" || unit.semester === Number(semVal);
    return matchesProg && matchesYear && matchesSem;
  });
}

function renderUnits() {
  if (!els.unitsContainer) return;

  const filtered = getFilteredUnits();
  els.unitsContainer.innerHTML = "";

  if (filtered.length === 0) {
    els.unitsContainer.innerHTML = `<p class="unit-meta">No units match the selected filters.</p>`;
    return;
  }

  const fragment = document.createDocumentFragment();

  filtered.forEach((unit) => {
    const isSelected = state.selectedCodes.has(unit.code);
    const card = document.createElement("article");
    card.className = `unit-card${isSelected ? " is-selected" : ""}`;

    const meta = [`Year ${unit.year}`, `Semester ${unit.semester}`];
    if (unit.credits) meta.push(`${unit.credits} Credits`);

    card.innerHTML = `
      <div>
        <span class="unit-code">${escapeText(unit.code)}</span>
        <h3 class="unit-title">${escapeText(unit.title)}</h3>
        <div class="unit-meta">${escapeText(meta.join(" · "))}</div>
      </div>
      <button type="button" class="btn-secondary" aria-pressed="${isSelected}">
        ${isSelected ? "Selected" : "Select Unit"}
      </button>
    `;

    card.querySelector("button").addEventListener("click", () => {
      if (state.selectedCodes.has(unit.code)) {
        state.selectedCodes.delete(unit.code);
      } else {
        state.selectedCodes.add(unit.code);
      }
      saveSelection();
      renderUnits();
      updateSelectedCount();
    });

    fragment.appendChild(card);
  });

  els.unitsContainer.appendChild(fragment);
}

function updateSelectedCount() {
  if (els.selectedCount) {
    els.selectedCount.textContent = String(state.selectedCodes.size);
  }
}

function bindFilterEvents() {
  [els.programSelect, els.yearSelect, els.semesterSelect].forEach((select) => {
    select?.addEventListener("change", renderUnits);
  });

  els.resetBtn?.addEventListener("click", () => {
    if (els.programSelect) els.programSelect.value = "all";
    if (els.yearSelect) els.yearSelect.value = "all";
    if (els.semesterSelect) els.semesterSelect.value = "all";
    renderUnits();
  });
}

function escapeText(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

async function init() {
  initThemeToggle();
  loadSavedSelection();
  updateSelectedCount();
  bindFilterEvents();

  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const jsonData = await response.json();
    state.units = extractUnits(jsonData);
    renderUnits();
  } catch (err) {
    if (els.unitsContainer) {
      els.unitsContainer.innerHTML = `<p class="unit-meta">Failed to load ${escapeText(DATA_URL)} (${escapeText(err.message)}).</p>`;
    }
  }
}

document.addEventListener("DOMContentLoaded", init);
