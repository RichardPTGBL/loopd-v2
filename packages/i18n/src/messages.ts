import { fallbackLocale, type Locale } from "@loopd/domain";

export type MessageKey =
  | "nav.events"
  | "nav.profile"
  | "nav.agency"
  | "nav.home"
  | "nav.photos"
  | "nav.upload"
  | "nav.settings"
  | "nav.plans"
  | "nav.wall"
  | "language.label"
  | "common.save"
  | "common.signOut"
  | "common.loading"
  | "common.cancel"
  | "events.title"
  | "events.subtitle"
  | "events.create"
  | "events.empty"
  | "events.freePlan"
  | "events.plusPlan"
  | "events.proPlan"
  | "profile.title"
  | "profile.givenName"
  | "profile.familyName"
  | "profile.avatar"
  | "profile.noAvatar"
  | "agency.title"
  | "agency.subtitle"
  | "agency.seats"
  | "agency.create"
  | "agency.name"
  | "agency.suspend"
  | "agency.restore"
  | "agency.close"
  | "agency.active"
  | "agency.suspended"
  | "agency.bundleFull"
  | "guest.welcome"
  | "guest.addMedia"
  | "guest.openWall"
  | "guest.madeWith"
  | "guest.signinHint"
  | "guest.name"
  | "guest.email"
  | "guest.marketing"
  | "guest.terms"
  | "guest.loading"
  | "guest.notFound"
  | "guest.uploadTitle"
  | "guest.signInTitle"
  | "account.suspended";

type Catalog = Record<MessageKey, string>;

const en: Catalog = {
  "nav.events": "My Events",
  "nav.profile": "Profile",
  "nav.agency": "Agency",
  "nav.home": "Home",
  "nav.photos": "Photos & Videos",
  "nav.upload": "Upload",
  "nav.settings": "Settings",
  "nav.plans": "Plans",
  "nav.wall": "Photo wall",
  "language.label": "Language",
  "common.save": "Save",
  "common.signOut": "Sign out",
  "common.loading": "Loading",
  "common.cancel": "Cancel",
  "events.title": "My Events",
  "events.subtitle": "Here you can find all your events or create new ones",
  "events.create": "Create new event",
  "events.empty": "No events found",
  "events.freePlan": "Free plan",
  "events.plusPlan": "Plus plan",
  "events.proPlan": "Pro plan",
  "profile.title": "Profile",
  "profile.givenName": "Given name",
  "profile.familyName": "Family name",
  "profile.avatar": "Avatar",
  "profile.noAvatar": "No avatar yet",
  "agency.title": "Agency",
  "agency.subtitle": "Manage sub-accounts in your bundle. You cannot open their events from here.",
  "agency.seats": "Seats used {used} of {seats}",
  "agency.create": "Create sub-account",
  "agency.name": "New sub-account name",
  "agency.suspend": "Suspend",
  "agency.restore": "Restore",
  "agency.close": "Close",
  "agency.active": "Active",
  "agency.suspended": "Suspended",
  "agency.bundleFull": "All seats in this bundle are used.",
  "guest.welcome": "Welcome",
  "guest.addMedia": "Add media",
  "guest.openWall": "Open the photo wall",
  "guest.madeWith": "Made with Loopd",
  "guest.signinHint": "Share your name so the organiser knows who uploaded.",
  "guest.name": "Name",
  "guest.email": "Email",
  "guest.marketing": "Keep me updated about this event",
  "guest.terms": "Terms",
  "guest.loading": "Loading the event",
  "guest.notFound": "This event was not found.",
  "guest.uploadTitle": "Add media",
  "guest.signInTitle": "Sign in",
  "account.suspended": "Your account is suspended. Contact your agency, or sign out.",
};

