import type { ExerciseEntry, FoodEntry, WaterEntry, WeightEntry } from '../types';

const DB_NAME = 'cal-snap-db';
const DB_VERSION = 3;
const FOOD_STORE = 'foodLogs';
const EXERCISE_STORE = 'exerciseLogs';
const WEIGHT_STORE = 'weightLogs';
const WATER_STORE = 'waterLogs';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(FOOD_STORE)) {
        const foodStore = db.createObjectStore(FOOD_STORE, { keyPath: 'id' });
        foodStore.createIndex('by-date', 'date', { unique: false });
      }
      if (!db.objectStoreNames.contains(EXERCISE_STORE)) {
        const exerciseStore = db.createObjectStore(EXERCISE_STORE, { keyPath: 'id' });
        exerciseStore.createIndex('by-date', 'date', { unique: false });
      }
      if (!db.objectStoreNames.contains(WEIGHT_STORE)) {
        const weightStore = db.createObjectStore(WEIGHT_STORE, { keyPath: 'id' });
        weightStore.createIndex('by-date', 'date', { unique: false });
      }
      if (!db.objectStoreNames.contains(WATER_STORE)) {
        const waterStore = db.createObjectStore(WATER_STORE, { keyPath: 'id' });
        waterStore.createIndex('by-date', 'date', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

function getAllByDate<T extends { createdAt: number }>(
  storeName: string,
  date: string,
): Promise<T[]> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const index = tx.objectStore(storeName).index('by-date');
        const req = index.getAll(date);
        req.onsuccess = () => {
          const items = (req.result as T[]).sort((a, b) => b.createdAt - a.createdAt);
          resolve(items);
        };
        req.onerror = () => reject(req.error);
      }),
  );
}

function putItem<T>(storeName: string, item: T): Promise<void> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(item);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      }),
  );
}

function deleteItem(storeName: string, id: string): Promise<void> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      }),
  );
}

function getAllFromStore<T>(storeName: string): Promise<T[]> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve(req.result as T[]);
        req.onerror = () => reject(req.error);
      }),
  );
}

export const getFoodLogsByDate = (date: string) => getAllByDate<FoodEntry>(FOOD_STORE, date);
export const saveFoodLog = (entry: FoodEntry) => putItem(FOOD_STORE, entry);
export const deleteFoodLog = (id: string) => deleteItem(FOOD_STORE, id);

export const getExerciseLogsByDate = (date: string) =>
  getAllByDate<ExerciseEntry>(EXERCISE_STORE, date);
export const saveExerciseLog = (entry: ExerciseEntry) => putItem(EXERCISE_STORE, entry);
export const deleteExerciseLog = (id: string) => deleteItem(EXERCISE_STORE, id);

export const saveWeightLog = (date: string, weightKg: number) =>
  putItem<WeightEntry>(WEIGHT_STORE, {
    id: date,
    date,
    weightKg: Number(weightKg.toFixed(1)),
    createdAt: Date.now(),
  });

export async function getWaterLogByDate(date: string): Promise<number> {
  const items = await getAllByDate<WaterEntry>(WATER_STORE, date);
  return items[0]?.amountMl ?? 0;
}

export const saveWaterLog = (date: string, amountMl: number) =>
  putItem<WaterEntry>(WATER_STORE, {
    id: date,
    date,
    amountMl: Math.max(0, Math.round(amountMl)),
    createdAt: Date.now(),
  });

export async function getRecentFoods(limit = 6): Promise<FoodEntry[]> {
  const all = await getAllFromStore<FoodEntry>(FOOD_STORE);
  const sorted = all.sort((a, b) => b.createdAt - a.createdAt);
  const seen = new Set<string>();
  const recent: FoodEntry[] = [];

  for (const item of sorted) {
    const key = item.name.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    recent.push(item);
    if (recent.length >= limit) break;
  }
  return recent;
}

export async function getLogsInDateRange(
  startDate: string,
  endDate: string,
): Promise<{
  foodLogs: FoodEntry[];
  exerciseLogs: ExerciseEntry[];
  weightLogs: WeightEntry[];
}> {
  const { foodLogs, exerciseLogs, weightLogs } = await exportAllLogs();
  return {
    foodLogs: foodLogs.filter((f) => f.date >= startDate && f.date <= endDate),
    exerciseLogs: exerciseLogs.filter((e) => e.date >= startDate && e.date <= endDate),
    weightLogs: weightLogs
      .filter((w) => w.date >= startDate && w.date <= endDate)
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export async function exportAllLogs(): Promise<{
  foodLogs: FoodEntry[];
  exerciseLogs: ExerciseEntry[];
  weightLogs: WeightEntry[];
  waterLogs: WaterEntry[];
}> {
  const [foodLogs, exerciseLogs, weightLogs, waterLogs] = await Promise.all([
    getAllFromStore<FoodEntry>(FOOD_STORE),
    getAllFromStore<ExerciseEntry>(EXERCISE_STORE),
    getAllFromStore<WeightEntry>(WEIGHT_STORE),
    getAllFromStore<WaterEntry>(WATER_STORE),
  ]);
  return { foodLogs, exerciseLogs, weightLogs, waterLogs };
}

export async function replaceAllLogs(
  foodLogs: FoodEntry[],
  exerciseLogs: ExerciseEntry[],
  weightLogs: WeightEntry[] = [],
  waterLogs: WaterEntry[] = [],
): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      [FOOD_STORE, EXERCISE_STORE, WEIGHT_STORE, WATER_STORE],
      'readwrite',
    );
    const foodStore = tx.objectStore(FOOD_STORE);
    const exerciseStore = tx.objectStore(EXERCISE_STORE);
    const weightStore = tx.objectStore(WEIGHT_STORE);
    const waterStore = tx.objectStore(WATER_STORE);

    foodStore.clear();
    exerciseStore.clear();
    weightStore.clear();
    waterStore.clear();

    for (const item of foodLogs) foodStore.put(item);
    for (const item of exerciseLogs) exerciseStore.put(item);
    for (const item of weightLogs) weightStore.put(item);
    for (const item of waterLogs) waterStore.put(item);

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
