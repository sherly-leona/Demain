const THEMES = {
    skyletters:{ name:"SKY LETTERS", art:"../images/skyletterspostcard.png" },
    midnightechoes:{ name:"MIDNIGHT ECHOES", art:"../images/midnightechoespostcard.png" },
    velvetrain:{ name:"VELVET RAIN", art:"../images/velvetrainpostcard.png" },
    strawberrymemories:{ name:"STRAWBERRY MEMORIES", art:"../images/strawberrymemoriespostcard.png" }
};
const $ = id => document.getElementById(id);
const params = new URLSearchParams(window.location.search);
const token = params.get("c");     // link from My Capsules (looked up in the database)
const signed = params.get("t");    // link from the email (signed, works without the database)

function fmt(iso){
    const d = new Date(iso);
    return d.toLocaleDateString("en-GB", { day:"2-digit", month:"short", year:"numeric" }) +
           " " + d.toLocaleTimeString("en-GB", { hour:"2-digit", minute:"2-digit" });
}
function showOnly(title, sub){
    $("capsule-title").textContent = title;
    $("capsule-date").textContent = sub || "";
    $("postcard").style.display = "none";
    document.querySelector(".open-text").style.display = "none";
}

(async () => {
    if(!token && !signed){ showOnly("CAPSULE NOT FOUND"); return; }
    try{
        const res = await fetch(signed
            ? "/api/reveal?t=" + encodeURIComponent(signed)
            : "/api/capsule/" + encodeURIComponent(token));
        const data = await res.json();
        if(res.status === 403){ showOnly("STILL SEALED", "Opens on " + fmt(data.openAt)); return; }
        if(!res.ok){ showOnly("CAPSULE NOT FOUND"); return; }

        const theme = THEMES[data.theme] || { name:"", art:"" };
        $("capsule-title").textContent = data.emoji + " " + data.title;
        $("capsule-theme").textContent = "Theme : " + theme.name;
        $("capsule-date").textContent = "From " + data.from + " · Sealed until " + fmt(data.openAt);
        $("postcard-art").src = theme.art;
        $("capsule-message").textContent = data.message;   // textContent = safe

        const card = $("postcard");
        const flip = () => {
            card.classList.toggle("open");
        };
        card.addEventListener("click", flip);
        card.addEventListener("keydown", e => { if(e.key === "Enter" || e.key === " "){ e.preventDefault(); flip(); } });
    }catch{
        showOnly("SOMETHING WENT WRONG", "Please try again later.");
    }
})();