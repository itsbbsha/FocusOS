
"use strict";

/* ========================================
   1. APPLICATION CONFIGURATION
======================================== */

const STORAGE_KEY = "focusos-v1";

const DURATIONS = {
    focus: 25 * 60,
    short: 5 * 60,
    long: 15 * 60
};

const REWARDS = {
    mission: 10,
    focus: 25,
    level: 100
};

// Helper function for selecting HTML elements.

const $ = (id) => document.getElementById(id);

/* ========================================
   2. APPLICATION STATE
======================================== */

function createDefaultState() {
    return {
        name: "Developer",
        missions: [],
        xp: 0,
        sessions: 0,
        activity: {},
        theme: "dark",
        githubUsername: ""
    };
}

let state = createDefaultState();

let currentFilter = "all";
let editingMissionId = null;

let currentMode = "focus";
let remainingMs = DURATIONS.focus * 1000;
let timerInterval = null;
let endTime = null;
let timerCompleted = false;

let toastTimeout = null;
let savedSnapshot = null;
let storageBlocked = false;

/* ========================================
   3. LOCAL STORAGE
======================================== */

function showStorageStatus(message) {
    const status = $("storage-status");
    status.hidden = !message;
    status.textContent = message;
}

function withStorageLock(action) {
    return navigator.locks
        ? navigator.locks.request(STORAGE_KEY, action)
        : action();
}

function checkStorageSnapshot() {
    if (localStorage.getItem(STORAGE_KEY) === savedSnapshot) {
        return true;
    }

    storageBlocked = true;
    showStorageStatus("Saved progress changed in another tab. Changes here are unsaved. Reload before editing again.");
    return false;
}

async function saveData() {
    if (storageBlocked) {
        return;
    }

    const snapshot = JSON.stringify(state);

    try {
        await withStorageLock(() => {
            if (!storageBlocked && checkStorageSnapshot()) {
                localStorage.setItem(STORAGE_KEY, snapshot);
                savedSnapshot = snapshot;
                showStorageStatus("");
            }
        });
    } catch (error) {
        console.error("Unable to save data:", error);
        showStorageStatus("Progress could not be saved. Changes here may be lost on reload.");
    }
}

function loadData() {
    try {
        savedSnapshot = localStorage.getItem(STORAGE_KEY);
        if (savedSnapshot === null) {
            return;
        }

        const parsed = JSON.parse(savedSnapshot);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            throw new Error("Invalid saved data");
        }

        const defaults = createDefaultState();
        const saved = { ...defaults, ...parsed };
        if (!Array.isArray(saved.missions) ||
            !Number.isSafeInteger(saved.xp) || saved.xp < 0 ||
            !Number.isSafeInteger(saved.sessions) || saved.sessions < 0 ||
            !saved.activity || typeof saved.activity !== "object" ||
            Array.isArray(saved.activity)) {
            throw new Error("Invalid saved progress");
        }

        const ids = new Set();
        for (const mission of saved.missions) {
            if (!mission || typeof mission.id !== "string" || !mission.id ||
                ids.has(mission.id) || typeof mission.title !== "string" ||
                !mission.title.trim() || mission.title.length > 100 ||
                typeof mission.completed !== "boolean" ||
                (mission.rewarded !== undefined && typeof mission.rewarded !== "boolean")) {
                throw new Error("Invalid saved mission");
            }
            ids.add(mission.id);
        }

        for (const [day, count] of Object.entries(saved.activity)) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(day) ||
                !Number.isSafeInteger(count) || count < 0) {
                throw new Error("Invalid saved activity");
            }
        }

        state = {
            name: typeof saved.name === "string" && saved.name.trim() && saved.name.length <= 30
                ? saved.name : defaults.name,
            missions: saved.missions.map(mission => ({
                ...mission,
                rewarded: mission.rewarded ?? mission.completed
            })),
            xp: saved.xp,
            sessions: saved.sessions,
            activity: saved.activity,
            theme: saved.theme === "light" ? "light" : "dark",
            githubUsername: typeof saved.githubUsername === "string" ? saved.githubUsername : ""
        };
    } catch (error) {
        console.error("Unable to load saved data:", error);
        storageBlocked = true;
        showStorageStatus("Saved progress could not be read. The original data is protected. Check browser storage and reload, or use Reset application data to start over.");
    }
}

