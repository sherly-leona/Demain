const dateInput = document.getElementById("date");
const t = new Date();
dateInput.min = `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,"0")}-${String(t.getDate()).padStart(2,"0")}`;

async function validateDetails(){
    const title = document.getElementById("title").value.trim();
    const to = document.getElementById("emailr").value.trim().toLowerCase();
    const date = document.getElementById("date").value;
    const time = document.getElementById("time").value;

    if(title === ""){ showPopup("Title cannot be empty!"); return; }
    if(to === ""){ showPopup("Please enter the receiver's email."); return; }
    if(!isValidEmail(to)){ showPopup("Please enter a valid receiver email."); return; }
    if(date === ""){ showPopup("Date cannot be empty!"); return; }
    if(time === ""){ showPopup("Please set the time!"); return; }

    const openAt = new Date(`${date}T${time}`);          // user's local time
    if(openAt <= new Date()){ showPopup("The opening time must be in the future!"); return; }

    const draft = DB.get("demainDraft", null);
    if(!draft){ window.location.href = "theme.html"; return; }

    try{
        await api("/capsules", { method:"POST", body:{
            title, to, theme: draft.theme, emoji: draft.emoji,
            message: draft.message, openAt: openAt.toISOString()   // converted to UTC
        }});
        DB.remove("demainDraft");
        window.location.href = "../html/mycapsules.html";
    }catch(err){ showPopup(err.message); }
}