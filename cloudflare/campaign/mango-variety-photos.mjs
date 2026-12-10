const mangoClassify = {
  author: "Md. Sajedur Rahman, Md. Mahfuz Ahmed Nahin, Mollika Rani ও Md. Ashraful Islam",
  source: "https://www.kaggle.com/datasets/researchersajid/mangoclassify-12-native-mango-dataset-from-bd",
  license: "CC BY 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
};

const mangoImageBd = {
  author: "Md Hasanul Ferdaus ও সহলেখক, MangoImageBD",
  source: "https://data.mendeley.com/datasets/hp2cdckpdr/2",
  license: "CC BY 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
};

const commonsNakFazli = {
  author: "রামিশা তাবাস্সুম",
  source: "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent("নাক ফজলি (আম).jpg"),
  license: "CC BY-SA 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
};

const specimens = [
  ["amrapali-mango", 1200, 904, "ডিম্বাকার সবুজ আম্রপালি আম", mangoClassify, "Amrapali/IMG_20250627_173743.jpg"],
  ["banana-mango", 1200, 904, "সরু লম্বাটে হলুদ বানানা আম", mangoClassify, "Banana/IMG_20250627_181840.jpg"],
  ["bari-aam-4-mango", 1200, 1600, "সবুজ খোসার বারি আম-৪", mangoClassify, "Bari 4/IMG20250628183408.jpg"],
  ["fazli-mango", 1200, 904, "প্রশস্ত সবুজ খোসার ফজলি আম", mangoClassify, "Fazli/IMG_20250628_171713.jpg"],
  ["gobindobhog-mango", 1200, 904, "গোল সবুজ-হলুদ গোবিন্দভোগ আম", mangoClassify, "GobindoBhog/IMG_20250517_163254.jpg"],
  ["gopalbhog-mango", 1200, 1600, "ডাঁটাসহ ডিম্বাকার গোপালভোগ আম", mangoClassify, "GopalBhog/IMG_20250601_172919.jpg"],
  ["haribhanga-mango", 1200, 904, "এক প্রান্ত সরু সবুজ হাঁড়িভাঙ্গা আম", mangoClassify, "Harivanga/IMG_20250608_101656.jpg"],
  ["himsagar-mango", 1200, 1181, "সবুজ-হলুদ খোসার হিমসাগর আম", mangoClassify, "Himsagar/IMG_20250517_153108.jpg"],
  ["langra-mango", 1200, 904, "ডাঁটাসহ সবুজ-হলুদ ল্যাংড়া আম", mangoClassify, "Langra/IMG_20250525_173844.jpg"],
  ["ashwina-mango", 504, 800, "হলুদ খোসায় ছোপসহ আশ্বিনা আমের গবেষণা নমুনা", mangoImageBd, "Ashshina Classic/Ashshina Classic_1273889.jpg"],
  ["gourmati-mango", 504, 800, "হলুদ-সবুজ গৌড়মতি আমের গবেষণা নমুনা", mangoImageBd, "Gourmoti/Gourmoti_1478504.jpg"],
  ["nak-fazli-mango", 480, 640, "গাছে ঝুলে থাকা সবুজ নাক ফজলি আম", commonsNakFazli, "নাক ফজলি (আম).jpg"],
];

export const photos = Object.fromEntries(specimens.map(([slug, width, height, alt, credit, original]) =>
  [slug, { ...credit, path: "/assets/mango-varieties/" + slug + ".webp", width, height, alt, original }],
));
