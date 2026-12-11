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

// Small dark note at the bottom of the screen (shows what the page loaded)
function showPageNote(text, isError = false) {
    let box = document.getElementById("pageNote");

    if (!box) {
        box = document.createElement("div");
        box.id = "pageNote";
        box.style.cssText =
            "position:fixed;bottom:12px;left:12px;z-index:100000;" +
            "max-width:90vw;max-height:40vh;overflow:auto;padding:10px 14px;" +
            "border-radius:10px;font:13px monospace;white-space:pre-wrap;" +
            "color:#fff;box-shadow:0 6px 20px rgba(0,0,0,0.3);cursor:pointer";
        box.title = "Click to hide";
        box.addEventListener("click", () => box.remove());
        document.body.appendChild(box);
    }

    box.style.background = isError ? "#7f1d1d" : "#0f172a";
    box.textContent = text;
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
    let employees;
    let attendance;

    try {
        [employees, attendance] = await Promise.all([
            apiRequest(API_URL),
            apiRequest(ATTENDANCE_API_URL)
        ]);
    } catch (error) {
        console.error("Unable to load dashboard data:", error);
        showPageNote("Could not get data from the server:\n" + error.message, true);
        return;
    }

    allEmployees = getRecords(employees);
    allAttendance = getRecords(attendance);

    // Each part runs on its own, so one failure cannot stop the others
    const steps = [
        displayEmployees,
        displayAttendance,
        updateDashboardStats,
        displayRecentEmployees,
        displayAttendanceReports,
        updateDepartmentFilter,
        fillAttendanceEmployeeOptions
    ];

    const problems = [];

    steps.forEach(step => {
        try {
            step();
        } catch (error) {
            console.error(step.name + " failed:", error);
            problems.push(step.name + ": " + error.message);
        }
    });

    try {
        if (typeof renderMyProfile === "function") {
            renderMyProfile();
        }

        if (typeof loadSectionExtras === "function") {
            loadSectionExtras("dashboardSection");
        }
    } catch (error) {
        console.error(error);
        problems.push("extras: " + error.message);
    }

    let note = `Loaded ${allEmployees.length} employees and ${allAttendance.length} attendance records.`;

    if (problems.length) {
        note += "\nProblems:\n" + problems.join("\n");
    }

    showPageNote(note, problems.length > 0);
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
        <p><strong>Status:</strong> ${escapeHTML(employee.status)}</p>
    `);

    const modalElement = document.getElementById("viewEmployeeModal");

    if (modalElement && window.bootstrap) {
        bootstrap.Modal.getOrCreateInstance(modalElement).show();
    }
}

// ==========================================
// DELETE EMPLOYEE
// ==========================================

async function deleteEmployee(id) {
    if (!confirm("Are you sure you want to delete this employee?")) {
        return;
    }

    try {
        await apiRequest(API_URL + id + "/", "DELETE");
        showMessage("Employee deleted successfully!");
        await loadData();
    } catch (error) {
        console.error(error);
    }
}

// ==========================================
// EXPORT EMPLOYEES CSV
// ==========================================

function exportEmployeesCSV() {
    if (!allEmployees.length) {
        showMessage("No employee records available.");
        return;
    }

    const headers = [
        "ID",
        "Name",
        "Email",
        "Phone",
        "Department",
        "Designation",
        "Salary",
        "Joining Date",
        "Status"
    ];

    const rows = allEmployees.map(employee => [
        employee.id,
        employee.name,
        employee.email,
        employee.phone,
        employee.department,
        employee.designation,
        employee.salary,
        employee.joining_date,
        employee.status
    ]);

    const csv = [headers, ...rows]
        .map(row =>
            row.map(value =>
                `"${String(value ?? "").replace(/"/g, '""')}"`
            ).join(",")
        )
        .join("\n");

    const blob = new Blob([csv], {
        type: "text/csv;charset=utf-8;"
    });

    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "employees.csv";
    link.click();

    URL.revokeObjectURL(link.href);
}

// ==========================================
// MARK ATTENDANCE
// ==========================================

