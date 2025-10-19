# Authentication API Documentation

This document provides detailed information about the authentication endpoints and how to integrate them with your frontend application.

## Base URL

### Web Development
```
http://localhost:3000
```

### React Native Development
```javascript
// Platform-specific base URLs
const getBaseUrl = () => {
  if (__DEV__) {
    if (Platform.OS === 'android') {
      return 'http://10.0.2.2:3000'; // Android Emulator
      // return 'http://YOUR_MACHINE_IP:3000'; // Physical Android device
    }
    return 'http://localhost:3000'; // iOS
  }
  return 'https://your-production-api.com'; // Production
};
```

## Authentication Endpoints

### 1. Email Registration
Register a new user with email and password.

```
POST /auth/email/signup
```

#### Request
- Method: `POST`
- Content-Type: `application/json`

#### Request Body
```json
{
  "email": "user@example.com",
  "password": "securepassword",
  "name": "John Doe",
  "date_of_birth": "1990-01-01",  // Optional
  "fuel_capacity_km": 200         // Optional
}
```

#### Response
```json
{
  "message": "Registration successful. Please check your email to confirm your account.",
  "user": {
    "id": "...",
    "email": "user@example.com",
    // ... other user data
  }
}
```

#### Example Usage (React Web)
```javascript
const register = async (userData) => {
  try {
    const response = await fetch('http://localhost:3000/auth/email/signup', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(userData),
    });
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Registration failed');
    }
    
    console.log('Registration successful:', data.message);
    // Redirect to login page or show verification message
  } catch (error) {
    console.error('Registration error:', error.message);
  }
};
```

#### Example Usage (React Native)
```javascript
const register = async (userData) => {
  try {
    const response = await fetch(`${getBaseUrl()}/auth/email/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(userData),
    });
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Registration failed');
    }
    
    console.log('Registration successful:', data.message);
    // Navigate to login screen or show verification message
  } catch (error) {
    console.error('Registration error:', error.message);
  }
};
```

### 2. Email Login
Authenticate a user with email and password.

```
POST /auth/email/login
```

#### Request
- Method: `POST`
- Content-Type: `application/json`

#### Request Body
```json
{
  "email": "user@example.com",
  "password": "securepassword"
}
```

#### Response
```json
{
  "message": "Login successful",
  "session": {
    "access_token": "...",
    "refresh_token": "...",
    "user": {
      "id": "...",
      "email": "user@example.com",
      // ... other user data
    }
  }
}
```

#### Example Usage (React Web)
```javascript
const login = async (credentials) => {
  try {
    const response = await fetch('http://localhost:3000/auth/email/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(credentials),
    });
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Login failed');
    }
    
    // Store session and redirect
    localStorage.setItem('session', JSON.stringify(data.session));
    navigate('/dashboard');
  } catch (error) {
    console.error('Login error:', error.message);
  }
};
```

#### Example Usage (React Native)
```javascript
const login = async (credentials) => {
  try {
    const response = await fetch(`${getBaseUrl()}/auth/email/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(credentials),
    });
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Login failed');
    }
    
    // Store session securely and navigate
    await storeAuthToken(data.session);
    navigation.navigate('Dashboard');
  } catch (error) {
    console.error('Login error:', error.message);
  }
};
```

### 3. Initiate OAuth Sign In
Starts the OAuth authentication process with a specified provider.

```
POST /auth/signin
```

#### Request
- Method: `POST`
- Content-Type: `application/json`

#### Request Body
```json
{
  "provider": "google" | "apple"
}
```

#### Response
```json
{
  "url": "https://your-oauth-url",
  "provider": "google",
  "session": null
}
```

#### Example Usage (React Web)
```javascript
const signIn = async (provider) => {
  try {
    const response = await fetch('http://localhost:3000/auth/signin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ provider }),
    });
    const data = await response.json();
    
    // Redirect to OAuth provider
    window.location.href = data.url;
  } catch (error) {
    console.error('Sign in error:', error);
  }
};
```

#### Example Usage (React Native)
```javascript
import { Platform } from 'react-native';

const getBaseUrl = () => {
  if (__DEV__) {
    if (Platform.OS === 'android') {
      return 'http://10.0.2.2:3000'; // Android Emulator
    }
    return 'http://localhost:3000'; // iOS
  }
  return 'https://your-production-api.com';
};

const signIn = async (provider) => {
  try {
    const response = await fetch(`${getBaseUrl()}/auth/signin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ provider }),
    });
    const data = await response.json();
    
    // Handle OAuth redirect for mobile
    // You'll need to implement WebView or deep linking here
    console.log('OAuth URL:', data.url);
  } catch (error) {
    console.error('Sign in error:', error);
  }
};
```

### 4. OAuth Callback Handler
Handles the OAuth callback and exchanges the code for a session.

```
GET /auth/callback
```

#### Query Parameters
- `code`: The authorization code from the OAuth provider

#### Response (Existing User)
```json
{
  "message": "Logged in",
  "session": {
    "access_token": "...",
    "refresh_token": "...",
    "user": {
      "id": "...",
      "email": "user@example.com",
      // ... other user data
    }
  }
}
```

#### Response (New User)
Redirects to `/signup` page for completing registration

#### Example Usage (React Web)
```javascript
// In your OAuth callback component
useEffect(() => {
  const handleCallback = async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');
    
    if (code) {
      try {
        const response = await fetch(`http://localhost:3000/auth/callback?code=${code}`);
        const data = await response.json();
        
        if (response.redirected) {
          // New user - redirect to signup
          navigate('/signup');
        } else {
          // Existing user - store session
          localStorage.setItem('session', JSON.stringify(data.session));
          navigate('/dashboard');
        }
      } catch (error) {
        console.error('Callback error:', error);
      }
    }
  };

  handleCallback();
}, []);
```

#### Example Usage (React Native)
```javascript
import { Linking } from 'react-native';

