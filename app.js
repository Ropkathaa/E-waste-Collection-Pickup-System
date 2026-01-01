// app.js — FINAL STABLE VERSION (Optimistic UI + Backend Sync)

const API = "http://localhost:5000/api";
const LS_KEY = "ewaste_state_v1";

/* ------------------ Utilities ------------------ */
const uid = (p="") => p + Math.random().toString(36).slice(2,9);
const now = () => new Date().toISOString();

/* ------------------ State ------------------ */
let state = JSON.parse(localStorage.getItem(LS_KEY)) || {
    users: [],
    requests: [],
    notifications: []
};

let currentUser = null;
let currentRole = null;

const main = document.getElementById("main");
const userInfo = document.getElementById("user-info");

function saveState() {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
}

function setHeader() {
    userInfo.textContent = currentUser
        ? `${currentUser.name || currentUser.role}`
        : "";
}

function tpl(id) {
    return document.getElementById(id).content.cloneNode(true);
}

/* ------------------ BOOT ------------------ */
showRoleSelection();

/* ------------------ ROLE SELECT ------------------ */
function showRoleSelection() {
    main.innerHTML = "";
    main.appendChild(tpl("role-selection-tpl"));

    document.querySelectorAll(".role-btn").forEach(btn => {
        btn.onclick = () => {
            currentRole = btn.dataset.role;
            if (currentRole === "citizen") showCitizenAuth();
            if (currentRole === "agent") showAgentLogin();
            if (currentRole === "recycler") showRecyclerLogin();
            if (currentRole === "admin") showAdminLogin();
        };
    });

    setHeader();
}

/* ================== CITIZEN ================== */
function showCitizenAuth() {
    main.innerHTML = "";
    main.appendChild(tpl("citizen-auth-tpl"));

    const name = document.getElementById("input-name");
    const phone = document.getElementById("input-phone");
    const address = document.getElementById("input-address");
    const email = document.getElementById("input-email");

    document.getElementById("btn-register").onclick = () => {
        if (!name.value.trim() || !phone.value.trim()) {
            alert("Name and phone required");
            return;
        }

        currentUser = {
            id: uid("u-"),
            role: "citizen",
            name: name.value.trim(),
            phone: phone.value.trim(),
            address: address.value.trim(),
            email: email.value.trim()
        };

        state.users.push(currentUser);
        saveState();
        setHeader();
        showCitizenDashboard();

        fetch(`${API}/citizen/register`, {
            method: "POST",
            headers: {"Content-Type":"application/json"},
            body: JSON.stringify(currentUser)
        }).catch(()=>{});
    };

    document.getElementById("btn-as-guest").onclick = () => {
        currentUser = { id:null, role:"citizen", name:"Guest" };
        setHeader();
        showCitizenDashboard();
    };
}

function showCitizenDashboard() {
    main.innerHTML = "";
    main.appendChild(tpl("citizen-dashboard-tpl"));

    document.getElementById("nav-request").onclick = showRequestPickup;
    document.getElementById("nav-track").onclick = showTrack;
    document.getElementById("nav-notifs").onclick = showNotifications;
    document.getElementById("btn-logout-small").onclick = logout;

    updateNotifCount();
}

/* ---------- Request Pickup ---------- */
function showRequestPickup() {
    main.innerHTML = "";
    main.appendChild(tpl("request-pickup-tpl"));

    document.getElementById("submit-request").onclick = () => {
        const r = {
            id: uid("r-"),
            userId: currentUser?.id,
            wasteType: document.getElementById("waste-type").value,
            quantity: document.getElementById("qty").value,
            address: document.getElementById("pickup-address").value,
            status: "requested",
            createdAt: now()
        };

        state.requests.push(r);
        state.notifications.push({
            id: uid("n-"),
            userId: r.userId,
            message: "Pickup requested"
        });

        saveState();
        updateNotifCount();
        showCitizenDashboard();

        fetch(`${API}/pickup`, {
            method:"POST",
            headers:{"Content-Type":"application/json"},
            body:JSON.stringify(r)
        }).catch(()=>{});
    };

    document.getElementById("back-dashboard").onclick = showCitizenDashboard;
}

function showSlotSelection(requestId) {
    clearApp();

    const tpl = document.getElementById("slot-selection-tpl");
    const clone = tpl.content.cloneNode(true);
    document.getElementById("app").appendChild(clone);

    const slots = [
        { id: "s1", date: "2025-11-11", time: "10:00–12:00" },
        { id: "s2", date: "2025-11-11", time: "14:00–16:00" },
        { id: "s3", date: "2025-11-12", time: "10:00–12:00" },
        { id: "s4", date: "2025-11-12", time: "14:00–16:00" }
    ];

    const list = document.getElementById("slot-list");
    list.innerHTML = "";

    slots.forEach(slot => {
        const div = document.createElement("div");
        div.className = "slot-card";
        div.innerHTML = `
            <span>${slot.date} • ${slot.time}</span>
            <button class="select-slot-btn">Select</button>
        `;

        div.querySelector(".select-slot-btn").addEventListener("click", () => {
            // ✅ FRONTEND UPDATE (instant UI)
            const req = state.requests.find(r => r.id === requestId);
            if (req) {
                req.status = "scheduled";
                req.slot = slot;
                req.activity.push("Scheduled");
            }

            state.notifications.push({
                id: uid("n-"),
                title: "Pickup Scheduled",
                message: `Pickup scheduled on ${slot.date} ${slot.time}`,
                read: false
            });

            saveState();

            // ✅ BACKEND SAVE (non-blocking)
            fetch("/api/pickup/" + requestId, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: "scheduled", slot })
            }).catch(() => {});

            alert("Slot selected successfully");
            showCitizenDashboard();
        });

        list.appendChild(div);
    });

    document.getElementById("back-btn-slots").onclick = showCitizenDashboard;
}


