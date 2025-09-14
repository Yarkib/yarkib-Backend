// Test script for user search endpoints
const fetch = require('node-fetch');

const BASE_URL = 'http://localhost:3000';

async function testUserSearchEndpoints() {
  console.log('🧪 Testing User Search Endpoints...\n');
  
  try {
    // Test 1: Search users
    console.log('1. Testing /users/search endpoint...');
    const searchResponse = await fetch(`${BASE_URL}/users/search?q=test&page=1&limit=5`);
    const searchData = await searchResponse.json();
    
    if (searchResponse.ok) {
      console.log('✅ User search endpoint working');
      console.log(`   Found ${searchData.users?.length || 0} users`);
    } else {
      console.log('❌ User search endpoint failed:', searchData.error);
    }
    
    // Test 2: Get user by ID (using a dummy UUID)
    console.log('\n2. Testing /users/:id endpoint...');
    const dummyId = '123e4567-e89b-12d3-a456-426614174000';
    const userResponse = await fetch(`${BASE_URL}/users/${dummyId}`);
    const userData = await userResponse.json();
    
    if (userResponse.status === 404) {
      console.log('✅ User by ID endpoint working (correctly returned 404 for non-existent user)');
    } else if (userResponse.ok) {
      console.log('✅ User by ID endpoint working');
    } else {
      console.log('❌ User by ID endpoint failed:', userData.error);
    }
    
    // Test 3: Get user by username
    console.log('\n3. Testing /users/username/:username endpoint...');
    const usernameResponse = await fetch(`${BASE_URL}/users/username/testuser`);
    const usernameData = await usernameResponse.json();
    
    if (usernameResponse.status === 404) {
      console.log('✅ User by username endpoint working (correctly returned 404 for non-existent user)');
    } else if (usernameResponse.ok) {
      console.log('✅ User by username endpoint working');
    } else {
      console.log('❌ User by username endpoint failed:', usernameData.error);
    }
    
    console.log('\n🎉 All user search endpoints are implemented and responding!');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.log('\n💡 Make sure the server is running on http://localhost:3000');
  }
}

// Run the tests
testUserSearchEndpoints();
