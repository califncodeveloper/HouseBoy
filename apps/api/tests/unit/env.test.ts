import { validateEnv } from '../../src/config/env.js';

describe('Environment Configuration Validation', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('should parse valid development environment with defaults', () => {
    const config = validateEnv({
      NODE_ENV: 'development',
      PORT: '5000',
    });

    expect(config.NODE_ENV).toBe('development');
    expect(config.PORT).toBe(5000);
    expect(config.API_PREFIX).toBe('/api/v1');
    expect(Array.isArray(config.CORS_ORIGINS)).toBe(true);
  });

  it('should safely handle multiline escaped Firebase private keys', () => {
    const config = validateEnv({
      NODE_ENV: 'development',
      FIREBASE_PRIVATE_KEY: '"-----BEGIN RSA PRIVATE KEY-----\\nMIIE\\n-----END RSA PRIVATE KEY-----\\n"',
    });

    expect(config.FIREBASE_PRIVATE_KEY).toContain('\n');
    expect(config.FIREBASE_PRIVATE_KEY).not.toContain('\\n');
  });

  it('should throw an error in production when required credentials are missing', () => {
    expect(() => {
      validateEnv({
        NODE_ENV: 'production',
        PORT: '4000',
        // DATABASE_URL and FIREBASE credentials intentionally omitted
      });
    }).toThrow('Environment validation failed');
  });
});
