const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('DYNAWAVE_DESKTOP', { platform: process.platform });
