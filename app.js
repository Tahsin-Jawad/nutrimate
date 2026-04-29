const STORAGE_KEY = "healthfit_users_v1";
const SESSION_KEY = "healthfit_current_user_v1";
const THEME_KEY = "healthfit_theme_v1";

class User {
  constructor(username, password, activities = [], meals = [], goals = []) {
    this.username = username;
    this.password = password;
    this.activities = activities;
    this.meals = meals;
    this.goals = goals;
  }
}

class Activity {
  constructor(type, duration, distance) {
    this.id = createId();
    this.type = type;
    this.duration = Number(duration);
    this.distance = Number(distance);
    this.date = new Date().toISOString();
    this.caloriesBurned = Activity.calculateCalories(type, Number(duration));
  }

  static calculateCalories(type, duration) {
    const value = String(type).toLowerCase();
    if (value === "walking") return duration * 4;
    if (value === "running") return duration * 8;
    if (value === "cycling") return duration * 6;
    return duration * 5;
  }
}

class Meal {
  constructor(name, type, calories) {
    this.id = createId();
    this.name = name;
    this.type = type;
    this.calories = Number(calories);
    this.date = new Date().toISOString();
  }
}

class Goal {
  constructor(description, type, target) {
    this.id = createId();
    this.description = description;
    this.type = type;
    this.target = Number(target);
    this.current = 0;
    this.startDate = new Date().toISOString();
    const due = new Date();
    due.setDate(due.getDate() + 30);
    this.endDate = due.toISOString();
  }

  static progressPercent(goal) {
    if (!goal.target || goal.target <= 0) return 0;
    return Math.max(0, Math.min(100, Math.round((Number(goal.current) / Number(goal.target)) * 100)));
  }

  static isCompleted(goal) {
    return Number(goal.current) >= Number(goal.target);
  }
}

const state = {
  users: loadUsers(),
  currentUser: null,
  section: "dashboard",
  authMode: "login",
  sidebarOpen: false,
  theme: localStorage.getItem(THEME_KEY) || "light"
};

const app = document.querySelector("#app");
document.body.classList.toggle("dark", state.theme === "dark");

function loadUsers() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function saveUsers() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.users));
}

function saveCurrentUser() {
  if (!state.currentUser) return;
  state.users[state.currentUser.username] = state.currentUser;
  saveUsers();
}

function setMessage(text, type = "") {
  const message = document.querySelector(".message");
  if (!message) return;
  message.textContent = text;
  message.className = `message ${type}`.trim();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDate(value) {
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "2-digit"
  }).format(new Date(value));
}

function isToday(value) {
  const date = new Date(value);
  const now = new Date();
  return date.getFullYear() === now.getFullYear()
    && date.getMonth() === now.getMonth()
    && date.getDate() === now.getDate();
}

function todayLong() {
  return new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "short",
    day: "2-digit",
    year: "numeric"
  }).format(new Date());
}

function getQuote() {
  const quotes = [
    "Progress is built one honest entry at a time.",
    "Train your habits, and your habits will carry you.",
    "A strong day starts with one deliberate choice.",
    "Consistency turns effort into evidence."
  ];
  const day = Math.floor(Date.now() / 86400000);
  return quotes[day % quotes.length];
}

function getSummary() {
  const user = state.currentUser;
  const activitiesToday = user.activities.filter(activity => isToday(activity.date));
  const mealsToday = user.meals.filter(meal => isToday(meal.date));
  const calories = activitiesToday.reduce((sum, activity) => sum + Number(activity.caloriesBurned || 0), 0);
  const goalProgress = user.goals.length
    ? Math.round(user.goals.reduce((sum, goal) => sum + Goal.progressPercent(goal), 0) / user.goals.length)
    : 0;

  return {
    calories,
    activities: activitiesToday.length,
    meals: mealsToday.length,
    goalProgress
  };
}

function boot() {
  const username = sessionStorage.getItem(SESSION_KEY);
  if (username && state.users[username]) {
    state.currentUser = state.users[username];
    renderApp();
    return;
  }
  renderAuth();
}

