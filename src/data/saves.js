const STORAGE_KEY = 'fut-simulator-saves';

export function listSaves() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

export function saveCareers(saves) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saves));
}

export function createCareer({ name, manager, clubId }) {
  return {
    id: crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: name.trim(),
    manager: manager.trim(),
    clubId,
    createdAt: new Date().toISOString(),
    season: '2025/26'
  };
}
