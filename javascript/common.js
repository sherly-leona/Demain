const DB = {
    get(key, fallback){
        try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; }
        catch { return fallback; }
    },
    set(key, value){ localStorage.setItem(key, JSON.stringify(value)); },
    remove(key){ localStorage.removeItem(key); }
};
// localStorage now only holds: demainToken (login) and demainDraft (unsent postcard)

function currentUser(){ return DB.get("demainToken", null); }
function isValidEmail(e){ return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
function escapeHtml(s){
    return String(s).replace(/[&<>"']/g, c =>
        ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

async function api(path, options = {}){
    const token = currentUser();
    const res = await fetch("/api" + path, {
        method: options.method || "GET",
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: "Bearer " + token } : {})
        },
        body: options.body ? JSON.stringify(options.body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if(res.status === 401 && token){          // expired / invalid token
        DB.remove("demainToken");
        window.location.href = "../html/login.html";
    }
    if(!res.ok) throw new Error(data.error || "Something went wrong");
    return data;
}

function showPopup(message){
    document.getElementById("popup-message").innerText = message;
    document.getElementById("popup").classList.remove("hidden");
}
function closePopup(){
    document.getElementById("popup").classList.add("hidden");
}
function togglepassword(){
    const p = document.getElementById("password");
    p.type = p.type === "password" ? "text" : "password";
}

document.addEventListener("DOMContentLoaded", () => {
    if (document.body.hasAttribute("data-protected") && !currentUser()) {
        window.location.href = "../html/login.html";
    }
});