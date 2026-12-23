export type LanguageCode = "en" | "hi" | "gu";

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: "English",
  hi: "हिन्दी",
  gu: "ગુજરાતી",
};

interface Dictionary {
  appName: string;
  tagline: string;
  navHome: string;
  navPortal: string;
  navInventory: string;
  navSimulation: string;
  navLogin: string;
  navLogout: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  createEmergencyBtn: string;
  donorPortalBtn: string;
  runSimulationBtn: string;
  radiusTitle: string;
  radiusDesc: string;
  privacyTitle: string;
  privacyDesc: string;
  multiDonorTitle: string;
  multiDonorDesc: string;
  medicalDisclaimer: string;
  activeRequests: string;
  verifiedBanks: string;
  availableDonors: string;
  inventoryTitle: string;
  inventorySubtitle: string;
  simulationTitle: string;
  simulationSubtitle: string;
  rolePatient: string;
  roleDonor: string;
  roleHospital: string;
  roleBloodBank: string;
  roleAdmin: string;
}

const TRANSLATIONS: Record<LanguageCode, Dictionary> = {
  en: {
    appName: "BloodConnect",
    tagline: "Smart Blood Donation & Emergency Response",
    navHome: "Overview",
    navPortal: "My Portal",
    navInventory: "Blood Banks",
    navSimulation: "Simulation Lab",
    navLogin: "Sign In",
    navLogout: "Sign Out",
    heroBadge: "Progressive Radius Emergency Matching",
    heroTitle: "Connecting Critical Patients with Nearby Verified Donors in Minutes",
    heroSubtitle:
      "Intelligent prioritization by blood compatibility, proximity, real-time traffic ETA, donor availability, and permission-first location sharing.",
    createEmergencyBtn: "Request Emergency Blood",
    donorPortalBtn: "Donor Control Panel",
    runSimulationBtn: "Open Simulation Lab",
    radiusTitle: "Progressive Radius Search",
    radiusDesc:
      "Targets donors within 2–3 km first, expanding to 5, 10, 15, and 20+ km only when needed—preventing alert fatigue.",
    privacyTitle: "Permission-Based Privacy",
    privacyDesc:
      "Donors control availability, preferred hours, pause windows, and explicit location consent with zero background tracking.",
    multiDonorTitle: "Multi-Unit Coordination",
    multiDonorDesc:
      "Coordinates multiple donors concurrently, tracks live travel ETAs, and auto-replaces cancellations or timeouts.",
    medicalDisclaimer:
      "Clinical Notice: BloodConnect assists with emergency donor discovery and coordination. Actual medical eligibility, blood grouping, and cross-matching remain the responsibility of licensed healthcare professionals and authorized blood banks.",
    activeRequests: "Active Emergencies",
    verifiedBanks: "Verified Facilities",
    availableDonors: "Available Donors",
    inventoryTitle: "Verified Blood Bank & Hospital Inventory",
    inventorySubtitle: "Live component availability with last-updated verification timestamps.",
    simulationTitle: "Emergency Response Simulation Lab",
    simulationSubtitle:
      "Evaluate response time, notification reduction, donor travel distance, and escalation rate across realistic emergency scenarios.",
    rolePatient: "Patient / Requester",
    roleDonor: "Blood Donor",
    roleHospital: "Hospital",
    roleBloodBank: "Blood Bank",
    roleAdmin: "Administrator",
  },
  hi: {
    appName: "ब्लडकनेक्ट",
    tagline: "स्मार्ट रक्तदान और आपातकालीन प्रतिक्रिया प्रणाली",
    navHome: "मुख्य पृष्ठ",
    navPortal: "मेरा पोर्टल",
    navInventory: "ब्लड बैंक स्टॉक",
    navSimulation: "सिमुलेशन लैब",
    navLogin: "लॉग इन",
    navLogout: "लॉग आउट",
    heroBadge: "प्रगतिशील दायरा आधारित आपातकालीन मिलान",
    heroTitle: "गंभीर मरीजों को मिनटों में नजदीकी सत्यापित रक्तदाताओं से जोड़ना",
    heroSubtitle:
      "रक्त समूह संगतता, भौगोलिक दूरी, ट्रैफिक समय (ETA), दाता उपलब्धता और अनुमति-आधारित लोकेशन के साथ बुद्धिमान प्राथमिकता।",
    createEmergencyBtn: "आपातकालीन रक्त अनुरोध करें",
    donorPortalBtn: "रक्तदाता नियंत्रण पैनल",
    runSimulationBtn: "सिमुलेशन लैब खोलें",
    radiusTitle: "प्रगतिशील दायरा खोज",
    radiusDesc:
      "पहले 2–3 किमी में खोज करता है और आवश्यकता होने पर ही 5, 10, 15 और 20+ किमी तक विस्तार करता है।",
    privacyTitle: "अनुमति-आधारित गोपनीयता",
    privacyDesc:
      "रक्तदाता अपनी उपलब्धता, पसंदीदा समय, अस्थायी विराम और लोकेशन अनुमति को पूरी तरह नियंत्रित करते हैं।",
    multiDonorTitle: "बहु-दाता समन्वय",
    multiDonorDesc:
      "एक से अधिक यूनिट के लिए कई दाताओं का समन्वय करता है और रद्द होने पर तुरंत नया दाता खोजता है।",
    medicalDisclaimer:
      "चिकित्सीय सूचना: BloodConnect आपातकालीन दाता समन्वय में सहायता करता है। वास्तविक चिकित्सा पात्रता, रक्त समूह और क्रॉस-मैचिंग का दायित्व अधिकृत डॉक्टरों और ब्लड बैंकों का है।",
    activeRequests: "सक्रिय आपातकालीन अनुरोध",
    verifiedBanks: "सत्यापित संस्थान",
    availableDonors: "उपलब्ध रक्तदाता",
    inventoryTitle: "सत्यापित ब्लड बैंक और अस्पताल स्टॉक",
    inventorySubtitle: "अंतिम अपडेट समय के साथ रक्त घटकों की लाइव उपलब्धता।",
    simulationTitle: "आपातकालीन प्रतिक्रिया सिमुलेशन लैब",
    simulationSubtitle:
      "प्रतिक्रिया समय, सूचना कमी, औसत यात्रा दूरी और एस्केलेशन दर का मूल्यांकन करें।",
    rolePatient: "मरीज / अनुरोधकर्ता",
    roleDonor: "रक्तदाता",
    roleHospital: "अस्पताल",
    roleBloodBank: "ब्लड बैंक",
    roleAdmin: "प्रशासक",
  },
  gu: {
    appName: "બ્લડકનેક્ટ",
    tagline: "સ્માર્ટ રક્તદાન અને ઇમરજન્સી રિસ્પોન્સ સિસ્ટમ",
    navHome: "હોમ",
    navPortal: "મારું પોર્ટલ",
    navInventory: "બ્લડ બેંક સ્ટોક",
    navSimulation: "સિમ્યુલેશન લેબ",
    navLogin: "લોગ ઇન",
    navLogout: "લોગ આઉટ",
    heroBadge: "પ્રોગ્રેસિવ રેડિયસ ઇમરજન્સી મેચિંગ",
    heroTitle: "જરૂરિયાતમંદ દર્દીઓને મિનિટોમાં નજીકના ચકાસાયેલ રક્તદાતાઓ સાથે જોડવું",
    heroSubtitle:
      "બ્લડ ગ્રુપ સુસંગતતા, અંતર, ટ્રાફિક મુસાફરી સમય (ETA), દાતાની ઉપલબ્ધતા અને પરવાનગી-આધારિત લોકેશન દ્વારા સ્માર્ટ પ્રાથમિકતા.",
    createEmergencyBtn: "ઇમરજન્સી બ્લડ વિનંતી બનાવો",
    donorPortalBtn: "દાતા કંટ્રોલ પેનલ",
    runSimulationBtn: "સિમ્યુલેશન લેબ ખોલો",
    radiusTitle: "પ્રોગ્રેસિવ રેડિયસ સર્ચ",
    radiusDesc:
      "પ્રથમ ૨–૩ કિમીમાં દાતા શોધે છે અને જરૂર પડે ત્યારે જ ૫, ૧૦, ૧૫ અને ૨૦+ કિમી સુધી વિસ્તરે છે.",
    privacyTitle: "પરવાનગી-આધારિત ગોપનીયતા",
    privacyDesc:
      "રક્તદાતાઓ ઉપલબ્ધતા, પસંદગીના કલાકો, વિરામ અને લોકેશન પરવાનગીનું સંપૂર્ણ નિયંત્રણ રાખે છે.",
    multiDonorTitle: "મલ્ટિ-ડોનર કોઓર્ડિનેશન",
    multiDonorDesc:
      "એકથી વધુ યુનિટ માટે અનેક દાતાઓનું સંકલન કરે છે અને રદ થવા પર આપમેળે નવા દાતા શોધે છે.",
    medicalDisclaimer:
      "તબીબી સૂચના: BloodConnect ઇમરજન્સી રક્તદાતા સંકલનમાં મદદ કરે છે. વાસ્તવિક તબીબી યોગ્યતા, બ્લડ ગ્રુપિંગ અને ક્રોસ-મેચિંગની જવાબદારી લાયસન્સ પ્રાપ્ત આરોગ્ય કર્મચારીઓ અને અધિકૃત બ્લડ બેંકોની રહેશે.",
    activeRequests: "સક્રિય ઇમરજન્સી",
    verifiedBanks: "ચકાસાયેલ સંસ્થાઓ",
    availableDonors: "ઉપલબ્ધ રક્તદાતાઓ",
    inventoryTitle: "ચકાસાયેલ બ્લડ બેંક અને હોસ્પિટલ સ્ટોક",
    inventorySubtitle: "તાજેતરના અપડેટ સમય સાથે બ્લડ ઘટકોની લાઇવ ઉપલબ્ધતા.",
    simulationTitle: "ઇમરજન્સી રિસ્પોન્સ સિમ્યુલેશન લેબ",
    simulationSubtitle:
      "વાસ્તવિક પરિસ્થિતિઓમાં પ્રતિભાવ સમય, અંતર અને બ્લડ બેંક એસ્કેलेशन દરનું મૂલ્યાંકન કરો.",
    rolePatient: "દર્દી / વિનંતીકર્તા",
    roleDonor: "રક્તદાતા",
    roleHospital: "હોસ્પિટલ",
    roleBloodBank: "બ્લડ બેંક",
    roleAdmin: "એડમિન",
  },
};

export function getDictionary(lang: string | undefined | null): Dictionary {
  if (lang === "hi" || lang === "gu" || lang === "en") {
    return TRANSLATIONS[lang];
  }
  return TRANSLATIONS.en;
}
