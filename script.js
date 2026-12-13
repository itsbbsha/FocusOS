const currentTime = document.getElementById("current-time");
const currentDate = document.getElementById("current-date");
const greeting = document.getElementById("greeting");


function updateClock() {
    const now = new Date();
    const hours = now.getHours();

if (hours < 12) {
    greeting.textContent = "Good morning, Developer!";
} else if (hours < 17) {
    greeting.textContent = "Good afternoon, Developer!";
} else {
    greeting.textContent = "Good evening, Developer!";
}

    currentTime.textContent = now.toLocaleTimeString();

    currentDate.textContent = now.toLocaleDateString(
        "en-US",
        {
            weekday: "long",
            month: "long",
            day: "numeric"
        }
    );
}

updateClock();

setInterval(updateClock, 1000);
// ========================
// POMODORO TIMER
// ========================
const timerDisplay = document.getElementById("timer");
const startBtn = document.getElementById("start-btn");
const pauseBtn = document.getElementById("pause-btn");
const resetBtn = document.getElementById("reset-btn");
const FOCUS_DURATION = 25 * 60;

let remainingSeconds = FOCUS_DURATION;
let timerInterval = null;
let endTime = null;
function renderTimer() {
    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = remainingSeconds % 60;

    timerDisplay.textContent =
        String(minutes).padStart(2, "0") +
        ":" +
        String(seconds).padStart(2, "0");
}

renderTimer();
function startTimer() {
    if (timerInterval !== null || remainingSeconds === 0) {
        return;
    }
setRobotMood("focusing", "Stay focused! You can do it.");
    endTime = Date.now() + remainingSeconds * 1000;

    timerInterval = setInterval(function () {
        remainingSeconds = Math.max(
            0,
            Math.ceil((endTime - Date.now()) / 1000)
        );

        renderTimer();

        if (remainingSeconds === 0) {
            clearInterval(timerInterval);
            timerInterval = null;
            endTime = null;

            console.log("Focus session completed!");
        }
    }, 1000);
}

function pauseTimer() {
    if (timerInterval === null) {
        return;
    }
setRobotMood("resting", "Take your time.");
    remainingSeconds = Math.max(
        0,
        Math.ceil((endTime - Date.now()) / 1000)
    );

    clearInterval(timerInterval);
    timerInterval = null;
    endTime = null;
    renderTimer();
}

function resetTimer() {
    if (timerInterval !== null) {
        clearInterval(timerInterval);
    }
setRobotMood("idle", "Ready to build!");
    timerInterval = null;
    endTime = null;
    remainingSeconds = FOCUS_DURATION;
    renderTimer();
}

startBtn.addEventListener("click", startTimer);
pauseBtn.addEventListener("click", pauseTimer);
resetBtn.addEventListener("click", resetTimer);
// ========================
// DESK COMPANION
// ========================

const robot = document.getElementById("robot");
const robotMessage = document.getElementById("robot-message");

function setRobotMood(mood, message) {
    robot.classList.remove(
        "focusing",
        "happy",
        "resting"
    );

    if (mood !== "idle") {
        robot.classList.add(mood);
    }

    robotMessage.textContent = message;
}
setRobotMood("happy", "Amazing work! Session completed.");