import { mountStoryAssist } from './ui-011.js';
const ready=()=>mountStoryAssist();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