/* ========================================
   4. DATE AND TIME
======================================== */

function getDateKey(date = new Date()) {
    const year = date.getFullYear();

    const month = String(
        date.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        date.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function updateClock() {
    const now = new Date();
    const hours = now.getHours();

    let greeting;

    if (hours < 12) {
        greeting = "Good morning";
    } else if (hours < 17) {
        greeting = "Good afternoon";
    } else {
        greeting = "Good evening";
    }

    $("greeting").textContent =
        `${greeting}, ${state.name}!`;

    $("current-date").textContent =
        now.toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric"
        });

    $("current-time").textContent =
        now.toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: true
        });
}

/* ========================================
   5. NOTIFICATIONS
======================================== */

function showToast(message) {
    const toast = $("toast");

    clearTimeout(toastTimeout);

    toast.textContent = message;
    toast.classList.add("visible");

    toastTimeout = setTimeout(() => {
        toast.classList.remove("visible");
    }, 3000);
}

/* ========================================
   6. VIRTUAL DESK COMPANION
======================================== */

function setRobotMood(mood, message) {
    const robot = $("robot");

    robot.classList.remove(
        "focusing",
        "happy",
        "resting"
    );

    if (mood !== "idle") {
        robot.classList.add(mood);
    }

    $("robot-message").textContent = message;
}

const robotMessages = [
    "Every expert was once a beginner.",
    "Small progress is still progress.",
    "Keep building. You are getting better!",
    "One mission at a time!",
    "Your future self will thank you.",
    "Remember to drink some water.",
    "Let's make something amazing today!",
    "Consistency beats perfection."
];

function interactWithRobot() {
    const randomIndex = Math.floor(
        Math.random() * robotMessages.length
    );

    const mood = timerInterval !== null
        ? currentMode === "focus"
            ? "focusing"
            : "resting"
        : "happy";

    setRobotMood(
        mood,
        robotMessages[randomIndex]
    );
}

/* ========================================
   7. POMODORO TIMER
======================================== */

function renderTimer() {
    const remainingSeconds = Math.ceil(remainingMs / 1000);
    const minutes = Math.floor(
        remainingSeconds / 60
    );

    const seconds = remainingSeconds % 60;

    $("timer").textContent =
        String(minutes).padStart(2, "0") +
        ":" +
        String(seconds).padStart(2, "0");

    const progress =
        (remainingMs / (DURATIONS[currentMode] * 1000)) * 100;

    $("timer-ring").style.strokeDasharray =
        `${progress} 100`;

    $("start-btn").disabled =
        timerInterval !== null || timerCompleted;

    $("pause-btn").disabled =
        timerInterval === null;

    $("start-btn").textContent =
        remainingMs < DURATIONS[currentMode] * 1000 &&
        !timerCompleted
            ? "Resume"
            : "Start";
}

function stopTimerInterval() {
    if (timerInterval !== null) {
        clearInterval(timerInterval);
    }

    timerInterval = null;
    endTime = null;
}

function updateTimer() {
    if (endTime === null) {
        return;
    }

    remainingMs = Math.max(0, endTime - Date.now());

    if (remainingMs === 0) {
        completeTimer();
        return;
    }

    renderTimer();
}

function startTimer() {
    if (timerInterval !== null ||
        remainingMs === 0 ||
        timerCompleted) {
        return;
    }

    endTime = Date.now() + remainingMs;

    timerInterval = setInterval(
        updateTimer,
        200
    );

    $("timer-status").textContent =
        currentMode === "focus"
            ? "Focus session running"
            : "Enjoy your break";

    if (currentMode === "focus") {
        setRobotMood(
            "focusing",
            "Stay focused! You've got this."
        );
    } else {
        setRobotMood(
            "resting",
            "Relax. You deserve a break."
        );
    }

    renderTimer();
}

