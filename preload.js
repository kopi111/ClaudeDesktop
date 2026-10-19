const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  loadConversations: () => ipcRenderer.invoke("load-conversations"),
  saveConversations: (data) => ipcRenderer.invoke("save-conversations", data),
  loadSettings: () => ipcRenderer.invoke("load-settings"),
  saveSettings: (data) => ipcRenderer.invoke("save-settings", data),
  loadAgents: () => ipcRenderer.invoke("load-agents"),
  saveAgents: (data) => ipcRenderer.invoke("save-agents", data),
});
