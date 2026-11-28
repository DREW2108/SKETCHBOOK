/* =====================================================
   SKETCHBOOK
   APPLICATION JAVASCRIPT
   Version 1.1.0
===================================================== */


/* =====================================================
   DATABASE
===================================================== */

const DB_NAME = "SketchbookDatabase";
const DB_VERSION = 1;

let db;

let sketches = [];
let inspirations = [];

let currentSketchId = null;
let currentFilter = "all";

let selectedImage = null;

const $ = (selector) => document.querySelector(selector);

const $$ = (selector) => document.querySelectorAll(selector);


/* =====================================================
   INITIALIZATION
===================================================== */

document.addEventListener("DOMContentLoaded", async () => {

    try {

        await openDatabase();

        await refreshData();

        initializeNavigation();
        initializeUpload();
        initializeSketchForm();
        initializeMoodboard();
        initializeGallery();
        initializeSettings();
        initializeModal();

        initializeDate();

        applyTheme(
            localStorage.getItem("sketchbook-theme") || "dark"
        );

        applyGalleryLayout(
            localStorage.getItem("sketchbook-layout") || "masonry"
        );

        if (window.lucide) {
            lucide.createIcons();
        }

    } catch (error) {

        console.error("SKETCHBOOK initialization error:", error);

        showToast("Could not initialize the application.");

    }

});


/* =====================================================
   INDEXED DB
===================================================== */

function openDatabase() {

    return new Promise((resolve, reject) => {

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {

            const database = event.target.result;

            if (!database.objectStoreNames.contains("sketches")) {

                const sketchStore = database.createObjectStore(
                    "sketches",
                    {
                        keyPath: "id",
                        autoIncrement: true
                    }
                );

                sketchStore.createIndex(
                    "createdAt",
                    "createdAt",
                    { unique: false }
                );

            }

            if (!database.objectStoreNames.contains("inspirations")) {

                database.createObjectStore(
                    "inspirations",
                    {
                        keyPath: "id",
                        autoIncrement: true
                    }
                );

            }

        };

        request.onsuccess = () => {

            db = request.result;

            db.onversionchange = () => {
                db.close();
                showToast("Database updated. Reload the page.");
            };

            resolve(db);

        };

        request.onerror = () => {
            reject(request.error);
        };

    });

}


/* =====================================================
   DATABASE HELPERS
===================================================== */

function getAll(storeName) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(storeName, "readonly");

        const store = transaction.objectStore(storeName);

        const request = store.getAll();

        request.onsuccess = () => resolve(request.result || []);

        request.onerror = () => reject(request.error);

    });

}


function addItem(storeName, item) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(storeName, "readwrite");

        const request = transaction.objectStore(storeName).add(item);

        request.onsuccess = () => resolve(request.result);

        request.onerror = () => reject(request.error);

    });

}


function updateItem(storeName, item) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(storeName, "readwrite");

        const request = transaction.objectStore(storeName).put(item);

        request.onsuccess = () => resolve(request.result);

        request.onerror = () => reject(request.error);

    });

}


function deleteItem(storeName, id) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(storeName, "readwrite");

        const request = transaction.objectStore(storeName).delete(id);

        request.onsuccess = () => resolve();

        request.onerror = () => reject(request.error);

    });

}


function clearStore(storeName) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(storeName, "readwrite");

        const request = transaction.objectStore(storeName).clear();

        request.onsuccess = () => resolve();

        request.onerror = () => reject(request.error);

    });

}


/* =====================================================
   REFRESH DATA
===================================================== */

async function refreshData() {

    sketches = await getAll("sketches");

    inspirations = await getAll("inspirations");

    sketches.sort((a, b) => {
        return new Date(b.createdAt) - new Date(a.createdAt);
    });

    renderHome();

    renderGallery();

    renderMoodboard();

    updateStorageInfo();

    updateAboutInfo();

    refreshIcons();

}


/* =====================================================
   NAVIGATION
===================================================== */

function initializeNavigation() {

    $$(".nav-item").forEach(button => {

        button.addEventListener("click", () => {

            const screen = button.dataset.screen;

            navigateTo(screen);

        });

    });

    $$("[data-go]").forEach(button => {

        button.addEventListener("click", () => {

            navigateTo(button.dataset.go);

        });

    });

    $("#header-add").addEventListener("click", () => {
        navigateTo("add");
    });

    $("#quick-add").addEventListener("click", () => {
        navigateTo("add");
    });

}