const de: Catalog = {
  ...en,
  "nav.events": "Meine Events",
  "nav.profile": "Profil",
  "nav.agency": "Agentur",
  "nav.home": "Start",
  "nav.photos": "Fotos & Videos",
  "nav.upload": "Hochladen",
  "nav.settings": "Einstellungen",
  "nav.plans": "Tarife",
  "nav.wall": "Fotowand",
  "language.label": "Sprache",
  "common.save": "Speichern",
  "common.signOut": "Abmelden",
  "common.loading": "Wird geladen",
  "common.cancel": "Abbrechen",
  "events.title": "Meine Events",
  "events.subtitle": "Hier findest du alle Events oder kannst neue erstellen",
  "events.create": "Neues Event erstellen",
  "events.empty": "Keine Events gefunden",
  "events.freePlan": "Free-Tarif",
  "events.plusPlan": "Plus-Tarif",
  "events.proPlan": "Pro-Tarif",
  "profile.title": "Profil",
  "profile.givenName": "Vorname",
  "profile.familyName": "Nachname",
  "profile.avatar": "Avatar",
  "profile.noAvatar": "Noch kein Avatar",
  "agency.title": "Agentur",
  "agency.subtitle": "Verwalte Unterkonten in deinem Bundle. Du kannst deren Events hier nicht öffnen.",
  "agency.seats": "Belegte Plätze {used} von {seats}",
  "agency.create": "Unterkonto erstellen",
  "agency.name": "Name des Unterkontos",
  "agency.suspend": "Sperren",
  "agency.restore": "Wiederherstellen",
  "agency.close": "Schliessen",
  "agency.active": "Aktiv",
  "agency.suspended": "Gesperrt",
  "agency.bundleFull": "Alle Plätze in diesem Bundle sind belegt.",
  "guest.welcome": "Willkommen",
  "guest.addMedia": "Medien hinzufügen",
  "guest.openWall": "Fotowand öffnen",
  "guest.madeWith": "Erstellt mit Loopd",
  "guest.signinHint": "Teile deinen Namen, damit der Organisator weiss, wer hochgeladen hat.",
  "guest.name": "Name",
  "guest.email": "E-Mail",
  "guest.marketing": "Halte mich zu diesem Event auf dem Laufenden",
  "guest.terms": "Bedingungen",
  "guest.loading": "Event wird geladen",
  "guest.notFound": "Dieses Event wurde nicht gefunden.",
  "guest.uploadTitle": "Medien hinzufügen",
  "guest.signInTitle": "Anmelden",
  "account.suspended": "Dein Konto ist gesperrt. Kontaktiere deine Agentur oder melde dich ab.",
};

const ar: Catalog = {
  ...en,
  "nav.events": "فعالياتي",
  "nav.profile": "الملف الشخصي",
  "nav.agency": "الوكالة",
  "nav.home": "الرئيسية",
  "nav.photos": "الصور والفيديو",
  "nav.upload": "رفع",
  "nav.settings": "الإعدادات",
  "nav.plans": "الخطط",
  "nav.wall": "جدار الصور",
  "language.label": "اللغة",
  "common.save": "حفظ",
  "common.signOut": "تسجيل الخروج",
  "common.loading": "جارٍ التحميل",
  "common.cancel": "إلغاء",
  "events.title": "فعالياتي",
  "events.subtitle": "هنا تجد كل فعالياتك أو يمكنك إنشاء فعاليات جديدة",
  "events.create": "إنشاء فعالية جديدة",
  "events.empty": "لا توجد فعاليات",
  "events.freePlan": "الخطة المجانية",
  "events.plusPlan": "خطة بلس",
  "events.proPlan": "خطة برو",
  "profile.title": "الملف الشخصي",
  "profile.givenName": "الاسم الأول",
  "profile.familyName": "اسم العائلة",
  "profile.avatar": "الصورة الشخصية",
  "profile.noAvatar": "لا توجد صورة بعد",
  "agency.title": "الوكالة",
  "agency.subtitle": "إدارة الحسابات الفرعية في الباقة. لا يمكنك فتح فعالياتها من هنا.",
  "agency.seats": "المقاعد المستخدمة {used} من {seats}",
  "agency.create": "إنشاء حساب فرعي",
  "agency.name": "اسم الحساب الفرعي",
  "agency.suspend": "تعليق",
  "agency.restore": "استعادة",
  "agency.close": "إغلاق",
  "agency.active": "نشط",
  "agency.suspended": "معلق",
  "agency.bundleFull": "كل المقاعد في هذه الباقة مستخدمة.",
  "guest.welcome": "مرحباً",
  "guest.addMedia": "إضافة وسائط",
  "guest.openWall": "فتح جدار الصور",
  "guest.madeWith": "صُنع باستخدام Loopd",
  "guest.signinHint": "شارك اسمك حتى يعرف المنظم من قام بالرفع.",
  "guest.name": "الاسم",
  "guest.email": "البريد الإلكتروني",
  "guest.marketing": "أبقني على اطلاع بهذه الفعالية",
  "guest.terms": "الشروط",
  "guest.loading": "جارٍ تحميل الفعالية",
  "guest.notFound": "لم يتم العثور على هذه الفعالية.",
  "guest.uploadTitle": "إضافة وسائط",
  "guest.signInTitle": "تسجيل الدخول",
  "account.suspended": "حسابك معلق. تواصل مع وكالتك أو سجّل الخروج.",
};

const catalogs: Record<string, Catalog> = { en, de, ar };

export const languageLabels: Record<Locale, string> = {
  en: "English",
  fr: "Français",
  es: "Español",
  de: "Deutsch",
  ru: "Русский",
  vi: "Tiếng Việt",
  it: "Italiano",
  hi: "हिन्दी",
  ar: "العربية",
  pl: "Polski",
  tr: "Türkçe",
};

export function t(
  locale: string,
  key: MessageKey,
  vars?: Record<string, string | number>,
): string {
  const catalog = catalogs[locale] ?? catalogs[fallbackLocale];
  const template = catalog[key] ?? catalogs[fallbackLocale][key] ?? key;
  if (!vars) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => String(vars[name] ?? `{${name}}`));
}
