(() => {
"use strict";
const $ = id => document.getElementById(id);



const DAY = 86400000;

let shift = new Date().getHours() < 15
    ? "morning"
    : "evening";

let selectedDate = today();

let currentCustomer = null;
let editingCustomer = null;
let cycleIndex = 0;
let toastTimer;


function emptyData() {
    return {
        version: 1,
        owner: "",
        customers: [],
        records: {},
        prices: {}
    };
}

let data = emptyData();
function toast(message) {
    clearTimeout(toastTimer);

    $("toast").textContent = message;
    $("toast").classList.add("show");

    toastTimer = setTimeout(() => {
        $("toast").classList.remove("show");
    }, 2600);
}

function today() {
    const d = new Date();

    return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0")
    ].join("-");
}

function dateNumber(date) {
    return Date.parse(date + "T00:00:00Z") / DAY;
}

function addDays(date, amount) {
    return new Date(
        (dateNumber(date) + amount) * DAY
    ).toISOString().slice(0, 10);
}

function difference(start, end) {
    return dateNumber(end) - dateNumber(start);
}

function formatDate(date, includeDay = false) {
    const options = {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC"
    };

    if (includeDay) {
        options.weekday = "long";
    }

    return new Date(
        date + "T00:00:00Z"
    ).toLocaleDateString("hi-IN", options);
}

function escapeHTML(value) {
    const span = document.createElement("span");
    span.textContent = String(value);
    return span.innerHTML;
}

function milk(ml) {
    if (ml < 1000) {
        return `${ml} ml`;
    }

    return `${Number((ml / 1000).toFixed(3))} लीटर`;
}

function money(amount) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
        minimumFractionDigits: 0
    }).format(amount);
}

function shiftName(value) {
    return value === "morning" ? "सुबह" : "शाम";
}

function createID() {
    return Date.now().toString(36) +
        Math.random().toString(36).slice(2, 10);
}

function recordKey(id, date) {
    return `${id}_${date}`;
}

function getRecord(id, date) {
    return data.records[recordKey(id, date)] || null;
}

function regularQuantity(customer, date) {
    const changes = customer.quantities
        .filter(item => item.from <= date)
        .sort((a, b) => b.from.localeCompare(a.from));

    return changes[0]?.ml ?? customer.quantities[0].ml;
}

function isActive(customer, date) {
    return customer.periods.some(period =>
        period.start <= date &&
        (!period.end || date <= period.end)
    );
}

function visibleCustomers() {
    return data.customers.filter(customer =>
        customer.shift === shift &&
        isActive(customer, selectedDate)
    );
}

function showPage(page) {
    $("homePage").hidden = page !== "home";
    $("historyPage").hidden = page !== "history";
    $("settingsPage").hidden = page !== "settings";
    $("bottomNav").hidden = page !== "home";

    $("dropdown").hidden = true;

    window.scrollTo(0, 0);
}

function goHome() {
    showPage("home");
    renderHome();
}

