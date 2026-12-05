import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'trafficpulse-dhaka';
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

// Cached Google public X.509 certificates for verifying Firebase ID tokens (RS256)
let cachedCerts = null;
let certsExpiresAt = 0;

// Optional firebase-admin verifier (used automatically if service account credentials exist in env)
let firebaseAdminAuth = null;
let adminInitAttempted = false;

async function getFirebaseAdminAuth() {
  if (adminInitAttempted) return firebaseAdminAuth;
  adminInitAttempted = true;

  try {
    const svcJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY;
    const appCredsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

    if (!svcJson && !(clientEmail && privateKey) && !appCredsPath) {
      return null;
    }

    const adminMod = await import('firebase-admin');
    const admin = adminMod.default || adminMod;

    if (!admin.apps || admin.apps.length === 0) {
      if (svcJson) {
        const parsed = JSON.parse(svcJson);
        admin.initializeApp({
          credential: admin.credential.cert(parsed),
          projectId: parsed.project_id || FIREBASE_PROJECT_ID,
        });
      } else if (clientEmail && privateKey) {
        admin.initializeApp({
          credential: admin.credential.cert({
            projectId: FIREBASE_PROJECT_ID,
            clientEmail,
            privateKey: privateKey.replace(/\\n/g, '\n'),
          }),
          projectId: FIREBASE_PROJECT_ID,
        });
      } else {
        admin.initializeApp({
          credential: admin.credential.applicationDefault(),
          projectId: FIREBASE_PROJECT_ID,
        });
      }
    }

    firebaseAdminAuth = admin.auth();
    console.log('[Auth] Firebase Admin SDK initialized for server-side ID token verification.');
    return firebaseAdminAuth;
  } catch (err) {
    console.warn('[Auth] Firebase Admin SDK unavailable, using Google X.509 JWKS verification:', err.message);
    return null;
  }
}

function base64UrlDecode(str) {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

async function fetchGooglePublicCerts() {
  const now = Date.now();
  if (cachedCerts && now < certsExpiresAt) {
    return cachedCerts;
  }

  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Google Firebase public keys (${res.status})`);
  }

  const certs = await res.json();
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) : 3600;

  cachedCerts = certs;
  certsExpiresAt = now + maxAgeSec * 1000;
  return certs;
}

/**
 * Verifies a Firebase Authentication ID token cryptographically according to
 * Google's official Firebase ID token verification specification.
 */
export async function verifyFirebaseIdToken(idToken) {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('Missing Firebase ID token');
  }

  // Prefer official firebase-admin verification (includes revocation check) when service account exists
  const adminAuth = await getFirebaseAdminAuth();
  if (adminAuth) {
    return await adminAuth.verifyIdToken(idToken, true);
  }

  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed JWT token');
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(base64UrlDecode(headerB64).toString('utf8'));
  const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8'));

  if (header.alg !== 'RS256') {
    throw new Error(`Unsupported JWT algorithm: ${header.alg}`);
  }
  if (!header.kid) {
    throw new Error('Missing key ID (kid) in JWT header');
  }

  const certs = await fetchGooglePublicCerts();
  const pem = certs[header.kid];
  if (!pem) {
    // Force refresh once in case keys rotated
    certsExpiresAt = 0;
    const refreshedCerts = await fetchGooglePublicCerts();
    if (!refreshedCerts[header.kid]) {
      throw new Error('Token signed with unknown or expired key ID');
    }
    return verifyPayloadAndSignature(headerB64, payloadB64, sigB64, refreshedCerts[header.kid], payload);
  }

  return verifyPayloadAndSignature(headerB64, payloadB64, sigB64, pem, payload);
}

function verifyPayloadAndSignature(headerB64, payloadB64, sigB64, pem, payload) {
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signature = base64UrlDecode(sigB64);
  const isValidSig = verifier.verify(pem, signature);
  if (!isValidSig) {
    throw new Error('Invalid Firebase token signature');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;

  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Token audience mismatch');
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error('Token issuer mismatch');
  }
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Firebase token expired');
  }
  if (!payload.iat || payload.iat > nowSec + 60) {
    throw new Error('Token issued-at timestamp invalid');
  }
  if (!payload.auth_time || payload.auth_time > nowSec + 60) {
    throw new Error('Token auth_time invalid');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Token subject (uid) missing');
  }

  return {
    ...payload,
    uid: payload.user_id || payload.sub,
  };
}

function getAuthorizedEmailSet() {
  const raw = process.env.AUTHORIZED_DEVELOPER_EMAILS || '';
  return new Set(
    raw
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isAuthorizedDeveloperClaims(decodedToken) {
  if (!decodedToken) return false;

  // 1. Explicit Firebase Custom Claims (set via Firebase Admin SDK)
  if (
    decodedToken.developer === true ||
    decodedToken.admin === true ||
    decodedToken.role === 'developer' ||
    decodedToken.role === 'admin'
  ) {
    return true;
  }

  // 2. Explicit Server-Side Email Allowlist (from .env / Render environment)
  const allowlist = getAuthorizedEmailSet();
  const email = (decodedToken.email || '').trim().toLowerCase();
  if (email && allowlist.has(email)) {
    return true;
  }

  return false;
}

/**
 * Express middleware protecting private developer endpoints.
 * Rejects unauthenticated requests (401) and non-developer accounts (403).
 */
export async function requireDeveloperAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required. Please sign in through the Developer Portal.',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Empty bearer token.',
      });
    }

    const decoded = await verifyFirebaseIdToken(token);

    if (!isAuthorizedDeveloperClaims(decoded)) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Your account is not authorized for the Developer Portal.',
      });
    }

    req.developer = {
      uid: decoded.uid || decoded.sub,
      email: decoded.email || null,
      name: decoded.name || null,
      email_verified: Boolean(decoded.email_verified),
      role: decoded.admin ? 'admin' : 'developer',
    };

    return next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      error: `Unauthorized: ${err.message}`,
    });
  }
}

export function logAuthSecurityConfig() {
  const allowlist = getAuthorizedEmailSet();
  if (allowlist.size === 0 && !process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    console.warn(
      '[Auth] WARNING: AUTHORIZED_DEVELOPER_EMAILS is not set in environment. Developer Portal APIs will fail closed (403) unless Firebase custom claims (developer: true) are present.'
    );
  } else {
    console.log(
      `[Auth] Developer authorization active for Firebase project "${FIREBASE_PROJECT_ID}" (${allowlist.size} allowlisted email(s)).`
    );
  }
}

