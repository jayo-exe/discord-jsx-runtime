import type { ComponentResult } from "./types.js";
/** Mark a hand-authored Discord component so payload validation skips its subtree. */
export declare function RawComponent<T extends object>(component: T): ComponentResult;
export declare function isRawComponent(component: unknown): boolean;
export declare function validateMessageComponents(components: readonly ComponentResult[]): void;
export declare function validateModalComponents(customId: string, title: string, components: readonly ComponentResult[]): void;
//# sourceMappingURL=validation.d.ts.map