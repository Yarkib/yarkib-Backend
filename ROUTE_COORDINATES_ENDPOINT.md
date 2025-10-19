# Route Coordinates API Endpoint

## ✅ New Endpoint Added

### **Endpoint:**
```
GET /routes/:routeId/coordinates
```

### **Purpose:**
Simplified endpoint that returns ONLY the coordinate data needed to display routes on a map. No extra data, just coordinates with standardized field names.

---

## 📋 Request

**URL:** `/routes/:routeId/coordinates`

**Method:** `GET`

**Parameters:**
- `routeId` (path parameter) - UUID of the route

**Example:**
```
GET http://localhost:3000/routes/ed2a9cdc-3db4-4a3b-8240-9c56ad46f8bf/coordinates
```

---

## 📦 Response

### Success Response (200)

```json
{
  "route_id": "ed2a9cdc-3db4-4a3b-8240-9c56ad46f8bf",
  "coordinates": [
    { "latitude": 38.370958, "longitude": -77.411019 },
    { "latitude": 38.370877, "longitude": -77.411029 },
    { "latitude": 38.367814, "longitude": -77.41232 },
    // ... more coordinate points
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

### Error Responses

**404 - Route Not Found:**
```json
{
  "error": "Route not found"
}
```

**404 - No Coordinates:**
```json
{
  "error": "Coordinates not available for this route"
}
```

**500 - Server Error:**
```json
{
  "error": "Error message"
}
```

---

## 🔧 Frontend Usage

### React Native with Google Maps

```javascript
import MapView, { Polyline, Marker } from 'react-native-maps';
import { useState, useEffect } from 'react';

const RouteMap = ({ routeId }) => {
  const [routeData, setRouteData] = useState(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    const fetchRouteCoordinates = async () => {
      try {
        const response = await fetch(
          `http://localhost:3000/routes/${routeId}/coordinates`
        );
        const data = await response.json();
        
        if (!response.ok) {
          throw new Error(data.error || 'Failed to fetch route');
        }
        
        setRouteData(data);
      } catch (error) {
        console.error('Error fetching route:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchRouteCoordinates();
  }, [routeId]);
  
  if (loading) return <Text>Loading route...</Text>;
  if (!routeData) return <Text>Route not found</Text>;
  
  return (
    <MapView
      initialRegion={{
        latitude: routeData.start_location.latitude,
        longitude: routeData.start_location.longitude,
        latitudeDelta: 0.5,
        longitudeDelta: 0.5,
      }}
    >
      {/* Draw the route line */}
      <Polyline
        coordinates={routeData.coordinates}
        strokeColor="#0080FF"
        strokeWidth={4}
      />
      
      {/* Start marker */}
      <Marker
        coordinate={routeData.start_location}
        title="Start"
        pinColor="green"
      />
      
      {/* End marker */}
      <Marker
        coordinate={routeData.end_location}
        title="End"
        pinColor="red"
      />
    </MapView>
  );
};

export default RouteMap;
```

### React with Mapbox/Leaflet

```javascript
import { useEffect, useState } from 'react';

const fetchRouteCoordinates = async (routeId) => {
  try {
    const response = await fetch(
      `http://localhost:3000/routes/${routeId}/coordinates`
    );
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Failed to fetch route coordinates');
    }
    
    return data;
  } catch (error) {
    console.error('Error:', error);
    throw error;
  }
};

// Use in your component
const RouteDisplay = ({ routeId }) => {
  const [routeData, setRouteData] = useState(null);
  
  useEffect(() => {
    fetchRouteCoordinates(routeId)
      .then(data => setRouteData(data))
      .catch(error => console.error(error));
  }, [routeId]);
  
  // Use routeData.coordinates to draw on your map
  return (
    <div>
      {routeData && (
        <YourMapComponent 
          coordinates={routeData.coordinates}
          start={routeData.start_location}
          end={routeData.end_location}
        />
      )}
    </div>
  );
};
```

---

## 📝 Data Source

The endpoint intelligently retrieves coordinates from:

1. **First priority:** `route_points` field - Actual navigation waypoints from GPX file (best for map display)
2. **Second priority:** `elevation_profile` field - Dense elevation sampling (fallback if route_points unavailable)
3. **Fallback:** `start_location` and `end_location` fields

**Why this order?**
- `route_points` contains the actual navigation path (~200-300 points) optimized for map display
- `elevation_profile` contains dense elevation data (~600-800 points) optimized for elevation graphs
- Using `route_points` first ensures clean, accurate route visualization

All coordinate transformations are handled automatically by the backend!

---

## ✨ Features

- ✅ **Simple Response**: Only coordinate data, nothing extra
- ✅ **Standardized Field Names**: Always `latitude`/`longitude` (never lat/lon)
- ✅ **Start/End Locations**: Automatically extracted from coordinates
- ✅ **No Authentication Required**: Public endpoint
- ✅ **Fast**: Minimal data transfer
- ✅ **Ready for Maps**: Direct compatibility with Google Maps, Mapbox, Leaflet

---

## 🎯 When to Use This Endpoint

**Use this endpoint when:**
- You need to display a route on a map
- You only need coordinate points (not full route details)
- You want minimal data transfer

**Use `/routes/:id` endpoint instead when:**
- You need full route details (name, description, difficulty, etc.)
- You need elevation profile data
- You need waypoint information
- You need route metadata

---

## 📊 Performance

- **Response Size**: ~50-500 KB depending on route complexity
- **Response Time**: <100ms typical
- **No Rate Limiting**: Currently unrestricted

---

## 🔗 Related Endpoints

- `GET /routes/:id` - Full route details with all metadata
- `GET /routes/:id/elevation` - Elevation profile data
- `GET /routes/:id/major-waypoints` - Major stops with arrival times
- `GET /routes/:id/all-waypoints` - All waypoints with arrival times

---

## 📞 Support

For issues or questions about this endpoint:
1. Check API_DOCUMENTATION.md for complete API reference
2. Verify route ID is valid UUID
3. Ensure route exists in database and has coordinate data

**Last Updated:** October 10, 2025

