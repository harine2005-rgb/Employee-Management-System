// ==========================================
// EMPLOYEE MANAGEMENT SYSTEM
// Main Dashboard JavaScript
// ==========================================

const API_BASE =
    "https://employee-management-system-harine.onrender.com/api/";

const API_URL = API_BASE + "employees/";
const ATTENDANCE_API_URL = API_BASE + "attendance/";

const TOKEN = localStorage.getItem("authToken") || "";
const ROLE = localStorage.getItem("role") || "";
const USERNAME = localStorage.getItem("username") || "";
const EMPLOYEE_NAME = localStorage.getItem("employee_name") || "";

const IS_STAFF = ROLE === "Admin" || ROLE === "HR";

let allEmployees = [];
let allAttendance = [];
let departmentChart = null;
let employeeStatusChart = null;
let attendanceChart = null;

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function escapeHTML(value) {
    if (value === null || value === undefined) return "";

    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function setHTML(id, html) {
    const element = document.getElementById(id);
    if (element) element.innerHTML = html;
}

function setText(id, text) {
    const element = document.getElementById(id);
    if (element) element.textContent = text ?? "";
}

function getRecords(data) {
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.results)) return data.results;
    return [];
}

function todayString() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function formatTime(value) {
    if (!value) return "-";

    return value;
}

function formatMoney(value) {
    return Number(value || 0).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2
    });
}

function showMessage(message) {
    alert(message);
}

// ==========================================
// API REQUEST FUNCTION
// ==========================================

async function apiRequest(url, method = "GET", body = null) {
    const headers = {
        "Authorization": `Token ${TOKEN}`,
        "Content-Type": "application/json"
    };

    const options = {
        method,
        headers
    };

    if (body !== null) {
        options.body = JSON.stringify(body);
    }

    try {
        const response = await fetch(url, options);

        if (response.status === 401) {
            alert("Your session has expired. Please login again.");
            logout();
            return null;
        }

        if (response.status === 204) {
            return {};
        }

        const data = await response.json();

        if (!response.ok) {
            let message = "Something went wrong.";

            if (typeof data === "object") {
                message = Object.entries(data)
                    .map(([key, value]) =>
                        `${key}: ${Array.isArray(value) ? value.join(", ") : value}`
                    )
                    .join("\n");
            }

            throw new Error(message);
        }

        return data;

    } catch (error) {
        console.error("API Error:", error);
        showMessage(error.message);
        throw error;
    }
}

// ==========================================
// DASHBOARD CONFIGURATION
// ==========================================

function configureDashboard() {
    // Tell the style file which role is logged in
    document.body.classList.add("role-" + (ROLE || "Employee").toLowerCase());

    document.querySelectorAll(".staff-only").forEach(element => {
        if (element.classList.contains("content-section")) return;
        element.style.display = IS_STAFF ? "" : "none";
    });

    document.querySelectorAll(".admin-only").forEach(element => {
        if (element.classList.contains("content-section")) return;
        element.style.display = ROLE === "Admin" ? "" : "none";
    });

    setText(
        "sidebarUserName",
        EMPLOYEE_NAME || USERNAME || "User"
    );

    setText("sidebarUserRole", ROLE || "Employee");

    setText(
        "currentDashboardDate",
        new Date().toLocaleDateString("en-IN", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric"
        })
    );
}

// ==========================================
// NAVIGATION
// ==========================================

function showSection(sectionId, clickedLink = null) {
    document.querySelectorAll(".content-section").forEach(section => {
        section.style.display = "none";
    });

    const selectedSection = document.getElementById(sectionId);

    if (selectedSection) {
        selectedSection.style.display = "block";
    }

    document.querySelectorAll(".sidebar .nav-link").forEach(link => {
        link.classList.remove("active");
    });

    if (clickedLink) {
        clickedLink.classList.add("active");
    }

    if (typeof loadSectionExtras === "function") {
        loadSectionExtras(sectionId);
    }

    const sidebar = document.getElementById("sidebar");

    // On small screens, close the menu after choosing an item
    if (window.innerWidth <= 992 && sidebar) {
        sidebar.classList.remove("active");
    }
}