function navigateTo(screenName) {

    const target = $(`#${screenName}-screen`);

    if (!target) return;

    $$(".screen").forEach(screen => {
        screen.classList.remove("active");
    });

    target.classList.add("active");

    $$(".nav-item").forEach(button => {

        button.classList.toggle(
            "active",
            button.dataset.screen === screenName
        );

    });

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

    refreshIcons();

}


/* =====================================================
   DATE
===================================================== */

function initializeDate() {

    const date = new Date();

    $("#current-date").textContent = date.toLocaleDateString(
        "en-US",
        {
            weekday: "long",
            month: "long",
            day: "numeric"
        }
    );

    $("#sketch-date").value = date.toISOString().split("T")[0];

}


/* =====================================================
   HOME
===================================================== */

function renderHome() {

    $("#home-total").textContent = sketches.length;

    $("#home-favorites").textContent = sketches.filter(
        sketch => sketch.favorite
    ).length;

    const container = $("#home-gallery");

    container.innerHTML = "";

    const recent = sketches.slice(0, 4);

    if (!recent.length) {

        container.innerHTML = emptyState(
            "No sketches yet",
            "Your creative journey starts here."
        );

        return;

    }

    recent.forEach(sketch => {

        container.appendChild(createSketchCard(sketch));

    });

    refreshIcons();

}


/* =====================================================
   SKETCH CARDS
===================================================== */

function createSketchCard(sketch) {

    const card = document.createElement("article");

    card.className = "sketch-card";

    const image = document.createElement("img");

    image.className = "sketch-card-image";

    image.src = URL.createObjectURL(sketch.image);

    image.alt = sketch.title || "Sketch";

    image.loading = "lazy";

    const content = document.createElement("div");

    content.className = "sketch-card-content";

    const category = document.createElement("span");

    category.className = "sketch-card-category";

    category.textContent = sketch.category || "Other";

    const title = document.createElement("h4");

    title.textContent = sketch.title || "Untitled";

    const date = document.createElement("p");

    date.textContent = formatDate(sketch.date);

    content.append(category, title, date);

    card.append(image, content);

    if (sketch.favorite) {

        const favorite = document.createElement("span");

        favorite.className = "sketch-favorite";

        favorite.innerHTML = '<i data-lucide="heart"></i>';

        card.appendChild(favorite);

    }

    card.addEventListener("click", () => {
        openDetail(sketch.id);
    });

    return card;

}


/* =====================================================
   GALLERY
===================================================== */

function initializeGallery() {

    $("#search-sketches").addEventListener("input", renderGallery);

    $("#category-filters").addEventListener("click", event => {

        const button = event.target.closest("[data-filter]");

        if (!button) return;

        currentFilter = button.dataset.filter;

        $$(".filter-chip").forEach(chip => {
            chip.classList.toggle("active", chip === button);
        });

        renderGallery();

    });

}


function renderGallery() {

    const container = $("#sketch-gallery");

    const search = $("#search-sketches").value.toLowerCase().trim();

    container.innerHTML = "";

    const filtered = sketches.filter(sketch => {

        const matchesSearch =
            (sketch.title || "").toLowerCase().includes(search) ||
            (sketch.description || "").toLowerCase().includes(search);

        const matchesCategory =
            currentFilter === "all" ||
            sketch.category === currentFilter;

        return matchesSearch && matchesCategory;

    });

    $("#gallery-count").textContent =
        `${filtered.length} sketches`;

    $("#gallery-layout-label").textContent =
        localStorage.getItem("sketchbook-layout") === "grid"
            ? "Grid"
            : "Masonry";

    if (!filtered.length) {

        container.innerHTML = emptyState(
            "Nothing found",
            "Try another search or save a new sketch."
        );

        return;

    }

    filtered.forEach(sketch => {

        container.appendChild(createSketchCard(sketch));

    });

    refreshIcons();

}


/* =====================================================
   UPLOAD
===================================================== */

