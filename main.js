const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");

const STORAGE_DIR = path.join(app.getPath("home"), ".kopi-assistance");
const CONVERSATIONS_FILE = path.join(STORAGE_DIR, "conversations.json");
const SETTINGS_FILE = path.join(STORAGE_DIR, "settings.json");
const AGENTS_FILE = path.join(STORAGE_DIR, "agents.json");

function ensureStorageDir() {
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }
}

function readJsonFile(filePath, defaultValue) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, "utf8"));
    }
  } catch (e) {
    console.error("Error reading file:", filePath, e.message);
  }
  return defaultValue;
}

function writeJsonFile(filePath, data) {
  ensureStorageDir();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    title: "Kopi Assistance",
    icon: path.join(__dirname, "icon.png"),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });

  win.loadFile("claude-chat.html");
  win.setMenuBarVisibility(false);
}

ipcMain.handle("load-conversations", () => readJsonFile(CONVERSATIONS_FILE, {}));

ipcMain.handle("save-conversations", (_, data) => {
  writeJsonFile(CONVERSATIONS_FILE, data);
});

ipcMain.handle("load-settings", () => readJsonFile(SETTINGS_FILE, {}));

ipcMain.handle("save-settings", (_, data) => {
  writeJsonFile(SETTINGS_FILE, data);
});

ipcMain.handle("load-agents", () => readJsonFile(AGENTS_FILE, {}));

ipcMain.handle("save-agents", (_, data) => {
  writeJsonFile(AGENTS_FILE, data);
});

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
