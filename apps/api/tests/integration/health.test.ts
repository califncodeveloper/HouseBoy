import { jest } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { databaseService } from '../../src/config/database.js';

describe('Health and Readiness Endpoints', () => {
  const app = createApp();

  describe('GET /api/v1/health', () => {
    it('should return 200 with healthy status and metadata', async () => {
      const response = await request(app).get('/api/v1/health');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        success: true,
        message: expect.stringContaining('House Boy API'),
        data: {
          name: 'House Boy API',
          version: '0.1.0',
          environment: 'test',
          timestamp: expect.any(String),
        },
      });
      expect(response.headers['x-request-id']).toBeDefined();
    });
  });

  describe('GET /api/v1/health/ready', () => {
    it('should return 503 when database is unavailable', async () => {
      jest.spyOn(databaseService, 'checkConnection').mockResolvedValueOnce({
        isConnected: false,
        message: 'Database service is unavailable',
      });
      const response = await request(app).get('/api/v1/health/ready');

      expect(response.status).toBe(503);
      expect(response.body).toMatchObject({
        success: false,
        message: expect.stringContaining('database is unavailable'),
        error: {
          code: 'SERVICE_UNAVAILABLE',
          details: {
            database: {
              connected: false,
            },
          },
        },
      });
    });

    it('should return 200 when database is connected', async () => {
      jest.spyOn(databaseService, 'checkConnection').mockResolvedValueOnce({
        isConnected: true,
        message: 'Database connection verified',
        latencyMs: 3,
      });

      const response = await request(app).get('/api/v1/health/ready');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        success: true,
        message: 'Service is ready',
        data: {
          database: {
            connected: true,
            message: 'Database connection verified',
            latencyMs: 3,
          },
        },
      });
    });
  });
});

