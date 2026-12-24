// Remembers where the learner came from when they open the primer or the module path from a lecture,
// so closing them brings them back to the same lecture start. In memory only: a reload forgets it.
let ret = null;
export const setReturn = (hash, id) => { ret = { hash, id }; };
export const getReturn = () => ret;
export const clearReturn = () => { ret = null; };