function toggleSidebar() {
    const sidebar = document.getElementById("sidebar");

    if (sidebar) {
        sidebar.classList.toggle("active");
    }
}

// ==========================================
// LOGOUT
// ==========================================

async function logout() {
    try {
        await fetch(API_BASE + "logout/", {
            method: "POST",
            headers: {
                "Authorization": `Token ${TOKEN}`,
                "Content-Type": "application/json"
            }
        });
    } catch (error) {
        console.error("Logout error:", error);
    }

    localStorage.clear();
    window.location.replace("login.html");
}

// ==========================================
// LOAD EMPLOYEES AND ATTENDANCE
// ==========================================

async function loadData() {
    try {
        const [employees, attendance] = await Promise.all([
            apiRequest(API_URL),
            apiRequest(ATTENDANCE_API_URL)
        ]);

        allEmployees = getRecords(employees);
        allAttendance = getRecords(attendance);

        displayEmployees();
        displayAttendance();
        updateDashboardStats();
        displayRecentEmployees();
        displayAttendanceReports();
        updateDepartmentFilter();
        fillAttendanceEmployeeOptions();

        if (typeof renderMyProfile === "function") {
            renderMyProfile();
        }

        if (typeof loadSectionExtras === "function") {
            loadSectionExtras("dashboardSection");
        }

    } catch (error) {
        console.error("Unable to load dashboard data:", error);
    }
}

// ==========================================
// EMPLOYEE TABLE
// ==========================================

function displayEmployees() {
    const search =
        document.getElementById("searchInput")?.value.toLowerCase() || "";

    const department =
        document.getElementById("departmentFilter")?.value || "";

    const status =
        document.getElementById("statusFilter")?.value || "";

    const filteredEmployees = allEmployees.filter(employee => {
        const matchesSearch =
            (employee.name || "").toLowerCase().includes(search) ||
            (employee.email || "").toLowerCase().includes(search) ||
            (employee.department || "").toLowerCase().includes(search);

        const matchesDepartment =
            !department || employee.department === department;

        const matchesStatus =
            !status || employee.status === status;

        return matchesSearch && matchesDepartment && matchesStatus;
    });

    if (!filteredEmployees.length) {
        setHTML(
            "employeeTableBody",
            `<tr><td colspan="9" class="text-center">No employees found</td></tr>`
        );
        return;
    }

    const rows = filteredEmployees.map(employee => `
        <tr>
            <td>${employee.id}</td>
            <td>${escapeHTML(employee.name)}</td>
            <td>${escapeHTML(employee.email)}</td>
            <td>${escapeHTML(employee.phone)}</td>
            <td>${escapeHTML(employee.department)}</td>
            <td>${escapeHTML(employee.designation)}</td>
            <td>${formatMoney(employee.salary)}</td>
            <td>
                <span class="badge ${employee.status === "Active"
                    ? "bg-success"
                    : "bg-secondary"}">
                    ${escapeHTML(employee.status)}
                </span>
            </td>
            <td>
                <button class="btn btn-sm btn-info"
                    onclick="viewEmployee(${employee.id})">
                    View
                </button>

                ${IS_STAFF ? `
                    <button class="btn btn-sm btn-warning"
                        onclick="editEmployee(${employee.id})">
                        Edit
                    </button>

                    ${ROLE === "Admin" ? `
                        <button class="btn btn-sm btn-danger"
                            onclick="deleteEmployee(${employee.id})">
                            Delete
                        </button>
                    ` : ""}
                ` : ""}
            </td>
        </tr>
    `).join("");

    setHTML("employeeTableBody", rows);
}

// ==========================================
// EMPLOYEE FILTERS
// ==========================================