function pauseTimer() {
    if (timerInterval === null) {
        return;
    }

    remainingMs = Math.max(0, endTime - Date.now());
    if (remainingMs === 0) {
        completeTimer();
        return;
    }

    stopTimerInterval();

    $("timer-status").textContent = "Paused";

    setRobotMood(
        "resting",
        "Take your time. I'll be here."
    );

    renderTimer();
}

function resetTimer() {
    finishExpiredTimer();
    stopTimerInterval();

    remainingMs = DURATIONS[currentMode] * 1000;
    timerCompleted = false;

    $("timer-status").textContent =
        currentMode === "focus"
            ? "Ready to focus"
            : "Ready for a break";

    setRobotMood(
        "idle",
        "Ready when you are!"
    );

    renderTimer();
}

function finishExpiredTimer() {
    if (endTime !== null && Date.now() >= endTime) {
        completeTimer();
    }
}

function completeTimer() {
    if (timerCompleted || endTime === null) {
        return;
    }

    const completedAt = new Date(endTime);
    stopTimerInterval();

    remainingMs = 0;
    timerCompleted = true;

    if (currentMode === "focus") {
        state.sessions += 1;

        recordActivity(completedAt);
        const rewardMessage = awardXP(REWARDS.focus);
        saveData();
        renderStats();
        renderActivity();

        $("timer-status").textContent =
            "Focus session completed!";

        setRobotMood(
            "happy",
            "Amazing work! " + rewardMessage
        );

        showToast("Focus session completed! " + rewardMessage);

    } else {
        $("timer-status").textContent =
            "Break completed!";

        setRobotMood(
            "happy",
            "Feeling refreshed? Let's get back to work!"
        );

        showToast("Break completed!");
    }

    renderTimer();
}

function changeTimerMode(mode) {
    if (!Object.hasOwn(DURATIONS, mode)) {
        return;
    }

    if (mode === currentMode) {
        return;
    }

    finishExpiredTimer();

    if (timerInterval !== null ||
        (!timerCompleted && remainingMs < DURATIONS[currentMode] * 1000)) {
        const confirmed = confirm(
            "Changing mode will reset your current timer. Continue?"
        );

        finishExpiredTimer();
        if (!confirmed) {
            return;
        }
    }

    currentMode = mode;

    document.querySelectorAll(".mode-btn")
        .forEach(button => {
            const active = button.dataset.mode === mode;

            button.classList.toggle("active", active);

            button.setAttribute(
                "aria-pressed",
                String(active)
            );
        });

    resetTimer();
}

/* ========================================
   8. DAILY MISSIONS
======================================== */