/* ---------- Track ---------- */
function showTrack() {
    main.innerHTML = "";
    main.appendChild(tpl("track-pickup-tpl"));

    const body = document.getElementById("track-body");
    body.innerHTML = "";

    state.requests
        .filter(r => r.userId === currentUser?.id)
        .forEach(r => {
            const d = document.createElement("div");
            d.className = "card";
            d.textContent = `${r.id} — ${r.status}`;
            body.appendChild(d);
        });

    document.getElementById("back-dashboard3").onclick = showCitizenDashboard;
}

/* ---------- Notifications ---------- */
function updateNotifCount() {
    const c = state.notifications.filter(
        n => n.userId === currentUser?.id
    ).length;
    const el = document.getElementById("notif-count");
    if (el) el.textContent = c;
}

function showNotifications() {
    main.innerHTML = "";
    main.appendChild(tpl("notifications-tpl"));

    const list = document.getElementById("notifications-list");
    list.innerHTML = "";

    state.notifications
        .filter(n => n.userId === currentUser?.id)
        .forEach(n => {
            const li = document.createElement("li");
            li.textContent = n.message;
            list.appendChild(li);
        });

    document.getElementById("back-dashboard4").onclick = showCitizenDashboard;
}

/* ================== AGENT ================== */
function showAgentLogin() {
    main.innerHTML = "";
    main.appendChild(tpl("agent-login-tpl"));

    document.getElementById("agent-login-btn").onclick = () => {
        const id = document.getElementById("agent-id").value.trim();
        if (!id) return alert("Agent ID required");
        currentUser = { id, role:"agent", name:"Agent "+id };
        setHeader();
        showAgentDashboard();
    };
}

function showAgentDashboard() {
    main.innerHTML = "";
    main.appendChild(tpl("agent-dashboard-tpl"));

    const ul = document.getElementById("agent-list");
    ul.innerHTML = "";

    state.requests
        .filter(r => r.status === "requested")
        .forEach(r => {
            const li = document.createElement("li");
            li.innerHTML = `${r.id} <button>Accept</button>`;
            li.querySelector("button").onclick = () => {
                r.status = "collected";
                saveState();
                showAgentDashboard();
            };
            ul.appendChild(li);
        });

    document.getElementById("agent-logout").onclick = logout;
}

/* ================== RECYCLER ================== */
function showRecyclerLogin() {
    main.innerHTML = "";
    main.appendChild(tpl("recycler-login-tpl"));

    document.getElementById("recycler-login-btn").onclick = () => {
        const id = document.getElementById("recycler-id").value.trim();
        if (!id) return alert("Recycler ID required");
        currentUser = { id, role:"recycler", name:"Recycler "+id };
        setHeader();
        showRecyclerDashboard();
    };
}

function showRecyclerDashboard() {
    main.innerHTML = "";
    main.appendChild(tpl("recycler-dashboard-tpl"));

    const ul = document.getElementById("recycler-list");
    ul.innerHTML = "";

    state.requests
        .filter(r => r.status === "collected")
        .forEach(r => {
            const li = document.createElement("li");
            li.innerHTML = `${r.id} <button>Recycle</button>`;
            li.querySelector("button").onclick = () => {
                r.status = "recycled";
                saveState();
                showRecyclerDashboard();
            };
            ul.appendChild(li);
        });

    document.getElementById("recycler-logout").onclick = logout;
}

/* ================== ADMIN ================== */
function showAdminLogin() {
    main.innerHTML = "";
    main.appendChild(tpl("admin-login-tpl"));

    document.getElementById("admin-login-btn").onclick = () => {
        const k = document.getElementById("admin-key").value.trim();
        if (!k) return alert("Admin key required");
        currentUser = { role:"admin", name:"Admin" };
        setHeader();
        showAdminDashboard();
    };
}

function showAdminDashboard() {
    main.innerHTML = "";
    main.appendChild(tpl("admin-dashboard-tpl"));

    document.getElementById("stat-total").textContent = state.requests.length;
    document.getElementById("stat-pending").textContent =
        state.requests.filter(r=>r.status==="requested").length;
    document.getElementById("stat-completed").textContent =
        state.requests.filter(r=>r.status==="collected").length;
    document.getElementById("stat-recycled").textContent =
        state.requests.filter(r=>r.status==="recycled").length;

    document.getElementById("admin-logout").onclick = logout;
}

/* ------------------ LOGOUT ------------------ */
function logout() {
    currentUser = null;
    setHeader();
    showRoleSelection();
}
