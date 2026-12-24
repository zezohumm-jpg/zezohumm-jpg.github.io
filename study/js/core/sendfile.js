// Send a file to another app through the phone's share sheet. Web pages cannot put a PDF on the clipboard in a way chats accept,
// so sharing straight to the chat is the route. Only the file is passed: a title or text next to it turns it into several items.
export async function sendFile(file, nav = globalThis.navigator) {
  const data = { files: [file] };
  if (!nav?.share || !nav.canShare?.(data)) return 'unsupported';
  try { await nav.share(data); return 'sent'; }
  catch (e) { return e?.name === 'AbortError' ? 'cancelled' : e?.name === 'NotAllowedError' ? 'again' : 'unsupported'; }
}

// A page inside the Claude app may be refused the share sheet. Then the file is saved instead, so the button never ends in a dead end.
export function makeSender(save, nav) {
  let refused = false;
  return async (file) => {
    const out = await sendFile(file, nav);
    if (out === 'again' && !refused) { refused = true; return 'again'; }   // a stale tap deserves one more try
    if (out === 'sent' || out === 'cancelled') return out;
    return (await save(file)) ? 'saved' : 'failed';
  };
}