function createMissionId() {
    if (typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }

    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

function addMission(title) {
    const cleanTitle = title.trim();

    if (!cleanTitle || cleanTitle.length > 100) {
        return;
    }

    const mission = {
        id: createMissionId(),
        title: cleanTitle,
        completed: false,
        rewarded: false,
        createdAt: getDateKey()
    };

    state.missions.push(mission);

    currentFilter = "all";

    saveData();
    renderMissions();

    showToast("New mission added!");
}

function toggleMission(id) {
    const mission = state.missions.find(
        item => item.id === id
    );

    if (!mission) {
        return;
    }

    mission.completed = !mission.completed;

    if (mission.completed && !mission.rewarded) {
        mission.rewarded = true;

        recordActivity();
        const rewardMessage = awardXP(REWARDS.mission);
        showToast("Mission completed! " + rewardMessage);
    }

    if (mission.completed &&
        timerInterval === null) {

        const allCompleted = state.missions.every(
            item => item.completed
        );

        setRobotMood(
            "happy",
            allCompleted
                ? "All missions completed! Incredible work!"
                : "Great job! Keep moving forward."
        );
    }

    saveData();
    renderMissions();
    renderStats();
    renderActivity();

    focusMissionControl(id, "checkbox");
}

function findMissionRow(id) {
    return Array.from($("mission-list").children)
        .find(row => row.dataset.missionId === id);
}

function focusMissionControl(id, control) {
    const selector = '[data-mission-control="' + control + '"]';
    const target = findMissionRow(id)?.querySelector(selector) ||
        $("mission-list").querySelector('[data-mission-control="checkbox"]') ||
        $("mission-input");
    target.focus();
}

function cancelMissionEdit(id) {
    editingMissionId = null;
    renderMissions();
    focusMissionControl(id, "edit");
}

function deleteMission(id) {
    const row = findMissionRow(id);
    const neighbor = row?.nextElementSibling || row?.previousElementSibling;
    state.missions = state.missions.filter(
        mission => mission.id !== id
    );

    if (editingMissionId === id) {
        editingMissionId = null;
    }

    saveData();
    renderMissions();

    focusMissionControl(neighbor?.dataset.missionId || id, "delete");
    showToast("Mission deleted.");
}

function editMission(id, title) {
    const mission = state.missions.find(
        item => item.id === id
    );

    const cleanTitle = title.trim();

    if (!mission ||
        !cleanTitle ||
        cleanTitle.length > 100) {
        showToast("Enter a valid mission title.");
        return;
    }

    mission.title = cleanTitle;

    editingMissionId = null;

    saveData();
    renderMissions();

    focusMissionControl(id, "edit");
    showToast("Mission updated.");
}

function createButton(text, className, handler) {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = text;
    button.className = className;

    button.addEventListener("click", handler);

    return button;
}

function renderMissions() {
    const missionList = $("mission-list");

    missionList.replaceChildren();

    let visibleMissions = state.missions;

    if (currentFilter === "pending") {
        visibleMissions = state.missions.filter(
            mission => !mission.completed
        );
    }

    if (currentFilter === "completed") {
        visibleMissions = state.missions.filter(
            mission => mission.completed
        );
    }

    visibleMissions.forEach(mission => {
        const listItem = document.createElement("li");

        listItem.className = "mission-item";
        listItem.dataset.missionId = mission.id;

        if (mission.completed) {
            listItem.classList.add("completed");
        }

        // INLINE EDITING MODE

        if (editingMissionId === mission.id) {
            const input = document.createElement("input");

            input.type = "text";
            input.value = mission.title;
            input.maxLength = 100;
            input.className = "edit-input";

            input.setAttribute(
                "aria-label",
                "Edit mission title"
            );

            const saveButton = createButton(
                "Save",
                "",
                () => editMission(mission.id, input.value)
            );

            const cancelButton = createButton(
                "Cancel",
                "secondary-btn",
                () => cancelMissionEdit(mission.id)
            );

            input.addEventListener("keydown", event => {
                if (event.key === "Enter") {
                    editMission(mission.id, input.value);
                }

                if (event.key === "Escape") {
                    cancelMissionEdit(mission.id);
                }
            });

            listItem.append(
                input,
                saveButton,
                cancelButton
            );

            missionList.appendChild(listItem);

            input.focus();

            return;
        }

        // NORMAL DISPLAY MODE

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.id = `mission-${mission.id}`;
        checkbox.className = "mission-checkbox";
        checkbox.checked = mission.completed;
        checkbox.dataset.missionControl = "checkbox";

        checkbox.addEventListener("change", () => {
            toggleMission(mission.id);
        });

        const title = document.createElement("label");

        title.className = "mission-title";
        title.htmlFor = checkbox.id;
        title.textContent = mission.title;

        const actions = document.createElement("div");

        actions.className = "mission-actions";

        const editButton = createButton(
            "Edit",
            "secondary-btn",
            () => {
                editingMissionId = mission.id;
                renderMissions();
            }
        );

        const deleteButton = createButton(
            "Delete",
            "delete-btn",
            () => deleteMission(mission.id)
        );

        editButton.dataset.missionControl = "edit";
        deleteButton.dataset.missionControl = "delete";

        editButton.setAttribute(
            "aria-label",
            `Edit ${mission.title}`
        );

        deleteButton.setAttribute(
            "aria-label",
            `Delete ${mission.title}`
        );

        actions.append(
            editButton,
            deleteButton
        );

        listItem.append(
            checkbox,
            title,
            actions
        );

        missionList.appendChild(listItem);
    });

    $("empty-state").hidden =
        visibleMissions.length > 0;

    document.querySelectorAll(".filter-btn")
        .forEach(button => {
            const active =
                button.dataset.filter === currentFilter;

            button.classList.toggle("active", active);

            button.setAttribute(
                "aria-pressed",
                String(active)
            );
        });

    updateMissionProgress();
}

function updateMissionProgress() {
    const total = state.missions.length;

    const completed = state.missions.filter(
        mission => mission.completed
    ).length;

    const percentage = total === 0
        ? 0
        : Math.round(completed / total * 100);

    $("mission-percentage").textContent =
        `${percentage}%`;

    $("mission-progress").textContent =
        `${completed} of ${total} missions completed`;

    $("mission-progress-bar").style.width =
        `${percentage}%`;
}

/* ========================================
   9. XP AND LEVEL SYSTEM
======================================== */

function getLevel() {
    return Math.floor(
        state.xp / REWARDS.level
    ) + 1;
}

function awardXP(amount) {
    const previousLevel = getLevel();
    state.xp += amount;
    const newLevel = getLevel();

    return newLevel > previousLevel
        ? `+${amount} XP. Level ${newLevel} unlocked!`
        : `+${amount} XP`;
}

function getLevelRank(level) {
    if (level >= 20) {
        return "MASTER";
    }

    if (level >= 10) {
        return "EXPERT";
    }

    if (level >= 5) {
        return "BUILDER";
    }

    if (level >= 3) {
        return "EXPLORER";
    }

    return "BEGINNER";
}

function renderStats() {
    const level = getLevel();

    const levelXP = state.xp % REWARDS.level;

    const percentage =
        levelXP / REWARDS.level * 100;

    $("xp").textContent = state.xp;
    $("level").textContent = level;
    $("sessions").textContent = state.sessions;
    $("streak").textContent = calculateStreak();

    $("level-title").textContent =
        `Level ${level}`;

    $("level-badge").textContent =
        getLevelRank(level);

    $("level-progress-bar").style.width =
        `${percentage}%`;

    $("level-progress-text").textContent =
        `${levelXP} / ${REWARDS.level} XP`;

    $("level-description").textContent =
        `${REWARDS.level - levelXP} XP until your next level.`;
}

/* ========================================
   10. ACTIVITY TRACKING
======================================== */

function recordActivity(date = new Date()) {
    const day = getDateKey(date);
    state.activity[day] = (state.activity[day] || 0) + 1;
}

function calculateStreak() {
    let streak = 0;

    const date = new Date();

    date.setHours(12, 0, 0, 0);

    // Preserve yesterday's streak until today ends.

    if (!(state.activity[getDateKey(date)] > 0)) {
        date.setDate(date.getDate() - 1);
    }

    while (state.activity[getDateKey(date)] > 0) {
        streak += 1;

        date.setDate(date.getDate() - 1);
    }

    return streak;
}

function getActivityIntensity(count) {
    if (count === 0) {
        return 0;
    }

    if (count <= 2) {
        return 1;
    }

    if (count <= 4) {
        return 2;
    }

    if (count <= 6) {
        return 3;
    }

    return 4;
}

function renderActivity() {
    const grid = $("activity-grid");

    grid.replaceChildren();
    const activityDates = $("activity-dates");
    activityDates.replaceChildren();

    const today = new Date();

    today.setHours(12, 0, 0, 0);

    const startDate = new Date(today);

    startDate.setDate(
        startDate.getDate() - 83
    );

    // Align the first column with Monday.

    const firstWeekday =
        (startDate.getDay() + 6) % 7;

    for (let i = 0; i < firstWeekday; i++) {
        const spacer = document.createElement("div");

        spacer.setAttribute("aria-hidden", "true");

        grid.appendChild(spacer);
    }

    let totalActivities = 0;

    for (let i = 0; i < 84; i++) {
        const date = new Date(startDate);

        date.setDate(
            startDate.getDate() + i
        );

        const dateKey = getDateKey(date);

        const count = Math.max(
            0,
            Number(state.activity[dateKey]) || 0
        );

        totalActivities += count;

        const cell = document.createElement("div");

        cell.className =
            `heat-cell intensity-${getActivityIntensity(count)}`;

        const description =
            `${dateKey}: ${count} completed activities`;

        cell.title = description;

        grid.appendChild(cell);

        const entry = document.createElement("li");
        entry.textContent = description;
        activityDates.prepend(entry);
    }

    $("activity-summary").textContent =
        `${totalActivities} completed activities in the last 84 days.`;
}

/* ========================================
   11. GITHUB API INTEGRATION
======================================== */

async function fetchGitHubProfile(username) {
    if ($("github-submit").disabled) {
        return;
    }

    const cleanUsername = username.trim();

    const validUsername =
        /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/
            .test(cleanUsername);

    if (!validUsername) {
        $("github-status").textContent =
            "Please enter a valid GitHub username.";

        return;
    }

    $("github-submit").disabled = true;

    $("github-status").textContent =
        "Loading GitHub profile...";

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
        const response = await fetch(
            `https://api.github.com/users/${encodeURIComponent(cleanUsername)}`,
            { signal: controller.signal }
        );

        if (response.status === 404) {
            throw new Error("GitHub user not found.");
        }

        if (response.status === 403 || response.status === 429) {
            const retryAfter = response.headers.get("retry-after");
            const remaining = response.headers.get("x-ratelimit-remaining");
            const reset = response.headers.get("x-ratelimit-reset");
            const details = await response.json().catch(() => null);
            const isRateLimit = response.status === 429 || retryAfter !== null ||
                remaining === "0" || /rate limit/i.test(details?.message || "");

            if (isRateLimit) {
                let seconds = 60;
                if (retryAfter !== null) {
                    seconds = Number(retryAfter);
                } else if (remaining === "0" && reset !== null) {
                    seconds = Number(reset) - Date.now() / 1000;
                }

                const delay = Number.isFinite(seconds) && seconds > 0
                    ? " Try again in about " + Math.ceil(seconds / 60) + " minute(s)."
                    : " Try again later.";
                throw new Error("GitHub API limit reached." + delay);
            }

            throw new Error("GitHub refused this request. Try again later.");
        }

        if (!response.ok) {
            throw new Error(
                "Unable to retrieve GitHub profile."
            );
        }

        const data = await response.json();

        if (data.type !== "User") {
            throw new Error(
                "Please enter a personal GitHub username."
            );
        }

        if (typeof data.login !== "string" ||
            !/^[a-zA-Z0-9][a-zA-Z0-9-]{0,38}$/.test(data.login)) {
            throw new Error("GitHub returned an incomplete profile. Try again later.");
        }

        const avatar = $("github-avatar");
        avatar.hidden = true;
        avatar.removeAttribute("src");

        if (typeof data.avatar_url === "string" &&
            /^https:\/\/avatars\.githubusercontent\.com\//i.test(data.avatar_url)) {
            avatar.src = data.avatar_url;
            avatar.hidden = false;
        }

        $("github-name").textContent =
            data.name || data.login;

        $("github-login").textContent =
            `@${data.login}`;

        $("github-bio").textContent =
            data.bio || "No bio available.";

        $("github-repos").textContent =
            data.public_repos;

        $("github-followers").textContent =
            data.followers;

        $("github-following").textContent =
            data.following;

        $("github-link").href =
            `https://github.com/${encodeURIComponent(data.login)}`;

        $("github-profile").hidden = false;

        $("github-status").textContent =
            "GitHub profile connected.";

        if (state.githubUsername !== data.login) {
            state.githubUsername = data.login;
            saveData();
        }

    } catch (error) {
        let message = error.message || "Unable to retrieve GitHub profile.";
        if (controller.signal.aborted) {
            message = "GitHub took too long to respond. Please try again.";
        } else if (error instanceof TypeError) {
            message = "Could not reach GitHub. Check your connection and try again.";
        } else if (error instanceof SyntaxError) {
            message = "GitHub returned an unreadable response. Please try again.";
        }

        $("github-status").textContent = message;

        console.error(error);

    } finally {
        clearTimeout(timeout);
        $("github-submit").disabled = false;
    }
}

