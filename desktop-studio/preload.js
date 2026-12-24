const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('DYNA_STUDIO_DESKTOP', { platform: process.platform });
