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

// Firebase Admin SDK verifier (uses service account revocation check if configured,
// or projectId verification via Google's Firebase Admin SDK public keys otherwise)
let firebaseAdminAuth = null;
let hasServiceAccountCreds = false;
let adminInitAttempted = false;

async function getFirebaseAdminAuth() {
  if (adminInitAttempted) return firebaseAdminAuth;
  adminInitAttempted = true;

  try {
    const svcJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY;
    const appCredsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

    const { initializeApp, getApps, cert, applicationDefault } = await import('firebase-admin/app');
    const { getAuth } = await import('firebase-admin/auth');

    let app = getApps().find((a) => a.name === 'trafficpulse-admin');
    if (!app) {
      if (svcJson) {
        const parsed = JSON.parse(svcJson);
        hasServiceAccountCreds = true;
        app = initializeApp(
          {
            credential: cert(parsed),
            projectId: parsed.project_id || FIREBASE_PROJECT_ID,
          },
          'trafficpulse-admin'
        );
      } else if (clientEmail && privateKey) {
        hasServiceAccountCreds = true;
        app = initializeApp(
          {
            credential: cert({
              projectId: FIREBASE_PROJECT_ID,
              clientEmail,
              privateKey: privateKey.replace(/\\n/g, '\n'),
            }),
            projectId: FIREBASE_PROJECT_ID,
          },
          'trafficpulse-admin'
        );
      } else if (appCredsPath) {
        hasServiceAccountCreds = true;
        app = initializeApp(
          {
            credential: applicationDefault(),
            projectId: FIREBASE_PROJECT_ID,
          },
          'trafficpulse-admin'
        );
      } else {
        hasServiceAccountCreds = false;
        app = initializeApp({ projectId: FIREBASE_PROJECT_ID }, 'trafficpulse-admin');
      }
    }

    firebaseAdminAuth = getAuth(app);
    console.log(
      `[Auth] Firebase Admin SDK initialized (${hasServiceAccountCreds ? 'service-account + revocation checks' : `projectId "${FIREBASE_PROJECT_ID}"`}).`
    );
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

  // Verify using official Firebase Admin SDK (includes revocation check when service account exists)
  const adminAuth = await getFirebaseAdminAuth();
  if (adminAuth) {
    return await adminAuth.verifyIdToken(idToken, hasServiceAccountCreds);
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

const DEFAULT_AUTHORIZED_GITHUB_IDS = [
  '196158402', // maRia-1506A
  '196315326', // mubin25s
  '249620355', // Rakib255004
];

function getAuthorizedEmailSet() {
  const raw = process.env.AUTHORIZED_DEVELOPER_EMAILS || '';
  return new Set(
    raw
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
}

function getAuthorizedGithubIdSet() {
  if (process.env.AUTHORIZED_GITHUB_IDS === undefined) {
    return new Set(DEFAULT_AUTHORIZED_GITHUB_IDS);
  }
  const raw = process.env.AUTHORIZED_GITHUB_IDS;
  return new Set(
    raw
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean)
  );
}

export function isAuthorizedDeveloperClaims(decodedToken) {
  if (!decodedToken) return false;

  // Enforce GitHub-only authentication provider
  const signInProvider = decodedToken.firebase?.sign_in_provider;
  if (signInProvider !== 'github.com') {
    return false;
  }

  // 1. Explicit Firebase Custom Claims (set via Firebase Admin SDK)
  if (
    decodedToken.developer === true ||
    decodedToken.admin === true ||
    decodedToken.role === 'developer' ||
    decodedToken.role === 'admin'
  ) {
    return true;
  }

  // 2. Explicit Server-Side GitHub Numeric User ID Allowlist
  const githubIds = decodedToken.firebase?.identities?.['github.com'] || [];
  const allowedGithubIds = getAuthorizedGithubIdSet();
  if (githubIds.some((id) => allowedGithubIds.has(String(id).trim()))) {
    return true;
  }

  // 3. Explicit Server-Side Verified Email Allowlist (from .env / Render environment)
  const allowlist = getAuthorizedEmailSet();
  const email = (decodedToken.email || '').trim().toLowerCase();
  if (email && decodedToken.email_verified === true && allowlist.has(email)) {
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
      const signInProvider = decoded.firebase?.sign_in_provider || 'unknown';
      const githubId = decoded.firebase?.identities?.['github.com']?.[0] || null;

      if (signInProvider !== 'github.com') {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: GitHub sign-in is required for the Developer Portal.',
        });
      }

      const allowlist = getAuthorizedEmailSet();
      const email = (decoded.email || '').trim().toLowerCase();
      if (email && allowlist.has(email) && decoded.email_verified !== true) {
        console.warn(
          `[Auth] GitHub user ${githubId || 'unknown'} (${email}) rejected: Firebase token email_verified=${decoded.email_verified}. Add "${githubId}" to AUTHORIZED_GITHUB_IDS if using multiple-accounts-per-email.`
        );
        return res.status(403).json({
          success: false,
          error: `Forbidden: Your GitHub email is not marked verified in the Firebase token. Add GitHub ID "${githubId || 'unknown'}" to AUTHORIZED_GITHUB_IDS on the server or verify your primary GitHub email.`,
        });
      }

      console.warn(
        `[Auth] Rejected unauthorized GitHub account (GitHub ID: ${githubId || 'unknown'}, email: ${email || 'none'}).`
      );
      return res.status(403).json({
        success: false,
        error: `Forbidden: Your GitHub account (ID: ${githubId || 'unknown'}) is not authorized for the Developer Portal.`,
      });
    }

    req.developer = {
      uid: decoded.uid || decoded.sub,
      email: decoded.email || null,
      name: decoded.name || null,
      github_id: decoded.firebase?.identities?.['github.com']?.[0] || null,
      provider: decoded.firebase?.sign_in_provider || null,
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
  const githubAllowlist = getAuthorizedGithubIdSet();
  if (allowlist.size === 0 && githubAllowlist.size === 0 && !process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    console.warn(
      '[Auth] WARNING: AUTHORIZED_DEVELOPER_EMAILS / AUTHORIZED_GITHUB_IDS not set. GitHub Developer Portal APIs will fail closed (403) unless Firebase custom claims (developer: true) are present.'
    );
  } else {
    console.log(
      `[Auth] GitHub-only developer authorization active for "${FIREBASE_PROJECT_ID}" (${allowlist.size} email(s), ${githubAllowlist.size} GitHub ID(s)).`
    );
  }
}

