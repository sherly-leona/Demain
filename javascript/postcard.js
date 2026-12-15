const params = new URLSearchParams(window.location.search);
const selectedTheme = params.get("theme");
const themeName = document.getElementById("theme-name");
const artImage = document.getElementById("artImage");

const themes = {
    skyletters:{ title:"SKY LETTERS", art:"../images/skyletterspostcard.png" },
    midnightechoes:{ title:"MIDNIGHT ECHOES", art:"../images/midnightechoespostcard.png" },
    velvetrain:{ title:"VELVET RAIN", art:"../images/velvetrainpostcard.png" },
    strawberrymemories:{ title:"STRAWBERRY MEMORIES", art:"../images/strawberrymemoriespostcard.png" }
};

if(themes[selectedTheme]){
    themeName.textContent = themes[selectedTheme].title;
    artImage.src = themes[selectedTheme].art;
} else {
    window.location.href = "theme.html";   // no theme chosen -> go pick one
}

// ---------- emoji picker ----------
let selectedEmoji = "";
document.querySelectorAll(".emoji-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".emoji-btn").forEach(b => b.classList.remove("selected"));
        btn.classList.add("selected");
        selectedEmoji = btn.dataset.emoji;
    });
});

// ---------- seal -> save draft -> details ----------
document.getElementById("postcard-form").addEventListener("submit", e => {
    e.preventDefault();
    const message = document.querySelector("textarea").value.trim();
    if(message === ""){ alert("Write your memory first!"); return; }
    if(selectedEmoji === ""){ alert("Pick an emoji for your capsule!"); return; }
    DB.set("demainDraft", { theme: selectedTheme, emoji: selectedEmoji, message });
    window.location.href = "details.html";
});