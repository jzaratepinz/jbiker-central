/**
 * JBiker Central — Copyright © 2026 Jhon Zarate.
 * Desarrollador principal: Jhon Zarate.
 * ui-controls.js — application ui-controls module.
 */

document.getElementById("bg").addEventListener("click",e=>{if(e.target===e.currentTarget)closeModal()});document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeModal();document.querySelector(".side").classList.remove("open")}});const menu=document.getElementById("menu-toggle"),side=document.querySelector(".side");menu.addEventListener("click",()=>{const opened=side.classList.toggle("open");menu.setAttribute("aria-expanded",String(opened))});document.querySelector(".nav").addEventListener("click",()=>{side.classList.remove("open");menu.setAttribute("aria-expanded","false")});document.getElementById("home-logo").addEventListener("click",()=>{go("inicio");side.classList.remove("open");menu.setAttribute("aria-expanded","false")});document.addEventListener("click",e=>{if(!side.contains(e.target)&&e.target!==menu){side.classList.remove("open");menu.setAttribute("aria-expanded","false")}});
