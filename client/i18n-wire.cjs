const fs = require('fs');
const edit = (p, pairs) => {
  let s = fs.readFileSync(p, 'utf8'); const crlf = s.includes('\r\n'); s = s.replace(/\r\n/g, '\n');
  for (const [a, b] of pairs) { if (!s.includes(a)) throw new Error(p + ' missing ' + a.slice(0, 80)); s = s.replace(a, () => b); }
  fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
};
const L = 'src/components/layout/layouts.tsx';
edit(L, [
  ["import { Skeleton } from '@/components/ui/primitives';", "import { LangToggle } from '@/components/ui/lang-toggle';\nimport { Skeleton } from '@/components/ui/primitives';"],
  ['<div className="flex items-center gap-1.5">\n            {user ? (', '<div className="flex items-center gap-1.5">\n            <LangToggle />\n            {user ? ('],
  ['<div className="flex items-center gap-2">{notificationsPath', '<div className="flex items-center gap-2"><LangToggle />{notificationsPath'],
  ['pl-6 pr-2.5 shadow-card', 'pl-3 pr-2 shadow-card sm:pl-6 sm:pr-2.5'],
  ['className="h-11 sm:h-14" />', 'className="h-9 min-[360px]:h-11 sm:h-14" />'],
  ['<div className="flex items-center gap-1.5">\n            <LangToggle />', '<div className="flex items-center gap-1.5">\n            <LangToggle />'],
]);
edit('src/main.tsx', [["import", "import { startI18n } from '@/lib/i18n';\nimport"]]);
let m = fs.readFileSync('src/main.tsx', 'utf8').trimEnd() + '\n\nstartI18n();\n'; fs.writeFileSync('src/main.tsx', m);
edit('index.html', [['&family=Oswald', '&family=Noto+Sans+Tamil:wght@400;500;600;700&family=Oswald']]);
edit('tailwind.config.js', [
  ["sans: ['\"Schibsted Grotesk\"', ", "sans: ['\"Schibsted Grotesk\"', '\"Noto Sans Tamil\"', "],
  ["display: ['\"Schibsted Grotesk\"', ", "display: ['\"Schibsted Grotesk\"', '\"Noto Sans Tamil\"', "],
  ["head: ['Oswald', ", "head: ['Oswald', '\"Noto Sans Tamil\"', "],
]);
fs.appendFileSync('src/index.css', "\n/* Tamil: no letter-spacing (it breaks the script), taller lines and smaller headlines */\nhtml[lang='ta'] * { letter-spacing: normal !important; }\nhtml[lang='ta'] :is(h1, h2, h3) { line-height: 1.35; overflow-wrap: anywhere; }\nhtml[lang='ta'] h1.font-head { font-size: clamp(1.6rem, 6vw, 2.75rem); }\nhtml[lang='ta'] section h2 { font-size: clamp(1.35rem, 5vw, 2rem); }\n");