function initializeUpload() {

    const input = $("#sketch-image");

    const area = $("#upload-area");

    area.addEventListener("click", event => {

        if (event.target.closest("#remove-preview")) return;

        input.click();

    });

    input.addEventListener("change", () => {

        const file = input.files[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {

            showToast("Please select an image.");

            input.value = "";

            return;

        }

        if (file.size > 25 * 1024 * 1024) {

            showToast("Image must be smaller than 25 MB.");

            input.value = "";

            return;

        }

        selectedImage = file;

        const preview = $("#image-preview");

        preview.src = URL.createObjectURL(file);

        preview.hidden = false;

        $("#upload-placeholder").hidden = true;

        $("#remove-preview").classList.add("visible");

    });

    $("#remove-preview").addEventListener("click", event => {

        event.stopPropagation();

        resetUpload();

    });

}


function resetUpload() {

    selectedImage = null;

    $("#sketch-image").value = "";

    $("#image-preview").src = "";

    $("#image-preview").hidden = true;

    $("#upload-placeholder").hidden = false;

    $("#remove-preview").classList.remove("visible");

}


/* =====================================================
   CREATE SKETCH
===================================================== */

function initializeSketchForm() {

    $("#sketch-form").addEventListener("submit", async event => {

        event.preventDefault();

        if (!selectedImage) {

            showToast("Select an image first.");

            return;

        }

        const title = $("#sketch-title").value.trim();

        if (!title) {

            showToast("Enter a title.");

            return;

        }

        const sketch = {

            title,

            category: $("#sketch-category").value,

            date: $("#sketch-date").value,

            description: $("#sketch-description").value.trim(),

            favorite: $("#sketch-favorite").checked,

            image: selectedImage,

            createdAt: new Date().toISOString()

        };

        try {

            await addItem("sketches", sketch);

            $("#sketch-form").reset();

            resetUpload();

            initializeDate();

            await refreshData();

            navigateTo("sketches");

            showToast("Sketch saved successfully.");

        } catch (error) {

            console.error(error);

            showToast("Could not save your sketch.");

        }

    });

}


/* =====================================================
   DETAIL MODAL
===================================================== */

function initializeModal() {

    $("#close-modal").addEventListener("click", closeDetail);

    $("#detail-modal").addEventListener("click", event => {

        if (event.target.id === "detail-modal") {
            closeDetail();
        }

    });

    $("#detail-favorite").addEventListener("click", toggleFavorite);

    $("#detail-delete").addEventListener("click", deleteCurrentSketch);

    document.addEventListener("keydown", event => {

        if (event.key === "Escape") {
            closeDetail();
        }

    });

}


function openDetail(id) {

    const sketch = sketches.find(item => item.id === id);

    if (!sketch) return;

    currentSketchId = id;

    $("#detail-image").src = URL.createObjectURL(sketch.image);

    $("#detail-title").textContent = sketch.title;

    $("#detail-category").textContent = sketch.category || "Other";

    $("#detail-date").textContent = formatDate(sketch.date);

    $("#detail-description").textContent =
        sketch.description || "No description available.";

    $("#detail-favorite").innerHTML = sketch.favorite
        ? '<i data-lucide="heart" fill="currentColor"></i>'
        : '<i data-lucide="heart"></i>';

    $("#detail-modal").classList.add("show");

    refreshIcons();

}


function closeDetail() {

    $("#detail-modal").classList.remove("show");

    $("#detail-image").src = "";

    currentSketchId = null;

}


async function toggleFavorite() {

    const sketch = sketches.find(item => item.id === currentSketchId);

    if (!sketch) return;

    sketch.favorite = !sketch.favorite;

    await updateItem("sketches", sketch);

    await refreshData();

    openDetail(sketch.id);

    showToast(
        sketch.favorite
            ? "Added to favorites."
            : "Removed from favorites."
    );

}


async function deleteCurrentSketch() {

    if (!currentSketchId) return;

    const confirmed = confirm(
        "Are you sure you want to delete this sketch?"
    );

    if (!confirmed) return;

    await deleteItem("sketches", currentSketchId);

    closeDetail();

    await refreshData();

    showToast("Sketch deleted.");

}


/* =====================================================
   MOODBOARD
===================================================== */

function initializeMoodboard() {

    $("#add-inspiration").addEventListener("click", () => {

        $("#inspiration-image").click();

    });

    $("#inspiration-image").addEventListener("change", async event => {

        const file = event.target.files[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {

            showToast("Please select an image.");

            event.target.value = "";

            return;

        }

        if (file.size > 25 * 1024 * 1024) {

            showToast("Image must be smaller than 25 MB.");

            event.target.value = "";

            return;

        }

        try {

            await addItem("inspirations", {

                image: file,

                createdAt: new Date().toISOString()

            });

            event.target.value = "";

            await refreshData();

            showToast("Inspiration saved.");

        } catch (error) {

            console.error(error);

            showToast("Could not save inspiration.");

        }

    });

}


function renderMoodboard() {

    const container = $("#moodboard-grid");

    container.innerHTML = "";

    if (!inspirations.length) {

        container.innerHTML = emptyState(
            "Your moodboard is empty",
            "Add images that inspire your creativity."
        );

        return;

    }

    inspirations.forEach(item => {

        const card = document.createElement("article");

        card.className = "inspiration-card";

        const image = document.createElement("img");

        image.src = URL.createObjectURL(item.image);

        image.alt = "Inspiration";

        image.loading = "lazy";

        const remove = document.createElement("button");

        remove.className = "inspiration-delete";

        remove.setAttribute("aria-label", "Delete inspiration");

        remove.innerHTML = '<i data-lucide="x"></i>';

        remove.addEventListener("click", async () => {

            const confirmed = confirm(
                "Delete this inspiration image?"
            );

            if (!confirmed) return;

            await deleteItem("inspirations", item.id);

            await refreshData();

            showToast("Inspiration deleted.");

        });

        card.append(image, remove);

        container.appendChild(card);

    });

    refreshIcons();

}


/* =====================================================
   SETTINGS
===================================================== */

function initializeSettings() {

    const savedTheme =
        localStorage.getItem("sketchbook-theme") || "dark";

    const savedLayout =
        localStorage.getItem("sketchbook-layout") || "masonry";

    $("#theme-select").value = savedTheme;

    $("#gallery-layout").value = savedLayout;

    $("#theme-select").addEventListener("change", event => {

        const theme = event.target.value;

        localStorage.setItem("sketchbook-theme", theme);

        applyTheme(theme);

        showToast("Theme updated.");

    });

    $("#gallery-layout").addEventListener("change", event => {

        const layout = event.target.value;

        localStorage.setItem("sketchbook-layout", layout);

        applyGalleryLayout(layout);

        showToast("Gallery layout updated.");

    });

    $("#export-data").addEventListener("click", exportData);

    $("#import-data").addEventListener("click", () => {

        $("#import-file").click();

    });

    $("#import-file").addEventListener("change", importData);

    $("#clear-data").addEventListener("click", clearAllData);

    updateStorageInfo();

}


function applyTheme(theme) {

    const systemLight = window.matchMedia(
        "(prefers-color-scheme: light)"
    ).matches;

    const activeTheme =
        theme === "system"
            ? (systemLight ? "light" : "dark")
            : theme;

    document.documentElement.dataset.theme = activeTheme;

    const metaTheme = document.querySelector(
        'meta[name="theme-color"]'
    );

    if (metaTheme) {

        metaTheme.content =
            activeTheme === "light" ? "#F4F1FA" : "#09090F";

    }

    if (theme === "system" && !window._sketchbookThemeListener) {

        window._sketchbookThemeListener = true;

        window.matchMedia(
            "(prefers-color-scheme: light)"
        ).addEventListener("change", () => {

            if (localStorage.getItem("sketchbook-theme") === "system") {

                applyTheme("system");

            }

        });

    }

}


function applyGalleryLayout(layout) {

    const containers = [
        $("#home-gallery"),
        $("#sketch-gallery")
    ];

    containers.forEach(container => {

        if (!container) return;

        container.classList.toggle(
            "grid-layout",
            layout === "grid"
        );

    });

    $("#gallery-layout-label").textContent =
        layout === "grid" ? "Grid" : "Masonry";

}


/* =====================================================
   STORAGE INFORMATION
===================================================== */

async function updateStorageInfo() {

    try {

        let appStorage = 0;

        sketches.forEach(sketch => {

            if (sketch.image instanceof Blob) {

                appStorage += sketch.image.size;

            }

        });

        inspirations.forEach(item => {

            if (item.image instanceof Blob) {

                appStorage += item.image.size;

            }

        });

        const usedText = formatBytes(appStorage);

        $("#storage-used").textContent =
            `${usedText} used by SKETCHBOOK`;

        if (navigator.storage && navigator.storage.estimate) {

            const estimate = await navigator.storage.estimate();

            const quota = estimate.quota || 0;

            const usage = estimate.usage || 0;

            $("#storage-info").textContent =
                `${usedText} of artwork stored locally`;

            $("#storage-quota").textContent =
                `Browser usage: ${formatBytes(usage)} / ${formatBytes(quota)}`;

            const percentage = quota > 0
                ? Math.min((usage / quota) * 100, 100)
                : 0;

            $("#storage-progress-bar").style.width =
                `${percentage}%`;

        } else {

            $("#storage-info").textContent =
                `${usedText} stored locally`;

            $("#storage-quota").textContent =
                "Browser quota information unavailable";

            $("#storage-progress-bar").style.width = "0%";

        }

    } catch (error) {

        console.error("Storage information error:", error);

        $("#storage-info").textContent =
            "Storage information unavailable";

    }

}


function formatBytes(bytes) {

    if (!bytes || bytes <= 0) return "0 B";

    const units = ["B", "KB", "MB", "GB"];

    const index = Math.floor(
        Math.log(bytes) / Math.log(1024)
    );

    const value = bytes / Math.pow(1024, index);

    return `${value.toFixed(2)} ${units[index]}`;

}


function updateAboutInfo() {

    const total = sketches.length + inspirations.length;

    $("#about-artwork-count").textContent =
        `${total} saved items`;

}


/* =====================================================
   EXPORT BACKUP
===================================================== */

async function blobToBase64(blob) {

    return new Promise((resolve, reject) => {

        const reader = new FileReader();

        reader.onload = () => {

            const result = reader.result;

            resolve(result.split(",")[1]);

        };

        reader.onerror = () => reject(reader.error);

        reader.readAsDataURL(blob);

    });

}


async function base64ToBlob(base64, mimeType) {

    const response = await fetch(
        `data:${mimeType};base64,${base64}`
    );

    return response.blob();

}


async function exportData() {

    try {

        showToast("Preparing backup...");

        const exportedSketches = [];

        const exportedInspirations = [];

        for (const sketch of sketches) {

            exportedSketches.push({

                title: sketch.title,

                category: sketch.category,

                date: sketch.date,

                description: sketch.description,

                favorite: sketch.favorite,

                createdAt: sketch.createdAt,

                image: await blobToBase64(sketch.image),

                imageType: sketch.image.type || "image/png"

            });

        }

        for (const item of inspirations) {

            exportedInspirations.push({

                createdAt: item.createdAt,

                image: await blobToBase64(item.image),

                imageType: item.image.type || "image/png"

            });

        }

        const backup = {

            app: "SKETCHBOOK",

            version: "1.1.0",

            exportedAt: new Date().toISOString(),

            preferences: {

                theme: localStorage.getItem("sketchbook-theme") || "dark",

                layout: localStorage.getItem("sketchbook-layout") || "masonry"

            },

            sketches: exportedSketches,

            inspirations: exportedInspirations

        };

        const blob = new Blob(
            [JSON.stringify(backup)],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        const date = new Date().toISOString().slice(0, 10);

        link.href = url;

        link.download = `sketchbook-backup-${date}.json`;

        document.body.appendChild(link);

        link.click();

        link.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);

        showToast("Backup exported successfully.");

    } catch (error) {

        console.error("Export error:", error);

        showToast("Could not export backup.");

    }

}


/* =====================================================
   VALIDATE BACKUP
===================================================== */

function validateBackup(data) {

    if (!data || typeof data !== "object") {

        throw new Error("Invalid backup.");

    }

    if (data.app !== "SKETCHBOOK") {

        throw new Error("This is not a SKETCHBOOK backup.");

    }

    if (!Array.isArray(data.sketches)) {

        throw new Error("Invalid sketches data.");

    }

    if (!Array.isArray(data.inspirations)) {

        throw new Error("Invalid inspirations data.");

    }

    if (
        data.sketches.length > 5000 ||
        data.inspirations.length > 5000
    ) {

        throw new Error("Backup contains too many items.");

    }

    for (const sketch of data.sketches) {

        if (
            typeof sketch.title !== "string" ||
            typeof sketch.image !== "string"
        ) {

            throw new Error("Invalid sketch entry.");

        }

    }

    for (const item of data.inspirations) {

        if (typeof item.image !== "string") {

            throw new Error("Invalid inspiration entry.");

        }

    }

}


/* =====================================================
   IMPORT BACKUP
===================================================== */

async function importData(event) {

    const file = event.target.files[0];

    if (!file) return;

    event.target.value = "";

    if (file.size > 150 * 1024 * 1024) {

        showToast("Backup must be smaller than 150 MB.");

        return;

    }

    try {

        const text = await file.text();

        const backup = JSON.parse(text);

        validateBackup(backup);

        const confirmed = confirm(
            `Import ${backup.sketches.length} sketches and ` +
            `${backup.inspirations.length} inspirations?\n\n` +
            "Existing items will be preserved."
        );

        if (!confirmed) return;

        const restoredSketches = [];

        const restoredInspirations = [];

        for (const sketch of backup.sketches) {

            restoredSketches.push({

                title: sketch.title,

                category: sketch.category || "other",

                date: sketch.date || "",

                description: sketch.description || "",

                favorite: Boolean(sketch.favorite),

                createdAt: sketch.createdAt || new Date().toISOString(),

                image: await base64ToBlob(
                    sketch.image,
                    sketch.imageType || "image/png"
                )

            });

        }

        for (const item of backup.inspirations) {

            restoredInspirations.push({

                createdAt: item.createdAt || new Date().toISOString(),

                image: await base64ToBlob(
                    item.image,
                    item.imageType || "image/png"
                )

            });

        }

        await restoreBackupTransaction(
            restoredSketches,
            restoredInspirations
        );

        if (backup.preferences) {

            if (["dark", "light", "system"].includes(
                backup.preferences.theme
            )) {

                localStorage.setItem(
                    "sketchbook-theme",
                    backup.preferences.theme
                );

                $("#theme-select").value =
                    backup.preferences.theme;

                applyTheme(backup.preferences.theme);

            }

            if (["masonry", "grid"].includes(
                backup.preferences.layout
            )) {

                localStorage.setItem(
                    "sketchbook-layout",
                    backup.preferences.layout
                );

                $("#gallery-layout").value =
                    backup.preferences.layout;

                applyGalleryLayout(backup.preferences.layout);

            }

        }

        await refreshData();

        showToast("Backup imported successfully.");

    } catch (error) {

        console.error("Import error:", error);

        showToast(error.message || "Could not import backup.");

    }

}


function restoreBackupTransaction(
    restoredSketches,
    restoredInspirations
) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            ["sketches", "inspirations"],
            "readwrite"
        );

        const sketchStore = transaction.objectStore("sketches");

        const inspirationStore = transaction.objectStore("inspirations");

        restoredSketches.forEach(sketch => {
            sketchStore.add(sketch);
        });

        restoredInspirations.forEach(item => {
            inspirationStore.add(item);
        });

        transaction.oncomplete = () => resolve();

        transaction.onerror = () => reject(transaction.error);

        transaction.onabort = () => reject(
            transaction.error || new Error("Import transaction aborted.")
        );

    });

}


