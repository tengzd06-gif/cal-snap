function toBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(base64url: string): ArrayBuffer {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function randomBytes(len = 32): ArrayBuffer {
  const buf = new Uint8Array(len);
  crypto.getRandomValues(buf);
  return buf.buffer;
}

export async function isPlatformBiometricsSupported(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !window.isSecureContext ||
    typeof PublicKeyCredential === 'undefined' ||
    !navigator.credentials
  ) {
    return false;
  }
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function registerBiometricLock(): Promise<string> {
  const supported = await isPlatformBiometricsSupported();
  if (!supported) {
    throw new Error('当前设备或浏览器不支持系统面容/指纹识别');
  }

  const userId = randomBytes(16);
  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: randomBytes(32),
      rp: {
        name: '拍卡 CalSnap',
        id: window.location.hostname,
      },
      user: {
        id: userId,
        name: 'calsnap-local-user',
        displayName: '拍卡本地隐私锁',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 }, // ES256 (iOS Secure Enclave)
        { type: 'public-key', alg: -257 }, // RS256 fallback
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60000,
      attestation: 'none',
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('未完成生物识别绑定');
  }
  return toBase64Url(credential.rawId);
}

export async function verifyBiometricLock(credentialId: string): Promise<boolean> {
  if (!credentialId) return false;
  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge: randomBytes(32),
      rpId: window.location.hostname,
      allowCredentials: [
        {
          type: 'public-key',
          id: fromBase64Url(credentialId),
          transports: ['internal'],
        },
      ],
      userVerification: 'required',
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  if (!assertion) return false;
  const response = assertion.response as AuthenticatorAssertionResponse;
  const flags = new Uint8Array(response.authenticatorData)[32] ?? 0;
  // Bit 2 (0x04) is User Verified (UV)
  return (flags & 0x04) !== 0;
}
