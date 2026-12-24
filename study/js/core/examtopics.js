import { CHECKLIST } from '../../data/checklist.js';
import { TOPICS } from '../../data/topics.js';

// Which subjects in the side menu and subject pages are on the official final checklist, and in what order.
// The checklist decides: a topic is "in the final" when its lecture appears in a checklist row; its place follows the first such row.
const ROWS = CHECKLIST.flatMap((g) => g.items);
const RANK = new Map();
const NAMES = new Map();
ROWS.forEach((it, i) => (it.lectures || []).forEach((l) => {
  if (!RANK.has(l)) RANK.set(l, i);
  NAMES.set(l, [...(NAMES.get(l) || []), it.title]);
}));

export const inFinal = (topicId) => RANK.has(TOPICS[topicId]?.lecture);
// The checklist row names that cover a topic (Neoplasia is two rows: I and II).
export const finalRows = (topicId) => NAMES.get(TOPICS[topicId]?.lecture) || [];
// Topics split into [in the final, in checklist order] and [not in the final, original order].
export function splitByFinal(topicIds) {
  const exam = topicIds.filter(inFinal).sort((a, b) => RANK.get(TOPICS[a].lecture) - RANK.get(TOPICS[b].lecture));
  return [exam, topicIds.filter((t) => !inFinal(t))];
}