function renderHome() {
    const morning = shift === "morning";

    document.body.className = shift;

    document.querySelector(
        'meta[name="theme-color"]'
    ).content = morning ? "#F8F1E6" : "#E9F1EF";

    $("greeting").textContent =
        morning ? "सुप्रभात," : "शुभ संध्या,";

    $("ownerName").textContent =
        data.owner ? `${data.owner} जी` : "आपका स्वागत है";

    $("heroPhrase").textContent = morning
        ? "हर सुबह, भरोसे की एक नई शुरुआत।"
        : "दिन ढले भी, वही अपना भरोसा।";

    $("dateText").textContent =
        formatDate(selectedDate, true);

    $("skyIcon").textContent = morning ? "☀" : "☾";
    $("decoration").textContent = morning ? "💧" : "✦";

    $("listTitle").textContent =
        `${shiftName(shift)} की सूची`;

    $("morningBtn").classList.toggle("active", morning);
    $("eveningBtn").classList.toggle("active", !morning);

    $("todayBtn").textContent =
        selectedDate === today() ? "आज" : "आज पर जाएँ";

    $("nextDate").disabled = selectedDate >= today();

    const customers = visibleCustomers();

    const completed = customers.filter(customer => {
        const record = getRecord(customer.id, selectedDate);

        return record &&
            ["delivered", "skipped"].includes(record.status);
    }).length;

    $("progress").textContent =
        `${completed} / ${customers.length}`;

    $("progressBar").style.width =
        customers.length
            ? `${completed / customers.length * 100}%`
            : "0%";

    const list = $("customerList");

    if (!customers.length) {
        list.innerHTML = `
            <div class="empty">
                इस दिन के लिए कोई ग्राहक नहीं है।
            </div>
        `;
        return;
    }

    list.innerHTML = customers.map(customer => {

        const record = getRecord(
            customer.id,
            selectedDate
        );

        const status = record?.status || "pending";

        const quantity = record?.ml ??
            regularQuantity(customer, selectedDate);

        const delivered = status === "delivered";
        const skipped = status === "skipped";

        return `
            <article class="customer-card ${status}"
                data-id="${customer.id}">

                <div class="card-top">

                    <button class="customer-name"
                        data-action="history">

                        ${escapeHTML(customer.name)}

                        <small>हिसाब देखें ›</small>

                    </button>

                    ${skipped ? `
                        <span class="status-text">
                            दूध नहीं लिया
                        </span>
                    ` : `
                        <button class="delivery-seal"
                            data-action="${delivered ? "undo" : "deliver"}"
                            aria-label="${delivered ? "वापस करें" : "दूध दिया"}">

                            <span>

                                <svg viewBox="0 0 24 24">
                                    <path d="M5 12L10 17L20 7"/>
                                </svg>

                            </span>

                        </button>
                    `}

                </div>

                <div class="card-bottom">

                    ${delivered || skipped ? `

                        <span class="status-text">
                            ${delivered
                                ? `✓ ${milk(quantity)} दिया`
                                : "आज छुट्टी"}
                        </span>

                        <button class="undo-btn"
                            data-action="undo">
                            वापस करें
                        </button>

                    ` : `

                        <div class="quantity">

                            <button data-action="minus"
                                aria-label="दूध कम करें">
                                −
                            </button>

                            <button class="quantity-value"
                                data-action="custom">
                                ${milk(quantity)}
                            </button>

                            <button data-action="plus"
                                aria-label="दूध बढ़ाएँ">
                                +
                            </button>

                        </div>

                        <button class="skip-btn"
                            data-action="skip">
                            दूध नहीं लिया
                        </button>

                    `}

                </div>

            </article>
        `;

    }).join("");
}

$("customerList").addEventListener("click", async event => {
    const button = event.target.closest("[data-action]");

    if (!button) return;

    const card = button.closest("[data-id]");

    const customer = data.customers.find(
        c => c.id === card.dataset.id
    );

    if (!customer) return;

    const action = button.dataset.action;

    if (action === "history") {
        openHistory(customer.id);
        return;
    }

    const key = recordKey(customer.id, selectedDate);

    const existing = getRecord(customer.id, selectedDate);

    let quantity = existing?.ml ??
        regularQuantity(customer, selectedDate);

    let status = "pending";

    if (action === "plus") {
        quantity += 250;
    }

    if (action === "minus") {
        if (quantity <= 250) {
            toast("मात्रा पर दबाकर अपनी मात्रा लिखें।");
            return;
        }

        quantity -= 250;
    }

    if (action === "custom") {
        const value = prompt(
            "आज कितना दूध देना है? (लीटर में)",
            quantity / 1000
        );

        if (value === null) return;

        const ml = Math.round(Number(value) * 1000);

        if (!Number.isSafeInteger(ml) || ml <= 0) {
            toast("सही मात्रा लिखें।");
            return;
        }

        quantity = ml;
    }

    if (action === "deliver") {
        status = "delivered";
    }

    if (action === "skip") {
        status = "skipped";
    }

    if (action === "undo") {
        status = "pending";
    }

    data.records[key] = {
        ml: quantity,
        status
    };

    if (!await saveData()) {
        renderHome();
        return;
    }

    renderHome();

    if (action === "deliver" || action === "skip") {
        checkCompletion();
    }
});

function checkCompletion() {

    const customers = visibleCustomers();

    const completed = customers.length > 0 &&
        customers.every(customer => {

            const record = getRecord(
                customer.id,
                selectedDate
            );

            return record &&
                ["delivered", "skipped"].includes(record.status);
        });

    if (completed && selectedDate === today()) {

        $("completionTitle").textContent =
            shift === "morning"
                ? "सुबह का काम पूरा!"
                : "शाम का काम पूरा!";

        $("completionDialog").showModal();
    }
}

$("closeCompletion").onclick = () => {
    $("completionDialog").close();
};

$("morningBtn").onclick = () => {
    shift = "morning";
    renderHome();
};

$("eveningBtn").onclick = () => {
    shift = "evening";
    renderHome();
};

$("prevDate").onclick = () => {
    selectedDate = addDays(selectedDate, -1);
    renderHome();
};

$("nextDate").onclick = () => {
    if (selectedDate < today()) {
        selectedDate = addDays(selectedDate, 1);
        renderHome();
    }
};

