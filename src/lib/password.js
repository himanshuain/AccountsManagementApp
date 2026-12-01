import bcrypt from "bcryptjs";

const SALT_ROUNDS = 10;

const BCRYPT_HASH_REGEX = /^\$2[aby]\$\d{2}\$.{53}$/;

function isBcryptHash(value) {
  if (!value || typeof value !== "string") return false;
  return BCRYPT_HASH_REGEX.test(value);
}

export async function hashPassword(password) {
  return bcrypt.hash(String(password), SALT_ROUNDS);
}

export async function hashPin(pin) {
  return hashPassword(pin);
}

export async function verifyPassword(password, storedValue) {
  const passwordStr = String(password);

  if (isBcryptHash(storedValue)) {
    try {
      const valid = await bcrypt.compare(passwordStr, storedValue);
      return { valid, needsUpgrade: false };
    } catch (error) {
      console.error("bcrypt compare error:", error);
      return { valid: false, needsUpgrade: false };
    }
  }

  const valid = passwordStr === storedValue;
  return { valid, needsUpgrade: valid }; 
}

export async function verifyPin(pin, storedValue) {
  return verifyPassword(pin, storedValue);
}

export function isHashed(value) {
  return isBcryptHash(value);
}

export function validatePasswordStrength(password) {
  const errors = [];

  if (!password || password.length < 6) {
    errors.push("Password must be at least 6 characters long");
  }

  if (password && password.length > 128) {
    errors.push("Password must be less than 128 characters");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export default {
  hashPassword,
  hashPin,
  verifyPassword,
  verifyPin,
  isHashed,
  validatePasswordStrength,
};
