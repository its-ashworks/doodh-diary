const $ = id => document.getElementById(id);

const STORAGE_KEY = "doodhDiary_v1";

const DAY = 86400000;

let shift = new Date().getHours() < 15
    ? "morning"
    : "evening";

let selectedDate = today();

let currentCustomer = null;
let editingCustomer = null;
let cycleIndex = 0;
let toastTimer;
let storageBlocked = false;

function emptyData() {
    return {
        version: 1,
        owner: "",
        customers: [],
        records: {},
        prices: {}
    };
}

let data = loadData();

function loadData() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (!saved) return emptyData();

        const parsed = JSON.parse(saved);

        if (!validData(parsed)) {
            throw new Error("Invalid diary");
        }

        return parsed;

    } catch {
        storageBlocked = true;

        alert(
            "पुराना डेटा नहीं खुल पाया। बैकअप वापस लाएँ।"
        );

        return emptyData();
    }
}

function saveData() {
    if (storageBlocked) {
        alert("डेटा सेव नहीं हो सकता। पहले बैकअप वापस लाएँ।");
        return false;
    }

    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(data)
        );

        return true;

    } catch {
        alert(
            "डेटा सेव नहीं हुआ। फोन की स्टोरेज और ब्राउज़र सेटिंग्स जाँचें।"
        );

        data = loadData();

        return false;
    }
}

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
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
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

$("customerList").addEventListener("click", event => {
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

    if (!saveData()) {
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

$("customerForm").onsubmit = event => {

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

    if (!saveData()) return;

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

$("saveOwner").onclick = () => {

    data.owner = $("ownerInput").value.trim();

    if (saveData()) {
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

$("settingsPage").addEventListener("click", event => {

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

    if (saveData()) {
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

$("savePrice").onclick = () => {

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

    if (saveData()) {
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

    if (storageBlocked) {
        alert("पुराना डेटा नहीं खुल पाया।");
        return;
    }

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

        const restored = JSON.parse(await file.text());

        if (!validData(restored)) {
            throw new Error("Invalid backup");
        }

        const approved = confirm(
            "मौजूदा डायरी की जगह बैकअप का डेटा आ जाएगा। जारी रखें?"
        );

        if (!approved) return;

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(restored)
        );

        data = restored;

        storageBlocked = false;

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

/* OFFLINE SUPPORT */

if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {

        navigator.serviceWorker.register("./sw.js")
            .catch(error => {
                console.error("Offline setup failed", error);
            });
    });
}

renderHome();