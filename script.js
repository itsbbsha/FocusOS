
const button = document.getElementById("test-button");

button.addEventListener("click", function () {
    alert("Welcome to FocusOS!");
});

console.log("FocusOS loaded successfully");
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