async function markAttendance(event) {
    event.preventDefault();

    const employee = document.getElementById("attendanceEmployee").value;
    const date = document.getElementById("attendanceDate").value;
    const status = document.getElementById("attendanceStatus").value;

    if (!employee || !date || !status) {
        showMessage("Please choose an employee, a date and a status.");
        return;
    }

    try {
        await apiRequest(ATTENDANCE_API_URL, "POST", {
            employee: Number(employee),
            date: date,
            status: status
        });

        showMessage("Attendance saved successfully!");

        document.getElementById("attendanceStatus").value = "";

        await loadData();

    } catch (error) {
        console.error(error);
    }
}

// ==========================================
// ATTENDANCE TABLE
// ==========================================

function displayAttendance() {
    const tbody = document.getElementById("attendanceTableBody");

    if (!tbody) return;

    if (!allAttendance.length) {
        tbody.innerHTML =
            `<tr><td colspan="6" class="text-center">No attendance records found</td></tr>`;
        return;
    }

    tbody.innerHTML = allAttendance.map(record => {
        const employee = allEmployees.find(
            item => item.id === record.employee
        );

        return `
            <tr>
                <td>${escapeHTML(employee?.name || record.employee_name || record.employee)}</td>
                <td>${escapeHTML(record.date)}</td>
                <td>${escapeHTML(record.status)}</td>
                <td>${formatTime(record.check_in)}</td>
                <td>${formatTime(record.check_out)}</td>
                <td>
                    ${IS_STAFF ? `
                        <button class="btn btn-sm btn-warning"
                            onclick="editAttendance(${record.id})">
                            Edit
                        </button>

                        <button class="btn btn-sm btn-danger"
                            onclick="deleteAttendance(${record.id})">
                            Delete
                        </button>
                    ` : ""}
                </td>
            </tr>
        `;
    }).join("");
}

// ==========================================
// ATTENDANCE EDIT
// ==========================================

function editAttendance(id) {
    const record = allAttendance.find(item => item.id === id);

    if (!record) return;

    document.getElementById("attId").value = record.id;
    document.getElementById("attEmployee").value = record.employee;
    document.getElementById("attDate").value = record.date;
    document.getElementById("attStatus").value = record.status;
    document.getElementById("attCheckIn").value = record.check_in || "";
    document.getElementById("attCheckOut").value = record.check_out || "";

    const modalElement = document.getElementById("attendanceModal");

    if (modalElement && window.bootstrap) {
        bootstrap.Modal.getOrCreateInstance(modalElement).show();
    }
}

// ==========================================
// UPDATE ATTENDANCE
// ==========================================

async function updateAttendance(event) {
    event.preventDefault();

    const id = document.getElementById("attId").value;

    const data = {
        employee: document.getElementById("attEmployee").value,
        date: document.getElementById("attDate").value,
        status: document.getElementById("attStatus").value,
        check_in: document.getElementById("attCheckIn").value || null,
        check_out: document.getElementById("attCheckOut").value || null
    };

    try {
        await apiRequest(
            ATTENDANCE_API_URL + id + "/",
            "PATCH",
            data
        );

        showMessage("Attendance updated successfully!");

        const modalElement = document.getElementById("attendanceModal");

        if (modalElement && window.bootstrap) {
            bootstrap.Modal.getOrCreateInstance(modalElement).hide();
        }

        await loadData();

    } catch (error) {
        console.error(error);
    }
}

// ==========================================
// DELETE ATTENDANCE
// ==========================================

async function deleteAttendance(id) {
    if (!confirm("Delete this attendance record?")) return;

    try {
        await apiRequest(
            ATTENDANCE_API_URL + id + "/",
            "DELETE"
        );

        showMessage("Attendance deleted successfully!");
        await loadData();

    } catch (error) {
        console.error(error);
    }
}

// ==========================================
// ATTENDANCE FILTERS
// ==========================================