$("todayBtn").onclick = () => {
    selectedDate = today();
    renderHome();
};

$("menuBtn").onclick = () => {
    $("dropdown").hidden = !$("dropdown").hidden;
};

document.addEventListener("click", event => {
    if (!event.target.closest("header")) {
        $("dropdown").hidden = true;
    }
});

document.querySelectorAll("[data-home]").forEach(button => {
    button.onclick = goHome;
});

/* CUSTOMER MANAGEMENT */

function openCustomerForm(id = null) {

    editingCustomer = id;

    $("customerForm").reset();

    $("customerShift").value = shift;
    $("startDate").value = today();
    $("startDate").max = today();

    $("customerShift").disabled = false;
    $("startDate").disabled = false;

    $("formTitle").textContent = "नया ग्राहक";

    if (id) {
        const customer = data.customers.find(
            c => c.id === id
        );

        $("formTitle").textContent = "जानकारी बदलें";

        $("customerName").value = customer.name;
        $("customerShift").value = customer.shift;

        $("customerQuantity").value =
            regularQuantity(customer, today()) / 1000;

        $("startDate").value = customer.start;

        $("customerShift").disabled = true;
        $("startDate").disabled = true;
    }

    $("customerDialog").showModal();
}

$("addCustomerBtn").onclick = () => openCustomerForm();

$("settingsAdd").onclick = () => openCustomerForm();

$("cancelForm").onclick = () => {
    $("customerDialog").close();
};

$("customerForm").onsubmit = async event => {

    event.preventDefault();

    const name = $("customerName").value.trim();

    const ml = Math.round(
        Number($("customerQuantity").value) * 1000
    );

    const start = $("startDate").value;
    const customerShift = $("customerShift").value;

    if (!name || !Number.isSafeInteger(ml) || ml <= 0) {
        alert("सही नाम और मात्रा लिखें।");
        return;
    }

    if (!start || start > today()) {
        alert("सही तारीख चुनें।");
        return;
    }

    if (editingCustomer) {

        const customer = data.customers.find(
            c => c.id === editingCustomer
        );

        customer.name = name;

        const effectiveDate = today();

        customer.quantities = customer.quantities.filter(
            item => item.from !== effectiveDate
        );

        customer.quantities.push({
            from: effectiveDate,
            ml
        });

    } else {

        data.customers.push({
            id: createID(),
            name,
            shift: customerShift,
            start,
            archived: false,

            quantities: [
                {
                    from: start,
                    ml
                }
            ],

            periods: [
                {
                    start,
                    end: null
                }
            ]
        });

        shift = customerShift;
        selectedDate = today();
    }

    if (!await saveData()) return;

    $("customerDialog").close();

    renderHome();

    if (!$("settingsPage").hidden) {
        renderSettings();
    }

    toast("जानकारी सेव हो गई।");
};

/* SETTINGS */

$("settingsBtn").onclick = () => {
    showPage("settings");
    renderSettings();
};

$("saveOwner").onclick = async () => {

    data.owner = $("ownerInput").value.trim();

    if (await saveData()) {
        toast("नाम सेव हो गया।");
        renderHome();
    }
};

function renderSettings() {

    $("ownerInput").value = data.owner;

    const active = data.customers.filter(c => !c.archived);
    const archived = data.customers.filter(c => c.archived);

    $("manageCustomers").innerHTML =
        active.map(customer => managementRow(customer)).join("") ||
        `<p class="description">अभी कोई ग्राहक नहीं है।</p>`;

    $("archivedCustomers").innerHTML =
        archived.map(customer => managementRow(customer)).join("") ||
        `<p class="description">कोई पुराना ग्राहक नहीं है।</p>`;
}

function managementRow(customer) {

    return `
        <div class="manage-row" data-id="${customer.id}">

            <div>

                <strong>${escapeHTML(customer.name)}</strong>

                <small>
                    ${shiftName(customer.shift)} ·
                    ${milk(regularQuantity(customer, today()))}
                </small>

            </div>

            <div class="manage-actions">

                <button data-manage="history">
                    हिसाब
                </button>

                ${customer.archived ? `

                    <button data-manage="restore">
                        वापस जोड़ें
                    </button>

                ` : `

                    <button data-manage="edit">
                        बदलें
                    </button>

                    <button data-manage="archive">
                        हटाएँ
                    </button>

                `}

            </div>

        </div>
    `;
}

