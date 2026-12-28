const { contextBridge, ipcRenderer: i } = require('electron');
const api = { passo: f => i.on('passo', (e, v) => f(v)) }; for (const n of ['estado', 'aberto', 'escolher', 'instalar', 'remover', 'registo', 'abrir', 'sair']) api[n] = a => i.invoke(n, a);
contextBridge.exposeInMainWorld('api', api);
