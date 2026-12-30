export function field(value, path) {
    return path
        ? path
            .split(".")
            .reduce((v, k) => v !== null && typeof v === "object" && Object.hasOwn(v, k)
            ? v[k]
            : undefined, value)
        : value;
}
