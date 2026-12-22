
import { SELECTED_UNITS_SESSION_KEY } from "./courses.js";

export async function renderRegistrationView(
    container,
    student,
    { onRequireLogin } = {}
) {
    // Check whether a student is logged in
    if (!student) {
        container.innerHTML = `
            <h2>Sign In Required</h2>
            <p>Please sign in to access course registration.</p>
            <button id="registrationLoginBtn">Sign In</button>
        `;

        document
            .getElementById("registrationLoginBtn")
            .addEventListener("click", () => {
                if (onRequireLogin) onRequireLogin();
            });

        return;
    }

    // Load the registration HTML fragment
    try {
        const response = await fetch("./registration.html");

        if (!response.ok) {
            throw new Error("Could not load registration page.");
        }

        const html = await response.text();
        container.innerHTML = html;

    } catch (error) {
        console.error(error);
        container.innerHTML = "<p>Unable to load the registration page.</p>";
        return;
    }

    // Display student information
    document.getElementById("registrationStudentName").textContent =
        student.name || "Not available";

    document.getElementById("registrationRegNo").textContent =
        student.regNo || "Not available";

    document.getElementById("registrationMajor").textContent =
        student.major || "Not available";

    document.getElementById("registrationStanding").textContent =
        student.standing || "Not available";

    // Retrieve selected units from SessionStorage
    const savedUnits = sessionStorage.getItem(
        SELECTED_UNITS_SESSION_KEY
    );

    const selectedUnits = savedUnits ? JSON.parse(savedUnits) : [];

    const selectedUnitsList =
        document.getElementById("selectedUnitsList");

    const totalUnits =
        document.getElementById("totalUnits");

    const totalCredits =
        document.getElementById("totalCredits");

    // Display selected units
    if (selectedUnits.length === 0) {
        selectedUnitsList.innerHTML =
            "<p>No units selected yet. Please browse units first.</p>";
    } else {
        selectedUnitsList.innerHTML = selectedUnits
            .map(unit => `
                <div class="selected-unit-card">
                    <h3>${unit.code}</h3>
                    <p>${unit.title}</p>
                    <p>Credit Hours: ${unit.creditHours}</p>
                </div>
            `)
            .join("");
    }

    // Calculate registration totals
    totalUnits.textContent = selectedUnits.length;

    totalCredits.textContent = selectedUnits.reduce(
        (sum, unit) => sum + Number(unit.creditHours || 0),
        0
    );
}
// Load registration period details
try {
    const response = await fetch("../data/student.json");

    if (!response.ok) {
        throw new Error("Could not load registration details.");
    }

    const data = await response.json();
    const period = data.registrationPeriod;

    document.getElementById("registrationSemester").textContent =
        period?.semester || "Not available";

    document.getElementById("registrationDeadline").textContent =
        period?.deadline || "Not available";

} catch (error) {
    console.error("Registration period error:", error);
}

// Handle Save Registration button
const saveButton = document.getElementById("saveRegistration");
const registrationMessage = document.getElementById("registrationMessage");

saveButton?.addEventListener("click", () => {
    if (selectedUnits.length === 0) {
        registrationMessage.textContent =
            "Please select units before saving your registration.";

        return;
    }

    const registrationRecord = {
        studentRegNo: student.regNo,
        studentName: student.name,
        units: selectedUnits,
        totalUnits: selectedUnits.length,
        totalCredits: selectedUnits.reduce(
            (sum, unit) => sum + Number(unit.creditHours || 0),
            0
        ),
        savedAt: new Date().toISOString()
    };

    localStorage.setItem(
        "saved_course_registration",
        JSON.stringify(registrationRecord)
    );

    registrationMessage.textContent =
        "Your registration has been saved successfully.";
});
