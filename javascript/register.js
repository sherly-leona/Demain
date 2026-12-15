async function validateRegister(){
    const username = document.getElementById("username").value.trim();
    const email = document.getElementById("email").value.trim().toLowerCase();
    const password = document.getElementById("password").value;

    if(username === ""){ showPopup("Please enter your username!"); return; }
    if(email === ""){ showPopup("Please enter your email!"); return; }
    if(!isValidEmail(email)){ showPopup("Please enter a valid email!"); return; }
    if(password === ""){ showPopup("Please enter password!"); return; }
    if(!/[@#*]/.test(password)){ showPopup("Password must contain @ or # or *"); return; }

    try{
        await api("/register", { method:"POST", body:{ username, email, password } });
        window.location.href = "../html/login.html";
    }catch(err){ showPopup(err.message); }
}