// What the teacher's screens say, in every explanation language. These are buttons and labels, not lesson content (lessons come only from
// the verified pack). The language being taught is never named here, so the file goes unchanged into the next app.
import { DAILY_TURNS } from "../engine/cap";
import type { UiLang } from "../engine/types";

const en = {
  name: "English", learn: "Learn", coming: "Lessons are coming. They are being written now, and nothing is shown until a lesson is complete.",
  explainIn: "Explain everything to me in", save: "Save", saved: "Saved.",
  whereStart: "Where do you want to start?", takeTest: "Take the placement test", testInfo: "5 questions per level. It stops when it has found your level.", fromZero: "I am a beginner: start with the first lesson", chooseLevel: "Choose my level", changeStart: "Change where I start",
  placement: "Placement test", level: "Level", question: "Question", of: "of", dontKnow: "I don't know", next: "Next", rightOf: "right answers", begin: "Go to my lessons",
  nextStep: "Your next step", nextLesson: "Next lesson", again: "Do this lesson again: you keep mixing these up", missed: "You missed this in the review. Go back to the lesson that teaches it:", focus: "We will also practise", reviewDue: "Words to review", reviewNow: "Review now", finished: "You have finished every lesson there is. Keep reviewing your words.",
  path: "Your lessons", done: "Done", open: "Open", words: "Words", grammar: "Grammar", dialogue: "Dialogue", exercises: "Exercises", speaking: "Speaking", talk: "AI conversation",
  listen: "Listen", check: "Check", correct: "Correct.", wrong: "Not quite.", answerIs: "Answer:", youHeard: "What you heard:", tapOrder: "Choose the pieces in order.", restart: "Start again", typeHere: "Type your answer", lessonDone: "Lesson finished.", back: "Back to my lessons", more: "Continue",
  sayIt: "Listen, then say it aloud.", record: "Record me", stop: "Stop", mine: "My recording", private: "Your recording stays on this device.", recognise: "Check what is heard", recogniseInfo: "Your browser does this check and may send the sound to its maker. It compares words only: tones and accent are not judged.", playsLeft: "plays left", heard: "Heard:", noMic: "The microphone is not available. You can still listen and repeat.",
  you: "You", teacher: "Teacher", send: "Send", write: "Write your answer", better: "Better:", left: "messages left today", cap: "You have used today's AI practice. It opens again tomorrow (00:00 UTC). Lessons and reviews stay open.", noAi: "AI conversation is not available right now. Everything else in the lesson works.", pro: `AI conversation is part of the $15/month plan: up to ${DAILY_TURNS} messages a day. Lessons, audio and reviews are open to you now.`, tryAgain: "That did not work. Please try again.", aiNote: "The teacher is an AI and can be wrong.",
  quality: "AI-written, AI-reviewed",
  reveal: "Show the meaning", knew: "I knew it", forgot: "I forgot it", reviewDone: "Review finished for now.", nothingDue: "No words to review now.",
};
export type Strings = typeof en;

const urLatn: Strings = {
  name: "Roman Urdu", learn: "Seekhein", coming: "Lessons aa rahe hain. Abhi likhe ja rahe hain; jab tak lesson mukammal na ho, kuch nahi dikhaya jata.",
  explainIn: "Mujhe sab kuch is zaban mein samjhayein", save: "Save karein", saved: "Save ho gaya.",
  whereStart: "Aap kahan se shuru karna chahte hain?", takeTest: "Placement test dein", testInfo: "Har level ke 5 sawal. Aap ka level milte hi test ruk jata hai.", fromZero: "Main bilkul naya hoon: pehle lesson se shuru karein", chooseLevel: "Apna level khud chunein", changeStart: "Shuru karne ki jagah badlein",
  placement: "Placement test", level: "Level", question: "Sawal", of: "/", dontKnow: "Mujhe nahi pata", next: "Agla", rightOf: "sahi jawab", begin: "Mere lessons par jayein",
  nextStep: "Aap ka agla qadam", nextLesson: "Agla lesson", again: "Yeh lesson dobara karein: in cheezon mein ghalti ho rahi hai", missed: "Review mein yeh ghalat hua. Us lesson par wapas jayein jo yeh sikhata hai:", focus: "Saath mein in ki mashq bhi hogi", reviewDue: "Dohrane wale alfaz", reviewNow: "Abhi dohrayein", finished: "Aap ne saare lessons mukammal kar liye. Alfaz dohrate rahein.",
  path: "Aap ke lessons", done: "Mukammal", open: "Kholein", words: "Alfaz", grammar: "Grammar", dialogue: "Guftagu", exercises: "Mashqein", speaking: "Bolna", talk: "AI se baat cheet",
  listen: "Sunein", check: "Check karein", correct: "Bilkul sahi.", wrong: "Theek nahi.", answerIs: "Sahi jawab:", youHeard: "Aap ne yeh suna:", tapOrder: "Tukron ko sahi tarteeb se chunein.", restart: "Dobara shuru karein", typeHere: "Apna jawab likhein", lessonDone: "Lesson mukammal.", back: "Mere lessons par wapas", more: "Aage barhein",
  sayIt: "Pehle sunein, phir buland awaz se bolein.", record: "Meri awaz record karein", stop: "Rokein", mine: "Meri recording", private: "Aap ki recording isi device par rehti hai.", recognise: "Dekhein kya suna gaya", recogniseInfo: "Yeh check aap ka browser karta hai aur awaz apni company ko bhej sakta hai. Sirf alfaz dekhe jate hain: tone aur lehja nahi.", playsLeft: "dafa aur sun sakte hain", heard: "Suna gaya:", noMic: "Microphone nahi mil raha. Aap phir bhi sun kar dohra sakte hain.",
  you: "Aap", teacher: "Ustad", send: "Bhejein", write: "Apna jawab likhein", better: "Behtar:", left: "paighaam aaj baqi hain", cap: "Aaj ki AI mashq poori ho gayi. Kal (00:00 UTC) dobara khulegi. Lessons aur dohrai khuli hai.", noAi: "AI baat cheet abhi dastyab nahi. Lesson ka baqi sab kuch chalta hai.", pro: `AI baat cheet $15/month plan mein hai: din mein ${DAILY_TURNS} paighaam tak. Lessons, audio aur dohrai abhi aap ke liye khuli hai.`, tryAgain: "Yeh nahi ho saka. Dobara koshish karein.", aiNote: "Ustad AI hai aur ghalti kar sakta hai.",
  quality: "AI ne likha, AI ne check kiya",
  reveal: "Matlab dikhayein", knew: "Mujhe yaad tha", forgot: "Main bhool gaya tha", reviewDone: "Abhi ki dohrai mukammal.", nothingDue: "Abhi dohrane ke liye koi lafz nahi.",
};

