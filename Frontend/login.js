// ========================================
// ADMIN LOGIN
// ========================================

// Live Render Backend URL
const LOGIN_URL = "https://employee-management-system-harine.onrender.com/api/login/";


// Already logged in? Go straight to the dashboard.
if (localStorage.getItem("authToken") && localStorage.getItem("role")) {
    window.location.replace("index.html");
}


const loginForm = document.getElementById("loginForm");
const messageBox = document.getElementById("message");


function showMessage(text, isError) {
    messageBox.textContent = text;
    messageBox.style.color = isError ? "#fca5a5" : "#86efac";
}


loginForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;

    const button = loginForm.querySelector("button[type='submit']");


    if (!username || !password) {
        showMessage("Please enter username and password.", true);
        return;
    }


    button.disabled = true;
    showMessage("Signing in...", false);


    try {

        const response = await fetch(LOGIN_URL, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                username: username,
                password: password
            })

        });


        const data = await response.json().catch(() => ({}));


        if (response.ok && data.token) {

            // Save authentication details
            localStorage.setItem("authToken", data.token);

            localStorage.setItem("role", data.role || "");

            localStorage.setItem("username", data.username || "");

            localStorage.setItem("employee_id", data.employee_id || "");

            localStorage.setItem("employee_name", data.employee_name || "");


            showMessage("Login successful. Redirecting...", false);


            window.location.replace("index.html");

            return;

        }


        showMessage(
            data.message || "Invalid username or password.",
            true
        );


    } catch (error) {

        showMessage(
            "Cannot reach the online server. Please try again.",
            true
        );

    } finally {

        button.disabled = false;

    }

});