function filterAttendance() {
    const date =
        document.getElementById("attendanceFilterDate")?.value || "";

    const status =
        document.getElementById("attendanceFilterStatus")?.value || "";

    const filtered = allAttendance.filter(record => {
        return (!date || record.date === date) &&
            (!status || record.status === status);
    });

    const tbody = document.getElementById("attendanceTableBody");

    if (!tbody) return;

    tbody.innerHTML = filtered.map(record => {
        const employee = allEmployees.find(
            item => item.id === record.employee
        );

        return `
            <tr>
                <td>${escapeHTML(employee?.name || record.employee)}</td>
                <td>${escapeHTML(record.date)}</td>
                <td>${escapeHTML(record.status)}</td>
                <td>${formatTime(record.check_in)}</td>
                <td>${formatTime(record.check_out)}</td>
                <td>
                    ${IS_STAFF ? `
                        <button class="btn btn-sm btn-warning"
                            onclick="editAttendance(${record.id})">
                            Edit
                        </button>
                        <button class="btn btn-sm btn-danger"
                            onclick="deleteAttendance(${record.id})">
                            Delete
                        </button>
                    ` : ""}
                </td>
            </tr>
        `;
    }).join("");

    if (!filtered.length) {
        tbody.innerHTML =
            `<tr><td colspan="6" class="text-center">No records found</td></tr>`;
    }
}

function clearAttendanceFilters() {
    const date = document.getElementById("attendanceFilterDate");
    const status = document.getElementById("attendanceFilterStatus");

    if (date) date.value = "";
    if (status) status.value = "";

    displayAttendance();
}

// ==========================================
// DASHBOARD STATISTICS
// ==========================================

function updateDashboardStats() {
    const total = allEmployees.length;

    const active = allEmployees.filter(
        employee => employee.status === "Active"
    ).length;

    const departments = new Set(
        allEmployees.map(employee => employee.department)
    );

    const currentMonth = todayString().slice(0, 7);

    const newEmployees = allEmployees.filter(
        employee =>
            employee.joining_date &&
            employee.joining_date.startsWith(currentMonth)
    ).length;

    setText("totalEmployees", total);
    setText("activeEmployees", active);
    setText("totalDepartments", departments.size);
    setText("newEmployees", newEmployees);

    try {
        updateCharts();
    } catch (error) {
        console.error("Charts failed:", error);
    }
}

// ==========================================
// RECENT EMPLOYEES
// ==========================================

function displayRecentEmployees() {
    const recent = [...allEmployees]
        .sort((a, b) =>
            new Date(b.joining_date) - new Date(a.joining_date)
        )
        .slice(0, 5);

    const rows = recent.map(employee => `
        <tr>
            <td>${escapeHTML(employee.name)}</td>
            <td>${escapeHTML(employee.department)}</td>
            <td>${escapeHTML(employee.designation)}</td>
            <td>${escapeHTML(employee.joining_date)}</td>
            <td>${escapeHTML(employee.status)}</td>
        </tr>
    `).join("");

    setHTML(
        "recentEmployeesBody",
        rows || `<tr><td colspan="5">No employees found</td></tr>`
    );
}

// ==========================================
// ATTENDANCE REPORTS
// ==========================================

function displayAttendanceReports() {
    const today = todayString();

    const todayRecords = allAttendance.filter(
        record => record.date === today
    );

    const present = todayRecords.filter(
        record => record.status === "Present"
    ).length;

    const absent = todayRecords.filter(
        record => record.status === "Absent"
    ).length;

    const leave = todayRecords.filter(
        record => record.status === "Leave"
    ).length;

    setText("reportTotal", todayRecords.length);
    setText("reportPresent", present);
    setText("reportAbsent", absent);
    setText("reportLeave", leave);

    const employeeRows = allEmployees.map(employee => {
        const record = todayRecords.find(
            item => item.employee === employee.id
        );

        return `
            <tr>
                <td>${escapeHTML(employee.name)}</td>
                <td>${escapeHTML(employee.department)}</td>
                <td>${escapeHTML(record?.status || "Not Marked")}</td>
            </tr>
        `;
    }).join("");

    setHTML("employeeReportBody", employeeRows);

    const dateRows = todayRecords.map(record => {
        const employee = allEmployees.find(
            item => item.id === record.employee
        );

        return `
            <tr>
                <td>${escapeHTML(employee?.name || record.employee)}</td>
                <td>${escapeHTML(record.date)}</td>
                <td>${escapeHTML(record.status)}</td>
                <td>${formatTime(record.check_in)}</td>
                <td>${formatTime(record.check_out)}</td>
            </tr>
        `;
    }).join("");

    setHTML("dateReportBody", dateRows);
}