$("settingsPage").addEventListener("click", async event => {

    const button = event.target.closest("[data-manage]");

    if (!button) return;

    const id = button.closest("[data-id]").dataset.id;

    const customer = data.customers.find(c => c.id === id);

    if (!customer) return;

    const action = button.dataset.manage;

    if (action === "edit") {
        openCustomerForm(id);
        return;
    }

    if (action === "history") {
        openHistory(id);
        return;
    }

    if (action === "archive") {

        const approved = confirm(
            `${customer.name} को सूची से हटाएँ? पुराना हिसाब सुरक्षित रहेगा।`
        );

        if (!approved) return;

        const period = customer.periods[
            customer.periods.length - 1
        ];

        const record = getRecord(customer.id, today());

        period.end =
            record && record.status !== "pending"
                ? today()
                : addDays(today(), -1);

        customer.archived = true;
    }

    if (action === "restore") {

        customer.archived = false;

        const lastPeriod = customer.periods.at(-1);

        if (lastPeriod.end === today()) {
            lastPeriod.end = null;
        } else {
            customer.periods.push({
                start: today(),
                end: null
            });
        }
    }

    if (await saveData()) {
        toast("जानकारी बदल गई।");
    }

    renderSettings();
    renderHome();
});

/* BILLING AND HISTORY */

function latestCycle(customer) {
    let end = today();

    if (customer.archived) {
        end = customer.periods.at(-1).end || today();
    }

    return Math.max(
        0,
        Math.floor(difference(customer.start, end) / 30)
    );
}

function openHistory(id) {

    currentCustomer = data.customers.find(
        customer => customer.id === id
    );

    if (!currentCustomer) return;

    cycleIndex = latestCycle(currentCustomer);

    showPage("history");
    renderHistory();
}

function cycleKey() {
    return `${currentCustomer.id}_${cycleIndex}`;
}

function renderHistory() {

    const customer = currentCustomer;

    const start = addDays(
        customer.start,
        cycleIndex * 30
    );

    const end = addDays(start, 29);

    const price = data.prices[cycleKey()];

    $("historyName").textContent = customer.name;

    $("historyShift").textContent =
        `${shiftName(customer.shift)} का हिसाब`;

    $("cycleTitle").textContent =
        `30 दिन · हिसाब ${cycleIndex + 1}`;

    $("cycleDates").textContent =
        `${formatDate(start)} – ${formatDate(end)}`;

    $("prevCycle").disabled = cycleIndex === 0;

    $("nextCycle").disabled =
        cycleIndex >= latestCycle(customer);

    $("milkPrice").value = price ?? "";

    let totalML = 0;
    let rows = "";

    for (let i = 0; i < 30; i++) {

        const date = addDays(start, i);

        const record = getRecord(customer.id, date);

        const active = isActive(customer, date);

        let status = "बाकी है";
        let className = "";

        if (record?.status === "delivered") {

            totalML += record.ml;
            status = milk(record.ml);
            className = "given";

        } else if (record?.status === "skipped") {

            status = "दूध नहीं लिया";
            className = "missed";

        } else if (date > today()) {

            status = "आने वाला दिन";

        } else if (!active) {

            status = "सेवा बंद";
        }

        rows += `
            <button class="history-row"
                data-date="${date}"
                ${date > today() || !active ? "disabled" : ""}>

                <div>
                    <strong>${formatDate(date)}</strong>
                    <small>दिन ${i + 1}</small>
                </div>

                <strong class="${className}">
                    ${status}
                </strong>

            </button>
        `;
    }

    $("historyList").innerHTML = rows;

    $("totalMilk").textContent =
        `${Number((totalML / 1000).toFixed(3))} लीटर`;

    $("totalBill").textContent =
        price !== undefined
            ? money(
                Math.round(totalML * price / 10) / 100
            )
            : "भाव डालें";
}

$("prevCycle").onclick = () => {
    if (cycleIndex > 0) {
        cycleIndex--;
        renderHistory();
    }
};

$("nextCycle").onclick = () => {
    if (cycleIndex < latestCycle(currentCustomer)) {
        cycleIndex++;
        renderHistory();
    }
};

$("savePrice").onclick = async () => {

    const value = $("milkPrice").value;

    const price = Number(value);

    if (
        value === "" ||
        !Number.isFinite(price) ||
        price < 0 ||
        !$("milkPrice").checkValidity()
    ) {
        toast("सही भाव दर्ज करें।");
        return;
    }

    data.prices[cycleKey()] = price;

    if (await saveData()) {
        renderHistory();
        toast("दूध का भाव सेव हो गया।");
    }
};

$("historyList").addEventListener("click", event => {

    const button = event.target.closest("[data-date]");

    if (!button || button.disabled) return;

    selectedDate = button.dataset.date;
    shift = currentCustomer.shift;

    goHome();

    const card = document.querySelector(
        `.customer-card[data-id="${currentCustomer.id}"]`
    );

    if (card) {
        card.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    }
});

