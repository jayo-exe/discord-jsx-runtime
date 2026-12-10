import type { ComponentProps, ComponentFunction, JSXElement } from "./types.js"

export function Fragment(props: ComponentProps): (JSXElement | string)[] {
  if(props.if === false) return []
  const result: (JSXElement | string)[] = []
  const pending: unknown[] = [props.children]

  while (pending.length) {
    const child = pending.pop()
    if (child == null || typeof child === "boolean") continue
    if (Array.isArray(child)) {
      for (let index = child.length - 1; index >= 0; index--) pending.push(child[index])
    } else {
      result.push(child as JSXElement | string)
    }
  }

  return result
}

export function jsx(
  type: ComponentFunction,
  props: ComponentProps | null
): JSXElement {
  return type(props ?? {})
}

export const jsxs = jsx

export namespace JSX {
  export type Element = JSXElement | string | (JSXElement | string)[]

  export interface IntrinsicElements {}
}
