import { mountStoryAssist } from './ui.js';
const ready=()=>mountStoryAssist();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
