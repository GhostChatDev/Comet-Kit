// The home page remembers, on this device only, which hero was asked for last, and offers to go on with it.
const KEY = "comet.say", box = document.getElementById("say"), line = document.getElementById("again");
const kept = () => { try { return (localStorage.getItem(KEY) || "").trim(); } catch { return ""; } }; // storage may be switched off

function show() {
  const words = kept();
  if (!words) return;
  const said = Object.assign(document.createElement("span"), { textContent: `Last time you said \u201c${words}\u201d. ` }), on = Object.assign(document.createElement("a"), { href: "./make.html", textContent: "Go on with your hero" });
  line.classList.add("last-time");
  line.replaceChildren(said, on);
}

box.form.addEventListener("submit", () => { try { if (box.value.trim()) localStorage.setItem(KEY, box.value.trim().slice(0, 200)); } catch { /* not kept */ } });
addEventListener("pageshow", show); // also when somebody comes back with the Back button
