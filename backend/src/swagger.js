// src/swagger.js
// Swagger/OpenAPI 3.0 documentation served at /api/docs

const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AgroChain FRA Digital Platform API',
      version: '1.0.0',
      description: `REST API for Zambia's Food Reserve Agency digital platform.
      Manages farmer registration, FISP voucher issuance, logistics & produce tracking.
      
      **Auth:** Bearer JWT tokens. Access tokens expire in 15 minutes. Use POST /auth/refresh to rotate.`,
      contact: { name: 'FRA Digital Team' },
    },
    servers: [
      { url: 'http://localhost:3001', description: 'Local development' },
    ],
    components: {
      securitySchemes: {
        BearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
      schemas: {
        SuccessResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: { type: 'object' },
            message: { type: 'string' },
            pagination: {
              type: 'object',
              properties: { page: { type: 'integer' }, limit: { type: 'integer' }, total: { type: 'integer' }, pages: { type: 'integer' } },
            },
          },
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            data: { type: 'null' },
            message: { type: 'string' },
          },
        },
        Farmer: {
          type: 'object',
          properties: {
            farmer_id: { type: 'string', format: 'uuid' },
            nrc_number: { type: 'string', example: '123456/78/1' },
            full_name: { type: 'string' },
            phone: { type: 'string' },
            district: { type: 'string' },
            province: { type: 'string' },
            created_at: { type: 'string', format: 'date-time' },
          },
        },
        FispVoucher: {
          type: 'object',
          properties: {
            voucher_id: { type: 'string', format: 'uuid' },
            farmer_id: { type: 'string', format: 'uuid' },
            input_type: { type: 'string', enum: ['SEEDS', 'FERTILIZER', 'EQUIPMENT'] },
            status: { type: 'string', enum: ['ISSUED', 'REDEEMED', 'EXPIRED'] },
            qr_code_data: { type: 'string', description: 'Base64 PNG data URI for QR code' },
            issued_at: { type: 'string', format: 'date-time' },
            redeemed_at: { type: 'string', format: 'date-time', nullable: true },
          },
        },
      },
    },
    security: [{ BearerAuth: [] }],
    tags: [
      { name: 'Auth', description: 'Authentication & session management' },
      { name: 'Farmers', description: 'Farmer registration & farm tracking' },
      { name: 'FISP', description: 'FISP eligibility, voucher generation & redemption' },
      { name: 'Logistics', description: 'Produce collection & delivery tracking' },
      { name: 'Analytics', description: 'Dashboard & reporting endpoints' },
    ],
  },
  apis: ['./src/routes/*.js', './src/swagger-docs.js'],
};

const swaggerSpec = swaggerJsdoc(options);

function setupSwagger(app) {
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customCss: '.swagger-ui .topbar { background-color: #064e3b; }',
    customSiteTitle: 'AgroChain API Docs',
  }));
  app.get('/api/docs.json', (req, res) => res.json(swaggerSpec));
  console.log('[server] ✓ Swagger docs available at http://localhost:' + (process.env.PORT || 3001) + '/api/docs');
}

module.exports = { setupSwagger };