function renderAuth() {
  app.innerHTML = `
    <main class="auth-page">
      <section class="auth-card">
        <div class="auth-hero">
          <div class="brand">
            <div class="brand-mark">HF</div>
            <span>HealthFit</span>
          </div>
          <div>
            <h1>Fitness tracking that feels focused.</h1>
            <p>Log activities, meals, and goals in a polished dashboard designed for daily momentum.</p>
          </div>
        </div>
        <div class="auth-panel">
          <p class="eyebrow">${state.authMode === "login" ? "Welcome back" : "Create account"}</p>
          <h2>${state.authMode === "login" ? "Sign in to continue" : "Start your tracker"}</h2>
          <p class="subtitle">Your data stays separated by account and is stored locally in this browser.</p>
          <div class="auth-tabs">
            <button class="${state.authMode === "login" ? "active" : ""}" data-auth-mode="login">Login</button>
            <button class="${state.authMode === "register" ? "active" : ""}" data-auth-mode="register">Register</button>
          </div>
          <form class="form-grid" id="authForm">
            <div class="field">
              <label for="username">Username</label>
              <input id="username" autocomplete="username" required>
            </div>
            <div class="field">
              <label for="password">Password</label>
              <input id="password" type="password" autocomplete="${state.authMode === "login" ? "current-password" : "new-password"}" required>
            </div>
            <button class="action-btn" type="submit">${state.authMode === "login" ? "Login" : "Register"}</button>
          </form>
          <div class="message" aria-live="polite"></div>
        </div>
      </section>
      <div class="watermark">Tahsin Jawad</div>
    </main>
  `;

  document.querySelectorAll("[data-auth-mode]").forEach(button => {
    button.addEventListener("click", () => {
      state.authMode = button.dataset.authMode;
      renderAuth();
    });
  });

  document.querySelector("#authForm").addEventListener("submit", handleAuth);
}

function handleAuth(event) {
  event.preventDefault();
  const username = document.querySelector("#username").value.trim();
  const password = document.querySelector("#password").value;

  if (!username || !password) {
    setMessage("Please enter both username and password.", "error");
    return;
  }

  if (state.authMode === "register") {
    if (state.users[username]) {
      setMessage("Username already exists.", "error");
      return;
    }

    state.users[username] = new User(username, password);
    saveUsers();
    state.authMode = "login";
    renderAuth();
    setMessage("Registration successful. You can now login.", "success");
    return;
  }

  const user = state.users[username];
  if (!user) {
    setMessage("User not found. Please register first.", "error");
    return;
  }

  if (user.password !== password) {
    setMessage("Incorrect password.", "error");
    return;
  }

  state.currentUser = user;
  sessionStorage.setItem(SESSION_KEY, username);
  renderApp();
}

function renderApp() {
  app.innerHTML = `
    <div class="app-shell">
      ${renderSidebar()}
      <main class="main">
        <div class="topbar">
          <button class="icon-btn mobile-menu" data-toggle-sidebar>☰</button>
          <div class="section-heading">
            <h1>${sectionTitle()}</h1>
            <p>${sectionSubtitle()}</p>
          </div>
          <div class="top-actions">
            <span class="date-pill">${todayLong()}</span>
            <span class="user-pill">${escapeHtml(state.currentUser.username)}</span>
            <button class="icon-btn" title="Toggle theme" data-theme-toggle>${state.theme === "dark" ? "☀" : "☾"}</button>
          </div>
        </div>
        <section class="content">
          ${renderSection()}
        </section>
      </main>
      <div class="watermark">Tahsin Jawad</div>
    </div>
  `;

  bindAppEvents();
}

function renderSidebar() {
  const items = [
    ["dashboard", "Overview", "Dashboard"],
    ["activities", "Run", "Activities"],
    ["meals", "Meal", "Meals"],
    ["goals", "Target", "Goals"]
  ];

  return `
    <aside class="sidebar ${state.sidebarOpen ? "open" : ""}">
      <div class="brand">
        <div class="brand-mark">HF</div>
        <span>HealthFit</span>
      </div>
      <nav class="nav">
        ${items.map(([id, icon, label]) => `
          <button class="nav-btn ${state.section === id ? "active" : ""}" data-section="${id}">
            <span>${icon}</span>
            <span>${label}</span>
          </button>
        `).join("")}
      </nav>
      <div class="sidebar-footer">
        <button class="action-btn secondary" data-theme-toggle>${state.theme === "dark" ? "Light Mode" : "Dark Mode"}</button>
        <button class="action-btn secondary" data-logout>Logout</button>
        <button class="action-btn danger" data-delete-account>Delete Account</button>
      </div>
    </aside>
  `;
}