// ==========================================
// CHARTS
// ==========================================

function updateCharts() {
    if (!window.Chart) return;

    const departmentCanvas =
        document.getElementById("departmentChart");

    if (departmentCanvas) {
        const departmentCounts = {};

        allEmployees.forEach(employee => {
            const department = employee.department || "Other";

            departmentCounts[department] =
                (departmentCounts[department] || 0) + 1;
        });

        if (departmentChart) departmentChart.destroy();

        departmentChart = new Chart(departmentCanvas, {
            type: "doughnut",
            data: {
                labels: Object.keys(departmentCounts),
                datasets: [{
                    data: Object.values(departmentCounts)
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false
            }
        });
    }

    const statusCanvas =
        document.getElementById("employeeStatusChart");

    if (statusCanvas) {
        const active = allEmployees.filter(
            employee => employee.status === "Active"
        ).length;

        const inactive = allEmployees.length - active;

        if (employeeStatusChart) employeeStatusChart.destroy();

        employeeStatusChart = new Chart(statusCanvas, {
            type: "pie",
            data: {
                labels: ["Active", "Inactive"],
                datasets: [{
                    data: [active, inactive]
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false
            }
        });
    }

    const attendanceCanvas =
        document.getElementById("attendanceChart");

    if (attendanceCanvas) {
        const todayRecords = allAttendance.filter(
            record => record.date === todayString()
        );

        const present = todayRecords.filter(
            record => record.status === "Present"
        ).length;

        const absent = todayRecords.filter(
            record => record.status === "Absent"
        ).length;

        const leave = todayRecords.filter(
            record => record.status === "Leave"
        ).length;

        if (attendanceChart) attendanceChart.destroy();

        attendanceChart = new Chart(attendanceCanvas, {
            type: "bar",
            data: {
                labels: ["Present", "Absent", "Leave"],
                datasets: [{
                    label: "Attendance",
                    data: [present, absent, leave],
                    backgroundColor: ["#22c55e", "#ef4444", "#f59e0b"],
                    borderColor: ["#16a34a", "#dc2626", "#d97706"],
                    borderWidth: 2,
                    borderRadius: 8,
                    maxBarThickness: 90
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { precision: 0 }
                    }
                }
            }
        });
    }
}

// ==========================================
// SEARCH AND FILTER EVENTS
// ==========================================

function initializeFilters() {
    document.getElementById("searchInput")
        ?.addEventListener("input", displayEmployees);

    document.getElementById("departmentFilter")
        ?.addEventListener("change", displayEmployees);

    document.getElementById("statusFilter")
        ?.addEventListener("change", displayEmployees);

    document.getElementById("attendanceFilterDate")
        ?.addEventListener("change", filterAttendance);

    document.getElementById("attendanceFilterStatus")
        ?.addEventListener("change", filterAttendance);
}

// ==========================================
// FORM EVENTS
// ==========================================

function initializeForms() {
    document.getElementById("employeeForm")
        ?.addEventListener("submit", saveEmployee);

    document.getElementById("attendanceForm")
        ?.addEventListener("submit", markAttendance);

    document.getElementById("attendanceEditForm")
        ?.addEventListener("submit", updateAttendance);
}

// ==========================================
// INITIALIZE DASHBOARD
// ==========================================

document.addEventListener("DOMContentLoaded", async function () {
    if (!TOKEN) {
        window.location.replace("login.html");
        return;
    }

    try {
        configureDashboard();

        initializeFilters();
        initializeForms();

        const attendanceDate =
            document.getElementById("attendanceDate");

        if (attendanceDate) {
            attendanceDate.value = todayString();
        }

        const todayDate = document.getElementById("todayDate");

        if (todayDate) {
            todayDate.textContent = todayString();
        }
    } catch (error) {
        console.error("Setup failed:", error);
        showPageNote("Page setup problem:\n" + error.message, true);
    }

    await loadData();

});