/* =====================================================
   DELETE ALL DATA
===================================================== */

async function clearAllData() {

    const firstConfirmation = confirm(
        "Are you sure you want to delete ALL sketches and inspirations?"
    );

    if (!firstConfirmation) return;

    const secondConfirmation = confirm(
        "This action cannot be undone. Your saved artwork will be permanently deleted."
    );

    if (!secondConfirmation) return;

    try {

        await new Promise((resolve, reject) => {

            const transaction = db.transaction(
                ["sketches", "inspirations"],
                "readwrite"
            );

            transaction.objectStore("sketches").clear();

            transaction.objectStore("inspirations").clear();

            transaction.oncomplete = resolve;

            transaction.onerror = () => reject(transaction.error);

            transaction.onabort = () => reject(transaction.error);

        });

        await refreshData();

        showToast("All data has been deleted.");

    } catch (error) {

        console.error(error);

        showToast("Could not delete data.");

    }

}


/* =====================================================
   UTILITIES
===================================================== */

function formatDate(value) {

    if (!value) return "No date";

    const date = new Date(value + "T00:00:00");

    if (Number.isNaN(date.getTime())) return "No date";

    return date.toLocaleDateString(
        "en-US",
        {
            month: "short",
            day: "numeric",
            year: "numeric"
        }
    );

}


function emptyState(title, description) {

    const container = document.createElement("div");

    container.className = "empty-state";

    const icon = document.createElement("div");

    icon.className = "empty-icon";

    icon.innerHTML = '<i data-lucide="image"></i>';

    const heading = document.createElement("h3");

    heading.textContent = title;

    const paragraph = document.createElement("p");

    paragraph.textContent = description;

    container.append(icon, heading, paragraph);

    return container;

}


function refreshIcons() {

    if (window.lucide) {

        lucide.createIcons();

    }

}


/* =====================================================
   TOAST
===================================================== */

let toastTimeout;

function showToast(message) {

    const toast = $("#toast");

    $("#toast-message").textContent = message;

    toast.classList.add("show");

    clearTimeout(toastTimeout);

    toastTimeout = setTimeout(() => {

        toast.classList.remove("show");

    }, 2800);

}