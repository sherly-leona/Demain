const THEME_NAMES = {
    skyletters:"Sky Letters", midnightechoes:"Midnight Echoes",
    velvetrain:"Velvet Rain", strawberrymemories:"Strawberry Memories"
};
const grid = document.getElementById("capsules-grid");

function fmt(iso){
    const d = new Date(iso);
    return d.toLocaleDateString("en-GB", { day:"2-digit", month:"short", year:"numeric" }) +
           " " + d.toLocaleTimeString("en-GB", { hour:"2-digit", minute:"2-digit" });
}

(async () => {
    try{
        const capsules = await api("/capsules");
        if(capsules.length === 0){
            grid.innerHTML = `<p class="goodbye-text">No capsules yet.<br>Create your first one!</p>`;
            return;
        }
        grid.innerHTML = capsules.map(c => {
            const unlocked = new Date(c.open_at) <= new Date();
            const open = unlocked && c.token;
            return `
            <div class="capsule-card${open ? " unlocked" : ""}"
                 ${open ? `data-token="${escapeHtml(c.token)}" tabindex="0" role="link"` : ""}>
                <h2>${escapeHtml(c.emoji)} ${escapeHtml(c.title)}</h2>
                <p>Theme : ${escapeHtml(THEME_NAMES[c.theme] || c.theme)}</p>
                <p>To : ${escapeHtml(c.to_email)}</p>
                <p>Opens : ${fmt(c.open_at)}</p>
                <span class="sealed">${unlocked ? "UNLOCKED" : "SEALED"}</span>
            </div>`;
        }).join("");

        grid.querySelectorAll(".capsule-card.unlocked").forEach(card => {
            const go = () => { window.location.href = "capsule.html?c=" + encodeURIComponent(card.dataset.token); };
            card.addEventListener("click", go);
            card.addEventListener("keydown", e => { if(e.key === "Enter") go(); });
        });
    }catch(err){
        grid.innerHTML = `<p class="goodbye-text">Could not load capsules.<br>${escapeHtml(err.message)}</p>`;
    }
})();