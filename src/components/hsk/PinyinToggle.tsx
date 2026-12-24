"use client";

import { useEffect, useState } from "react";
import { PINYIN_KEY } from "./pinyin-pref";

/** One switch for the whole site: pinyin above / under the characters, shown or hidden. */
export function PinyinToggle() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    setOn(document.documentElement.getAttribute("data-pinyin") !== "off");
  }, []);
  const flip = () => {
    const next = !on;
    setOn(next);
    document.documentElement.setAttribute("data-pinyin", next ? "on" : "off");
    try {
      localStorage.setItem(PINYIN_KEY, next ? "on" : "off");
    } catch {
      /* private mode: the choice lasts for this page only */
    }
  };
  return (
    <button
      type="button"
      onClick={flip}
      aria-pressed={on}
      className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-almi-ink/15 bg-white px-4 text-sm font-semibold text-almi-ink hover:border-almi-teal"
    >
      <span aria-hidden="true" lang="zh-CN" className="zh">拼音</span> Pinyin: {on ? "shown" : "hidden"}
    </button>
  );
}
