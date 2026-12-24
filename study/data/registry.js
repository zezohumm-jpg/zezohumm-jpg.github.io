import { TOPICS } from './topics.js';

// Lectures offered in the app. `ready` lectures have full content; the rest show as "coming soon".
// Add a lecture: create data/lectures/<id>.js, then list its loader below.
const LOADERS = {
  'memory-basics': () => import('./lectures/memory-basics.js'),
};
export const REGISTRY = Object.entries(TOPICS).filter(([, t]) => t.lecture).map(([topic, t]) => ({
  id: t.lecture, topic, world: t.world, title_ar: t.title_ar, title: t.title, ready: !!LOADERS[t.lecture], load: LOADERS[t.lecture],
}));
export const READY_IDS = REGISTRY.filter((l) => l.ready).map((l) => l.id);
