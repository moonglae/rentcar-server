const express = require("express");
const router = express.Router();
const db = require("../firebase");

// Отримати всі бронювання для конкретного користувача
router.get("/bookings", async (req, res) => {
  const { userId, startDate, endDate } = req.query;
  if (!userId) {
    return res.status(400).json({ error: "userId is required" });
  }
  try {
    const snapshot = await db.collection("bookings").where("userId", "==", userId).get();
    const bookings = [];

    // Підготовка фільтрів
    let filterStart = startDate ? new Date(startDate + "T00:00:00") : null;
    let filterEnd = endDate ? new Date(endDate + "T00:00:00") : null;

    snapshot.forEach(doc => {
      const data = doc.data();
      let bookingStart = new Date(data.startDate + "T00:00:00");
      let bookingEnd = new Date(data.endDate + "T00:00:00");

      // Фільтрація по діапазону дат
      let isInRange = true;
      if (filterStart && bookingEnd < filterStart) isInRange = false;
      if (filterEnd && bookingStart > filterEnd) isInRange = false;

      if (isInRange) {
        bookings.push({ id: doc.id, ...data });
      }
    });

    res.json(bookings);
  } catch (error) {
    res.status(500).json({ error: "Database error", details: error.message });
  }
});


// Додати нове бронювання з перевіркою доступності
router.post("/bookings", async (req, res) => {
  const { carId, userId, startDate, endDate, fullName, cardEnding, car } = req.body;
  if (!carId || !userId || !startDate || !endDate || !fullName || !cardEnding || !car) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  try {
    // 1. Перевірка перетину дат
    const bookingsRef = db.collection("bookings");
    const overlapSnapshot = await bookingsRef
      .where("carId", "==", carId)
      .get();

    const sDate = new Date(startDate);
    const eDate = new Date(endDate);

    const overlap = overlapSnapshot.docs.some(doc => {
      const b = doc.data();
      const bStart = new Date(b.startDate);
      const bEnd = new Date(b.endDate);
      return sDate <= bEnd && eDate >= bStart;
    });

    if (overlap) {
      return res.status(409).json({ error: "Авто вже заброньовано на ці дати" });
    }

    // 2. Перевірка кількості доступних авто
    const carDoc = await db.collection("cars").doc(carId).get();
    if (!carDoc.exists) {
      return res.status(404).json({ error: "Авто не знайдено" });
    }
    const carData = carDoc.data();
    if (!carData.Available || carData.Available < 1) {
      return res.status(409).json({ error: "Авто недоступне для бронювання" });
    }

    // 3. Додаємо бронювання
    await bookingsRef.add({
      carId,
      userId,
      startDate,
      endDate,
      fullName,
      cardEnding,
      car
    });

    // 4. Зменшуємо кількість доступних авто
    await db.collection("cars").doc(carId).update({
      Available: carData.Available - 1
    });

    res.status(201).json({ message: "Бронювання успішно створено" });
  } catch (error) {
    res.status(500).json({ error: "Database error", details: error.message });
  }
});

// Отримати всі авто
router.get("/cars", async (req, res) => {
  try {
    const snapshot = await db.collection("cars").get();
    const cars = [];
    snapshot.forEach(doc => cars.push({ id: doc.id, ...doc.data() }));
    res.json(cars);
  } catch (error) {
    res.status(500).json({ error: "Database error", details: error.message });
  }
});

module.exports = router;
