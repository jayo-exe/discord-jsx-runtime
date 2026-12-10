import type { ComponentProps, ComponentFunction, JSXElement } from "./types.js";
export declare function Fragment(props: ComponentProps): (JSXElement | string)[];
export declare function jsx(type: ComponentFunction, props: ComponentProps | null): JSXElement;
export declare const jsxs: typeof jsx;
export declare namespace JSX {
    type Element = JSXElement | string | (JSXElement | string)[];
    interface IntrinsicElements {
    }
}
//# sourceMappingURL=jsx-runtime.d.ts.map