function updateDepartmentFilter() {
    const select = document.getElementById("departmentFilter");

    if (!select) return;

    const selectedValue = select.value;

    const departments = [
        ...new Set(
            allEmployees
                .map(employee => employee.department)
                .filter(Boolean)
        )
    ];

    select.innerHTML =
        `<option value="">All Departments</option>` +
        departments.map(department =>
            `<option value="${escapeHTML(department)}">
                ${escapeHTML(department)}
            </option>`
        ).join("");

    select.value = selectedValue;
}

// ==========================================
// EMPLOYEE DROPDOWN
// ==========================================

function fillAttendanceEmployeeOptions() {
    const select = document.getElementById("attendanceEmployee");

    if (!select) return;

    select.innerHTML =
        `<option value="">Select Employee</option>` +
        allEmployees.map(employee => `
            <option value="${employee.id}">
                ${escapeHTML(employee.name)}
            </option>
        `).join("");
}

// ==========================================
// ADD EMPLOYEE
// ==========================================

function openAddEmployeeModal() {
    const form = document.getElementById("employeeForm");

    if (form) form.reset();

    const employeeId = document.getElementById("employeeId");

    if (employeeId) employeeId.value = "";

    const modalElement = document.getElementById("employeeModal");

    if (modalElement && window.bootstrap) {
        bootstrap.Modal.getOrCreateInstance(modalElement).show();
    }
}

// ==========================================
// EDIT EMPLOYEE
// ==========================================

function editEmployee(id) {
    const employee = allEmployees.find(item => item.id === id);

    if (!employee) return;

    document.getElementById("employeeId").value = employee.id;
    document.getElementById("name").value = employee.name || "";
    document.getElementById("email").value = employee.email || "";
    document.getElementById("phone").value = employee.phone || "";
    document.getElementById("department").value = employee.department || "";
    document.getElementById("designation").value = employee.designation || "";
    document.getElementById("salary").value = employee.salary || "";
    document.getElementById("joining_date").value = employee.joining_date || "";
    document.getElementById("status").value = employee.status || "Active";

    const modalElement = document.getElementById("employeeModal");

    if (modalElement && window.bootstrap) {
        bootstrap.Modal.getOrCreateInstance(modalElement).show();
    }
}

// ==========================================
// SAVE EMPLOYEE
// ==========================================

async function saveEmployee(event) {
    event.preventDefault();

    const id = document.getElementById("employeeId").value;

    const employeeData = {
        name: document.getElementById("name").value.trim(),
        email: document.getElementById("email").value.trim(),
        phone: document.getElementById("phone").value.trim(),
        department: document.getElementById("department").value.trim(),
        designation: document.getElementById("designation").value.trim(),
        salary: document.getElementById("salary").value,
        joining_date: document.getElementById("joining_date").value,
        status: document.getElementById("status").value
    };

    try {
        if (id) {
            await apiRequest(API_URL + id + "/", "PATCH", employeeData);
            showMessage("Employee updated successfully!");
        } else {
            await apiRequest(API_URL, "POST", employeeData);
            showMessage("Employee added successfully!");
        }

        const modalElement = document.getElementById("employeeModal");

        if (modalElement && window.bootstrap) {
            bootstrap.Modal.getOrCreateInstance(modalElement).hide();
        }

        await loadData();

    } catch (error) {
        console.error(error);
    }
}

// ==========================================
// VIEW EMPLOYEE
// ==========================================

function viewEmployee(id) {
    const employee = allEmployees.find(item => item.id === id);

    if (!employee) return;

    setHTML("viewEmployeeDetails", `
        <p><strong>Name:</strong> ${escapeHTML(employee.name)}</p>
        <p><strong>Email:</strong> ${escapeHTML(employee.email)}</p>
        <p><strong>Phone:</strong> ${escapeHTML(employee.phone)}</p>
        <p><strong>Department:</strong> ${escapeHTML(employee.department)}</p>
        <p><strong>Designation:</strong> ${escapeHTML(employee.designation)}</p>
        <p><strong>Salary:</strong> ${formatMoney(employee.salary)}</p>
        <p><strong>Joining Date:</strong> ${escapeHTML(employee.joining_date)}</p>
