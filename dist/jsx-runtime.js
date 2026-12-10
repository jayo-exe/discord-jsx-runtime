export function Fragment(props) {
    if (props.if === false)
        return [];
    const result = [];
    const pending = [props.children];
    while (pending.length) {
        const child = pending.pop();
        if (child == null || typeof child === "boolean")
            continue;
        if (Array.isArray(child)) {
            for (let index = child.length - 1; index >= 0; index--)
                pending.push(child[index]);
        }
        else {
            result.push(child);
        }
    }
    return result;
}
export function jsx(type, props) {
    return type(props ?? {});
}
export const jsxs = jsx;
//# sourceMappingURL=jsx-runtime.js.map