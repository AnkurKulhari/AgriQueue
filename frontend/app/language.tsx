"use client";
import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";
import { date, schedule, type Slot, type User } from "./api";

const hindi: Record<string, string> = {
  Farmer: "किसान",
  Admin: "प्रशासक",
  farmer: "किसान",
  admin: "प्रशासक",
  "farmer portal": "किसान पोर्टल",
  "admin portal": "प्रशासक पोर्टल",
  "Market operations": "मंडी का काम",
  "in one place.": "एक ही जगह।",
  "Plan your visit.": "समय चुनें।",
  "Skip the wait.": "इंतज़ार से बचें।",
  "Sign in as": "खाता चुनें",
  "Create account": "खाता बनाएँ",
  "Admin sign in": "प्रशासक लॉगिन",
  "Farmer sign in": "किसान लॉगिन",
  "Register as a farmer to book your first slot.":
    "पहला स्लॉट बुक करने के लिए किसान के रूप में पंजीकरण करें।",
  "Manage market slots, queues and payments.":
    "मंडी के स्लॉट, कतार और भुगतान संभालें।",
  "Book a slot, track your token and review sales.":
    "स्लॉट बुक करें, टोकन की स्थिति और बिक्री का हिसाब देखें।",
  "Full name": "पूरा नाम",
  "Mobile number": "मोबाइल नंबर",
  "10-digit mobile number": "10 अंकों का मोबाइल नंबर",
  Password: "पासवर्ड",
  "At least 8 characters": "कम से कम 8 अक्षर",
  "Enter your password": "अपना पासवर्ड डालें",
  Hide: "छिपाएँ",
  Show: "दिखाएँ",
  "Please wait…": "कृपया प्रतीक्षा करें…",
  "Sign in": "लॉगिन करें",
  "Already registered?": "पहले से पंजीकृत हैं?",
  "New to AgriQueue?": "AgriQueue पर नए हैं?",
  "Register as farmer": "किसान पंजीकरण",
  "Close navigation": "नेविगेशन बंद करें",
  "Toggle sidebar": "साइडबार खोलें या बंद करें",
  "Close menu": "मेन्यू बंद करें",
  "Open menu": "मेन्यू खोलें",
  "Sign out": "लॉग आउट",
  Dashboard: "डैशबोर्ड",
  "Slot Management": "स्लॉट प्रबंधन",
  "Queue Management": "कतार प्रबंधन",
  "Payment Tracking": "भुगतान का विवरण",
  "Farmer Profiles": "किसान विवरण",
  "Slot Booking": "स्लॉट बुकिंग",
  "My Tokens": "मेरे टोकन",
  "Selling History": "बिक्री का हिसाब",
  Notifications: "सूचनाएँ",
  unread: "अपठित",
  "Manage Slots": "स्लॉट प्रबंधन",
  "+ Book Slot": "+ स्लॉट बुक करें",
  "Retrying…": "दोबारा कोशिश जारी है…",
  "Saving…": "सहेज रहे हैं…",
  "Loading…": "लोड हो रहा है…",
  "No notifications yet.": "अभी कोई सूचना नहीं है।",
  "Mark read": "पढ़ लिया",
  Reconnecting: "फिर से जुड़ रहे हैं",
  Live: "लाइव",
  Connecting: "जुड़ रहे हैं",
  "All Centres": "सभी मंडियाँ",
  "Khanna Grain Market": "खन्ना अनाज मंडी",
  "Karnal New Grain Market": "करनाल नई अनाज मंडी",
  Ludhiana: "लुधियाना",
  Karnal: "करनाल",
  Haryana: "हरियाणा",
  Punjab: "पंजाब",
  Updated: "अपडेट",
  IST: "भारतीय समय",
  "Today's bookings": "आज की बुकिंग",
  "scheduled slots": "निर्धारित स्लॉट",
  "Farmers in queue": "कतार में किसान",
  "Waiting for a call": "बुलावे का इंतज़ार",
  "Payments cleared": "भुगतान हो गया",
  "All paid bookings": "भुगतान वाली सभी बुकिंग",
  "Pending payments": "बाकी भुगतान",
  "Accepted but unpaid": "खरीद पूरी, भुगतान बाकी",
  "Places available": "खाली जगहें",
  "Open and upcoming slots": "चालू और आगामी स्लॉट",
  "Total accepted": "कुल स्वीकृत",
  "All procurement records": "खरीद के सभी रिकॉर्ड",
  "Active tokens": "सक्रिय टोकन",
  "Waiting or called": "प्रतीक्षा में या बुलाए गए",
  "Total sales": "कुल बिक्री",
  "Accepted bookings": "स्वीकृत बुकिंग",
  "Booking Schedule": "बुकिंग का कार्यक्रम",
  "Booked places / capacity · next 7 days":
    "बुक की गई जगहें / क्षमता · अगले 7 दिन",
  "Next Visit": "अगली बारी",
  Token: "टोकन",
  "Proceed to counter": "काउंटर पर जाएँ",
  Position: "कतार में स्थान",
  "Last called": "पिछला बुलाया गया टोकन",
  "My Tokens →": "मेरे टोकन →",
  "No upcoming visits.": "आगे की कोई बुकिंग नहीं है।",
  "No upcoming visits at this centre.":
    "इस मंडी में आगे की कोई बुकिंग नहीं है।",
  "Book Slot →": "स्लॉट बुक करें →",
  "Centre Capacity": "मंडी की क्षमता",
  free: "खाली",
  "No slots": "कोई स्लॉट नहीं",
  booked: "बुक",
  "Recent Bookings": "हाल की बुकिंग",
  "Show recent": "हाल की बुकिंग देखें",
  "View all →": "सभी देखें →",
  "Accepted Sales": "स्वीकृत बिक्री",
  "No bookings yet.": "अभी कोई बुकिंग नहीं है।",
  Slot: "स्लॉट",
  "Crops not recorded": "फसलें दर्ज नहीं हैं",
  "Cancel this token and release your place?":
    "क्या आप टोकन रद्द करके अपनी जगह छोड़ना चाहते हैं?",
  "Cancel booking": "बुकिंग रद्द करें",
  "Book another slot": "दूसरा स्लॉट बुक करें",
  "Enter up to 20 crops, 60 characters each.":
    "अधिकतम 20 फसलें लिखें। हर नाम 60 अक्षरों तक रखें।",
  "Enter each crop once.": "हर फसल का नाम एक ही बार लिखें।",
  "Centre & Crops": "मंडी और फसलें",
  "Date & Slot": "तारीख और स्लॉट",
  Confirm: "पुष्टि",
  "Procurement Centre": "खरीद केंद्र",
  "No centres listed yet.": "अभी कोई केंद्र उपलब्ध नहीं है।",
  "Crops to Sell": "बेचने के लिए फसलें",
  "Crop names": "फसलों के नाम",
  "Wheat, mustard, gram": "गेहूँ, सरसों, चना",
  "Separate crop names with commas.": "फसलों के नामों के बीच कॉमा (,) लगाएँ।",
  "Choose Date": "तारीख चुनें",
  "No available slots. Try another centre.":
    "कोई स्लॉट खाली नहीं है। दूसरी मंडी चुनें।",
  "Available Slots": "उपलब्ध स्लॉट",
  "Confirm Booking": "बुकिंग की पुष्टि करें",
  Centre: "मंडी",
  Crops: "फसलें",
  "Slot no longer available. Go back to choose another.":
    "यह स्लॉट अब उपलब्ध नहीं है। वापस जाकर दूसरा स्लॉट चुनें।",
  "← Back": "← पीछे",
  "Confirm booking": "बुकिंग पक्की करें",
  "Continue →": "आगे बढ़ें →",
  Booking: "बुकिंग",
  Crop: "फसल",
  "Slot time": "स्लॉट का समय",
  Status: "स्थिति",
  Payment: "भुगतान",
  Action: "कार्रवाई",
  Unrecorded: "दर्ज नहीं",
  "No matching sales.": "कोई बिक्री नहीं मिली।",
  waiting: "प्रतीक्षा में",
  called: "बुलाया गया",
  accepted: "स्वीकृत",
  rejected: "अस्वीकृत",
  missed: "अनुपस्थित",
  expired: "समय समाप्त",
  cancelled: "रद्द",
  pending: "बाकी",
  paid: "भुगतान हो गया",
  All: "सभी",
  Paid: "भुगतान हो गया",
  Pending: "बाकी",
  "Search payments": "भुगतान खोजें",
  "Search farmer or booking ID": "किसान या बुकिंग आईडी खोजें",
  "Payment Ledger": "भुगतान का हिसाब",
  "Search farmers": "किसान खोजें",
  "Search name, ID or mobile number": "नाम, आईडी या मोबाइल नंबर खोजें",
  "No farmers found.": "कोई किसान नहीं मिला।",
  bookings: "बुकिंग",
  "Mark paid": "भुगतान दर्ज करें",
  "Mark pending": "भुगतान बाकी करें",
  Current: "चालू",
  Upcoming: "आगामी",
  Expired: "समाप्त",
  "+ Create slot": "+ स्लॉट बनाएँ",
  "Edit slot": "स्लॉट बदलें",
  "New slot": "नया स्लॉट",
  "Only capacity can change after booking.":
    "बुकिंग के बाद केवल क्षमता बदल सकते हैं।",
  "Start (IST)": "शुरू (भारतीय समय)",
  "End (IST)": "समाप्त (भारतीय समय)",
  Capacity: "क्षमता",
  "Save slot": "स्लॉट सहेजें",
  Cancel: "रद्द करें",
  "No slots in progress.": "अभी कोई स्लॉट चालू नहीं है।",
  "No upcoming slots.": "कोई आगामी स्लॉट नहीं है।",
  "No expired slots.": "कोई समाप्त स्लॉट नहीं है।",
  slots: "स्लॉट",
  Edit: "बदलें",
  Delete: "हटाएँ",
  "Queue by slot": "स्लॉट के अनुसार कतार",
  "Live Queue": "वर्तमान कतार",
  "Slot hasn’t started": "स्लॉट अभी शुरू नहीं हुआ",
  "Slot ended": "स्लॉट समाप्त",
  "Call next token": "अगला टोकन बुलाएँ",
  "No bookings for this slot.": "इस स्लॉट में कोई बुकिंग नहीं है।",
  Accept: "स्वीकार करें",
  Reject: "अस्वीकार करें",
  "Mark absent": "अनुपस्थित दर्ज करें",
  "Create a slot to start a queue.": "कतार शुरू करने के लिए स्लॉट बनाएँ।",
  "Booking confirmed": "बुकिंग पक्की हो गई।",
  "Token called. Please proceed to counter.": "आपकी बारी है। काउंटर पर जाएँ।",
  "Booking cancelled. You can book another slot.":
    "बुकिंग रद्द हो गई। आप दूसरा स्लॉट बुक कर सकते हैं।",
  "Slot ended before your turn. Please book another slot.":
    "आपकी बारी से पहले स्लॉट समाप्त हो गया। दूसरा स्लॉट बुक करें।",
  "Procurement accepted": "फसल की खरीद स्वीकृत हुई।",
  "Procurement rejected": "फसल की खरीद अस्वीकृत हुई।",
  "Procurement missed": "आपको अनुपस्थित दर्ज किया गया।",
  "Payment paid": "भुगतान हो गया।",
  "Payment pending": "भुगतान बाकी है।",
  "Duplicate or conflicting record": "यह जानकारी पहले से दर्ज है।",
  "Invalid phone or password for this portal":
    "मोबाइल नंबर, पासवर्ड या खाते का प्रकार गलत है।",
  "Session expired. Sign in again.": "सत्र समाप्त हुआ। फिर से लॉगिन करें।",
  "Slot closed or full": "स्लॉट बंद है या भर गया है।",
  "Already booked": "स्लॉट पहले से बुक है।",
  "Booking not found": "बुकिंग नहीं मिली।",
  "Slot not found": "स्लॉट नहीं मिला।",
  "Center not found": "मंडी नहीं मिली।",
  "Only waiting tokens in open or upcoming slots can be cancelled":
    "केवल चालू या आगामी स्लॉट में प्रतीक्षा कर रहे टोकन रद्द कर सकते हैं।",
  "Capacity below existing bookings": "क्षमता मौजूदा बुकिंग से कम है।",
  "Booked slots allow capacity changes only":
    "बुकिंग के बाद केवल क्षमता बदल सकते हैं।",
  "Slot has bookings": "स्लॉट में बुकिंग है।",
  "Tokens can only be called during the booked slot":
    "टोकन केवल तय समय पर बुला सकते हैं।",
  "Queue empty": "कतार खाली है।",
  "Mark missed only after slot ends":
    "स्लॉट समाप्त होने के बाद ही अनुपस्थिति दर्ज करें।",
  "Only called tokens can be processed":
    "केवल बुलाए गए टोकन पर कार्रवाई कर सकते हैं।",
  "Payment requires accepted procurement": "भुगतान से पहले खरीद स्वीकार करें।",
  "Notification not found": "सूचना नहीं मिली।",
  "Value error, End must follow start":
    "समाप्ति का समय शुरुआत के बाद होना चाहिए।",
  "Cannot complete request. Check API connection and retry.":
    "कनेक्शन जाँचकर फिर से कोशिश करें।",
  "Failed to fetch": "कनेक्शन जाँचकर फिर से कोशिश करें।",
};

