// Pinyin show / hide, the learner's choice, kept in localStorage and applied as <html data-pinyin="on|off">.
// globals.css hides every .py line and every ruby <rt> when it is "off". Default: shown.
export const PINYIN_KEY = "almichinese.pinyin";

/** Runs in <head> before paint (see layout.tsx). Plain ES5, no imports, never throws. */
export const PINYIN_BOOT_SCRIPT = `try{var v=localStorage.getItem("${PINYIN_KEY}");document.documentElement.setAttribute("data-pinyin",v==="off"?"off":"on")}catch(e){document.documentElement.setAttribute("data-pinyin","on")}`;
