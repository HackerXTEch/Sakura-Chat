const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function fromBase64(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function generateEcdhKeyPair() {
  return window.crypto.subtle.generateKey(
    {
      name: "ECDH",
      namedCurve: "P-256",
    },
    true,
    ["deriveKey", "deriveBits"],
  );
}

export async function exportKeyJwk(key) {
  return window.crypto.subtle.exportKey("jwk", key);
}

export async function importPublicKey(jwk) {
  return window.crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDH", namedCurve: "P-256" },
    true,
    [],
  );
}

export async function importPrivateKey(jwk) {
  return window.crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveKey", "deriveBits"],
  );
}

export async function deriveWrappingKey(privateKey, publicKey) {
  return window.crypto.subtle.deriveKey(
    {
      name: "ECDH",
      public: publicKey,
    },
    privateKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function generateRoomKey() {
  return window.crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );
}

export async function exportAesKey(key) {
  const raw = await window.crypto.subtle.exportKey("raw", key);
  return toBase64(raw);
}

export async function importAesKey(rawBase64) {
  return window.crypto.subtle.importKey(
    "raw",
    fromBase64(rawBase64),
    { name: "AES-GCM" },
    true,
    ["encrypt", "decrypt"],
  );
}

export async function encryptString(key, plaintext) {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    textEncoder.encode(plaintext),
  );

  return {
    iv: toBase64(iv),
    data: toBase64(ciphertext),
  };
}

export async function decryptString(key, payload) {
  const iv = new Uint8Array(fromBase64(payload.iv));
  const data = fromBase64(payload.data);
  const plaintext = await window.crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    data,
  );
  return textDecoder.decode(plaintext);
}

export async function wrapSessionKey(sessionKey, wrappingKey) {
  const rawKey = await window.crypto.subtle.exportKey("raw", sessionKey);
  const encrypted = await encryptString(wrappingKey, toBase64(rawKey));
  return JSON.stringify(encrypted);
}

export async function unwrapSessionKey(payloadString, wrappingKey) {
  const payload = JSON.parse(payloadString);
  const rawKeyBase64 = await decryptString(wrappingKey, payload);
  return importAesKey(rawKeyBase64);
}