function sectionTitle() {
  const titles = {
    dashboard: "Dashboard",
    activities: "Activities",
    meals: "Meals",
    goals: "Goals"
  };
  return titles[state.section];
}

function sectionSubtitle() {
  const subtitles = {
    dashboard: "A clear view of today's health and fitness progress.",
    activities: "Add workouts and keep your movement history organized.",
    meals: "Log nutrition entries and keep the day visible.",
    goals: "Create measurable targets and update progress as you go."
  };
  return subtitles[state.section];
}

function renderSection() {
  if (state.section === "activities") return renderActivities();
  if (state.section === "meals") return renderMeals();
  if (state.section === "goals") return renderGoals();
  return renderDashboard();
}

function renderDashboard() {
  const summary = getSummary();
  const goals = state.currentUser.goals.slice(0, 4);

  return `
    <div class="summary-grid">
      ${summaryCard("Calories Burned", summary.calories, "today", "blue")}
      ${summaryCard("Activities", summary.activities, "logged today", "green")}
      ${summaryCard("Meals Logged", summary.meals, "entries today", "orange")}
      ${summaryCard("Goal Progress", `${summary.goalProgress}%`, "average completion", "violet")}
    </div>
    <div class="dashboard-grid">
      <article class="card panel quote">
        <div>
          <h2>Daily Focus</h2>
          <div class="quote-text">${escapeHtml(getQuote())}</div>
        </div>
        <p class="item-meta">Small consistent actions compound into visible results.</p>
      </article>
      <article class="card panel">
        <h2>Goal Progress</h2>
        <div class="list">
          ${goals.length ? goals.map(goalProgressRow).join("") : emptyState("No goals yet. Add one to see progress here.")}
        </div>
      </article>
    </div>
  `;
}

function summaryCard(label, value, caption, color) {
  return `
    <article class="summary-card card ${color}">
      <div class="label">${label}</div>
      <div class="value">${value}</div>
      <div class="caption">${caption}</div>
    </article>
  `;
}

function renderActivities() {
  return `
    <section class="card panel">
      ${moduleHeader("Activity Log", "Track workouts, walks, rides, and movement.", "Add Activity", "activity")}
      <div class="list">
        ${state.currentUser.activities.length
          ? state.currentUser.activities.map(activityItem).join("")
          : emptyState("No activities yet. Add your first workout.")}
      </div>
    </section>
  `;
}

function activityItem(activity) {
  return `
    <article class="item">
      <div>
        <p class="item-title">${escapeHtml(activity.type)} - ${activity.duration} min</p>
        <div class="item-meta">${activity.distance} km | ${activity.caloriesBurned} cal | ${formatDate(activity.date)}</div>
      </div>
      <button class="action-btn secondary" data-delete-activity="${activity.id}">Delete</button>
    </article>
  `;
}

function renderMeals() {
  return `
    <section class="card panel">
      ${moduleHeader("Meal Log", "Log nutrition entries and daily calories.", "Add Meal", "meal")}
      <div class="list">
        ${state.currentUser.meals.length
          ? state.currentUser.meals.map(mealItem).join("")
          : emptyState("No meals yet. Add breakfast, lunch, dinner, or a snack.")}
      </div>
    </section>
  `;
}

function mealItem(meal) {
  return `
    <article class="item">
      <div>
        <p class="item-title">${escapeHtml(meal.name)} - ${escapeHtml(meal.type)}</p>
        <div class="item-meta">${meal.calories} cal | ${formatDate(meal.date)}</div>
      </div>
      <button class="action-btn secondary" data-delete-meal="${meal.id}">Delete</button>
    </article>
  `;
}

function renderGoals() {
  return `
    <section class="card panel">
      ${moduleHeader("Goal Board", "Set targets, update progress, and finish strong.", "Add Goal", "goal")}
      <div class="list">
        ${state.currentUser.goals.length
          ? state.currentUser.goals.map(goalItem).join("")
          : emptyState("No goals yet. Create a 30-day goal to begin.")}
      </div>
    </section>
  `;
}

