async function validateLogin(){
    const email = document.getElementById("email").value.trim().toLowerCase();
    const password = document.getElementById("password").value;

    if(email === ""){ showPopup("Please enter your email!"); return; }
    if(!isValidEmail(email)){ showPopup("Please enter relevant email!"); return; }
    if(password === ""){ showPopup("Please enter your password!"); return; }

    try{
        const { token } = await api("/login", { method:"POST", body:{ email, password } });
        DB.set("demainToken", token);
        window.location.href = "../html/main.html";
    }catch(err){ showPopup(err.message); }
}