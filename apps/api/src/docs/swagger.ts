import type { Express } from 'express';
import swaggerUi from 'swagger-ui-express';
import { APP_NAME, APP_VERSION } from '../common/constants/index.js';
import { env } from '../config/env.js';

export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: APP_NAME,
    version: APP_VERSION,
    description: 'House Boy - Backend API Documentation',
  },
  servers: [
    {
      url: `${env.API_PREFIX}`,
      description: 'Current API Version',
    },
    {
      url: `http://localhost:${env.PORT}${env.API_PREFIX}`,
      description: 'Local Development Server',
    },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Application liveness health check',
        description: 'Returns the operational status of the House Boy API application server.',
        responses: {
          200: {
            description: 'Application is running and healthy',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/HealthResponse',
                },
              },
            },
          },
        },
      },
    },
    '/health/ready': {
      get: {
        tags: ['Health'],
        summary: 'Application readiness probe',
        description:
          'Verifies that critical dependencies (MySQL database and authentication) are connected and ready.',
        responses: {
          200: {
            description: 'All critical dependencies are connected and ready',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ReadinessResponse',
                },
              },
            },
          },
          503: {
            description: 'One or more required dependencies are unavailable',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ErrorResponse',
                },
              },
            },
          },
        },
      },
    },
    '/auth/sync': {
      post: {
        tags: ['Authentication'],
        summary: 'Synchronize Firebase identity with MySQL user record',
        description:
          'Validates Firebase ID token, creates or safely updates the MySQL user, assigns the customer role, and returns sanitized profile.',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/SyncAuthRequest',
              },
            },
          },
        },
        responses: {
          200: {
            description: 'User successfully synchronized',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/AuthUserResponse',
                },
              },
            },
          },
          400: {
            description: 'Validation error or missing required fields',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ErrorResponse',
                },
              },
            },
          },
          401: {
            description: 'Missing, expired, or invalid Firebase Bearer token',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ErrorResponse',
                },
              },
            },
          },
          409: {
            description: 'Identity conflict (email or phone associated with another account)',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ErrorResponse',
                },
              },
            },
          },
          500: {
            description: 'Internal server error',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ErrorResponse',
                },
              },
            },
          },
        },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get current authenticated user profile',
        description:
          'Returns safe profile details, assigned roles, and profile summaries for the verified Bearer token user.',
        security: [{ BearerAuth: [] }],
        responses: {
          200: {
            description: 'User profile retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/AuthUserResponse',
                },
              },
            },
          },
          401: {
            description: 'Missing/invalid token or user not synchronized in database',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ErrorResponse',
                },
              },
            },
          },
          403: {
            description: 'Account is inactive or suspended',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ErrorResponse',
                },
              },
            },
          },
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'Logout user and revoke Firebase refresh tokens',
        description:
          'Revokes Firebase refresh tokens on the server (when configured). Client must discard local ID token.',
        security: [{ BearerAuth: [] }],
        responses: {
          200: {
            description: 'Successfully logged out',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiResponse',
                },
              },
            },
          },
          401: {
            description: 'Missing or invalid token',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ErrorResponse',
                },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      ApiResponse: {
        type: 'object',
        required: ['success', 'message'],
        properties: {
          success: {
            type: 'boolean',
            example: true,
          },
          message: {
            type: 'string',
            example: 'Operation completed successfully',
          },
          data: {
            type: 'object',
            nullable: true,
          },
          error: {
            $ref: '#/components/schemas/ApiErrorDetail',
            nullable: true,
          },
        },
      },
      ApiErrorDetail: {
        type: 'object',
        properties: {
          code: {
            type: 'string',
            example: 'RESOURCE_NOT_FOUND',
          },
          message: {
            type: 'string',
            example: 'Detailed error explanation',
          },
          details: {
            type: 'object',
            nullable: true,
          },
        },
      },
      HealthResponse: {
        allOf: [
          { $ref: '#/components/schemas/ApiResponse' },
          {
            type: 'object',
            properties: {
              data: {
                type: 'object',
                properties: {
                  name: { type: 'string', example: 'House Boy API' },
                  version: { type: 'string', example: '0.1.0' },
                  timestamp: { type: 'string', format: 'date-time' },
                  environment: { type: 'string', example: 'development' },
                },
              },
            },
          },
        ],
      },
      ReadinessResponse: {
        allOf: [
          { $ref: '#/components/schemas/ApiResponse' },
          {
            type: 'object',
            properties: {
              data: {
                type: 'object',
                properties: {
                  name: { type: 'string', example: 'House Boy API' },
                  version: { type: 'string', example: '0.1.0' },
                  timestamp: { type: 'string', format: 'date-time' },
                  environment: { type: 'string', example: 'development' },
                  database: {
                    type: 'object',
                    properties: {
                      connected: { type: 'boolean', example: true },
                      message: { type: 'string', example: 'Database connection verified' },
                      latencyMs: { type: 'number', example: 5 },
                    },
                  },
                  auth: {
                    type: 'object',
                    properties: {
                      configured: { type: 'boolean', example: true },
                    },
                  },
                },
              },
            },
          },
        ],
      },
      ErrorResponse: {
        allOf: [
          { $ref: '#/components/schemas/ApiResponse' },
          {
            type: 'object',
            properties: {
              success: { type: 'boolean', example: false },
              error: { $ref: '#/components/schemas/ApiErrorDetail' },
            },
          },
        ],
      },
      SyncAuthRequest: {
        type: 'object',
        properties: {
          fullName: { type: 'string', example: 'John Doe', minLength: 2, maxLength: 100 },
          email: { type: 'string', format: 'email', example: 'john.doe@example.com' },
          phone: { type: 'string', example: '+919876543210' },
          avatarUrl: { type: 'string', format: 'uri', example: 'https://example.com/avatar.jpg' },
          preferredLanguage: { type: 'string', example: 'en' },
          emergencyContactName: { type: 'string', example: 'Jane Doe' },
          emergencyContactPhone: { type: 'string', example: '+919876543211' },
          specialInstructions: { type: 'string', example: 'Please call before arrival' },
        },
      },
      SanitizedUserProfile: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          firebaseUid: { type: 'string' },
          fullName: { type: 'string' },
          email: { type: 'string', format: 'email' },
          phone: { type: 'string', nullable: true },
          avatarUrl: { type: 'string', nullable: true },
          status: { type: 'string', enum: ['active', 'inactive', 'suspended', 'pending'] },
          emailVerified: { type: 'boolean' },
          phoneVerified: { type: 'boolean' },
          roles: {
            type: 'array',
            items: { type: 'string', enum: ['customer', 'worker', 'admin'] },
          },
          customerProfile: {
            type: 'object',
            nullable: true,
            properties: {
              id: { type: 'string', format: 'uuid' },
              preferredLanguage: { type: 'string' },
              emergencyContactName: { type: 'string', nullable: true },
              emergencyContactPhone: { type: 'string', nullable: true },
              specialInstructions: { type: 'string', nullable: true },
            },
          },
          workerProfile: {
            type: 'object',
            nullable: true,
            properties: {
              id: { type: 'string', format: 'uuid' },
              verificationStatus: {
                type: 'string',
                enum: ['pending', 'approved', 'rejected', 'suspended'],
              },
              isVerified: { type: 'boolean' },
              isAvailable: { type: 'boolean' },
              bio: { type: 'string', nullable: true },
              experienceYears: { type: 'number', nullable: true },
              averageRating: { type: 'number' },
              totalReviews: { type: 'integer' },
              totalCompletedJobs: { type: 'integer' },
            },
          },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      AuthUserResponse: {
        allOf: [
          { $ref: '#/components/schemas/ApiResponse' },
          {
            type: 'object',
            properties: {
              data: { $ref: '#/components/schemas/SanitizedUserProfile' },
            },
          },
        ],
      },
    },
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Firebase ID Token',
      },
    },
  },
};

export function setupSwagger(app: Express): void {
  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customSiteTitle: 'House Boy API - Docs',
      customCss: '.swagger-ui .topbar { display: none }',
    })
  );

  // Raw JSON spec endpoint
  app.get('/api/docs.json', (_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  });
}
