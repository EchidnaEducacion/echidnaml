// All of the Node.js APIs are available in the preload process.
// It has the same sandbox as a Chrome extension.
const { ipcRenderer } = require('electron')


window.addEventListener('DOMContentLoaded', () => {
  const counter = document.getElementById('counter')
  ipcRenderer.on('update-counter', (_event, value) => {
    const oldValue = Number(counter.innerText)
    const newValue = oldValue + value
    counter.innerText = newValue
  })
})

window.addEventListener('DOMContentLoaded', () => {
  const replaceText = (selector, text) => {
    const element = document.getElementById(selector)
    if (element) element.innerText = text
  }

  for (const type of ['chrome', 'node', 'electron']) {
    replaceText(`${type}-version`, process.versions[type])
  }

  const buttonEchidna = document.getElementById('buttonEchidna');
  const notificationEchidnaNoConnected = document.getElementById('notificationEchidnaNoConnected');
  notificationEchidnaNoConnected.hidden = true;

  ipcRenderer.on('echidnalink-status', (_event, value) => {
    console.log(buttonEchidna);
    if (value == "1") {
      buttonEchidna.classList.remove("is-danger");
      buttonEchidna.classList.add("is-success");
      buttonEchidna.innerHTML = "Echidna conectado!";
      notificationEchidnaNoConnected.hidden = true;
    }else{
      notificationEchidnaNoConnected.hidden = false;
    }
  })


  notificationEchidnaNoConnected.hidden = echidnalinkOn;
})
