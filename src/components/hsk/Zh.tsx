// Every Chinese string on the site renders through <Zh>: lang="zh-CN" (Simplified-Chinese glyphs), the CJK font stack, and
// the learner's pinyin line (class "py", hidden when pinyin is off). Server component; no state.
import type { Zh as ZhText } from "@/lib/hsk/types";

export function Zh({ text, className = "", block = false, showEn = false }: { text: ZhText; className?: string; block?: boolean; showEn?: boolean }) {
  const Tag = block ? "div" : "span";
  return (
    <Tag lang="zh-CN" className={`zh ${block ? "block" : "inline-block"} ${className}`}>
      {text.pinyin ? (
        <span lang="zh-Latn-pinyin" className="py">
          {text.pinyin}
        </span>
      ) : null}
      <span>{text.zh}</span>
      {showEn && text.en ? (
        <span lang="en" className="block text-sm text-almi-text-muted">
          {text.en}
        </span>
      ) : null}
    </Tag>
  );
}