const Language = createContext({ hi: false, toggle: () => {} });
const languageKey = (role: User["role"], id?: number) =>
  `agriqueue.language.${role}.${id ?? "login"}`;

export function applyLoginLanguage(user: User) {
  const guest = languageKey(user.role);
  const chosen = sessionStorage.getItem(guest);
  if (chosen) {
    localStorage.setItem(languageKey(user.role, user.id), chosen);
    sessionStorage.removeItem(guest);
  }
}

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener("agriqueue:languagechange", update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener("agriqueue:languagechange", update);
  };
}
export function LanguageProvider({
  role,
  userId,
  children,
}: {
  role: User["role"];
  userId?: number;
  children: React.ReactNode;
}) {
  const key = languageKey(role, userId);
  const storage = () => (userId === undefined ? sessionStorage : localStorage);
  const hi = useSyncExternalStore(
    subscribe,
    () => storage().getItem(key) === "hi",
    () => false,
  );
  useEffect(() => {
    document.documentElement.lang = hi ? "hi" : "en";
  }, [hi]);
  function toggle() {
    storage().setItem(key, hi ? "en" : "hi");
    window.dispatchEvent(new Event("agriqueue:languagechange"));
  }
  return (
    <Language.Provider value={{ hi, toggle }}>{children}</Language.Provider>
  );
}
export function LanguageSwitch() {
  const { hi, toggle } = useContext(Language);
  return (
    <button
      className="language secondary"
      lang={hi ? "en" : "hi"}
      type="button"
      onClick={toggle}
    >
      {hi ? "English" : "हिन्दी"}
    </button>
  );
}
export function useLanguage() {
  const { hi } = useContext(Language);
  const locale = hi ? "hi-IN" : "en-IN";
  function tr(text: string = "") {
    return hi && Object.hasOwn(hindi, text) ? hindi[text] : text;
  }
  function notice(message: string) {
    const match = /^Slot (\d+), token (\d+): (.+)$/.exec(message);
    return hi && match
      ? `स्लॉट ${match[1]}, टोकन ${match[2]}: ${tr(match[3])}`
      : message;
  }
  function capacity(count: number, total: number, free = false) {
    if (hi) return `${total} में से ${count} ${free ? "जगहें खाली" : "बुक"}`;
    return `${count} of ${total} ${free ? "places available" : "booked"}`;
  }
  return {
    hi,
    tr,
    locale,
    notice,
    capacity,
    schedule: (slot: Slot) => schedule(slot, locale),
    date: (value: string) => date(value, locale),
  };
}
