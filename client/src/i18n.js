const STRINGS = {
  en: {

    'method.title': 'Active liveness method',
    'method.voice': 'Read digits',
    'method.voiceDesc': 'Voice and lip movement',
    'method.hand': 'Show fingers',
    'method.handDesc': 'Random number hand challenge',

    'step.activeHand': 'Liveness: showing fingers',

    'msg.loadingHand': 'Loading hand detection model...',
    'msg.handSoon': 'Get ready to show your fingers...',
    'msg.handFaceLost': 'Your face left the view or another face appeared. Please try again.',

    'ch.handReady': 'Get ready. Keep your face visible and lower your hands.',
    'ch.handShow': 'Show {n} fingers with one hand\nHold steady | {s} s',

    'reject.hand': 'Rejected: the correct number of fingers was not held steadily.',

    'msg.handDetails': 'distance {d}, liveness {p}, target {n}, hold {h} ms, total {ms} ms',

    'err.voice_unsupported': 'Voice verification is not supported in this browser. Please select the hand method.',
    'err.hand_failed': 'Hand detection failed. Please try again.',
    'err.active_challenge_failed': 'The challenge is invalid or expired. Please try again.',

    'lang.other': 'فارسی',
    'app.loading': 'Loading models and camera…',
    'app.error': 'Error: {message}',
    'app.unsupported': 'This browser cannot run the app (missing: {missing}). Please use a recent Chrome, Edge or Firefox.',
    'h.auth': 'Authentication',
    'userId.placeholder': 'User ID (e.g. sara_01)',
    consent: 'I agree that a numerical face template (not my photo) is stored for this research project.',
    'btn.enroll': 'Enroll',
    'btn.verify': 'Verify',
    'btn.delete': 'Delete',
    'h.steps': 'Steps',
    'step.quality': 'Face position',
    'step.passive': 'Passive liveness',
    'err.passive_unavailable': 'Liveness evidence is not ready. Keep your face in view and try again.',
    'step.active': 'Liveness: reading the digits',
    'step.match': 'Face matching',
    'step.decision': 'Decision',
    'h.details': 'Technical details',
    'h.liveness': 'Liveness score',
    'h.quality': 'Input quality',
    'h.aligned': 'Aligned face',
    'h.perf': 'Performance',
    'q.ok': 'Face OK',
    'q.noFace': 'No face found',
    'q.manyFaces': 'Only one person should be in view',
    'q.closer': 'Move closer',
    'q.back': 'Move back a little',
    'q.straight': 'Look straight at the camera',
    'q.dark': 'Too dark: add more light',
    'q.bright': 'Too bright: reduce light',
    'q.blurry': 'Image is blurry: hold still',
    'q.adjust': 'Adjust your position',
    'check.Faces': 'Faces',
    'check.BoundingBox': 'Face in frame',
    'check.valid': 'Valid',
    'check.invalid': 'Invalid',
    'q.bbox': 'Move back or center your entire face in the frame',
    'check.Size': 'Size',
    'check.Yaw': 'Yaw',
    'check.Pitch': 'Pitch',
    'check.Roll': 'Roll',
    'check.Brightness': 'Brightness',
    'check.Sharpness': 'Sharpness',
    'live.noModel': 'Model not trained yet',
    'live.live': '✓ Live (score {score})',
    'live.attack': '✗ Attack suspected (score {score})',
    'msg.idRule': 'User ID must be 3-32 letters, digits, ".", "_" or "-".',
    'msg.consent': 'Please accept the consent box to enroll.',
    'msg.enrolling': 'Enrolling: look at the camera… {done}/{total}',
    'msg.verifying': 'Checking: look at the camera… {done}/{total}',
    'msg.enrolled': 'Enrolled "{user}" with {n} samples.',
    'msg.readSoon': 'Get ready to read the digits aloud…',
    'msg.matching': 'Checking…',
    'msg.faceLost': '✗ Your face left the camera view during the reading. Please try again.',
    'msg.confirmDelete': 'Delete all stored data for "{user}"?',
    'msg.deleted': 'Deleted data for "{user}".',
    'msg.accepted': '✓ Welcome, {user}! Your identity is verified.',
    'msg.earlyPassive': '✗ Stopped: this looks like a photo or a screen. Please use your real face.',
    'reject.passive': '✗ Rejected: this looks like a photo or a screen.',
    'reject.noSpeech': '✗ Rejected: no voice was heard. Read the digits aloud.',
    'reject.noLips': '✗ Rejected: the lips did not move.',
    'reject.noSync': '✗ Rejected: the lips and the voice did not match.',
    'reject.match': '✗ Rejected: the face does not match this user.',
    'msg.details': 'distance {d}, liveness {p}, lip-sync {r}, {ms} ms',
    'ch.ready': 'Get ready… read the digits aloud when they appear',
    'err.consent_required': 'Consent is required to store face data.',
    'err.invalid_user_id': 'User ID must be 3-32 letters, digits, ".", "_" or "-".',
    'err.invalid_request': 'The request was not valid. Reload the page and try again.',
    'err.model_missing': 'The liveness model is missing, so enrollment is not possible.',
    'err.attack_suspected': 'This looks like a photo or a screen; enrollment refused.',
    'err.not_enrolled': 'This user is not enrolled.',
    'err.challenge_failed': 'The reading check expired. Please try again.',
    'err.timeout': 'Timed out. Keep your face in view until all checks are green.',
    'err.mic_denied': 'Microphone access was blocked. Allow it in the address bar and try again.',
    'err.mic_missing': 'No microphone was found.',
    'err.network': 'Cannot reach the server. Is it running?',
    'h.eval': 'Evaluation mode',
    'eval.participant': 'Participant code (e.g. P01)',
    'eval.session': 'Session',
    'eval.condition': 'Condition',
    'eval.attemptType': 'Attempt type',
    'eval.notes': 'Notes (optional)',
    'perf.detector': 'Face detector',
    'perf.embedder': 'Face recognition',
    'footer.version': 'Version {version} · research prototype',
  },
  fa: {

    'method.title': 'روش تشخیص زنده بودن فعال',
    'method.voice': 'خواندن ارقام',
    'method.voiceDesc': 'هماهنگی صدا و حرکت لب',
    'method.hand': 'نمایش انگشتان',
    'method.handDesc': 'چالش تصادفی تعداد انگشتان',

    'step.activeHand': 'زنده‌بودن: نمایش انگشتان',

    'msg.loadingHand': 'در حال بارگذاری مدل تشخیص دست...',
    'msg.handSoon': 'برای نمایش انگشتان آماده شوید...',
    'msg.handFaceLost': 'چهره از تصویر خارج شد یا چهره دیگری ظاهر شد. لطفاً دوباره تلاش کنید.',

    'ch.handReady': 'آماده شوید. چهره را در تصویر نگه دارید و دست‌ها را پایین بیاورید.',
    'ch.handShow': 'با یک دست {n} انگشت نشان دهید\nثابت نگه دارید | {s} ثانیه',

    'reject.hand': 'رد شد: تعداد صحیح انگشتان به‌اندازه کافی ثابت نگه داشته نشد.',

    'msg.handDetails': 'فاصله {d}، زنده‌بودن {p}، عدد هدف {n}، پایداری {h} میلی‌ثانیه، زمان کل {ms} میلی‌ثانیه',

    'err.voice_unsupported': 'مرورگر از روش گفتاری پشتیبانی نمی‌کند. لطفاً روش دست را انتخاب کنید.',
    'err.hand_failed': 'تشخیص دست ناموفق بود. لطفاً دوباره تلاش کنید.',
    'err.active_challenge_failed': 'چالش نامعتبر است یا زمان آن تمام شده است. لطفاً دوباره تلاش کنید.',

    'lang.other': 'English',
    'app.loading': 'در حال بارگذاری مدل‌ها و دوربین…',
    'app.error': 'خطا: {message}',
    'app.unsupported': 'این مرورگر نمی‌تواند برنامه را اجرا کند (پشتیبانی نمی‌شود: {missing}). لطفاً از نسخه جدید Chrome، Edge یا Firefox استفاده کنید.',
    'h.auth': 'احراز هویت',
    'userId.placeholder': 'شناسه کاربر (مثلاً sara_01)',
    consent: 'موافقم که یک الگوی عددی از چهره‌ام (نه عکسم) برای این پروژه پژوهشی ذخیره شود.',
    'btn.enroll': 'ثبت‌نام',
    'btn.verify': 'ورود',
    'btn.delete': 'حذف داده‌ها',
    'h.steps': 'مراحل',
    'step.quality': 'قرار گرفتن چهره',
    'step.passive': 'تشخیص زنده‌بودن غیرفعال',
    'err.passive_unavailable': 'شواهد زنده‌بودن هنوز آماده نیست. چهره را در کادر نگه دارید و دوباره تلاش کنید.',
    'step.active': 'زنده‌بودن: خواندن ارقام',
    'step.match': 'تطبیق چهره',
    'step.decision': 'تصمیم نهایی',
    'h.details': 'جزئیات فنی',
    'h.liveness': 'امتیاز زنده‌بودن',
    'h.quality': 'کیفیت ورودی',
    'h.aligned': 'چهره هم‌تراز',
    'h.perf': 'کارایی',
    'q.ok': 'چهره مناسب است',
    'q.noFace': 'چهره‌ای پیدا نشد',
    'q.manyFaces': 'فقط یک نفر باید در تصویر باشد',
    'q.closer': 'نزدیک‌تر بیایید',
    'q.back': 'کمی عقب‌تر بروید',
    'q.straight': 'مستقیم به دوربین نگاه کنید',
    'q.dark': 'خیلی تاریک است: نور را بیشتر کنید',
    'q.bright': 'خیلی روشن است: نور را کمتر کنید',
    'q.blurry': 'تصویر تار است: ثابت بمانید',
    'q.adjust': 'موقعیت خود را تنظیم کنید',
    'check.Faces': 'تعداد چهره',
    'check.BoundingBox': 'چهره داخل کادر',
    'check.valid': 'معتبر',
    'check.invalid': 'نامعتبر',
    'q.bbox': 'کمی عقب‌تر بروید یا تمام چهره را داخل کادر قرار دهید',
    'check.Size': 'اندازه',
    'check.Yaw': 'چرخش افقی',
    'check.Pitch': 'چرخش عمودی',
    'check.Roll': 'کج بودن',
    'check.Brightness': 'روشنایی',
    'check.Sharpness': 'وضوح',
    'live.noModel': 'مدل هنوز آموزش ندیده',
    'live.live': '✓ زنده (امتیاز {score})',
    'live.attack': '✗ احتمال حمله (امتیاز {score})',
    'msg.idRule': 'شناسه باید ۳ تا ۳۲ حرف انگلیسی، رقم، «.»، «_» یا «-» باشد.',
    'msg.consent': 'برای ثبت‌نام، لطفاً گزینه رضایت را تیک بزنید.',
    'msg.enrolling': 'ثبت‌نام: به دوربین نگاه کنید… {done}/{total}',
    'msg.verifying': 'بررسی: به دوربین نگاه کنید… {done}/{total}',
    'msg.enrolled': '«{user}» با {n} نمونه ثبت‌نام شد.',
    'msg.readSoon': 'آماده شوید تا ارقام را بلند بخوانید…',
    'msg.matching': 'در حال بررسی…',
    'msg.faceLost': '✗ هنگام خواندن، چهره از تصویر خارج شد. لطفاً دوباره تلاش کنید.',
    'msg.confirmDelete': 'همه داده‌های ذخیره‌شده «{user}» حذف شود؟',
    'msg.deleted': 'داده‌های «{user}» حذف شد.',
    'msg.accepted': '✓ خوش آمدید، {user}! هویت شما تأیید شد.',
    'msg.earlyPassive': '✗ متوقف شد: به نظر می‌رسد این عکس یا صفحه نمایش است. لطفاً از چهره واقعی خود استفاده کنید.',
    'reject.passive': '✗ رد شد: به نظر می‌رسد این عکس یا صفحه نمایش است.',
    'reject.noSpeech': '✗ رد شد: صدایی شنیده نشد. ارقام را بلند بخوانید.',
    'reject.noLips': '✗ رد شد: لب‌ها حرکت نکردند.',
    'reject.noSync': '✗ رد شد: حرکت لب و صدا با هم هماهنگ نبود.',
    'reject.match': '✗ رد شد: چهره با این کاربر تطابق ندارد.',
    'msg.details': 'فاصله {d}، زنده‌بودن {p}، همگامی لب {r}، {ms} میلی‌ثانیه',
    'ch.ready': 'آماده باشید… وقتی ارقام آمد، بلند بخوانید',
    'err.consent_required': 'برای ذخیره داده چهره، رضایت لازم است.',
    'err.invalid_user_id': 'شناسه باید ۳ تا ۳۲ حرف انگلیسی، رقم، «.»، «_» یا «-» باشد.',
    'err.invalid_request': 'درخواست معتبر نبود. صفحه را دوباره بارگذاری کنید و دوباره تلاش کنید.',
    'err.model_missing': 'مدل زنده‌بودن وجود ندارد، پس ثبت‌نام ممکن نیست.',
    'err.attack_suspected': 'به نظر می‌رسد این عکس یا صفحه نمایش است؛ ثبت‌نام انجام نشد.',
    'err.not_enrolled': 'این کاربر ثبت‌نام نکرده است.',
    'err.challenge_failed': 'زمان بررسی خواندن تمام شد. لطفاً دوباره تلاش کنید.',
    'err.timeout': 'زمان تمام شد. چهره را در تصویر نگه دارید تا همه بررسی‌ها سبز شوند.',
    'err.mic_denied': 'دسترسی به میکروفون مسدود است. آن را از نوار آدرس مجاز کنید و دوباره تلاش کنید.',
    'err.mic_missing': 'میکروفونی پیدا نشد.',
    'err.network': 'ارتباط با سرور برقرار نشد. آیا سرور روشن است؟',
    'h.eval': 'حالت ارزیابی',
    'eval.participant': 'کد شرکت‌کننده (مثلاً P01)',
    'eval.session': 'جلسه',
    'eval.condition': 'شرایط',
    'eval.attemptType': 'نوع تلاش',
    'eval.notes': 'یادداشت (اختیاری)',
    'perf.detector': 'تشخیص چهره',
    'perf.embedder': 'شناسایی چهره',
    'footer.version': 'نسخه {version} · نمونه پژوهشی',
  },
};

const RTL = new Set(['fa']);
const listeners = [];

function savedLanguage() {
  try {
    return localStorage.getItem('lang');
  } catch {
    return null;
  }
}

let language =
  savedLanguage() ?? (navigator.language?.toLowerCase().startsWith('fa') ? 'fa' : 'en');

export const getLanguage = () => language;

export function t(key, vars = {}) {
  const text = STRINGS[language][key] ?? STRINGS.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? ''));
}


export function localDigits(text) {
  if (language !== 'fa') return String(text);
  return String(text).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
}

export function applyTranslations(root = document) {
  document.documentElement.lang = language;
  document.documentElement.dir = RTL.has(language) ? 'rtl' : 'ltr';
  root.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
  root
    .querySelectorAll('[data-i18n-placeholder]')
    .forEach((el) => (el.placeholder = t(el.dataset.i18nPlaceholder)));
}

export function setLanguage(next) {
  language = next;
  try {
    localStorage.setItem('lang', next);
  } catch {

  }
  applyTranslations();
  listeners.forEach((listener) => listener(next));
}


export function onLanguageChange(listener) {
  listeners.push(listener);
}