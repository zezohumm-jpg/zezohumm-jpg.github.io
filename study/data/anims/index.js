// أنيميشن الاستوديو لكل محاضرة: مشاهد مرسومة خصيصاً لها مع تعليق صوتي. الأنيميشن لا يمس التقدم ولا الـXP.
const CUSTOM = {
};
// التبويب يظهر فقط للمحاضرات التي لها مشاهد مرسومة لها. طريقة كتابة مشهد جديد في docs/STUDIO.md
export const hasAnim = (lec) => !!lec && !!CUSTOM[lec.id];
export async function loadAnim(lec) { return (await CUSTOM[lec.id]()).default; }
