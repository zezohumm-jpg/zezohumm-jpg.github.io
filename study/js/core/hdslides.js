// Sharp slides are packed a few pages per module; this says which module holds page n.
export const chunkOf = (n, per) => Math.ceil(n / per);
