const keyFor = id => `tasukeon:clear:${id}`;
const soundKey = 'tasukeon:sound';

function read(key, valid) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return { available: true, value: null };
    const data = JSON.parse(raw);
    if (data?.version === 1 && valid(data.value)) return { available: true, value: data.value };
  } catch {
    // Restricted storage and malformed records both keep the stored bytes unchanged.
  }
  return { available: false, value: null };
}

function write(key, value, valid) {
  if (!read(key, valid).available) return false;
  try {
    localStorage.setItem(key, JSON.stringify({ version: 1, value }));
    return true;
  } catch {
    return false;
  }
}

const isClear = value => value === true;
const isBoolean = value => typeof value === 'boolean';
export function affectsClears(key) {
  return key === null || key.startsWith('tasukeon:clear:');
}
export const affectsSound = key => key === null || key === soundKey;

export const getClear = id => read(keyFor(id), isClear).value === true;
export const saveClear = id => write(keyFor(id), true, isClear);
export const getSound = () => read(soundKey, isBoolean).value ?? true;
export const saveSound = enabled => write(soundKey, enabled, isBoolean);