// Handle deep links for OAuth callback
const handleDeepLink = ({ url }) => {
  if (url.includes('auth/callback')) {
    const code = extractCodeFromUrl(url);
    handleOAuthCallback(code);
  }
};

const handleOAuthCallback = async (code) => {
  try {
    const response = await fetch(`${getBaseUrl()}/auth/callback?code=${code}`);
    const data = await response.json();
    
    if (response.redirected) {
      // New user - navigate to signup
      navigation.navigate('Signup');
    } else {
      // Existing user - store session
      await storeAuthToken(data.session);
      navigation.navigate('Dashboard');
    }
  } catch (error) {
    console.error('Callback error:', error);
  }
};

// Set up deep link listener
useEffect(() => {
  Linking.addEventListener('url', handleDeepLink);
  return () => {
    Linking.removeEventListener('url', handleDeepLink);
  };
}, []);
```

### 5. Complete User Registration
Completes the registration process for new users after OAuth authentication.

```
POST /auth/signup
```

#### Request
- Method: `POST`
- Content-Type: `application/json`
- Authentication: Requires active session from OAuth callback

#### Request Body
```json
{
  "name": "John Doe",
  "date_of_birth": "1990-01-01",
  "fuel_capacity_km": 200
}
```

#### Response
```json
{
  "message": "Signed up",
  "session": {
    "access_token": "...",
    "refresh_token": "...",
    "user": {
      "id": "...",
      "email": "user@example.com",
      // ... other user data
    }
  }
}
```

#### Example Usage (React Web)
```javascript
const completeSignup = async (userData) => {
  try {
    const response = await fetch('http://localhost:3000/auth/signup', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(userData),
    });
    const data = await response.json();
    
    // Store session and redirect
    localStorage.setItem('session', JSON.stringify(data.session));
    navigate('/dashboard');
  } catch (error) {
    console.error('Signup error:', error);
  }
};
```

#### Example Usage (React Native)
```javascript
const completeSignup = async (userData) => {
  try {
    const response = await fetch(`${getBaseUrl()}/auth/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(userData),
    });
    const data = await response.json();
    
    // Store session securely and navigate
    await storeAuthToken(data.session);
    navigation.navigate('Dashboard');
  } catch (error) {
    console.error('Signup error:', error);
  }
};
```

## Routes Endpoints

### 1. Get All Routes
Retrieves a paginated list of all routes.

```
GET /routes
```

#### Query Parameters
- `page`: Page number (default: 1)
- `limit`: Number of items per page (default: 10)
- `category_id`: Filter by category ID (optional)

#### Response
```json
{
  "routes": [
    {
      "id": "uuid",
      "name": "Scenic Mountain Trail",
      "description": "Beautiful mountain trail with stunning views",
      "distance": 25.5,
      "duration": 120,
      "difficulty": "intermediate",
      "elevation_gain": 450,
      "start_location": {
        "latitude": 40.7128,
        "longitude": -74.0060,
        "address": "Central Park, New York"
      },
      "end_location": {
        "latitude": 40.7589,
        "longitude": -73.9851,
        "address": "Times Square, New York"
      },
      "route_points": [...],
      "category_id": "uuid",
      "images": ["url1", "url2"],
      "rating": 4.5,
      "review_count": 10,
      "tags": ["scenic", "mountain"],
      "gpx_file_url": "https://example.com/route.gpx",
      "google_maps_url": "https://maps.google.com/?q=...",
      "categories": {
        "name": "Mountain Biking",
        "icon": "mountain"
      }
    },
    // More routes...
  ],
  "pagination": {
    "total": 100,
    "page": 1,
    "limit": 10,
    "pages": 10
  }
}
```

#### Example Usage (React)
```javascript
const fetchRoutes = async (page = 1, limit = 10, categoryId = null) => {
  try {
    let url = `${baseUrl}/routes?page=${page}&limit=${limit}`;
    if (categoryId) {
      url += `&category_id=${categoryId}`;
    }
    
    const response = await fetch(url);
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Failed to fetch routes');
    }
    
    return data;
  } catch (error) {
    console.error('Error fetching routes:', error);
    throw error;
  }
};
```

### 2. Get Route Details
Retrieves details for a specific route.

```
GET /routes/:id
```

#### Path Parameters
- `id`: Route ID (UUID)

#### Response
```json
{
  "id": "uuid",
  "name": "Scenic Mountain Trail",
  "description": "Beautiful mountain trail with stunning views",
  "distance": 25.5,
  "duration": 120,
  "difficulty": "intermediate",
  "elevation_gain": 450,
  "start_location": {
    "latitude": 40.7128,
    "longitude": -74.0060,
    "address": "Central Park, New York"
  },
  "end_location": {
    "latitude": 40.7589,
    "longitude": -73.9851,
    "address": "Times Square, New York"
  },
  "route_points": [...],
  "category_id": "uuid",
  "images": ["url1", "url2"],
  "rating": 4.5,
  "review_count": 10,
  "tags": ["scenic", "mountain"],
  "gpx_file_url": "https://example.com/route.gpx",
  "google_maps_url": "https://maps.google.com/?q=...",
      "categories": {
        "name": "Mountain Biking",
        "icon": "mountain"
      }
    }
```

#### Example Usage (React)
```javascript
const fetchRouteDetails = async (routeId) => {
  try {
    const response = await fetch(`${baseUrl}/routes/${routeId}`);
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Failed to fetch route details');
    }
    
    return data;
  } catch (error) {
    console.error('Error fetching route details:', error);
    throw error;
  }
};
```

### 2.1 Get Route Elevation Profile
Retrieves elevation profile data for a specific route.

```
GET /routes/:id/elevation
```

#### Path Parameters
- `id`: Route ID (UUID)

#### Response
```json
{
  "id": "uuid",
  "name": "Scenic Mountain Trail",
  "elevation_profile": [
    { "distance": 0, "elevation": 100 },
    { "distance": 1, "elevation": 120 },
    { "distance": 2, "elevation": 150 },
    // More elevation points
  ],
  "max_elevation": 450,
  "start_point_name": "Central Park",
  "end_point_name": "Times Square"
}
```

#### Example Usage (React)
```javascript
const fetchRouteElevation = async (routeId) => {
  try {
    const response = await fetch(`${baseUrl}/routes/${routeId}/elevation`);
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Failed to fetch route elevation data');
    }
    
    return data;
  } catch (error) {
    console.error('Error fetching route elevation:', error);
    throw error;
  }
};
```

### 2.2 Get Route Coordinates (Simplified)
Retrieves simplified coordinate data for displaying routes on a map. This endpoint returns only the essential coordinate points with standardized field names.

**Data Source Priority:**
1. Uses `route_points` (actual navigation waypoints from GPX, ~200-300 points)
2. Falls back to `elevation_profile` (dense elevation data, ~600-800 points)

The endpoint prioritizes `route_points` for cleaner, more accurate map visualization.

```
GET /routes/:id/coordinates
```

#### Path Parameters
- `id`: Route ID (UUID)

#### Response
```json
{
  "route_id": "uuid",
  "coordinates": [
    { "latitude": 38.370958, "longitude": -77.411019 },
    { "latitude": 38.370877, "longitude": -77.411029 },
    { "latitude": 38.367814, "longitude": -77.41232 },
    // ... more points (~200-300 from route_points)
  ],
  "start_location": {
    "latitude": 38.370958,
    "longitude": -77.411019
  },
  "end_location": {
    "latitude": 33.019677,
    "longitude": -96.699243
  }
}
```

#### Example Usage (React)
```javascript
const fetchRouteCoordinates = async (routeId) => {
  try {
    const response = await fetch(`${baseUrl}/routes/${routeId}/coordinates`);
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Failed to fetch route coordinates');
    }
    
    // Use coordinates array to draw route on map
    const { coordinates, start_location, end_location } = data;
    
    return data;
  } catch (error) {
    console.error('Error fetching route coordinates:', error);
    throw error;
  }
};
```

#### Example Usage (React Native with Google Maps)
```javascript
import MapView, { Polyline } from 'react-native-maps';

const RouteMap = ({ routeId }) => {
  const [routeData, setRouteData] = useState(null);
  
  useEffect(() => {
    const loadRoute = async () => {
      const data = await fetchRouteCoordinates(routeId);
      setRouteData(data);
    };
    loadRoute();
  }, [routeId]);
  
  if (!routeData) return <Text>Loading...</Text>;
  
  return (
    <MapView
      initialRegion={{
        latitude: routeData.start_location.latitude,
        longitude: routeData.start_location.longitude,
        latitudeDelta: 0.5,
        longitudeDelta: 0.5,
      }}
    >
      <Polyline
        coordinates={routeData.coordinates}
        strokeColor="#FF0000"
        strokeWidth={3}
      />
    </MapView>
  );
};
```

### 3. Search Routes
Search for routes with various filters.

```
GET /routes/search
```

#### Query Parameters
- `q`: Search query (searches in name and description)
- `difficulty`: Filter by difficulty (easy, intermediate, hard)
- `min_distance`: Minimum distance in kilometers
- `max_distance`: Maximum distance in kilometers
- `min_elevation`: Minimum elevation in meters
- `max_elevation`: Maximum elevation in meters
- `category_id`: Filter by category ID
- `tags`: Filter by tags (can be a single tag or an array)
- `page`: Page number (default: 1)
- `limit`: Number of items per page (default: 10)

#### Response
```json
{
  "routes": [
    {
      "id": "uuid",
      "name": "Scenic Mountain Trail",
      "description": "Beautiful mountain trail with stunning views",
      "distance": 25.5,
      "duration": 120,
      "difficulty": "intermediate",
      "elevation_gain": 450,
      "start_location": {
        "latitude": 40.7128,
        "longitude": -74.0060,
        "address": "Central Park, New York"
      },
      "end_location": {
        "latitude": 40.7589,
        "longitude": -73.9851,
        "address": "Times Square, New York"
      },
      "route_points": [...],
      "category_id": "uuid",
      "images": ["url1", "url2"],
      "rating": 4.5,
      "review_count": 10,
      "tags": ["scenic", "mountain"],
      "gpx_file_url": "https://example.com/route.gpx",
      "google_maps_url": "https://maps.google.com/?q=...",
      "categories": {
        "name": "Mountain Biking",
        "icon": "mountain"
      }
    },
    // More routes...
  ],
  "pagination": {
    "total": 100,
    "page": 1,
    "limit": 10,
    "pages": 10
  }
}
```

#### Example Usage (React)
```javascript
const searchRoutes = async (searchParams) => {
  try {
    const queryParams = new URLSearchParams();
    
    // Add all search parameters to query string
    Object.entries(searchParams).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        queryParams.append(key, value);
      }
    });
    
    const response = await fetch(`${baseUrl}/routes/search?${queryParams.toString()}`);
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Failed to search routes');
    }
    
    return data;
  } catch (error) {
    console.error('Error searching routes:', error);
    throw error;
  }
};
```

## User Routes Endpoints

These endpoints validate the `user_id` parameter against the users table using Supabase's service role key. No JWT authentication is required.

**Authentication Method:**
- Send `user_id` in request body (for POST/DELETE) or query parameters (for GET)
- The backend validates the user exists before processing any request

### 1. Save a Route
Save a route to the user's saved routes list.

```
POST /user/routes/save
```

#### Request Body
```json
{
  "route_id": "uuid",
  "user_id": "uuid"
}
```

#### Response
```json
{
  "message": "Route saved successfully",
  "user_route": {
    "id": "uuid",
    "user_id": "uuid",
    "route_id": "uuid",
    "action": "saved",
    "created_at": "2024-01-01T00:00:00Z"
  }
}
```

#### Example Usage
```javascript
const saveRoute = async (routeId, userId) => {
  try {
    const response = await fetch(`${baseUrl}/user/routes/save`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ 
        route_id: routeId,
        user_id: userId
      })
    });
    
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to save route');
    }
    
    return data;
  } catch (error) {
    console.error('Error saving route:', error);
    throw error;
  }
};
```

### 2. Get Saved Routes (POST)
Fetch saved routes for a specific user using POST method.

```
POST /user/routes/saved
```

#### Request Body
```json
{
  "user_id": "uuid"
}
```

#### Response
```json
{
  "data": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "route_id": "uuid",
      "action": "saved",
      "created_at": "2024-01-01T00:00:00Z",
      "routes": {
        "id": "uuid",
        "name": "Route Name"
      }
    }
  ]
}
```

#### Example Usage
```javascript
const getSavedRoutesPost = async (userId) => {
  try {
    const response = await fetch(`${baseUrl}/user/routes/saved`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ user_id: userId })
    });
    
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to fetch saved routes');
    }
    
    return data;
  } catch (error) {
    console.error('Error fetching saved routes:', error);
    throw error;
  }
};
```

### 3. Unsave a Route
Remove a route from the user's saved routes list.

```
DELETE /user/routes/save/:route_id
```

#### Path Parameters
- `route_id`: Route ID (UUID)

#### Response
```json
{
  "message": "Route unsaved successfully"
}
```

#### Example Usage
```javascript
const unsaveRoute = async (routeId, userId) => {
  try {
    const response = await fetch(`${baseUrl}/user/routes/save/${routeId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ user_id: userId })
    });
    
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to unsave route');
    }
    
    return data;
  } catch (error) {
    console.error('Error unsaving route:', error);
    throw error;
  }
};
```

### 4. Mark Route as Completed
Mark a route as completed by the user.

```
POST /user/routes/complete
```

#### Request Body
```json
{
  "route_id": "uuid",
  "user_id": "uuid",
  "completion_date": "2024-01-01T00:00:00Z", // Optional, defaults to current date
  "notes": "Great trail, amazing views!", // Optional
  "rating": 5 // Optional, 0-5 scale
}
```

#### Response
```json
{
  "message": "Route marked as completed",
  "user_route": {
    "id": "uuid",
    "user_id": "uuid",
    "route_id": "uuid",
    "action": "completed",
    "completion_date": "2024-01-01T00:00:00Z",
    "notes": "Great trail, amazing views!",
    "rating": 5,
    "created_at": "2024-01-01T00:00:00Z"
  }
}
```

#### Example Usage
```javascript
const completeRoute = async (routeId, userId, completionData = {}) => {
  try {
    const response = await fetch(`${baseUrl}/user/routes/complete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        route_id: routeId,
        user_id: userId,
        ...completionData
      })
    });
    
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to mark route as completed');
    }
    
    return data;
  } catch (error) {
    console.error('Error completing route:', error);
    throw error;
  }
};
```

### 5. Get Saved Routes
Retrieve the user's saved routes with pagination.

```
GET /user/routes/saved
```

#### Query Parameters
- `user_id`: User ID (required)
- `page`: Page number (default: 1)
- `limit`: Number of items per page (default: 10)

#### Response
```json
{
  "saved_routes": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "route_id": "uuid",
      "action": "saved",
      "created_at": "2024-01-01T00:00:00Z",
      "routes": {
        "id": "uuid",
        "name": "Scenic Mountain Trail",
        "description": "Beautiful mountain trail with stunning views",
        "distance": 25.5,
        "duration": 120,
        "difficulty": "intermediate",
        "elevation_gain": 450,
        "start_location": {...},
        "end_location": {...},
        "images": ["url1", "url2"],
        "rating": 4.5,
        "tags": ["scenic", "mountain"],
        "categories": {
          "name": "Mountain Biking",
          "icon": "mountain"
        }
      }
    }
  ],
  "pagination": {
    "total": 25,
    "page": 1,
    "limit": 10,
    "pages": 3
  }
}
```

#### Example Usage
```javascript
const getSavedRoutes = async (userId, page = 1, limit = 10) => {
  try {
    const response = await fetch(
      `${baseUrl}/user/routes/saved?user_id=${userId}&page=${page}&limit=${limit}`,
      {
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );
    
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to fetch saved routes');
    }
    
    return data;
  } catch (error) {
    console.error('Error fetching saved routes:', error);
    throw error;
  }
};
```

### 6. Get Completed Routes
Retrieve the user's completed routes with pagination.

```
GET /user/routes/completed
```

#### Query Parameters
- `user_id`: User ID (required)
- `page`: Page number (default: 1)
- `limit`: Number of items per page (default: 10)

#### Response
```json
{
  "completed_routes": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "route_id": "uuid",
      "action": "completed",
      "completion_date": "2024-01-01T00:00:00Z",
      "notes": "Great trail, amazing views!",
      "rating": 5,
      "created_at": "2024-01-01T00:00:00Z",
      "routes": {
        "id": "uuid",
        "name": "Scenic Mountain Trail",
        "description": "Beautiful mountain trail with stunning views",
        "distance": 25.5,
        "duration": 120,
        "difficulty": "intermediate",
        "elevation_gain": 450,
        "start_location": {...},
        "end_location": {...},
        "images": ["url1", "url2"],
        "rating": 4.5,
        "tags": ["scenic", "mountain"],
        "categories": {
          "name": "Mountain Biking",
          "icon": "mountain"
        }
      }
    }
  ],
  "pagination": {
    "total": 15,
    "page": 1,
    "limit": 10,
    "pages": 2
  }
}
```

#### Example Usage
```javascript
const getCompletedRoutes = async (userId, page = 1, limit = 10) => {
  try {
    const response = await fetch(
      `${baseUrl}/user/routes/completed?user_id=${userId}&page=${page}&limit=${limit}`,
      {
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );
    
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to fetch completed routes');
    }
    
    return data;
  } catch (error) {
    console.error('Error fetching completed routes:', error);
    throw error;
  }
};
```

### 7. Get User Route Statistics
Retrieve comprehensive statistics about the user's route activities.

```
GET /user/routes/totals
```

#### Response
```json
{
  "totals": {
    "saved_routes": 25,
    "completed_routes": 15,
    "total_distance_km": 375.5,
    "total_duration_minutes": 1800,
    "average_rating": 4.2
  }
}
```

#### Example Usage
```javascript
const getUserStats = async (userId) => {
  try {
    const response = await fetch(`${baseUrl}/user/routes/totals?user_id=${userId}`, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to fetch user statistics');
    }
    
    return data;
  } catch (error) {
    console.error('Error fetching user statistics:', error);
    throw error;
  }
};
```

### 8. Get All User Routes
Retrieve all user routes (both saved and completed) with optional filtering.

```
GET /user/routes
```

#### Query Parameters
- `user_id`: User ID (required)
- `page`: Page number (default: 1)
- `limit`: Number of items per page (default: 10)
- `action`: Filter by action type ("saved" or "completed")

#### Response
```json
{
  "user_routes": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "route_id": "uuid",
      "action": "saved",
      "created_at": "2024-01-01T00:00:00Z",
      "routes": {
        "id": "uuid",
        "name": "Scenic Mountain Trail",
        "description": "Beautiful mountain trail with stunning views",
        "distance": 25.5,
        "duration": 120,
        "difficulty": "intermediate",
        "elevation_gain": 450,
        "start_location": {...},
        "end_location": {...},
        "images": ["url1", "url2"],
        "rating": 4.5,
        "tags": ["scenic", "mountain"],
        "categories": {
          "name": "Mountain Biking",
          "icon": "mountain"
        }
      }
    }
  ],
  "pagination": {
    "total": 40,
    "page": 1,
    "limit": 10,
    "pages": 4
  }
}
```

#### Example Usage
```javascript
const getAllUserRoutes = async (userId, page = 1, limit = 10, action = null) => {
  try {
    let url = `${baseUrl}/user/routes?user_id=${userId}&page=${page}&limit=${limit}`;
    if (action) {
      url += `&action=${action}`;
    }
    
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to fetch user routes');
    }
    
    return data;
  } catch (error) {
    console.error('Error fetching user routes:', error);
    throw error;
  }
};
```

### 9. Remove Route Completion
Remove a route from the user's completed routes list.

```
DELETE /user/routes/complete/:route_id
```

#### Path Parameters
- `route_id`: Route ID (UUID)

#### Response
```json
{
  "message": "Route completion removed successfully"
}
```

#### Example Usage
```javascript
const removeRouteCompletion = async (routeId, userId) => {
  try {
    const response = await fetch(`${baseUrl}/user/routes/complete/${routeId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ user_id: userId })
    });
    
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to remove route completion');
    }
    
    return data;
  } catch (error) {
    console.error('Error removing route completion:', error);
    throw error;
  }
};
```

## Route Schema

The route object has the following structure:

```typescript
interface Route {
  id: string;                   // UUID
  name: string;                 // Route name
  description: string;          // Route description
  distance: number;             // Distance in kilometers
  duration: number;             // Duration in minutes
  difficulty: 'easy' | 'intermediate' | 'hard';  // Difficulty level
  elevation_gain: number;       // Elevation gain in meters
  start_location: {             // Starting point
    latitude: number;
    longitude: number;
    address?: string;
  };
  end_location: {               // Ending point
    latitude: number;
    longitude: number;
    address?: string;
  };
  start_point_name: string | null; // Name of the starting point
  end_point_name: string | null;   // Name of the ending point
  route_points: Array<{         // Array of points along the route
    latitude: number;
    longitude: number;
  }>;
  elevation_profile: Array<{    // Array of elevation data points
    distance: number;           // Distance from start in kilometers
    elevation: number;          // Elevation at this point in meters
  }> | null;
  max_elevation: number | null; // Maximum elevation in meters
  category_id: string;          // UUID of the category
  images: string[];             // Array of image URLs
  rating: number;               // Average rating (0-5)
  review_count: number;         // Number of reviews
  tags: string[];               // Array of tags
  created_at: string;           // ISO date string
  updated_at: string;           // ISO date string
  gpx_file_url: string | null;  // URL to GPX file
  google_maps_url: string | null; // Google Maps URL
  categories: {                 // Category information
    name: string;
    icon: string;
  };
}
```

## Error Handling

All endpoints return error responses in the following format:

```json
{
  "error": "Error message description"
}
```

Common error status codes:
- `400`: Invalid request (e.g., invalid provider)
- `401`: Unauthorized (missing or invalid session)
- `404`: Resource not found
- `500`: Server error

## Frontend Implementation Tips

### Web Implementation

1. **Session Management**
```javascript
// Store session after successful auth
const storeSession = (session) => {
  localStorage.setItem('session', JSON.stringify(session));
};

