export const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'RideSync REST API',
    version: '1.0.0',
    description:
      'One Search. Every Ride. Best Price. Multi-platform ride comparison, booking, live tracking, payments, driver & admin REST API.',
  },
  servers: [{ url: '/api', description: 'RideSync API Base' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': {
      get: { summary: 'API health check', responses: { '200': { description: 'Healthy' } } },
    },
    '/auth/register': {
      post: { summary: 'Register user account', responses: { '201': { description: 'Registered' } } },
    },
    '/auth/login': {
      post: { summary: 'Login and obtain JWT tokens', responses: { '200': { description: 'Authenticated' } } },
    },
    '/auth/google': {
      post: { summary: 'Gmail / Google Sign-In', responses: { '200': { description: 'Authenticated' } } },
    },
    '/auth/phone-login/send': {
      post: { summary: 'Send Phone OTP for passwordless sign-in', responses: { '200': { description: 'OTP issued' } } },
    },
    '/auth/phone-login/verify': {
      post: { summary: 'Verify Phone OTP and sign in', responses: { '200': { description: 'Authenticated' } } },
    },
    '/auth/logout': {
      post: { summary: 'Logout and invalidate refresh token', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Logged out' } } },
    },
    '/auth/refresh': {
      post: { summary: 'Refresh access token', responses: { '200': { description: 'Token refreshed' } } },
    },
    '/auth/forgot-password': {
      post: { summary: 'Request password reset token', responses: { '200': { description: 'Token issued' } } },
    },
    '/rides/compare': {
      post: { summary: 'Compare fares across Uber, Ola, Rapido, Namma Yatri', responses: { '200': { description: 'Comparison quotes' } } },
    },
    '/rides/book': {
      post: { summary: 'Book a ride (Demo or Live adapter)', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Booking created' } } },
    },
    '/rides/book-guest': {
      post: { summary: 'Instant guest ride booking without prior login', responses: { '201': { description: 'Booking created & session issued' } } },
    },
    '/rides/history': {
      get: { summary: 'Get authenticated passenger trip history', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Bookings list' } } },
    },
    '/rides/{id}': {
      get: { summary: 'Get booking details', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Booking details' } } },
    },
    '/rides/{id}/status': {
      get: { summary: 'Get live booking status', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Status' } } },
    },
    '/rides/{id}/cancel': {
      post: { summary: 'Cancel booking and process demo refund if paid', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Cancelled' } } },
    },
    '/rides/{id}/invoice': {
      get: { summary: 'Download PDF invoice', security: [{ bearerAuth: [] }], responses: { '200': { description: 'PDF binary' } } },
    },
    '/providers': {
      get: { summary: 'List supported ride providers and capabilities', responses: { '200': { description: 'Providers' } } },
    },
    '/providers/health': {
      get: { summary: 'Provider adapter health status', responses: { '200': { description: 'Health status' } } },
    },
    '/locations/search': {
      get: { summary: 'Search addresses and landmarks', responses: { '200': { description: 'Location suggestions' } } },
    },
    '/locations/route': {
      post: { summary: 'Calculate multi-stop route and alternatives', responses: { '200': { description: 'Route geometry & metrics' } } },
    },
    '/payments/create-order': {
      post: { summary: 'Create Razorpay test-mode or demo payment order', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Order created' } } },
    },
    '/payments/verify': {
      post: { summary: 'Verify Razorpay HMAC signature and capture payment', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Verified' } } },
    },
    '/payments/wallet/create-order': {
      post: { summary: 'Create Razorpay order for RideSync Wallet top-up', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Order created' } } },
    },
    '/payments/wallet/verify': {
      post: { summary: 'Verify Razorpay signature and credit RideSync Wallet', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Wallet credited' } } },
    },
    '/payments/webhook': {
      post: { summary: 'Razorpay webhook receiver with signature verification', responses: { '200': { description: 'Received' } } },
    },
    '/payments/history': {
      get: { summary: 'User payment history', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Payments' } } },
    },
    '/users/profile': {
      get: { summary: 'Get user profile', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Profile' } } },
      put: { summary: 'Update user profile', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Updated' } } },
    },
    '/users/saved-addresses': {
      get: { summary: 'Get saved addresses', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Addresses' } } },
    },
    '/driver/requests': {
      get: { summary: 'Get incoming demo ride requests', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Requests' } } },
    },
    '/driver/accept-ride': {
      post: { summary: 'Accept a ride request', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Accepted' } } },
    },
    '/driver/update-status': {
      post: { summary: 'Progress trip status with OTP verification', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Updated' } } },
    },
    '/admin/dashboard': {
      get: { summary: 'Admin KPIs and analytics', security: [{ bearerAuth: [] }], responses: { '200': { description: 'KPIs' } } },
    },
    '/admin/users': {
      get: { summary: 'Manage users', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Users' } } },
    },
    '/admin/drivers': {
      get: { summary: 'Manage drivers', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Drivers' } } },
    },
    '/admin/bookings': {
      get: { summary: 'Manage bookings', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Bookings' } } },
    },
  },
};
