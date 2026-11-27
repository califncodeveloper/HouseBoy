import request from 'supertest';
import { createApp } from '../../src/app.js';
import { BadRequestError, UnauthorizedError } from '../../src/common/errors/app-error.js';

describe('Error Handling and 404 Routing', () => {
  const app = createApp();

  describe('404 Not Found Handler', () => {
    it('should return standardized 404 ApiResponse for unknown routes', async () => {
      const response = await request(app).get('/api/v1/non-existent-endpoint');

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({
        success: false,
        message: 'Cannot GET /api/v1/non-existent-endpoint',
        error: {
          code: 'ROUTE_NOT_FOUND',
        },
      });
    });
  });

  describe('Malformed JSON body', () => {
    it('should catch malformed JSON and return 400 ApiResponse', async () => {
      const response = await request(app)
        .post('/api/v1/auth')
        .set('Content-Type', 'application/json')
        .send('{ malformed json');

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        success: false,
        error: {
          code: 'INVALID_JSON_BODY',
        },
      });
    });
  });

  describe('AppError serialization', () => {
    it('should serialize custom AppError properly', () => {
      const badReq = new BadRequestError('Invalid input', 'CUSTOM_BAD_REQUEST', { field: 'email' });
      expect(badReq.statusCode).toBe(400);
      expect(badReq.code).toBe('CUSTOM_BAD_REQUEST');
      expect(badReq.details).toEqual({ field: 'email' });
      expect(badReq.toApiError()).toEqual({
        code: 'CUSTOM_BAD_REQUEST',
        message: 'Invalid input',
        details: { field: 'email' },
      });

      const unauth = new UnauthorizedError();
      expect(unauth.statusCode).toBe(401);
      expect(unauth.code).toBe('UNAUTHORIZED');
    });
  });
});