const ar: Strings = {
  name: "العربية", learn: "تعلّم", coming: "الدروس قادمة. تُكتب الآن، ولن يظهر أي درس قبل أن يكتمل.",
  explainIn: "اشرح لي كل شيء بـ", save: "حفظ", saved: "تم الحفظ.",
  whereStart: "من أين تريد أن تبدأ؟", takeTest: "ابدأ اختبار تحديد المستوى", testInfo: "خمسة أسئلة لكل مستوى، ويتوقف الاختبار عندما يعرف مستواك.", fromZero: "أنا مبتدئ: ابدأ من الدرس الأول", chooseLevel: "سأختار مستواي", changeStart: "تغيير نقطة البداية",
  placement: "اختبار تحديد المستوى", level: "المستوى", question: "السؤال", of: "من", dontKnow: "لا أعرف", next: "التالي", rightOf: "إجابات صحيحة", begin: "إلى دروسي",
  nextStep: "خطوتك التالية", nextLesson: "الدرس التالي", again: "أعد هذا الدرس: ما زلت تخطئ في هذه النقاط", missed: "أخطأت في هذه النقطة في المراجعة. ارجع إلى الدرس الذي يشرحها:", focus: "سنتدرب أيضًا على", reviewDue: "كلمات للمراجعة", reviewNow: "راجع الآن", finished: "أنهيت كل الدروس المتاحة. واصل مراجعة كلماتك.",
  path: "دروسك", done: "تم", open: "افتح", words: "الكلمات", grammar: "القواعد", dialogue: "الحوار", exercises: "التمارين", speaking: "التحدث", talk: "محادثة مع الذكاء الاصطناعي",
  listen: "استمع", check: "تحقق", correct: "صحيح.", wrong: "ليس صحيحًا.", answerIs: "الإجابة:", youHeard: "ما سمعته:", tapOrder: "اختر الأجزاء بالترتيب.", restart: "ابدأ من جديد", typeHere: "اكتب إجابتك", lessonDone: "انتهى الدرس.", back: "العودة إلى دروسي", more: "متابعة",
  sayIt: "استمع ثم قلها بصوت عالٍ.", record: "سجّل صوتي", stop: "توقف", mine: "تسجيلي", private: "يبقى تسجيلك على هذا الجهاز.", recognise: "تحقق مما سُمع", recogniseInfo: "يقوم متصفحك بهذا التحقق وقد يرسل الصوت إلى الشركة المطوّرة له. يقارن الكلمات فقط، ولا يقيّم النبرات أو اللهجة.", playsLeft: "مرات الاستماع المتبقية", heard: "ما سُمع:", noMic: "الميكروفون غير متاح. يمكنك الاستماع والتكرار.",
  you: "أنت", teacher: "المعلم", send: "إرسال", write: "اكتب ردك", better: "الأفضل:", left: "رسائل متبقية اليوم", cap: "استخدمت تدريب الذكاء الاصطناعي المتاح اليوم. يُفتح من جديد غدًا (00:00 UTC). الدروس والمراجعة ما زالت مفتوحة.", noAi: "المحادثة مع الذكاء الاصطناعي غير متاحة الآن. باقي الدرس يعمل.", pro: `المحادثة مع الذكاء الاصطناعي ضمن اشتراك 15 دولارًا في الشهر: حتى ${DAILY_TURNS} رسالة في اليوم. الدروس والصوت والمراجعة مفتوحة لك الآن.`, tryAgain: "لم ينجح ذلك. حاول مرة أخرى.", aiNote: "المعلم ذكاء اصطناعي وقد يخطئ.",
  quality: "كتبه الذكاء الاصطناعي وراجعه الذكاء الاصطناعي",
  reveal: "أظهر المعنى", knew: "كنت أعرفها", forgot: "نسيتها", reviewDone: "انتهت المراجعة الآن.", nothingDue: "لا توجد كلمات للمراجعة الآن.",
};

export const STRINGS: Record<UiLang, Strings> = { en, "ur-Latn": urLatn, ar };
export const dirOf = (ui: UiLang) => (ui === "ar" ? "rtl" : "ltr") as "rtl" | "ltr";
