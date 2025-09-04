# Bike Riding App Backend

This is the backend server for the Bike Riding App, built with Node.js, Express, and Supabase.

## Setup Instructions

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file in the root directory with the following variables:
   ```
   # Server Configuration
   PORT=3000

   # Supabase Configuration
   SUPABASE_URL=your_supabase_url_here
   SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key_here
   ```

3. Start the server:
   ```bash
   node index.js
   ```

## Available Endpoints

- `GET /health`: Health check endpoint to verify server status
- `POST /auth/signin`: Initiate OAuth sign-in with Google or Apple
- `GET /auth/callback`: OAuth callback handler
- `POST /auth/signup`: Complete user registration with additional details

## Environment Variables

- `PORT`: The port number for the server (default: 3000)
- `SUPABASE_URL`: Your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY`: Your Supabase service role key (for admin access)

## Testing with Postman

1. Sign In:
   ```
   POST http://localhost:3000/auth/signin
   Body: { "provider": "google" }
   ```

2. Callback (simulated):
   ```
   GET http://localhost:3000/auth/callback?code=<mock-code>
   ```

3. Sign Up:
   ```
   POST http://localhost:3000/auth/signup
   Body: {
     "name": "Test User",
     "date_of_birth": "1990-01-01",
     "fuel_capacity_km": 200
   }
   ```
