/**
 * Safely get item from localStorage
 */
export function getStorageItem(key) {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    console.warn('localStorage not available:', e);
    return null;
  }
}

/**
 * Safely remove item from localStorage
 * @returns {boolean} whether it worked
 */
export function removeStorageItem(key) {
  try {
    localStorage.removeItem(key);
    return true;
  } catch (e) {
    console.warn('localStorage not available:', e);
    return false;
  }
}

/**
 * Safely set item in localStorage
 * @returns {boolean} whether it worked
 */
export function setStorageItem(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    console.warn('localStorage not available:', e);
    return false;
  }
}
