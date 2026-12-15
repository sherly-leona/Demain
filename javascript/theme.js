const themes = [
    { name:"MIDNIGHT ECHOES", image:"../images/midnightechoessand.gif", id:"midnightechoes" },
    { name:"SKY LETTERS", image:"../images/skyletterssand.gif", id:"skyletters" },
    { name:"STRAWBERRY MEMORIES", image:"../images/strawberrymemoriessand.gif", id:"strawberrymemories" },
    { name:"VELVET RAIN", image:"../images/velvetrainsand.gif", id:"velvetrain" }
];
let current = 0;
const title = document.getElementById("theme-title");
const image = document.getElementById("theme-image");

function updateTheme(){
    title.textContent = themes[current].name;
    image.src = themes[current].image;
    image.alt = themes[current].name + " theme";
}
function step(dir){
    current = (current + dir + themes.length) % themes.length;
    updateTheme();
}
function choose(){
    window.location.href = "postcard.html?theme=" + themes[current].id;
}

document.getElementById("nextBtn").addEventListener("click", () => step(1));
document.getElementById("prevBtn").addEventListener("click", () => step(-1));
image.addEventListener("click", choose);
document.addEventListener("keydown", e => {
    if(e.key === "ArrowRight") step(1);
    else if(e.key === "ArrowLeft") step(-1);
    else if(e.key === "Enter") choose();
});
updateTheme();