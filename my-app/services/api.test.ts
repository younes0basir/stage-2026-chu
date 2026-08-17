/**
 * Simple API connection test
 * Run this to verify your backend connection is working
 */

import { API_BASE } from './api';

export async function testApiConnection() {
  console.log('Testing API connection to:', API_BASE);
  
  try {
    const response = await fetch(`${API_BASE.replace('/api', '')}/health`);
    const data = await response.json();
    
    console.log('✅ API Connection successful!');
    console.log('Response:', data);
    return true;
  } catch (error) {
    console.error('❌ API Connection failed!');
    console.error('Error:', error);
    return false;
  }
}

// Test login endpoint (optional - requires valid credentials)
export async function testLoginEndpoint() {
  console.log('Testing login endpoint...');
  
  try {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: 'test@example.com',
        password: 'test123'
      })
    });
    
    const data = await response.json();
    console.log('Login endpoint response:', data);
    return data;
  } catch (error) {
    console.error('Login endpoint test failed:', error);
    return null;
  }
}