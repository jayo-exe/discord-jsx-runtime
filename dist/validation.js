import { ButtonStyle, ComponentType } from "discord-api-types/v10";
const rawComponents = new WeakSet();
/** Mark a hand-authored Discord component so payload validation skips its subtree. */
export function RawComponent(component) {
    rawComponents.add(component);
    return component;
}
export function isRawComponent(component) {
    return typeof component === "object" && component !== null && rawComponents.has(component);
}
function fail(path, message) {
    throw new TypeError(`${path}: ${message}`);
}
function record(value, path) {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        return fail(path, "expected a component object");
    }
    const candidate = value;
    if (typeof candidate.type !== "number")
        return fail(path, "component is missing a numeric type");
    return candidate;
}
function list(value, path) {
    if (!Array.isArray(value))
        return fail(path, "expected an array");
    return value;
}
function requiredString(component, field, path, max) {
    const value = component[field];
    if (typeof value !== "string" || value.length === 0)
        return fail(`${path}.${field}`, "must be a non-empty string");
    if (max !== undefined && value.length > max)
        return fail(`${path}.${field}`, `must be at most ${max} characters`);
    return value;
}
function optionalString(component, field, path, max) {
    const value = component[field];
    if (value !== undefined && (typeof value !== "string" || value.length > max)) {
        return fail(`${path}.${field}`, `must be a string of at most ${max} characters`);
    }
}
function optionalNullableString(component, field, path, max) {
    if (component[field] === null)
        return;
    optionalString(component, field, path, max);
}
function integerRange(value, field, path, min, max) {
    if (!Number.isInteger(value) || value < min || value > max) {
        fail(`${path}.${field}`, `must be an integer from ${min} to ${max}`);
    }
}
function arrayLength(value, path, min, max) {
    if (value.length < min || value.length > max)
        fail(path, `must contain from ${min} to ${max} items`);
}
function componentName(type) {
    return ComponentType[type] ?? `component type ${type}`;
}
function addCustomId(component, path, state) {
    const id = requiredString(component, "custom_id", path, 100);
    if (state.customIds.has(id))
        fail(`${path}.custom_id`, `"${id}" is already used by another interactive component`);
    state.customIds.add(id);
}
function addComponentId(component, path, state) {
    const id = component.id;
    if (id === undefined || id === 0)
        return;
    integerRange(id, "id", path, 1, 0xFFFFFFFF);
    if (state.componentIds.has(id))
        fail(`${path}.id`, `component id ${id} is already used`);
    state.componentIds.add(id);
}
function checkMedia(value, path) {
    const media = value;
    if (!media || typeof media !== "object" || typeof media.url !== "string" || media.url.length === 0) {
        fail(path, "must include a media object with a non-empty url");
    }
}
function validateOption(optionValue, path) {
    if (!optionValue || typeof optionValue !== "object" || Array.isArray(optionValue))
        fail(path, "expected an option object");
    const option = optionValue;
    for (const field of ["label", "value"]) {
        if (typeof option[field] !== "string" || option[field].length === 0 || option[field].length > 100) {
            fail(`${path}.${field}`, "must be a non-empty string of at most 100 characters");
        }
    }
    optionalString(option, "description", path, 100);
}
const messageTopLevel = new Set([
    ComponentType.ActionRow,
    ComponentType.Container,
    ComponentType.File,
    ComponentType.MediaGallery,
    ComponentType.Section,
    ComponentType.Separator,
    ComponentType.TextDisplay
]);
const modalTopLevel = new Set([
    ComponentType.ActionRow,
    ComponentType.Label,
    ComponentType.TextDisplay
]);
const messageActionRowChildren = new Set([
    ComponentType.Button,
    ComponentType.StringSelect,
    ComponentType.UserSelect,
    ComponentType.RoleSelect,
    ComponentType.MentionableSelect,
    ComponentType.ChannelSelect
]);
const modalLabelChildren = new Set([
    ComponentType.TextInput,
    ComponentType.StringSelect,
    ComponentType.UserSelect,
    ComponentType.RoleSelect,
    ComponentType.MentionableSelect,
    ComponentType.ChannelSelect,
    ComponentType.FileUpload,
    ComponentType.RadioGroup,
    ComponentType.CheckboxGroup,
    ComponentType.Checkbox
]);
const containerChildren = new Set([
    ComponentType.ActionRow,
    ComponentType.File,
    ComponentType.MediaGallery,
    ComponentType.Section,
    ComponentType.Separator,
    ComponentType.TextDisplay
]);
function validateSelect(component, path, state, mode) {
    addCustomId(component, path, state);
    if (mode === "modal" && component.disabled === true)
        fail(`${path}.disabled`, "select menus cannot be disabled in modals");
    if (mode === "message" && component.required !== undefined)
        fail(`${path}.required`, "is only supported for select menus in modals");
    optionalString(component, "placeholder", path, 150);
    if (component.min_values !== undefined)
        integerRange(component.min_values, "min_values", path, 0, 25);
    if (component.max_values !== undefined)
        integerRange(component.max_values, "max_values", path, 1, 25);
    const min = component.min_values ?? 1;
    const max = component.max_values ?? 1;
    if (min > max)
        fail(path, "min_values cannot exceed max_values");
    if (component.required !== false && min === 0 && modeIsModalSelect(component.type, mode)) {
        fail(`${path}.min_values`, "must be at least 1 when the modal component is required");
    }
    if (component.type === ComponentType.StringSelect) {
        const options = list(component.options, `${path}.options`);
        arrayLength(options, `${path}.options`, 1, 25);
        options.forEach((option, index) => validateOption(option, `${path}.options[${index}]`));
        const values = options.map(option => option.value);
        if (new Set(values).size !== values.length)
            fail(`${path}.options`, "option values must be unique");
    }
}
function modeIsModalSelect(type, mode) {
    return mode === "modal" && (type === ComponentType.StringSelect || type === ComponentType.UserSelect || type === ComponentType.RoleSelect || type === ComponentType.MentionableSelect || type === ComponentType.ChannelSelect);
}
function validateNode(value, mode, path, state, allowed) {
    if (isRawComponent(value))
        return;
    const component = record(value, path);
    if (!allowed.has(component.type)) {
        fail(path, `${componentName(component.type)} is not allowed in this position`);
    }
    state.count++;
    if (mode === "message" && state.count > 40)
        fail(path, "message exceeds Discord's 40 component limit");
    addComponentId(component, path, state);
    switch (component.type) {
        case ComponentType.ActionRow: {
            const children = list(component.components, `${path}.components`);
            arrayLength(children, `${path}.components`, 1, 5);
            const allowedChildren = mode === "message" ? messageActionRowChildren : new Set([ComponentType.TextInput]);
            const types = children.map((child, index) => isRawComponent(child) ? null : record(child, `${path}.components[${index}]`).type);
            if (types.some(type => type !== null && !allowedChildren.has(type))) {
                fail(`${path}.components`, mode === "message"
                    ? "action rows may contain buttons or one select menu"
                    : "modal action rows may contain text inputs only");
            }
            const selectCount = types.filter(type => type !== null && type !== ComponentType.Button && type !== ComponentType.TextInput).length;
            if (selectCount && children.length !== 1)
                fail(`${path}.components`, "an action row with a select menu must contain exactly that one menu");
            children.forEach((child, index) => validateNode(child, mode, `${path}.components[${index}]`, state, allowedChildren));
            return;
        }
        case ComponentType.Button: {
            if (mode !== "message")
                fail(path, "buttons can only be used in messages");
            const style = component.style;
            if (typeof style !== "number" || !Number.isInteger(style) || style < ButtonStyle.Primary || style > ButtonStyle.Premium)
                fail(`${path}.style`, "must be a valid button style");
            if (style === ButtonStyle.Link) {
                requiredString(component, "url", path, 512);
                if (component.custom_id !== undefined || component.sku_id !== undefined)
                    fail(path, "link buttons cannot have custom_id or sku_id");
                optionalString(component, "label", path, 80);
                if (component.label === undefined && component.emoji === undefined)
                    fail(path, "must include a label or emoji");
            }
            else if (style === ButtonStyle.Premium) {
                requiredString(component, "sku_id", path);
                if (["custom_id", "label", "url", "emoji"].some(field => component[field] !== undefined))
                    fail(path, "premium buttons cannot have custom_id, label, url, or emoji");
            }
            else {
                addCustomId(component, path, state);
                if (component.url !== undefined || component.sku_id !== undefined)
                    fail(path, "interactive buttons cannot have url or sku_id");
                optionalString(component, "label", path, 80);
                if (component.label === undefined && component.emoji === undefined)
                    fail(path, "must include a label or emoji");
            }
            return;
        }
        case ComponentType.StringSelect:
        case ComponentType.UserSelect:
        case ComponentType.RoleSelect:
        case ComponentType.MentionableSelect:
        case ComponentType.ChannelSelect:
            validateSelect(component, path, state, mode);
            return;
        case ComponentType.Container: {
            if (mode !== "message")
                fail(path, "containers can only be used in messages");
            const children = list(component.components, `${path}.components`);
            arrayLength(children, `${path}.components`, 1, 10);
            children.forEach((child, index) => validateNode(child, mode, `${path}.components[${index}]`, state, containerChildren));
            if (component.accent_color !== undefined && component.accent_color !== null)
                integerRange(component.accent_color, "accent_color", path, 0, 0xFFFFFF);
            return;
        }
        case ComponentType.Section: {
            if (mode !== "message")
                fail(path, "sections can only be used in messages");
            const children = list(component.components, `${path}.components`);
            arrayLength(children, `${path}.components`, 1, 3);
            children.forEach((child, index) => validateNode(child, mode, `${path}.components[${index}]`, state, new Set([ComponentType.TextDisplay])));
            validateNode(component.accessory, mode, `${path}.accessory`, state, new Set([ComponentType.Button, ComponentType.Thumbnail]));
            return;
        }
        case ComponentType.TextDisplay: {
            if (typeof component.content !== "string")
                fail(`${path}.content`, "must be a string");
            const content = component.content;
            state.textLength += content.length;
            if (content.length > 4000)
                fail(`${path}.content`, "must be at most 4000 characters");
            if (state.textLength > 4000)
                fail(path, "combined Text Display content exceeds 4000 characters");
            return;
        }
        case ComponentType.Thumbnail:
            if (mode !== "message")
                fail(path, "thumbnails can only be used in messages");
            checkMedia(component.media, `${path}.media`);
            optionalNullableString(component, "description", path, 1024);
            return;
        case ComponentType.MediaGallery: {
            if (mode !== "message")
                fail(path, "media galleries can only be used in messages");
            const items = list(component.items, `${path}.items`);
            arrayLength(items, `${path}.items`, 1, 10);
            items.forEach((item, index) => {
                if (!item || typeof item !== "object" || Array.isArray(item))
                    fail(`${path}.items[${index}]`, "expected a media item object");
                const mediaItem = item;
                checkMedia(mediaItem.media, `${path}.items[${index}].media`);
                optionalNullableString(mediaItem, "description", `${path}.items[${index}]`, 1024);
            });
            return;
        }
        case ComponentType.File:
            if (mode !== "message")
                fail(path, "files can only be used in messages");
            checkMedia(component.file, `${path}.file`);
            const fileUrl = component.file.url;
            if (typeof fileUrl !== "string" || !fileUrl.startsWith("attachment://")) {
                fail(`${path}.file.url`, "must use an attachment:// reference");
            }
            return;
        case ComponentType.Separator:
            if (mode !== "message")
                fail(path, "separators can only be used in messages");
            if (component.spacing !== undefined && component.spacing !== 1 && component.spacing !== 2)
                fail(`${path}.spacing`, "must be 1 or 2");
            return;
        case ComponentType.Label: {
            if (mode !== "modal")
                fail(path, "labels can only be used in modals");
            requiredString(component, "label", path, 45);
            optionalString(component, "description", path, 100);
            validateNode(component.component, mode, `${path}.component`, state, modalLabelChildren);
            return;
        }
        case ComponentType.TextInput:
            if (mode !== "modal")
                fail(path, "text inputs can only be used in modals");
            addCustomId(component, path, state);
            if (component.style !== 1 && component.style !== 2)
                fail(`${path}.style`, "must be 1 (short) or 2 (paragraph)");
            if (component.min_length !== undefined)
                integerRange(component.min_length, "min_length", path, 0, 4000);
            if (component.max_length !== undefined)
                integerRange(component.max_length, "max_length", path, 1, 4000);
            if (typeof component.min_length === "number" && typeof component.max_length === "number" && component.min_length > component.max_length)
                fail(path, "min_length cannot exceed max_length");
            optionalString(component, "value", path, 4000);
            optionalString(component, "placeholder", path, 100);
            return;
        case ComponentType.FileUpload: {
            if (mode !== "modal")
                fail(path, "file uploads can only be used in modals");
            addCustomId(component, path, state);
            if (component.min_values !== undefined)
                integerRange(component.min_values, "min_values", path, 0, 10);
            if (component.max_values !== undefined)
                integerRange(component.max_values, "max_values", path, 1, 10);
            if (typeof component.min_values === "number" && typeof component.max_values === "number" && component.min_values > component.max_values)
                fail(path, "min_values cannot exceed max_values");
            if (component.required !== false && component.min_values === 0)
                fail(`${path}.min_values`, "must be at least 1 when the component is required");
            if (Array.isArray(component.file_types) && component.file_types.length > 10)
                fail(`${path}.file_types`, "must have at most 10 entries");
            return;
        }
        case ComponentType.RadioGroup:
        case ComponentType.CheckboxGroup: {
            if (mode !== "modal")
                fail(path, "choice groups can only be used in modals");
            addCustomId(component, path, state);
            const options = list(component.options, `${path}.options`);
            arrayLength(options, `${path}.options`, component.type === ComponentType.RadioGroup ? 2 : 1, 10);
            options.forEach((option, index) => validateOption(option, `${path}.options[${index}]`));
            const values = options.map(option => option.value);
            if (new Set(values).size !== values.length)
                fail(`${path}.options`, "option values must be unique");
            if (component.type === ComponentType.CheckboxGroup) {
                if (component.min_values !== undefined)
                    integerRange(component.min_values, "min_values", path, 0, 10);
                if (component.max_values !== undefined)
                    integerRange(component.max_values, "max_values", path, 1, 10);
                const min = component.min_values ?? 1;
                const max = component.max_values ?? options.length;
                if (min > max)
                    fail(path, "min_values cannot exceed max_values");
                if (max > options.length)
                    fail(`${path}.max_values`, "cannot exceed the number of options");
                if (component.required !== false && min === 0)
                    fail(`${path}.min_values`, "must be at least 1 when the component is required");
            }
            return;
        }
        case ComponentType.Checkbox:
            if (mode !== "modal")
                fail(path, "checkboxes can only be used in modals");
            addCustomId(component, path, state);
            return;
        default:
            fail(path, `${componentName(component.type)} is not supported; wrap it with RawComponent(...) to bypass validation`);
    }
}
function freshState() {
    return { customIds: new Set(), componentIds: new Set(), count: 0, textLength: 0 };
}
export function validateMessageComponents(components) {
    const state = freshState();
    components.forEach((component, index) => validateNode(component, "message", `components[${index}]`, state, messageTopLevel));
}
export function validateModalComponents(customId, title, components) {
    requiredString({ custom_id: customId, type: 0 }, "custom_id", "modal", 100);
    requiredString({ title, type: 0 }, "title", "modal", 45);
    arrayLength(components, "components", 1, 5);
    const state = freshState();
    components.forEach((component, index) => validateNode(component, "modal", `components[${index}]`, state, modalTopLevel));
}
//# sourceMappingURL=validation.js.map