/* ========================================
   12. THEME MANAGEMENT
======================================== */

function applyTheme() {
    const isLight = state.theme === "light";

    document.body.classList.toggle(
        "light-theme",
        isLight
    );

    $("theme-toggle").textContent =
        isLight ? "☾ Dark" : "☀ Light";
}

function toggleTheme() {
    state.theme = state.theme === "dark"
        ? "light"
        : "dark";

    applyTheme();
    saveData();
}

/* ========================================
   13. USER PROFILE
======================================== */

function changeName() {
    const name = prompt(
        "What should Pixel call you?",
        state.name
    );

    if (name === null) {
        return;
    }

    const cleanName = name.trim();

    if (!cleanName || cleanName.length > 30) {
        showToast(
            "Enter a name between 1 and 30 characters."
        );

        return;
    }

    state.name = cleanName;

    saveData();
    updateClock();

    if (timerInterval === null) {
        setRobotMood(
            "happy",
            `Nice to meet you, ${state.name}!`
        );
    }

    showToast("Profile updated.");
}

/* ========================================
   14. RESET APPLICATION
======================================== */

async function resetApplication() {
    const confirmed = confirm(
        "This will permanently remove your missions, XP, activity history and settings from this browser. Continue?"
    );

    if (!confirmed) {
        return;
    }

    try {
        await withStorageLock(() => {
            localStorage.removeItem(STORAGE_KEY);
            storageBlocked = true;
        });

        window.location.reload();

    } catch (error) {
        console.error(error);

        showToast("Unable to reset application data.");
    }
}