function goalItem(goal) {
  return `
    <article class="item">
      <div>
        <p class="item-title">${escapeHtml(goal.type)}: ${escapeHtml(goal.description)}</p>
        <div class="item-meta">${goal.current}/${goal.target} | Due ${formatDate(goal.endDate)}</div>
      </div>
      <div class="progress-wrap">
        ${goalProgressBar(goal)}
        <div class="module-actions" style="margin-top: 12px;">
          <button class="action-btn secondary" data-update-goal="${goal.id}">Update</button>
          <button class="action-btn secondary" data-delete-goal="${goal.id}">Delete</button>
        </div>
      </div>
    </article>
  `;
}

function goalProgressRow(goal) {
  return `
    <div>
      <div class="item-title">${escapeHtml(goal.description)}</div>
      ${goalProgressBar(goal)}
    </div>
  `;
}

function goalProgressBar(goal) {
  const percent = Goal.progressPercent(goal);
  return `
    <div class="progress-label">
      <span>${escapeHtml(goal.type)}</span>
      <span>${percent}%</span>
    </div>
    <div class="progress-track">
      <div class="progress-fill" style="width: ${percent}%"></div>
    </div>
  `;
}

function moduleHeader(title, description, buttonText, modalType) {
  return `
    <div class="module-header">
      <div>
        <h2>${title}</h2>
        <p class="item-meta">${description}</p>
      </div>
      <div class="module-actions">
        <button class="action-btn" data-open-modal="${modalType}">${buttonText}</button>
      </div>
    </div>
  `;
}

function emptyState(text) {
  return `<div class="empty">${text}</div>`;
}

function bindAppEvents() {
  document.querySelectorAll("[data-section]").forEach(button => {
    button.addEventListener("click", () => {
      state.section = button.dataset.section;
      state.sidebarOpen = false;
      renderApp();
    });
  });

  document.querySelectorAll("[data-theme-toggle]").forEach(button => {
    button.addEventListener("click", toggleTheme);
  });

  document.querySelector("[data-toggle-sidebar]")?.addEventListener("click", () => {
    state.sidebarOpen = !state.sidebarOpen;
    renderApp();
  });

  document.querySelector("[data-logout]")?.addEventListener("click", logout);
  document.querySelector("[data-delete-account]")?.addEventListener("click", deleteAccount);

  document.querySelectorAll("[data-open-modal]").forEach(button => {
    button.addEventListener("click", () => openModal(button.dataset.openModal));
  });

  document.querySelectorAll("[data-delete-activity]").forEach(button => {
    button.addEventListener("click", () => deleteRecord("activities", button.dataset.deleteActivity));
  });

  document.querySelectorAll("[data-delete-meal]").forEach(button => {
    button.addEventListener("click", () => deleteRecord("meals", button.dataset.deleteMeal));
  });

  document.querySelectorAll("[data-delete-goal]").forEach(button => {
    button.addEventListener("click", () => deleteRecord("goals", button.dataset.deleteGoal));
  });

  document.querySelectorAll("[data-update-goal]").forEach(button => {
    button.addEventListener("click", () => openUpdateGoalModal(button.dataset.updateGoal));
  });
}

function toggleTheme() {
  state.theme = state.theme === "dark" ? "light" : "dark";
  localStorage.setItem(THEME_KEY, state.theme);
  document.body.classList.toggle("dark", state.theme === "dark");
  renderApp();
}

function logout() {
  saveCurrentUser();
  sessionStorage.removeItem(SESSION_KEY);
  state.currentUser = null;
  state.section = "dashboard";
  renderAuth();
}

function deleteAccount() {
  if (!confirm("This will permanently delete your account and saved data. Continue?")) return;
  const password = prompt("Enter your password to confirm:");
  if (password === null) return;
  if (password !== state.currentUser.password) {
    alert("Incorrect password. Account was not deleted.");
    return;
  }

  delete state.users[state.currentUser.username];
  saveUsers();
  sessionStorage.removeItem(SESSION_KEY);
  state.currentUser = null;
  renderAuth();
  setMessage("Account deleted successfully.", "success");
}

function deleteRecord(collection, id) {
  if (!confirm("Delete the selected item?")) return;
  state.currentUser[collection] = state.currentUser[collection].filter(item => item.id !== id);
  saveCurrentUser();
  renderApp();
}