/* BACKUP AND RESTORE */

$("backupBtn").onclick = () => {

    const file = new Blob(
        [JSON.stringify(data, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(file);

    const link = document.createElement("a");

    link.href = url;
    link.download = `Doodh-Diary-${today()}.json`;

    document.body.appendChild(link);

    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    toast("बैकअप डाउनलोड शुरू हो गया।");
};

$("restoreBtn").onclick = () => {
    $("backupFile").click();
};

function validDate(value) {
    return typeof value === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        Number.isFinite(dateNumber(value)) &&
        addDays(value, 0) === value;
}

function validData(value) {

    if (
        !value ||
        value.version !== 1 ||
        typeof value.owner !== "string" ||
        !Array.isArray(value.customers) ||
        !value.records ||
        !value.prices ||
        typeof value.records !== "object" ||
        typeof value.prices !== "object" ||
        Array.isArray(value.records) ||
        Array.isArray(value.prices)
    ) return false;

    const ids = new Set();

    for (const customer of value.customers) {

        if (
            !customer ||
            typeof customer.id !== "string" ||
            !/^[a-z0-9]+$/.test(customer.id) ||
            ids.has(customer.id) ||
            typeof customer.name !== "string" ||
            typeof customer.archived !== "boolean" ||
            !["morning", "evening"].includes(customer.shift) ||
            !validDate(customer.start) ||
            !Array.isArray(customer.quantities) ||
            !customer.quantities.length ||
            !Array.isArray(customer.periods) ||
            !customer.periods.length
        ) return false;

        ids.add(customer.id);

        if (!customer.quantities.every(item =>
            item &&
            validDate(item.from) &&
            Number.isSafeInteger(item.ml) &&
            item.ml > 0
        )) return false;

        if (!customer.periods.every(period =>
            period &&
            validDate(period.start) &&
            (period.end === null || validDate(period.end))
        )) return false;
    }

    for (const [key, record] of Object.entries(value.records)) {

        const [id, date, extra] = key.split("_");

        if (
            extra !== undefined ||
            !ids.has(id) ||
            !validDate(date) ||
            !record ||
            !Number.isSafeInteger(record.ml) ||
            record.ml <= 0 ||
            !["pending", "delivered", "skipped"]
                .includes(record.status)
        ) return false;
    }

    for (const [key, price] of Object.entries(value.prices)) {

        const [id, index, extra] = key.split("_");

        if (
            extra !== undefined ||
            !ids.has(id) ||
            !/^\d+$/.test(index) ||
            !Number.isFinite(price) ||
            price < 0
        ) return false;
    }

    return true;
}

$("backupFile").onchange = async event => {

    const file = event.target.files[0];

    if (!file) return;

    try {

        const beforeRead = revision;
        const restored = JSON.parse(await file.text());
        if (beforeRead !== revision || busy) return alert("डायरी बदल गई है। दोबारा कोशिश करें।");

        if (!validData(restored)) {
            throw new Error("Invalid backup");
        }

        const approved = confirm(
            `${account.email} की मौजूदा डायरी की जगह बैकअप का डेटा आ जाएगा। जारी रखें?`
        );

        if (!approved) return;

        data = restored;
        if (!await saveData(true)) return;

        selectedDate = today();

        renderHome();
        renderSettings();

        toast("बैकअप वापस आ गया।");

    } catch {

        alert(
            "बैकअप वापस नहीं आया। सही फाइल और खाली स्टोरेज जाँचें।"
        );

    } finally {

        event.target.value = "";
    }
};

/* DATE CHANGE */

let lastDay = today();

function checkDateChange() {

    const newDay = today();

    if (lastDay !== newDay) {

        if (selectedDate === lastDay) {
            selectedDate = newDay;
        }

        lastDay = newDay;

        renderHome();

        if (!$("historyPage").hidden && currentCustomer) {
            renderHistory();
        }
    }
}

setInterval(checkDateChange, 30000);

window.addEventListener("focus", checkDateChange);

// Cloud diary. Firestore rules control access. No admin secret belongs here.
const config = {
  apiKey: "AIzaSyBfTUEqMLtL8IAtx7DmjG0HiAJbJb7GDwI",
  authDomain: "doodh-diary-95a73.firebaseapp.com",
  projectId: "doodh-diary-95a73",
  storageBucket: "doodh-diary-95a73.firebasestorage.app",
  messagingSenderId: "816922423095",
  appId: "1:816922423095:web:1a5061a88d5fa2ea7774b2"
};
let F, A, auth, db, account, ref, revision = 0, busy = false;
let pendingRemote = null, ready = false;
const shell = document.querySelector(".app");
shell.hidden = true;
$("bottomNav").hidden = true;
document.body.insertAdjacentHTML("afterbegin", `
<section id="gate" class="app">
  <div class="brand"><h1>दूध डायरी</h1><p>हर दिन, हर बूंद।</p></div>
  <div class="settings-card" style="margin-top:30px">
    <p role="status" id="notice">कनेक्ट हो रहा है…</p>
    <form id="loginForm" hidden>
      <label for="loginEmail">ईमेल</label>
      <input id="loginEmail" type="email" autocomplete="username" required>
      <label for="loginPass">पासवर्ड</label>
      <input id="loginPass" type="password" autocomplete="current-password" required>
      <button class="primary">लॉग इन करें</button>
      <button type="button" id="resetPass" class="secondary">पासवर्ड भूल गए?</button>
      <p class="description" style="margin-top:22px">डायरी क्लाउड में सेव होगी। अधिकृत एडमिन सहायता और रिपोर्ट के लिए ईमेल, ग्राहक और हिसाब देख सकते हैं।</p>
      <button type="button" id="register" class="secondary">नया खाता बनाएँ</button>
    </form>
    <button id="retry" class="secondary" hidden>फिर से खोलें</button>
    <button id="exitGate" class="secondary" hidden>लॉग आउट</button>
  </div>
</section>`);
shell.querySelector("header").insertAdjacentHTML("afterend",
  '<p role="status" id="syncState" class="description" style="margin:-12px 0 15px"></p>');
$("settingsPage").insertAdjacentHTML("beforeend", `
<section class="settings-card" style="overflow-wrap:anywhere">
  <h3>मेरा खाता</h3><p id="emailLabel"></p>
  <button id="versions" class="secondary">पुराने क्लाउड बैकअप</button>
  <button id="adminPanel" hidden class="secondary">एडमिन डैशबोर्ड</button>
  <button id="logout" class="secondary">लॉग आउट</button>
</section>`);
document.body.insertAdjacentHTML("beforeend", `
<dialog id="cloudPanel" style="overflow-wrap:anywhere">
<button id="closeCloud" class="secondary" style="position:sticky;top:0;margin:0 0 16px">बंद करें</button>
<div id="report"></div></dialog>`);
$("closeCloud").onclick = () => $("cloudPanel").close();
$("retry").onclick = () => location.reload();
function blocked(message) {
  ready = false;
  document.querySelectorAll("dialog[open]").forEach(el => el.close());
  shell.hidden = $("bottomNav").hidden = $("loginForm").hidden = true;
  $("gate").hidden = $("retry").hidden = false;
  $("exitGate").hidden = !auth?.currentUser;
  $("notice").textContent = message;
}
function problem(err) {
  console.error(err.code || err.message);
  return "कनेक्शन या अनुमति जाँचें। " + (err.code || "");
}
async function startCloud() {
  const base = "https://www.gstatic.com/firebasejs/13.5.1/firebase-";
  const [core, login, store] = await Promise.all(
    ["app","auth","firestore"].map(name => import(base + name + ".js"))
  );
  F = store; A = login;
  const app = core.initializeApp(config);
  auth = A.getAuth(app);
  db = F.getFirestore(app);
  await auth.authStateReady();
  account = auth.currentUser;
  $("logout").onclick = $("exitGate").onclick = async () => {
    if (busy) return;
    await A.signOut(auth);
    location.reload();
  };
  A.onAuthStateChanged(auth, next => {
    if (next?.uid !== account?.uid) {
      shell.hidden = true;
      location.reload();
    }
  });
  if (!account) {
    $("notice").textContent = "अपनी डायरी खोलें";
    $("loginForm").hidden = false;
    return;
  }
  $("emailLabel").textContent = account.email;
  ref = F.doc(db,"users",account.uid);
  const snapshot = await F.getDocFromServer(ref);
  if (snapshot.exists()) {
    const row = snapshot.data();
    data = await unpack(row);
    revision = row.rev;
  } else {
    if (!await saveData()) throw new Error("Initial save failed");
  }
  const role = await F.getDocFromServer(F.doc(db,"admins",account.uid));
  $("adminPanel").hidden = role.data()?.enabled !== true;
  ready = true;
  shell.hidden = false;
  $("gate").hidden = true;
  goHome();
  indicate();
  F.onSnapshot(ref,{includeMetadataChanges:true}, snap => {
    if (snap.metadata.hasPendingWrites) return;
    if (snap.metadata.fromCache) {
      if (!busy) $("syncState").textContent = "सर्वर से पुष्टि बाकी है";
      return;
    }
    if (!snap.exists()) return blocked("डायरी उपलब्ध नहीं है।");
    receive(snap.data()).catch(err => blocked(problem(err)));
  }, err => blocked(problem(err)));
}
async function authenticate(kind) {
  const email = $("loginEmail").value.trim();
  const pass = $("loginPass").value;
  if (!$("loginEmail").reportValidity()) return;
  if (kind !== "reset" && !$("loginForm").reportValidity()) return;
  if (kind === "new" && pass.length < 8) {
    $("notice").textContent = "कम से कम 8 अक्षरों का पासवर्ड चुनें।"; return;
  }
  $("loginForm").inert = true;
  try {
    if (kind === "reset") {
      await A.sendPasswordResetEmail(auth,email);
      $("notice").textContent = "यदि खाता मौजूद है, तो ईमेल देखें।";
    } else if (kind === "new") {
      if (confirm("इस ईमेल से नया खाता बनाएँ? " + email))
        await A.createUserWithEmailAndPassword(auth,email,pass);
    } else await A.signInWithEmailAndPassword(auth,email,pass);
  } catch(err) {
    $("notice").textContent = "ईमेल, पासवर्ड और इंटरनेट जाँचें। " + err.code;
  } finally { $("loginForm").inert = false; }
}
$("loginForm").onsubmit = e => {e.preventDefault(); authenticate("login");};
$("register").onclick = () => authenticate("new");
$("resetPass").onclick = () => authenticate("reset");

async function pack(value) {
  if (!validData(value)) throw Error("Invalid diary");
  const blob = new Blob([JSON.stringify(value)]);
  if (blob.size > 16000000) throw Error("Diary size limit");
  const stream = blob.stream().pipeThrough(new CompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  if (bytes.length > 980000) throw Error("Diary size limit");
  return F.Bytes.fromUint8Array(bytes);
}
async function unpack(row) {
  if (!Number.isSafeInteger(row.rev) || row.rev < 1) throw Error("Unknown version");
  const reader = new Blob([row.body.toUint8Array()]).stream()
    .pipeThrough(new DecompressionStream("gzip")).getReader();
  let n = 0;
  const parts = [];
  while (true) {
    const {done,value} = await reader.read();
    if (done) break;
    n += value.length;
    if (n > 16000000) {await reader.cancel(); throw Error("Oversize");}
    parts.push(value);
  }
  const result = JSON.parse(await new Blob(parts).text());
  if (!validData(result)) throw Error("Invalid diary");
  return result;
}
function indicate() {
  $("syncState").textContent = busy ? "सेव हो रहा है… कृपया रुकें" :
    navigator.onLine ? "✓ क्लाउड में सेव है" : "इंटरनेट बंद है • बदलाव सेव नहीं होंगे";
}
function lock(state) {
  busy = state;
  shell.inert = $("bottomNav").inert = state;
  document.querySelectorAll("dialog").forEach(el => el.inert = state);
  indicate();
}
window.addEventListener("offline",indicate);
window.addEventListener("beforeunload",e => {
  if (busy) {e.preventDefault(); e.returnValue = "";}
});
async function receive(row) {
  if (row.rev <= revision) { if (!busy) indicate(); return; }
  if (busy) {pendingRemote = row; return;}
  const incoming = await unpack(row);
  if (row.rev <= revision) return;
  if (busy) {pendingRemote = row; return;}
  if (document.querySelector("dialog[open]") || document.activeElement?.matches("input,select")) {
    alert("दूसरे डिवाइस से बदलाव आया है। अधूरी एंट्री दोबारा भरें।");
    location.reload(); return;
  }
  revision = row.rev;
  data = incoming;
  renderHome();
  if (!$("settingsPage").hidden) renderSettings();
  if (!$("historyPage").hidden) {
    currentCustomer = data.customers.find(c => c.id === currentCustomer?.id);
    if (currentCustomer) renderHistory(); else goHome();
  }
  indicate();
  toast("डायरी अपडेट हो गई।");
}
async function saveData(restore = false) {
  if (busy || !account || auth.currentUser?.uid !== account.uid) return false;
  lock(true);
  const expected = revision;
  const date = today();
  try {
    const body = await pack(data);
    await F.runTransaction(db, async tx => {
      const snap = await tx.get(ref);
      const old = snap.data();
      if ((snap.exists() ? old.rev : 0) !== expected) throw Error("Conflict");
      // Save the previous version on the first write of a new day and before imports.
      if (old && (restore || old.day !== date)) {
        tx.set(F.doc(F.collection(ref,"backups")),{
          rev:old.rev,body:old.body,day:old.day,created:F.serverTimestamp()
        });
      }
      tx.set(ref,{email:account.email,day:date,rev:expected+1,body,updated:F.serverTimestamp()});
    });
    revision = expected + 1;
    return true;
  } catch(err) {
    const message = err.message === "Conflict" ? "दूसरे डिवाइस की डायरी बदल गई है।" :
      err.message === "Diary size limit" ? "डायरी की स्टोरेज सीमा पूरी हुई।" : problem(err);
    blocked("सेव की पुष्टि नहीं हुई। " + message + " दोबारा खोलकर एंट्री जाँचें।");
    return false;
  } finally {
    lock(false);
    const remote = pendingRemote;
    pendingRemote = null;
    if (remote && ready) setTimeout(() => receive(remote).catch(err=>blocked(problem(err))),0);
  }
}
function line(parent, tag, message) {
  const el = document.createElement(tag);
  el.textContent = message;
  parent.append(el);
  return el;
}
function panel(title) {
  const root = $("report");
  root.replaceChildren();
  line(root,"h3",title);
  $("cloudPanel").showModal();
  return root;
}
$("versions").onclick = async () => {
  const root = panel("पिछले 30 बैकअप");
  try {
    const snaps = await F.getDocsFromServer(F.query(F.collection(ref,"backups"),
      F.orderBy("created","desc"), F.limit(30)));
    if (snaps.empty) line(root,"p","अभी कोई पुराना बैकअप नहीं है।");
    snaps.forEach(snap => {
      const row = snap.data();
      const btn = line(root,"button",row.day + " · संस्करण " + row.rev + " वापस लाएँ");
      btn.className = "secondary";
      btn.onclick = async () => {
        const previous = revision;
        try {
          const restored = await unpack(row);
          if (busy || revision !== previous || !$("cloudPanel").open) return;
          if (!confirm("इस बैकअप से पूरी डायरी बदलें? " + restored.customers.length + " ग्राहक")) return;
          data = restored;
          if (await saveData(true)) location.reload();
        } catch {alert("बैकअप नहीं खुला।");}
      };
    });
  } catch(err) {line(root,"p",problem(err));}
};
$("adminPanel").onclick = async () => {
  const root = panel("एडमिन • केवल देखने के लिए");
  try {
    const list = await F.getDocsFromServer(F.collection(db,"users"));
    line(root,"p","डायरी की संख्या • " + list.size);
    line(root,"small","राशि दर्ज भाव से निकाली गई है। बिना भाव का दूध शामिल नहीं है।");
    for (const snap of list.docs) {
      const row = snap.data();
      const group = document.createElement("details");
      group.className = "settings-card";
      root.append(group);
      const heading = line(group,"summary",String(row.email || snap.id));
      line(group,"small","UID " + snap.id);
      try {
        const diary = await unpack(row);
        heading.textContent = (diary.owner || "डायरी") + " · " + String(row.email || snap.id);
        const clients = new Map(diary.customers.map(c=>[c.id,c]));
        const totals = new Map();
        let liters = 0, sales = 0;
        const log = document.createElement("details");
        line(log,"summary","दैनिक एंट्री");
        for (const [key,r] of Object.entries(diary.records).sort().reverse()) {
          const [id,date] = key.split("_");
          const c = clients.get(id);
          const cycle = Math.floor(difference(c.start,date)/30);
          const rate = diary.prices[id+"_"+cycle];
          let label = r.status === "skipped" ? "दूध नहीं लिया" : "बाकी";
          if (r.status === "delivered") {
            const qty = r.ml/1000;
            const cost = qty*(rate ?? 0);
            liters += qty; sales += cost;
            const month = date.slice(0,7);
            totals.set(month,(totals.get(month)||0)+cost);
            label = milk(r.ml) + " · " + (rate == null ? "भाव बाकी" : money(cost));
          }
          line(log,"p",[date,c.name,shiftName(c.shift),label].join(" · "));
        }
        line(group,"p",clients.size+" ग्राहक · "+Number(liters.toFixed(3))+" L · "+money(sales));
        for (const [month,total] of totals) line(group,"p",month+" · "+money(total));
        const names = document.createElement("details");
        line(names,"summary","ग्राहक");
        for (const c of clients.values()) line(names,"p",c.name+" · "+shiftName(c.shift)+" · "+(c.archived?"पुराने":milk(regularQuantity(c,today()))));
        group.append(names,log);
      } catch {line(group,"p","डायरी नहीं खुली।");}
    }
  } catch(err) {line(root,"p",problem(err));}
};
startCloud().catch(err => blocked(problem(err)));

})();
