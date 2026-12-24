// The Hub map (FINAL exam content): subjects (worlds), each with topics. A topic can have a lecture
// (see registry.js) and a question bank (bank.js). A topic whose lecture is not built yet shows "coming soon".
export const WORLDS = {"study-skills":{"title_ar":"مهارات المذاكرة","subtitle_ar":"مادة تجريبية للقالب","color":"#4fc3f7","icon":"🧠","look":"biochemistry","topics":["memory-basics"]},"ospe":{"title_ar":"العملي","subtitle_ar":"محطات الاختبار العملي","color":"#b794f6","icon":"⚗","standalone":true,"topics":[]}};

export const TOPICS = {"memory-basics":{"title_ar":"كيف تثبت المعلومة","title":"How information sticks","lecture":"memory-basics"}};
for (const [id, w] of Object.entries(WORLDS)) for (const t of w.topics) TOPICS[t].world = id;

// Subjects that live outside the normal study path (their own page, not in the checklist, today, planner or the subject list).
export const isStandalone = (worldId) => !!WORLDS[worldId]?.standalone;
export const isStandaloneTopic = (topicId) => isStandalone(TOPICS[topicId]?.world);
