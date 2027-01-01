import {boot} from './film.js';
boot(window.LOGO).catch(e=>{console.log('BOOT',e.stack);window.ready=-1});
