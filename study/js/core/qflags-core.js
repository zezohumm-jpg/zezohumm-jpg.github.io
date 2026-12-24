// Shared question reports: pure helpers (no Firebase). The browser side is js/ui/qflags.js; rules are in firestore.rules.
// A report is the same as a learner's own "flag" mark on a question, made visible to every user.
export const flagDocId = (app, q) => `${app}__${q}`;
export const userDocId = (uid, app, q) => `${uid}__${app}__${q}`;
export const validQid = (q) => typeof q === 'string' && q.length > 0 && q.length < 150 && !q.includes('/');

// Which reports must be written so the shared record matches this learner's own flags.
//   local   : question ids the learner has flagged now        touched : ids that have any mark record locally
//   mine    : question ids this learner already reported remotely
// A remote report is removed only if the learner clearly un-flagged it (a mark record exists but flag is off); a report
// from another device that this device has never seen is left alone.
export function planSync({ local, touched, mine }) {
  const add = [...local].filter((q) => validQid(q) && !mine.has(q));
  const remove = [...mine].filter((q) => !local.has(q) && touched.has(q));
  return { add, remove };
}

// Reports by OTHER users: the total minus this learner's own confirmed report.
export const othersCount = (total, iReported) => Math.max(0, (total || 0) - (iReported ? 1 : 0));
