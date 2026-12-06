/**
 * JBiker Central — Copyright © 2026 Jhon Zarate.
 * Desarrollador principal: Jhon Zarate.
 * pwa.js — application pwa module.
 */

let jbInstallPrompt=null;
const installAppButton=document.getElementById("install-app");
window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();jbInstallPrompt=event;installAppButton.classList.add("ready")});
window.addEventListener("appinstalled",()=>{installAppButton.textContent="App instalada";installAppButton.disabled=true});
installAppButton.addEventListener("click",async()=>{if(jbInstallPrompt){jbInstallPrompt.prompt();const choice=await jbInstallPrompt.userChoice;if(choice.outcome==="accepted"){installAppButton.textContent="App instalada"}jbInstallPrompt=null;return}
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent),form=document.getElementById("form"),bg=document.getElementById("bg"),title=document.getElementById("modal-title");
title.textContent="Instalar JBiker Central";form.className="install-help";
form.innerHTML=ios?'<p>Agrega JBiker Central a la pantalla de inicio de tu iPhone:</p><ol><li>Abre esta página en Safari.</li><li>Toca <b>Compartir</b>.</li><li>Elige <b>Añadir a pantalla de inicio</b>.</li><li>Activa <b>Abrir como app web</b> y toca <b>Añadir</b>.</li></ol>':'<p>Desde el menú de tu navegador, elige <b>Instalar app</b> o <b>Añadir a pantalla de inicio</b>. Después, abre JBiker Central desde el icono del teléfono.</p>';
form.innerHTML+='<div class="actions"><button type="button" class="btn light" id="close-install">Cerrar</button></div>';bg.classList.add("open");document.getElementById("close-install").onclick = closeModal});
if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(()=>{}))}
