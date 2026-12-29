type Child = Node | string | null | false
type Attrs = Record<string, string | boolean | ((e: Event) => void)>

/** Crea un elemento; los textos entran siempre como texto, nunca como HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]):
  HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) {
    if (typeof value === 'function') el.addEventListener(key, value)
    else if (key === 'testid') el.dataset.testid = value as string
    else if (value !== false) el.setAttribute(key, value === true ? '' : value)
  }
  el.append(...children.filter((c): c is Node | string => !!c))
  return el
}
