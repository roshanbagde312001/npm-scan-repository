export const root = { children: [] };
export function walk(node) { return node.children.map((child) => walk(child)); }
