const admin = require("firebase-admin");

let serviceAccount;

if (process.env.FIREBASE_SERVICE_ACCOUNT) {
  // Якщо ключ у змінній середовища — парсимо його
  serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
} else {
  // Якщо змінної немає — пробуємо завантажити файл
  try {
    serviceAccount = require('./serviceAccountKey.json');
  } catch (err) {
    console.error("Service account not found in environment or file.");
    process.exit(1); // зупинити процес, якщо немає ключа
  }
}

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}

const db = admin.firestore();

module.exports = db;
