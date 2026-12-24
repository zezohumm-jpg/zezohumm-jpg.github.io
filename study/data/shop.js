// Shop catalogue. `kind`: consumable (used up), permanent (bought once), bundle (grants consumables).
// `slot` marks cosmetics you equip one at a time. Every item here does something real in the app.
export const SHOP_CATEGORIES = [
  { id: 'tools', title_ar: 'أدوات الأسئلة', icon: '🎯' },
  { id: 'study', title_ar: 'أدوات المذاكرة', icon: '📚' },
  { id: 'fun', title_ar: 'مفاجآت', icon: '🎁' },
  { id: 'style', title_ar: 'المظهر والألقاب', icon: '🎨' },
];

export const SHOP = [
  // tools
  { id: 'hint', category: 'tools', name_ar: 'تلميح', price: 25, kind: 'consumable', icon: '💡', description_ar: 'يحذف خيارين خاطئين من سؤال الاختيار من متعدد.' },
  { id: 'hint-pack', category: 'tools', name_ar: 'حزمة 5 تلميحات', price: 100, kind: 'bundle', grants: { hint: 5 }, icon: '🧰', description_ar: 'خمسة تلميحات بسعر أوفر من شرائها وحدة وحدة.' },
  { id: 'second-chance', category: 'tools', name_ar: 'فرصة ثانية', price: 45, kind: 'consumable', icon: '🔁', description_ar: 'تعيد المحاولة بعد إجابة خاطئة وتاخذ نقاط السؤال.' },
  { id: 'xp-booster', category: 'tools', name_ar: 'معزّز XP', price: 80, kind: 'consumable', icon: '⚡', description_ar: 'يضاعف نقاطك لمدة 20 دقيقة.' },
  { id: 'xp-booster-long', category: 'tools', name_ar: 'معزّز ساعة كاملة', price: 200, kind: 'consumable', icon: '⏳', description_ar: 'يضاعف نقاطك لمدة 60 دقيقة. مناسب لجلسة مذاكرة طويلة، ويتراكم مع المعزّز الشغّال.' },
  // study
  { id: 'streak-shield', category: 'study', name_ar: 'درع السلسلة', price: 450, kind: 'consumable', icon: '🛡️', description_ar: 'لو فاتك يوم مذاكرة، الدرع يشتغل لحاله ويحافظ على أيامك المتتالية. يغطي يوم واحد فقط.' },
  { id: 'revision-room', category: 'study', name_ar: 'غرفة المراجعة', price: 350, kind: 'permanent', icon: '🧠', description_ar: 'تفتح غرفة مراجعة بأسئلة مجمّعة من كل المحاضرات وبحث داخل الشرح.' },
  { id: 'mistake-notebook', category: 'study', name_ar: 'دفتر الأخطاء', price: 300, kind: 'permanent', icon: '📒', description_ar: 'كل سؤال أخطأت فيه مرتب حسب المادة والدرس. جاوبه صح وينشال من الدفتر.' },
  { id: 'flashcards', category: 'study', name_ar: 'بطاقات المراجعة', price: 350, kind: 'permanent', icon: '🃏', description_ar: 'حوّل أسئلة أي محاضرة أو أسئلتك المنجّمة إلى بطاقات تقلبها. اللي ما عرفتها ترجع لك لين تحفظها.' },
  { id: 'focus-timer', category: 'study', name_ar: 'مؤقّت التركيز', price: 250, kind: 'permanent', icon: '⏱️', description_ar: 'جلسات تركيز 15 أو 25 أو 45 دقيقة. كل جلسة تكملها تعطيك XP، وتسجل لك إجمالي وقت مذاكرتك.' },
  { id: 'mnemo-trainer', category: 'study', name_ar: 'مدرّب النيمونيك', price: 400, kind: 'permanent', icon: '🧠', description_ar: 'يختبرك على نيمونيكات المحاضرات بنظام بطاقات ذكي: اللي ما حفظته يرجع لك بسرعة واللي حفظته يتأجل. حفظ طويل المدى بدون ما تعيد القراءة.' },
  { id: 'gap-finder', category: 'study', name_ar: 'كاشف الفجوات', price: 450, kind: 'permanent', icon: '🕳️', description_ar: 'لعبة كلها ضغط بدون كتابة: قل كم أنت واثق وجاوب، ويرسم لك جدار معرفتك ويردم معك الفجوات، وأولها اللي كنت واثق منها وطلعت غلط.' },
  { id: 'exam-planner', category: 'study', name_ar: 'مخطط الاختبار', price: 300, kind: 'permanent', icon: '📅', description_ar: 'حدد يوم الاختبار ويوزع لك المراحل المتبقية على الأيام، مع يوم مراجعة أخير، ويتحدث تلقائياً كل ما تقدمت.' },
  { id: 'mock-exam', category: 'study', name_ar: 'الاختبار التجريبي', price: 500, kind: 'permanent', icon: '📝', description_ar: 'اختبار بمؤقّت من بنك الأسئلة، بدون تلميحات، ونتيجة مفصلة بالمواد وأخطائك. تتدرب على جو الاختبار الحقيقي.' },
  { id: 'med-dictionary', category: 'study', name_ar: 'القاموس الطبي', price: 400, kind: 'permanent', icon: '📖', description_ar: 'قاموس لمصطلحات محاضراتك بالإنجليزي والعربي مع تعريف مختصر. يطلع لك زر عائم 📖 في كل شاشة، تفتحه وأنت داخل أي محاضرة وتبحث بدون ما تطلع منها.' },
  // fun
  { id: 'lucky-box', category: 'fun', name_ar: 'صندوق الحظ', price: 60, kind: 'consumable', icon: '🎁', description_ar: 'افتحه من الحقيبة: توكنز، أو تلميح، أو فرصة ثانية، أو معزّز. كل مرة مفاجأة.' },
  // style
  { id: 'focus-theme', category: 'style', name_ar: 'ثيم التركيز', price: 200, kind: 'permanent', icon: '🌙', description_ar: 'ثيم هادئ للمذاكرة الطويلة بألوان أخف وحركة أقل.' },
  { id: 'theme-ocean', category: 'style', name_ar: 'ثيم المحيط', price: 250, kind: 'permanent', icon: '🌊', description_ar: 'أزرق عميق وهادئ يريّح العين بالليل.', theme: 'ocean' },
  { id: 'theme-forest', category: 'style', name_ar: 'ثيم الغابة', price: 250, kind: 'permanent', icon: '🌲', description_ar: 'أخضر داكن طبيعي يخفف إجهاد القراءة الطويلة.', theme: 'forest' },
  { id: 'theme-ember', category: 'style', name_ar: 'ثيم الجمر', price: 250, kind: 'permanent', icon: '🔥', description_ar: 'ألوان دافئة بنفسجية وبرتقالية تحمّسك للمذاكرة.', theme: 'ember' },
  { id: 'theme-royal', category: 'style', name_ar: 'ثيم الذهب الملكي', price: 350, kind: 'permanent', icon: '👑', description_ar: 'أسود فخم مع لمسات ذهبية للمتفوقين.', theme: 'royal' },
  { id: 'theme-neon', category: 'style', name_ar: 'ثيم النيون', price: 350, kind: 'permanent', icon: '🌌', description_ar: 'ألوان نيون مضيئة على خلفية ليلية.', theme: 'neon' },
  { id: 'title-doctor', category: 'style', name_ar: 'لقب: {name} طبيب المستقبل', price: 150, kind: 'permanent', slot: 'title', label_ar: '{name} طبيب المستقبل', icon: '🩺', description_ar: 'لقب باسمك يظهر في أعلى الشاشة.' },
  { id: 'title-speed', category: 'style', name_ar: 'لقب: {name} الصاعق', price: 200, kind: 'permanent', slot: 'title', label_ar: '{name} الصاعق', icon: '⚡', description_ar: 'لقب باسمك يظهر في أعلى الشاشة.' },
  { id: 'title-diagnostician', category: 'style', name_ar: 'لقب: {name} سيّد التشخيص', price: 250, kind: 'permanent', slot: 'title', label_ar: '{name} سيّد التشخيص', icon: '🔬', description_ar: 'لقب باسمك يظهر في أعلى الشاشة.' },
  { id: 'fx-gold', category: 'style', name_ar: 'احتفال ذهبي', price: 150, kind: 'permanent', slot: 'fx', icon: '✨', description_ar: 'قصاصات الاحتفال تصير ذهبية لما تجاوب صح أو تنهي مرحلة.' },
];

// The permanent link of this site. Anyone who opens it always gets the newest version.
export const SHARE_URL = 'https://script.google.com/macros/s/AKfycbyxzMn1Rvux5AB3wNPuMmNTazo299KeR9hr2FSA-af4hkWXHueJkLSGhsva1KTumzI/exec';
