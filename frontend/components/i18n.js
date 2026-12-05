'use client'
// UI string catalogs. Safety-critical text comes ONLY from these pre-translated
// static templates — never from live LLM translation.
export const LANGS = [
  { k: 'en', label: 'English' }, { k: 'hi', label: 'हिन्दी' }, { k: 'kn', label: 'ಕನ್ನಡ' },
  { k: 'ta', label: 'தமிழ்' }, { k: 'te', label: 'తెలుగు' }, { k: 'mr', label: 'मराठी' }, { k: 'bn', label: 'বাংলা' },
]
const T = {
  en: { tagline: 'Intelligence layer above licensed blood banks', fee: 'Rs 400 transfer fee · blood itself is free', plateletsCold: 'Platelets: 20–24°C, agitated, NEVER refrigerated.', redCold: 'Red cells: 2–6°C cold chain.', approveHuman: 'A human approves every transfer — AI only recommends.', otpAsk: 'Share the 4-digit OTP with the hospital to confirm delivery.', confirmFirst: 'Please confirm before anything is created.' },
  hi: { tagline: 'लाइसेंस प्राप्त ब्लड बैंकों के ऊपर इंटेलिजेंस परत', fee: '₹400 ट्रांसफर शुल्क · रक्त निःशुल्क है', plateletsCold: 'प्लेटलेट्स: 20–24°C, हिलाते रहें, कभी फ्रिज में न रखें।', redCold: 'रेड सेल्स: 2–6°C कोल्ड चेन।', approveHuman: 'हर ट्रांसफर एक मानव अनुमोदित करता है — AI केवल सुझाव देता है।', otpAsk: 'डिलीवरी की पुष्टि हेतु 4 अंकों का OTP अस्पताल से साझा करें।', confirmFirst: 'बनाने से पहले कृपया पुष्टि करें।' },
  kn: { tagline: 'ಪರವಾನಗಿ ಪಡೆದ ರಕ್ತ ಬ್ಯಾಂಕ್‌ಗಳ ಮೇಲಿನ ಬುದ್ಧಿವಂತ ಪದರ', fee: '₹400 ವರ್ಗಾವಣೆ ಶುಲ್ಕ · ರಕ್ತ ಉಚಿತ', plateletsCold: 'ಪ್ಲೇಟ್‌ಲೆಟ್‌ಗಳು: 20–24°C, ಅಲುಗಾಡಿಸುತ್ತಿರಿ, ಎಂದಿಗೂ ಫ್ರಿಜ್‌ನಲ್ಲಿ ಇಡಬೇಡಿ।', redCold: 'ಕೆಂಪು ಕಣಗಳು: 2–6°C ಕೋಲ್ಡ್ ಚೈನ್।', approveHuman: 'ಪ್ರತಿ ವರ್ಗಾವಣೆಯನ್ನು ಮಾನವರೇ ಅನುಮೋದಿಸುತ್ತಾರೆ — AI ಶಿಫಾರಸು ಮಾತ್ರ.', otpAsk: 'ವಿತರಣೆ ದೃಢೀಕರಿಸಲು 4-ಅಂಕಿಯ OTP ಹಂಚಿಕೊಳ್ಳಿ.', confirmFirst: 'ರಚಿಸುವ ಮೊದಲು ದಯವಿಟ್ಟು ದೃಢೀಕರಿಸಿ.' },
  ta: { tagline: 'உரிமம் பெற்ற இரத்த வங்கிகளுக்கு மேல் நுண்ணறிவு அடுக்கு', fee: '₹400 பரிமாற்ற கட்டணம் · இரத்தம் இலவசம்', plateletsCold: 'பிளேட்லெட்டுகள்: 20–24°C, குலுக்கவும், குளிர்சாதனத்தில் வைக்க வேண்டாம்.', redCold: 'சிவப்பணுக்கள்: 2–6°C குளிர் சங்கிலி.', approveHuman: 'ஒவ்வொரு பரிமாற்றத்தையும் மனிதரே அங்கீகரிப்பார் — AI பரிந்துரை மட்டுமே.', otpAsk: 'விநியோகத்தை உறுதிப்படுத்த 4 இலக்க OTP-ஐ பகிரவும்.', confirmFirst: 'உருவாக்கும் முன் உறுதிப்படுத்தவும்.' },
  te: { tagline: 'లైసెన్స్ పొందిన బ్లడ్ బ్యాంకులపై తెలివైన పొర', fee: '₹400 బదిలీ రుసుము · రక్తం ఉచితం', plateletsCold: 'ప్లేట్‌లెట్లు: 20–24°C, కదిలిస్తూ ఉండండి, ఫ్రిజ్‌లో పెట్టవద్దు.', redCold: 'ఎర్ర కణాలు: 2–6°C కోల్డ్ చైన్.', approveHuman: 'ప్రతి బదిలీని మనిషే ఆమోదిస్తారు — AI సిఫార్సు మాత్రమే.', otpAsk: 'డెలివరీ నిర్ధారణకు 4-అంకెల OTP పంచుకోండి.', confirmFirst: 'సృష్టించే ముందు నిర్ధారించండి.' },
  mr: { tagline: 'परवानाधारक रक्तपेढ्यांवरील बुद्धिमत्ता थर', fee: '₹400 हस्तांतरण शुल्क · रक्त मोफत', plateletsCold: 'प्लेटलेट्स: 20–24°C, हलवत ठेवा, कधीही फ्रीजमध्ये ठेवू नका.', redCold: 'लाल पेशी: 2–6°C कोल्ड चेन.', approveHuman: 'प्रत्येक हस्तांतरण माणूस मंजूर करतो — AI फक्त शिफारस करते.', otpAsk: 'वितरणाची पुष्टी करण्यासाठी 4-अंकी OTP सामायिक करा.', confirmFirst: 'तयार करण्यापूर्वी कृपया पुष्टी करा.' },
  bn: { tagline: 'লাইসেন্সপ্রাপ্ত ব্লাড ব্যাংকের উপর বুদ্ধিমত্তা স্তর', fee: '₹400 স্থানান্তর ফি · রক্ত বিনামূল্যে', plateletsCold: 'প্লেটলেট: 20–24°C, নাড়তে থাকুন, কখনও ফ্রিজে রাখবেন না।', redCold: 'লোহিত কণিকা: 2–6°C কোল্ড চেইন।', approveHuman: 'প্রতিটি স্থানান্তর মানুষ অনুমোদন করে — AI শুধু সুপারিশ করে।', otpAsk: 'ডেলিভারি নিশ্চিত করতে 4-সংখ্যার OTP শেয়ার করুন।', confirmFirst: 'তৈরির আগে অনুগ্রহ করে নিশ্চিত করুন।' },
}
export function t(lang, key) { return (T[lang] && T[lang][key]) || T.en[key] || key }
// Note: Kannada/Telugu LLM quality must be tested before the demo;
// fall back to English with a notice if confidence is low.
export const I18N_NOTE = 'Safety text above is pre-translated. LLM chat/voice replies fall back to English with a notice if confidence is low (esp. Kannada/Telugu — test before demo).'
