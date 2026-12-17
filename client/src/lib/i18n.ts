import { useSyncExternalStore } from 'react';
import { TA, TA_PATTERNS } from './ta';

/**
 * English / Tamil switch. English is the source; Tamil is swapped into the rendered text nodes and a few
 * attributes, so components stay unchanged and switching never resets what someone has typed.
 * Text without an entry in ta.ts simply stays in English. Mark anything that must not change with data-no-translate.
 */
export type Lang = 'en' | 'ta';

const KEY = 'dhaanam-lang';
const ATTRS = ['placeholder', 'aria-label', 'title'];
const SKIP = 'script,style,textarea,[data-no-translate]';
type Record_ = { en: string; out: string };
const texts = new WeakMap<Node, Record_>();
const attrs = new WeakMap<Element, Map<string, Record_>>();
const listeners = new Set<() => void>();

const read = (): Lang => { try { return localStorage.getItem(KEY) === 'ta' ? 'ta' : 'en'; } catch { return 'en'; } };
let lang: Lang = read();

export function translate(source: string, to: Lang = lang): string {
  if (to === 'en') return source;
  const clean = source.replace(/\s+/g, ' ').trim();
  if (!clean) return source;
  let found: string | undefined = Object.prototype.hasOwnProperty.call(TA, clean) ? TA[clean] : undefined;
  if (found === undefined) {
    const rule = TA_PATTERNS.find(([re]) => re.test(clean));
    if (rule) found = clean.replace(rule[0], rule[1]);
  }
  if (found === undefined) return source;
  return source.match(/^\s*/)![0] + found + source.match(/\s*$/)![0];
}

/** Translate one value, remembering the English so it can be restored. */
function swap(current: string, previous: Record_ | undefined): Record_ {
  // If the value is not what we last wrote, React has rendered new English text.
  const en = previous && current === previous.out ? previous.en : current;
  return { en, out: translate(en) };
}

function textNode(node: Node) {
  if (node.parentElement?.closest(SKIP)) return;
  const value = node.nodeValue ?? '';
  const next = swap(value, texts.get(node));
  texts.set(node, next);
  if (next.out !== value) node.nodeValue = next.out;
}

function element(el: Element) {
  if (el.closest('[data-no-translate]')) return;
  for (const name of ATTRS) {
    const value = el.getAttribute(name);
    if (value === null) continue;
    let map = attrs.get(el);
    if (!map) attrs.set(el, (map = new Map()));
    const next = swap(value, map.get(name));
    map.set(name, next);
    if (next.out !== value) el.setAttribute(name, next.out);
  }
}

function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) return textNode(root);
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  element(root as Element);
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = it.nextNode(); n; n = it.nextNode()) (n.nodeType === Node.TEXT_NODE ? textNode(n) : element(n as Element));
}

export function setLang(next: Lang) {
  lang = next;
  try { localStorage.setItem(KEY, next); } catch { /* private mode: the choice lasts for this visit */ }
  document.documentElement.lang = next;
  walk(document.body);
  listeners.forEach((l) => l());
}

/** Call once at start-up: applies the saved language and keeps newly rendered content translated. */
export function startI18n() {
  const observer = new MutationObserver((changes) => {
    for (const c of changes) {
      if (c.type === 'childList') c.addedNodes.forEach(walk);
      else if (c.type === 'characterData') textNode(c.target);
      else element(c.target as Element);
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  setLang(lang);
  return () => observer.disconnect();
}

export const useLang = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => lang);