/* ========================================
   15. EVENT LISTENERS
======================================== */

function registerEvents() {
    $("start-btn").addEventListener(
        "click",
        startTimer
    );

    $("pause-btn").addEventListener(
        "click",
        pauseTimer
    );

    $("reset-btn").addEventListener(
        "click",
        resetTimer
    );

    document.querySelectorAll(".mode-btn")
        .forEach(button => {
            button.addEventListener("click", () => {
                changeTimerMode(button.dataset.mode);
            });

            button.setAttribute(
                "aria-pressed",
                String(button.dataset.mode === currentMode)
            );
        });

    $("mission-form").addEventListener(
        "submit",
        event => {
            event.preventDefault();

            const input = $("mission-input");

            const title = input.value.trim();

            if (!title) {
                return;
            }

            addMission(title);

            input.value = "";
            input.focus();
        }
    );

    document.querySelectorAll(".filter-btn")
        .forEach(button => {
            button.addEventListener("click", () => {
                currentFilter = button.dataset.filter;

                editingMissionId = null;

                renderMissions();
            });
        });

    $("github-form").addEventListener(
        "submit",
        event => {
            event.preventDefault();

            fetchGitHubProfile(
                $("github-username").value
            );
        }
    );

    $("theme-toggle").addEventListener(
        "click",
        toggleTheme
    );

    $("robot-interact").addEventListener(
        "click",
        interactWithRobot
    );

    $("name-btn").addEventListener(
        "click",
        changeName
    );

    $("clear-data").addEventListener(
        "click",
        resetApplication
    );

    window.addEventListener("storage", event => {
        if (event.storageArea === localStorage &&
            (event.key === STORAGE_KEY || event.key === null) && !storageBlocked) {
            try {
                checkStorageSnapshot();
            } catch (error) {
                console.error("Unable to check saved data:", error);
                showStorageStatus("Could not check saved progress. Reload before editing again.");
            }
        }
    });

    document.addEventListener(
        "visibilitychange",
        () => {
            if (!document.hidden) {
                updateClock();

                if (timerInterval !== null) {
                    updateTimer();
                }

                renderStats();
                renderActivity();
            }
        }
    );
}

/* ========================================
   16. INITIALISE APPLICATION
======================================== */

function initialiseApp() {
    loadData();

    applyTheme();

    registerEvents();

    updateClock();

    let lastDate = getDateKey();

    setInterval(() => {
        updateClock();

        const today = getDateKey();

        if (today !== lastDate) {
            lastDate = today;

            renderStats();
            renderActivity();
        }
    }, 1000);

    renderTimer();
    renderMissions();
    renderStats();
    renderActivity();

    if (state.githubUsername) {
        $("github-username").value =
            state.githubUsername;

        fetchGitHubProfile(
            state.githubUsername
        );
    }

    console.log("FocusOS initialized successfully!");
}

initialiseApp();
