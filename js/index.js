const STORAGE_KEYS = {
  THEME: "eduportal_theme",
  CURRENT_USER: "eduportal_current_student"
};

// updating nav-link
const subnavLinks = document.querySelectorAll(".subnav-link");

subnavLinks.forEach((link) => {
  link.addEventListener("click", () => {
    subnavLinks.forEach((item) => {
      item.classList.remove("is-active");
      item.removeAttribute("aria-current");
    });
    link.classList.add("is-active");
    link.setAttribute("aria-current", "page");
  });
});

let portalData = {
  registrationPeriod: null,
  students: []
};

const htmlEl = document.documentElement;
const themeToggleBtn = document.getElementById("themeToggle");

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

// Initialize the theme based on saved preference
function initTheme() {
  const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || "light";
  applyTheme(savedTheme);
}

function applyTheme(theme) {
  htmlEl.setAttribute("data-theme", theme);
  localStorage.setItem(STORAGE_KEYS.THEME, theme);
  themeToggleBtn.setAttribute(
    "aria-label",
    theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
  );
}

themeToggleBtn.addEventListener("click", () => {
  const current = htmlEl.getAttribute("data-theme");
  applyTheme(current === "dark" ? "light" : "dark");
});

// data loader function form the json file <student.json> and store the data in the portalData object
async function loadPortalData() {
  try {
    const response = await fetch("../data/student.json");
    if (!response.ok) throw new Error(`HTTP error ${response.status}`);
    const jsonData = await response.json();

    portalData.registrationPeriod = jsonData.registrationPeriod;
    portalData.students = jsonData.students || [];

    renderRegistrationBanner(portalData.registrationPeriod);
    restoreSession();
  } catch (err) {
    console.error("Failed to fetch students.json:", err);
  }
}

function renderRegistrationBanner(period) {
  if (!period) return;
  statusBannerText.innerHTML = `
    <strong>Registration Open &mdash; ${period.semester}</strong>
    <span class="dot">&bull;</span>
    <span>Deadline: ${period.deadline} (${period.daysLeft} days left)</span>
    <span class="dot">&bull;</span>
    <span>Status: ${period.status}</span>
  `;
}

function restoreSession() {
  const savedUser = JSON.parse(
    localStorage.getItem(STORAGE_KEYS.CURRENT_USER) || "null"
  );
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

openLoginBtn.addEventListener("click", () => {
  authError.hidden = true;
  loginModal.showModal();
});

closeModalBtn.addEventListener("click", () => loginModal.close());
loginModal.addEventListener("click", (e) => {
  if (e.target === loginModal) loginModal.close();
});

loginForm.addEventListener("submit", async (e) => {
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

  // Omit passwordHash from stored session object
  const { passwordHash, ...sessionStudent } = matchedStudent;
  localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(sessionStudent));
  renderLoggedInStudent(sessionStudent);
  loginForm.reset();
  loginModal.close();
});

logoutBtn.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
  renderLoggedOutState();
});

initTheme();
loadPortalData();