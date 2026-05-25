import {
  deriveWrappingKey,
  exportKeyJwk,
  generateEcdhKeyPair,
  generateRoomKey,
  importPrivateKey,
  importPublicKey,
  wrapSessionKey,
} from "./crypto.js";
import { getPublicKey, setSessionKey, updatePublicKey } from "./api.js";

const KEYPAIR_STORAGE = "e2ee_keypair";

export async function ensureLocalKeyPair() {
  const stored = localStorage.getItem(KEYPAIR_STORAGE);
  if (stored) {
    const parsed = JSON.parse(stored);
    return {
      publicKey: await importPublicKey(parsed.publicKey),
      privateKey: await importPrivateKey(parsed.privateKey),
    };
  }

  const keyPair = await generateEcdhKeyPair();
  const publicKey = await exportKeyJwk(keyPair.publicKey);
  const privateKey = await exportKeyJwk(keyPair.privateKey);
  localStorage.setItem(KEYPAIR_STORAGE, JSON.stringify({ publicKey, privateKey }));

  return { publicKey: keyPair.publicKey, privateKey: keyPair.privateKey };
}

export function clearLocalKeyPair() {
  localStorage.removeItem(KEYPAIR_STORAGE);
}

export async function syncMyPublicKey() {
  const keyPair = await ensureLocalKeyPair();
  const publicJwk = await exportKeyJwk(keyPair.publicKey);
  return updatePublicKey(JSON.stringify(publicJwk));
}

export async function encryptRoomKeyForUser(roomId, userId) {
  const keyPair = await ensureLocalKeyPair();
  const otherUser = await getPublicKey(userId);
  if (!otherUser.public_key) {
    throw new Error("Target user has no public key");
  }

  const otherPublicKey = await importPublicKey(JSON.parse(otherUser.public_key));
  const wrappingKey = await deriveWrappingKey(keyPair.privateKey, otherPublicKey);
  const sessionKey = await generateRoomKey();
  const wrappedKey = await wrapSessionKey(sessionKey, wrappingKey);

  await setSessionKey(roomId, wrappedKey);
  return sessionKey;
}