// Get current session
const getSession = () => {
  const session = localStorage.getItem('session');
  return session ? JSON.parse(session) : null;
};

// Clear session on logout
const clearSession = () => {
  localStorage.removeItem('session');
};
```

### React Native Implementation

1. **Secure Session Management**
```javascript
import * as SecureStore from 'expo-secure-store';

// Store session securely
const storeAuthToken = async (session) => {
  await SecureStore.setItemAsync('authToken', JSON.stringify(session));
};

// Get current session
const getAuthToken = async () => {
  const token = await SecureStore.getItemAsync('authToken');
  return token ? JSON.parse(token) : null;
};

// Clear session on logout
const clearAuthToken = async () => {
  await SecureStore.deleteItemAsync('authToken');
};
```

2. **API Client Setup**
```javascript
// api/config.js
import { Platform } from 'react-native';

export const getBaseUrl = () => {
  if (__DEV__) {
    if (Platform.OS === 'android') {
      return 'http://10.0.2.2:3000'; // Android Emulator
      // return 'http://YOUR_MACHINE_IP:3000'; // Physical Android device
    }
    return 'http://localhost:3000'; // iOS
  }
  return 'https://your-production-api.com'; // Production
};
```

## User Search Endpoints

These endpoints allow searching for users and retrieving user profile information. This is particularly useful for group ride invitations and social features.

### 1. Search Users
Search for users by username or full name.

```
GET /users/search
```

#### Query Parameters
- `q`: Search query (searches in username and full_name)
- `page`: Page number (default: 1)
- `limit`: Number of items per page (default: 10)

#### Response
```json
{
  "users": [
    {
      "id": "uuid",
      "full_name": "John Doe",
      "username": "johndoe",
      "avatar_url": "https://example.com/avatar.jpg",
      "created_at": "2024-01-01T00:00:00Z"
    }
  ],
  "pagination": {
    "total": 25,
    "page": 1,
    "limit": 10,
    "pages": 3
  }
}
```

#### Example Usage (React)
```javascript
const searchUsers = async (query, page = 1, limit = 10) => {
  try {
    const response = await fetch(
      `${baseUrl}/users/search?q=${encodeURIComponent(query)}&page=${page}&limit=${limit}`
    );
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Failed to search users');
    }
    
    return data;
  } catch (error) {
    console.error('Error searching users:', error);
    throw error;
  }
};
```

### 2. Get User Profile by ID
Retrieve a user's profile information by their ID.

```
GET /users/:id
```

#### Path Parameters
- `id`: User ID (UUID)

#### Response
```json
{
  "id": "uuid",
  "full_name": "John Doe",
  "username": "johndoe",
  "avatar_url": "https://example.com/avatar.jpg",
  "date_of_birth": "1990-01-01",
  "fuel_capacity": 200,
  "created_at": "2024-01-01T00:00:00Z"
}
```

#### Example Usage (React)
```javascript
const getUserProfile = async (userId) => {
  try {
    const response = await fetch(`${baseUrl}/users/${userId}`);
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Failed to fetch user profile');
    }
    
    return data;
  } catch (error) {
    console.error('Error fetching user profile:', error);
    throw error;
  }
};
```

### 3. Get User Profile by Username
Retrieve a user's profile information by their username.

```
GET /users/username/:username
```

#### Path Parameters
- `username`: Username (string)

#### Response
```json
{
  "id": "uuid",
  "full_name": "John Doe",
  "username": "johndoe",
  "avatar_url": "https://example.com/avatar.jpg",
  "date_of_birth": "1990-01-01",
  "fuel_capacity": 200,
  "created_at": "2024-01-01T00:00:00Z"
}
```

#### Example Usage (React)
```javascript
const getUserByUsername = async (username) => {
  try {
    const response = await fetch(`${baseUrl}/users/username/${encodeURIComponent(username)}`);
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Failed to fetch user profile');
    }
    
    return data;
  } catch (error) {
    console.error('Error fetching user by username:', error);
    throw error;
  }
};
```

## Security Considerations

### Web Security
1. Always use HTTPS in production
2. Implement CSRF protection
3. Set appropriate CORS headers
4. Store tokens securely (HttpOnly cookies in production)
5. Implement token refresh mechanism
6. Validate all user inputs
7. Set appropriate session timeouts

### React Native Security
1. Use secure storage (expo-secure-store) for sensitive data
2. Implement certificate pinning for API calls
3. Validate all user inputs
4. Use HTTPS for all API communications
5. Implement proper session management
6. Handle deep links securely
7. Implement proper error handling without exposing sensitive information