function openModal(type) {
  const modal = document.createElement("div");
  modal.className = "modal-backdrop";
  modal.innerHTML = modalTemplate(type);
  document.body.appendChild(modal);
  modal.querySelector("[data-close-modal]").addEventListener("click", closeModal);
  modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
  });
  modal.querySelector("form").addEventListener("submit", event => handleModalSubmit(event, type));
  modal.querySelector("input, select")?.focus();
}

function openUpdateGoalModal(id) {
  const goal = state.currentUser.goals.find(item => item.id === id);
  if (!goal) return;

  const modal = document.createElement("div");
  modal.className = "modal-backdrop";
  modal.innerHTML = `
    <div class="modal">
      <h2>Update Progress</h2>
      <form class="form-grid" data-goal-id="${id}">
        <div class="field">
          <label for="goalProgress">Current progress for ${escapeHtml(goal.description)}</label>
          <input id="goalProgress" name="current" type="number" step="0.01" min="0" value="${goal.current}" required>
        </div>
        <div class="modal-actions">
          <button class="action-btn secondary" type="button" data-close-modal>Cancel</button>
          <button class="action-btn" type="submit">Update</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(modal);
  modal.querySelector("[data-close-modal]").addEventListener("click", closeModal);
  modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
  });
  modal.querySelector("form").addEventListener("submit", event => {
    event.preventDefault();
    goal.current = Number(new FormData(event.currentTarget).get("current"));
    saveCurrentUser();
    closeModal();
    renderApp();
    if (Goal.isCompleted(goal)) {
      alert("Congratulations! Goal completed!");
    }
  });
  modal.querySelector("input").focus();
}

function closeModal() {
  document.querySelector(".modal-backdrop")?.remove();
}

function modalTemplate(type) {
  const templates = {
    activity: `
      <div class="modal">
        <h2>Add Activity</h2>
        <form class="form-grid">
          ${selectField("type", "Activity type", ["Walking", "Running", "Cycling", "Other"])}
          ${inputField("duration", "Duration (minutes)", "number", "1")}
          ${inputField("distance", "Distance (km)", "number", "0.01")}
          ${modalActions("Add Activity")}
        </form>
      </div>
    `,
    meal: `
      <div class="modal">
        <h2>Add Meal</h2>
        <form class="form-grid">
          ${inputField("name", "Meal name")}
          ${selectField("type", "Meal type", ["Breakfast", "Lunch", "Dinner", "Snack"])}
          ${inputField("calories", "Calories", "number", "1")}
          ${modalActions("Add Meal")}
        </form>
      </div>
    `,
    goal: `
      <div class="modal">
        <h2>Add Goal</h2>
        <form class="form-grid">
          ${inputField("description", "Goal description")}
          ${selectField("type", "Goal type", ["Steps", "Weight", "Distance", "Workouts"])}
          ${inputField("target", "Target value", "number", "0.01")}
          ${modalActions("Add Goal")}
        </form>
      </div>
    `
  };
  return templates[type];
}

function inputField(name, label, type = "text", step = "") {
  return `
    <div class="field">
      <label for="${name}">${label}</label>
      <input id="${name}" name="${name}" type="${type}" ${step ? `step="${step}" min="0"` : ""} required>
    </div>
  `;
}

function selectField(name, label, options) {
  return `
    <div class="field">
      <label for="${name}">${label}</label>
      <select id="${name}" name="${name}" required>
        ${options.map(option => `<option value="${option}">${option}</option>`).join("")}
      </select>
    </div>
  `;
}

function modalActions(text) {
  return `
    <div class="modal-actions">
      <button class="action-btn secondary" type="button" data-close-modal>Cancel</button>
      <button class="action-btn" type="submit">${text}</button>
    </div>
  `;
}

function handleModalSubmit(event, type) {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.currentTarget));

  if (type === "activity") {
    state.currentUser.activities.unshift(new Activity(data.type, data.duration, data.distance));
    state.section = "activities";
  }

  if (type === "meal") {
    state.currentUser.meals.unshift(new Meal(data.name.trim(), data.type, data.calories));
    state.section = "meals";
  }

  if (type === "goal") {
    state.currentUser.goals.unshift(new Goal(data.description.trim(), data.type, data.target));
    state.section = "goals";
  }

  saveCurrentUser();
  closeModal();
  renderApp();
}

boot();