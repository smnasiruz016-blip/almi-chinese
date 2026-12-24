// RR-398 · the AlmiWorld family footer (the same columns and links as almiworld.com), from the one generated kit
// (src/lib/almiworld-family.ts + src/components/almiworld/, made by almiworld-site/tools/make-family-kit.mjs). No eBooks, no old
// WordPress links. AlmiChinese's own links sit in one row under the columns.
import { AlmiWorldFooter } from "@/components/almiworld/AlmiWorldFooter";

export function GlobalFooter() {
  return (
    <AlmiWorldFooter
      own={[
        { label: "AlmiChinese", href: "/" },
        { label: "Practice", href: "/practice" },
        { label: "About HSK 3.0", href: "/hsk-3-0" },
        { label: "Pricing", href: "/pricing" },
      ]}
    />
  );
}
