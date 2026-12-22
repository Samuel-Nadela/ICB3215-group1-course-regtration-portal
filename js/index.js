import { renderCoursesView, clearSelectedUnits } from "./courses.js";
import { renderRegistrationView } from "./registration.js";

const STORAGE_KEYS = {
  THEME: "eduportal_theme",
  CURRENT_USER: "eduportal_current_student"
};

let portalData = {
  registrationPeriod: null,
  students: []
};

let currentView = "dashboard";

const htmlEl = document.documentElement;
const themeToggleBtn = document.getElementById("themeToggle");
const modulePill = document.getElementById("modulePill");
const viewContainer = document.getElementById("viewContainer");
const subnavLinks = document.querySelectorAll(".subnav-link[data-view]");

const authControls = document.getElementById("authControls");
const studentProfile = document.getElementById("studentProfile");
const studentNameReg = document.getElementById("studentNameReg");
const studentMajor = document.getElementById("studentMajor");
const studentStanding = document.getElementById("studentStanding");
const statusBannerText = document.getElementById("statusBannerText");

const loginModal = document.getElementById("loginModal");
const openLoginBtn = document.getElementById("openLoginBtn");
const closeModalBtn = document.getElementById("closeModalBtn");
const logoutBtn = document.getElementById("logoutBtn");
const loginForm = document.getElementById("loginForm");
const authError = document.getElementById("authError");

// Hash plain text with SHA-256 to compare against passwordHash in ../data/student.json
async function sha256Hex(text) {
  const encoded = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function getCurrentStudent() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.CURRENT_USER) || "null");
  } catch {
    return null;
  }
}

// Theme management
function initTheme() {
  const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || "light";
  applyTheme(savedTheme);
}

function applyTheme(theme) {
  htmlEl.setAttribute("data-theme", theme);
  localStorage.setItem(STORAGE_KEYS.THEME, theme);
  if (themeToggleBtn) {
    themeToggleBtn.setAttribute(
      "aria-label",
      theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
    );
  }
}

themeToggleBtn?.addEventListener("click", () => {
  const current = htmlEl.getAttribute("data-theme");
  applyTheme(current === "dark" ? "light" : "dark");
});

function openLoginModal() {
  if (!loginModal) return;
  authError.hidden = true;
  loginModal.showModal();
}

// Navigation without full page reload
function setActiveNav(viewName) {
  subnavLinks.forEach((link) => {
    const isActive = link.dataset.view === viewName;
    link.classList.toggle("is-active", isActive);
    if (isActive) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });
}

function renderDashboardView() {
  const student = getCurrentStudent();
  if (modulePill) modulePill.textContent = "Student Portal";

  if (!student) {
    viewContainer.innerHTML = `
      <section class="page-intro">
        <h1>Welcome to the CyberVerse University Student Portal</h1>
        <p>Sign in with your registration number to browse units for your admitted program and complete semester registration.</p>
      </section>
      <button type="button" id="dashSignInBtn" class="btn-primary">Sign In</button>
    `;
    viewContainer.querySelector("#dashSignInBtn")?.addEventListener("click", openLoginModal);
    return;
  }

  viewContainer.innerHTML = `
    <section class="page-intro">
      <h1>Welcome back, ${student.name}</h1>
      <p>${student.major} &bull; ${student.standing} &bull; Reg No: ${student.regNo}</p>
    </section>
    <div class="selection-bar">
      <p>Ready to pick your units for this semester?</p>
      <button type="button" id="goToCoursesBtn" class="btn-primary">Browse Units</button>
    </div>
  `;
  viewContainer.querySelector("#goToCoursesBtn")?.addEventListener("click", () => {
    switchView("courses");
  });
}

async function switchView(viewName) {
  currentView = viewName;
  setActiveNav(viewName);
  window.location.hash = viewName;

  if (viewName === "courses") {
    if (modulePill) modulePill.textContent = "Courses & Units";
    await renderCoursesView(viewContainer, getCurrentStudent(), {
      onRequireLogin: openLoginModal
    });
    return;
  }
  if (viewName === "registration") {
    if (modulePill) modulePill.textContent = "Course Registration";

    await renderRegistrationView(viewContainer, getCurrentStudent(), {
      onRequireLogin: openLoginModal
    });

    return;
}

  if (viewName === "dashboard") {
    renderDashboardView();
    return;
  }

  if (modulePill) modulePill.textContent = "Student Portal";
  viewContainer.innerHTML = `
    <section class="page-intro">
      <h1>${viewName.replace("-", " ").replace(/\b\w/g, (c) => c.toUpperCase())}</h1>
      <p>This section is coming soon.</p>
    </section>
  `;
}

subnavLinks.forEach((link) => {
  link.addEventListener("click", (e) => {
    e.preventDefault();
    const targetView = link.dataset.view;
    if (targetView) switchView(targetView);
  });
});

// Load student.json and restore session
async function loadPortalData() {
  try {
    const response = await fetch("../data/student.json");
    if (!response.ok) throw new Error(`HTTP error ${response.status}`);
    const jsonData = await response.json();

    portalData.registrationPeriod = jsonData.registrationPeriod;
    portalData.students = jsonData.students || [];

    renderRegistrationBanner(portalData.registrationPeriod);
    restoreSession();

    const initialView = window.location.hash.replace("#", "") || "dashboard";
    const validViews = ["dashboard", "courses", "registration", "degree-progress", "help-support"];
    switchView(validViews.includes(initialView) ? initialView : "dashboard");
  } catch (err) {
    console.error("Failed to fetch student.json:", err);
  }
}

function renderRegistrationBanner(period) {
  if (!period || !statusBannerText) return;
  statusBannerText.innerHTML = `
    <strong>Registration Open &mdash; ${period.semester}</strong>
    <span class="dot">&bull;</span>
    <span>Deadline: ${period.deadline} (${period.daysLeft} days left)</span>
    <span class="dot">&bull;</span>
    <span>Status: ${period.status}</span>
  `;
}

function restoreSession() {
  const savedUser = getCurrentStudent();
  if (savedUser) {
    renderLoggedInStudent(savedUser);
  } else {
    renderLoggedOutState();
  }
}

function renderLoggedInStudent(student) {
  studentNameReg.textContent = `${student.name} \u2022 Reg No: ${student.regNo}`;
  studentMajor.textContent = student.major;
  studentStanding.textContent = student.standing;

  authControls.hidden = true;
  studentProfile.hidden = false;
}

function renderLoggedOutState() {
  authControls.hidden = false;
  studentProfile.hidden = true;
}

openLoginBtn?.addEventListener("click", openLoginModal);
closeModalBtn?.addEventListener("click", () => loginModal.close());
loginModal?.addEventListener("click", (e) => {
  if (e.target === loginModal) loginModal.close();
});

loginForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const regNo = document.getElementById("loginRegNo").value.trim().toLowerCase();
  const password = document.getElementById("loginPassword").value;
  const inputHash = await sha256Hex(password);

  const matchedStudent = portalData.students.find(
    (s) => s.regNo.toLowerCase() === regNo && s.passwordHash === inputHash
  );

  if (!matchedStudent) {
    authError.textContent = "Invalid registration number or password.";
    authError.hidden = false;
    return;
  }

  const { passwordHash, ...sessionStudent } = matchedStudent;
  localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(sessionStudent));
  clearSelectedUnits(); 
  renderLoggedInStudent(sessionStudent);
  loginForm.reset();
  loginModal.close();
  switchView(currentView);
});

logoutBtn?.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
  clearSelectedUnits();
  renderLoggedOutState();
  switchView(currentView);
});

initTheme();
loadPortalData();
