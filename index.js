const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(cors({
  origin: ['http://localhost:8081', 'http://localhost:3000', 'http://192.168.0.102:3000', 'http://192.168.0.102:8081'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  credentials: true
}));

// Initialize Supabase client with service role key for admin access
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Mobile-specific OAuth signin route
app.post('/auth/mobile/signin', async (req, res) => {
  try {
    const { provider, redirect_uri, platform } = req.body;
    console.log('[MOBILE OAUTH] Signin request:', { provider, redirect_uri, platform });
    
    // IMPORTANT: Google needs an HTTP/HTTPS URL, not a deep link!
    // We send the callback URL to Google, then redirect to deep link after processing
    const googleRedirectUri = process.env.NODE_ENV === 'production'
      ? `${process.env.HEROKU_APP_URL}/auth/mobile/callback`
      : 'https://7477b4c1d1b3.ngrok-free.app/auth/mobile/callback';
    console.log('[MOBILE OAUTH] Sending to Google:', googleRedirectUri);
    
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: provider,
      options: {
        redirectTo: googleRedirectUri, // Send ngrok URL to Google
        queryParams: {
          access_type: 'offline',
          prompt: 'consent'
        }
      }
    });
    
    if (error) {
      console.log('[MOBILE OAUTH] Supabase error:', error);
      res.status(400).json({ error: error.message });
      return;
    }
    
    console.log('[MOBILE OAUTH] OAuth URL generated:', data.url);
    res.json({ url: data.url });
    
  } catch (error) {
    console.error('[MOBILE OAUTH] Signin error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mobile callback handler - redirects to deep link after processing OAuth
app.get('/auth/mobile/callback', async (req, res) => {
  try {
    console.log('[MOBILE OAUTH] Callback received - Full request:', {
      query: req.query,
      url: req.url,
      method: req.method,
      headers: req.headers
    });
    const { code, error } = req.query;
    
    if (error) {
      console.log('[MOBILE OAUTH] OAuth error:', error);
      // Redirect to deep link with error
      const errorMsg = encodeURIComponent(error);
      const deepLinkUrl = `yarkib://oauth/callback?error=${errorMsg}`;
      
      console.log('[MOBILE OAUTH] Redirecting to deep link with error:', deepLinkUrl);
      res.redirect(deepLinkUrl);
      return;
    }
    
    if (!code) {
      console.log('[MOBILE OAUTH] No authorization code received');
      // Redirect to deep link with error
      const errorMsg = encodeURIComponent('No authorization code received');
      const deepLinkUrl = `yarkib://oauth/callback?error=${errorMsg}`;
      
      console.log('[MOBILE OAUTH] Redirecting to deep link with error:', deepLinkUrl);
      res.redirect(deepLinkUrl);
      return;
    }
    
    console.log('[MOBILE OAUTH] Exchanging code for session...');
    
    // Exchange code for session using Supabase
    const { data, error: supabaseError } = await supabase.auth.exchangeCodeForSession(code);
    
    if (supabaseError) {
      console.log('[MOBILE OAUTH] Supabase error:', supabaseError);
      // Redirect to deep link with error
      const errorMsg = encodeURIComponent(supabaseError.message);
      const deepLinkUrl = `yarkib://oauth/callback?error=${errorMsg}`;
      
      console.log('[MOBILE OAUTH] Redirecting to deep link with error:', deepLinkUrl);
      res.redirect(deepLinkUrl);
      return;
    }
    
    if (data.session) {
      console.log('[MOBILE OAUTH] Session created successfully');
      
      // Redirect to deep link with session data
      const sessionData = encodeURIComponent(JSON.stringify(data.session));
      const deepLinkUrl = `yarkib://oauth/callback?session=${sessionData}`;
      
      console.log('[MOBILE OAUTH] Redirecting to deep link:', deepLinkUrl);
      res.redirect(deepLinkUrl);
    } else {
      console.log('[MOBILE OAUTH] No session data received');
      // Redirect to deep link with error
      const errorMsg = encodeURIComponent('No session data received');
      const deepLinkUrl = `yarkib://oauth/callback?error=${errorMsg}`;
      
      console.log('[MOBILE OAUTH] Redirecting to deep link with error:', deepLinkUrl);
      res.redirect(deepLinkUrl);
    }
    
  } catch (error) {
    console.error('[MOBILE OAUTH] Callback error:', error);
    // Redirect to deep link with error
    const errorMsg = encodeURIComponent(error.message);
    const deepLinkUrl = `yarkib://oauth/callback?error=${errorMsg}`;
    
    console.log('[MOBILE OAUTH] Redirecting to deep link with error:', deepLinkUrl);
    res.redirect(deepLinkUrl);
  }
});

// Authentication endpoints
app.post('/auth/signin', async (req, res) => {
  console.log('🔑 OAuth SignIn Request:', req.body);
  const { provider, redirect_uri, platform } = req.body;
  if (!['google', 'apple'].includes(provider)) {
    console.log('❌ OAuth Error: Invalid provider', provider);
    return res.status(400).json({ error: 'Invalid provider' });
  }
  
  try {
    console.log('🔐 Attempting OAuth sign in with provider:', provider);
    
    let defaultRedirect;
    
    // Detect if request is from mobile
    if (platform === 'mobile') {
      defaultRedirect = process.env.NODE_ENV === 'production'
        ? `${process.env.HEROKU_APP_URL}/auth/mobile/callback`
        : 'https://7477b4c1d1b3.ngrok-free.app/auth/mobile/callback';
    } else {
      defaultRedirect = process.env.NODE_ENV === 'production'
        ? `${process.env.HEROKU_APP_URL}/auth/callback`
        : 'https://7477b4c1d1b3.ngrok-free.app/auth/callback';
    }
    
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { 
        redirectTo: redirect_uri || defaultRedirect,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        }
      }
    });
    
    if (error) {
      console.log('❌ OAuth Error:', error);
      throw error;
    }
    console.log('✅ OAuth URL generated:', data.url ? 'URL generated' : 'No URL');
    res.json(data);
  } catch (error) {
    console.log('❌ OAuth Error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Email registration endpoint
app.post('/auth/email/signup', async (req, res) => {
  console.log('📧 Email Signup Request:', req.body);
  const { email, password, name, username, date_of_birth, fuel_capacity_km } = req.body;
  
  if (!email || !password || !name || !username) {
    console.log('❌ Email Signup Error: Missing required fields');
    return res.status(400).json({ error: 'Email, password, name and username are required' });
  }
  
  // Validate username format
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    console.log('❌ Email Signup Error: Invalid username format');
    return res.status(400).json({ error: 'Username can only contain letters, numbers, and underscores' });
  }
  
  if (username.length < 3 || username.length > 20) {
    console.log('❌ Email Signup Error: Invalid username length');
    return res.status(400).json({ error: 'Username must be between 3 and 20 characters' });
  }
  
  try {
    // Check if username already exists
    const { data: existingUser, error: usernameError } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', username)
      .single();
      
    if (existingUser) {
      console.log('❌ Email Signup Error: Username already taken');
      return res.status(409).json({ error: 'Username is already taken' });
    }
    
    console.log('🔐 Attempting to create user with Supabase Auth');
    // Create user with Supabase Auth
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { name }
      }
    });
    
    if (error) {
      console.log('❌ Supabase Auth Error:', error);
      throw error;
    }
    
    console.log('✅ Supabase Auth Success:', data.user ? data.user.id : 'No user data');
    
    // Add additional user data to profiles table
    if (data.user) {
      console.log('📝 Adding user data to profiles table');
      console.log('📝 User ID:', data.user.id);
      console.log('📝 Username:', username);
      console.log('📝 Full name:', name);
      
      const { error: insertError } = await supabase.from('profiles').insert({
        id: data.user.id,
        full_name: name,
        username: username,
        email: email,
        date_of_birth,
        fuel_capacity: fuel_capacity_km
      });
      
      if (insertError) {
        console.log('❌ Database Insert Error:', insertError);
        console.log('❌ Error details:', JSON.stringify(insertError, null, 2));
        throw insertError;
      }
      
      console.log('✅ User data added to profiles table');
    }
    
    console.log('🎉 Email registration complete for:', email);
    res.json({ 
      message: 'Registration successful. Please check your email to confirm your account.',
      user: data.user,
      session: data.session  // Add session if available
    });
  } catch (error) {
    console.log('❌ Email Signup Error:', error.message);
    console.log('❌ Full Error:', JSON.stringify(error, null, 2));
    res.status(500).json({ error: error.message });
  }
});

// Check username availability
app.get('/auth/username/check/:username', async (req, res) => {
  try {
    const { username } = req.params;
    
    console.log('[USERNAME CHECK] Checking availability:', username);
    
    if (!username || username.trim().length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 characters long' });
    }
    
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      return res.status(400).json({ error: 'Username can only contain letters, numbers, and underscores' });
    }
    
    // Check if username exists
    const { data: existingUser, error } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', username.trim())
      .single();
      
    if (error && error.code !== 'PGRST116') { // PGRST116 is "no rows returned" error
      throw error;
    }
    
    const isAvailable = !existingUser;
    
    console.log('[USERNAME CHECK] Username available:', isAvailable);
    
    res.json({ 
      available: isAvailable,
      username: username.trim()
    });
  } catch (error) {
    console.error('[USERNAME CHECK] Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Email login endpoint
app.post('/auth/email/login', async (req, res) => {
  console.log('📧 Email Login Request:', req.body);
  const { email, password } = req.body;
  
  if (!email || !password) {
    console.log('❌ Email Login Error: Missing email or password');
    return res.status(400).json({ error: 'Email and password are required' });
  }
  
  try {
    console.log('🔐 Attempting to sign in with email and password');
    // Sign in with email and password
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });
    
    if (error) {
      console.log('❌ Supabase Auth Login Error:', error);
      throw error;
    }
    
    console.log('✅ Supabase Auth Login Success for user:', data.user.id);
    
    // Get user data from profiles table
    console.log('📝 Fetching user data from profiles table');
    const { data: userData, error: userError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();
    
    if (userError && userError.code !== 'PGRST116') { // PGRST116 is "no rows returned" error
      console.log('❌ Error fetching user data:', userError);
      throw userError;
    }
    
    const session = {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      user: {
        ...data.user,
        user_metadata: userData || {}
      }
    };
    
    console.log('🎉 Email login complete for:', email);
    res.json({ 
      message: 'Login successful',
      session
    });
  } catch (error) {
    console.log('❌ Email Login Error:', error.message);
    res.status(401).json({ error: error.message });
  }
});

// Add these endpoints before the "Start server" line

// Get current user info
app.get('/auth/user', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing or invalid authorization header' });
    }
    
    const token = authHeader.substring(7); // Remove 'Bearer ' prefix
    const { data: { user }, error } = await supabase.auth.getUser(token);
    
    if (error) throw error;
    res.json({ user });
  } catch (error) {
    res.status(401).json({ error: error.message });
  }
});

// Handle OAuth callback with hash fragments
app.post('/auth/callback', async (req, res) => {
  console.log('🔄 OAuth Callback Request:', req.body);
  const { access_token, refresh_token } = req.body;
  
  try {
    if (!access_token || !refresh_token) {
      console.log('❌ OAuth Callback Error: Missing tokens');
      return res.status(400).json({ error: 'Missing tokens' });
    }
    
    console.log('🔍 Getting user info from access token');
    // Get user info using the access token
    const { data: { user }, error: userError } = await supabase.auth.getUser(access_token);
    if (userError) {
      console.log('❌ User Info Error:', userError);
      throw userError;
    }
    
    console.log('✅ User info retrieved:', user.id);
    const session = {
      access_token,
      refresh_token,
      user
    };
    
    console.log('🔍 Checking if user exists in profiles table');
    const { data: userData, error: userError2 } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', user.id)
      .single();
      
    if (userError2 || !userData) {
      console.log('ℹ️ New OAuth user, requires signup');
      // New user, switch to signup logic
      res.json({ message: 'New user', session, requiresSignup: true });
    } else {
      console.log('✅ Existing user, login successful');
      res.json({ message: 'Logged in', session });
    }
  } catch (error) {
    console.log('❌ OAuth Callback Error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Serve the callback HTML page
app.get('/auth/callback', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
        <title>OAuth Callback</title>
    </head>
    <body>
        <script>
            // Extract tokens from URL hash
            const hash = window.location.hash.substring(1);
            const params = new URLSearchParams(hash);
            
            const access_token = params.get('access_token');
            const refresh_token = params.get('refresh_token');
            
            if (access_token && refresh_token) {
                // Send tokens to backend
                fetch('/auth/callback', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        access_token,
                        refresh_token
                    })
                })
                .then(response => response.json())
                .then(data => {
                    console.log('Authentication successful:', data);
                    // Store session in localStorage
                    localStorage.setItem('session', JSON.stringify(data.session));
                    
                    if (data.requiresSignup) {
                        // Redirect to signup page
                        window.location.href = '/signup';
                    } else {
                        // Redirect to dashboard
                        window.location.href = '/dashboard';
                    }
                })
                .catch(error => {
                    console.error('Authentication failed:', error);
                    document.body.innerHTML = '<p>Authentication failed. Please try again.</p>';
                });
            } else {
                document.body.innerHTML = '<p>No tokens found in URL. Please try again.</p>';
            }
        </script>
        <p>Processing authentication...</p>
    </body>
    </html>
  `);
});

app.post('/auth/signup', async (req, res) => {
  console.log('📝 OAuth Signup Completion Request:', req.body);
  const { name, date_of_birth, fuel_capacity_km } = req.body;
  try {
    console.log('🔍 Getting current session');
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) {
      console.log('❌ Session Error:', error);
      throw error;
    }
    
    const { user } = session;
    console.log('👤 User from session:', user.id);
    console.log('📝 Adding user data to profiles table for OAuth user');
    
    await supabase.from('profiles').insert({
      id: user.id,
      full_name: name,
      email: user.email,
      date_of_birth,
      fuel_capacity: fuel_capacity_km
    });
    
    console.log('✅ OAuth user data added to profiles table');
    res.json({ message: 'Signed up', session });
  } catch (error) {
    console.log('❌ OAuth Signup Error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Categories endpoints (public)
app.get('/categories', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('name');
    
    if (error) throw error;
    
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single category (public)
app.get('/categories/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({ error: 'Category not found' });
    }
    
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Routes endpoints
app.get('/routes', async (req, res) => {
  try {
    const { page = 1, limit = 10, category_id, user_id, state } = req.query;
    const offset = (page - 1) * limit;
    
    let query = supabase.from('routes').select('*, categories(name, icon)');
    
    if (category_id) {
      query = query.eq('category_id', category_id);
    }
    if (state) {
      query = query.eq('state', state);
    }
    
    // Get total count for pagination - apply same filters as data query
    let countQuery = supabase.from('routes').select('id', { count: 'exact' });
    
    if (category_id) {
      countQuery = countQuery.eq('category_id', category_id);
    }
    if (state) {
      countQuery = countQuery.eq('state', state);
    }
    
    const { count, error: countError } = await countQuery;
      
    if (countError) throw countError;
    
    const { data, error } = await query
      .range(offset, offset + limit - 1)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    // Get user-specific route statuses if user_id is provided
    let userRouteStatuses = {};
    if (user_id && isValidUUID(user_id)) {
      const { data: userRoutes, error: userRoutesError } = await supabase
        .from('user_routes')
        .select('route_id, status')
        .eq('user_id', user_id);
      
      if (!userRoutesError && userRoutes) {
        userRouteStatuses = userRoutes.reduce((acc, item) => {
          if (!acc[item.route_id]) {
            acc[item.route_id] = { is_saved: false, is_completed: false };
          }
          acc[item.route_id][item.status === 'saved' ? 'is_saved' : 'is_completed'] = true;
          return acc;
        }, {});
      }
    }
    
    // Ensure all routes have the expected fields, even if null
    const formattedRoutes = data.map(route => {
      const userStatus = userRouteStatuses[route.id] || { is_saved: false, is_completed: false };
      
      return {
      ...route,
      gpx_file_url: route.gpx_file_url || null,
      google_maps_url: route.google_maps_url || null,
      images: route.images || [],
      tags: route.tags || [],
      start_point_name: route.start_point_name || null,
      end_point_name: route.end_point_name || null,
      elevation_profile: route.elevation_profile || null,
        max_elevation: route.max_elevation || null,
        user_status: userStatus
      };
    });
    
    res.json({
      routes: formattedRoutes,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Search routes endpoint - must be before the :id routes to avoid conflicts
app.get('/routes/search', async (req, res) => {
  try {
    const { 
      q, 
      difficulty, 
      min_distance, 
      max_distance,
      min_elevation,
      max_elevation, 
      category_id,
      tags,
      state,
      page = 1, 
      limit = 10,
      user_id
    } = req.query;
    
    const offset = (page - 1) * limit;
    let query = supabase.from('routes').select('*, categories(name, icon)');
    
    if (q) {
      query = query.or(`name.ilike.%${q}%,description.ilike.%${q}%`);
    }
    if (difficulty) {
      query = query.eq('difficulty', difficulty);
    }
    if (min_distance) {
      query = query.gte('distance', min_distance);
    }
    if (max_distance) {
      query = query.lte('distance', max_distance);
    }
    if (min_elevation) {
      query = query.gte('max_elevation', min_elevation);
    }
    if (max_elevation) {
      query = query.lte('max_elevation', max_elevation);
    }
    if (category_id) {
      query = query.eq('category_id', category_id);
    }
    if (state) {
      query = query.eq('state', state);
    }
    if (tags) {
      // Handle array of tags
      const tagArray = Array.isArray(tags) ? tags : [tags];
      query = query.contains('tags', tagArray);
    }
    
    // Get total count for pagination
    const countQuery = supabase.from('routes').select('id', { count: 'exact' });
    
    // Apply the same filters to count query
    if (q) {
      countQuery.or(`name.ilike.%${q}%,description.ilike.%${q}%`);
    }
    if (difficulty) {
      countQuery.eq('difficulty', difficulty);
    }
    if (min_distance) {
      countQuery.gte('distance', min_distance);
    }
    if (max_distance) {
      countQuery.lte('distance', max_distance);
    }
    if (min_elevation) {
      countQuery.gte('max_elevation', min_elevation);
    }
    if (max_elevation) {
      countQuery.lte('max_elevation', max_elevation);
    }
    if (category_id) {
      countQuery.eq('category_id', category_id);
    }
    if (state) {
      countQuery.eq('state', state);
    }
    if (tags) {
      const tagArray = Array.isArray(tags) ? tags : [tags];
      countQuery.contains('tags', tagArray);
    }
    
    const { count, error: countError } = await countQuery;
    if (countError) throw countError;
    
    const { data, error } = await query
      .range(offset, offset + limit - 1)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    // Get user-specific route statuses if user_id is provided
    let userRouteStatuses = {};
    if (user_id && isValidUUID(user_id)) {
      const { data: userRoutes, error: userRoutesError } = await supabase
        .from('user_routes')
        .select('route_id, status')
        .eq('user_id', user_id);
      
      if (!userRoutesError && userRoutes) {
        userRouteStatuses = userRoutes.reduce((acc, item) => {
          if (!acc[item.route_id]) {
            acc[item.route_id] = { is_saved: false, is_completed: false };
          }
          acc[item.route_id][item.status === 'saved' ? 'is_saved' : 'is_completed'] = true;
          return acc;
        }, {});
      }
    }
    
    // Ensure all routes have the expected fields, even if null
    const formattedRoutes = data.map(route => {
      const userStatus = userRouteStatuses[route.id] || { is_saved: false, is_completed: false };
      
      return {
      ...route,
      gpx_file_url: route.gpx_file_url || null,
      google_maps_url: route.google_maps_url || null,
      images: route.images || [],
      tags: route.tags || [],
      start_point_name: route.start_point_name || null,
      end_point_name: route.end_point_name || null,
      elevation_profile: route.elevation_profile || null,
        max_elevation: route.max_elevation || null,
        user_status: userStatus
      };
    });
    
    res.json({
      routes: formattedRoutes,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/routes/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { user_id } = req.query;
    
    const { data, error } = await supabase
      .from('routes')
      .select('*, categories(name, icon)')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({ error: 'Route not found' });
    }
    
    // Get user-specific route status if user_id is provided
    let userStatus = { is_saved: false, is_completed: false };
    if (user_id && isValidUUID(user_id)) {
      const { data: userRoutes, error: userRoutesError } = await supabase
        .from('user_routes')
        .select('status')
        .eq('user_id', user_id)
        .eq('route_id', id);
      
      if (!userRoutesError && userRoutes) {
        userRoutes.forEach(item => {
          if (item.status === 'saved') userStatus.is_saved = true;
          if (item.status === 'completed') userStatus.is_completed = true;
        });
      }
    }
    
    // Format the response to include all fields from the schema
    const route = {
      ...data,
      gpx_file_url: data.gpx_file_url || null,
      google_maps_url: data.google_maps_url || null,
      images: data.images || [],
      tags: data.tags || [],
      start_point_name: data.start_point_name || null,
      end_point_name: data.end_point_name || null,
      elevation_profile: data.elevation_profile || null,
      max_elevation: data.max_elevation || null,
      user_status: userStatus
    };
    
    res.json(route);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get elevation profile for a specific route
app.get('/routes/:id/elevation', async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabase
      .from('routes')
      .select('id, name, elevation_profile, max_elevation, start_point_name, end_point_name')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({ error: 'Route not found' });
    }
    
    if (!data.elevation_profile) {
      return res.status(404).json({ error: 'Elevation profile not available for this route' });
    }
    
    res.json({
      id: data.id,
      name: data.name,
      elevation_profile: data.elevation_profile,
      max_elevation: data.max_elevation,
      start_point_name: data.start_point_name || null,
      end_point_name: data.end_point_name || null
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get simplified coordinates for a route (for map display)
app.get('/routes/:id/coordinates', async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabase
      .from('routes')
      .select('id, elevation_profile, route_points, start_location, end_location')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({ error: 'Route not found' });
    }
    
    // Try to get coordinates from route_points first (actual navigation path), then elevation_profile
    let coordinates = [];
    
    if (data.route_points && Array.isArray(data.route_points)) {
      // Use route_points for map display (actual navigation waypoints from GPX)
      coordinates = data.route_points.map(point => ({
        latitude: point.latitude || point.lat,
        longitude: point.longitude || point.lon
      }));
    } else if (data.elevation_profile && Array.isArray(data.elevation_profile)) {
      // Fallback to elevation_profile if route_points not available
      // Transform elevation_profile: lat/lon -> latitude/longitude
      coordinates = data.elevation_profile.map(point => ({
        latitude: point.lat,
        longitude: point.lon
      }));
    } else {
      return res.status(404).json({ error: 'Coordinates not available for this route' });
    }
    
    // Determine start and end locations
    let startLocation, endLocation;
    
    if (coordinates.length > 0) {
      startLocation = {
        latitude: coordinates[0].latitude,
        longitude: coordinates[0].longitude
      };
      endLocation = {
        latitude: coordinates[coordinates.length - 1].latitude,
        longitude: coordinates[coordinates.length - 1].longitude
      };
    } else if (data.start_location && data.end_location) {
      // Fallback to stored start/end locations
      startLocation = {
        latitude: data.start_location.latitude || data.start_location.lat,
        longitude: data.start_location.longitude || data.start_location.lon
      };
      endLocation = {
        latitude: data.end_location.latitude || data.end_location.lat,
        longitude: data.end_location.longitude || data.end_location.lon
      };
    } else {
      return res.status(404).json({ error: 'Location data not available for this route' });
    }
    
    res.json({
      route_id: data.id,
      coordinates,
      start_location: startLocation,
      end_location: endLocation
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add this endpoint before the "Start server" line

// USER ROUTES ENDPOINTS (User-specific route management)
// Simple user_id-based system without JWT authentication

// Helper function to validate UUID
const isValidUUID = (uuid) => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
};

// 1. Save a Route
app.post('/user/routes/save', async (req, res) => {
  try {
    const { user_id, route_id } = req.body;
    
    // Validate input
    if (!user_id || !route_id) {
      return res.status(400).json({ error: 'user_id and route_id are required' });
    }
    
    if (!isValidUUID(user_id) || !isValidUUID(route_id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    // Check if route exists
    const { data: routeExists, error: routeError } = await supabase
      .from('routes')
      .select('id')
      .eq('id', route_id)
      .single();
      
    if (routeError || !routeExists) {
      return res.status(404).json({ error: 'Route not found' });
    }
    
    // Insert with conflict handling
    const { error } = await supabase
      .from('user_routes')
      .insert({
        user_id,
        route_id,
        status: 'saved'
      });
    
    if (error) {
      if (error.code === '23505') { // Unique constraint violation
        return res.status(409).json({ error: 'Route already saved' });
      }
      throw error;
    }
    
    res.json({ success: true, message: 'Route saved successfully' });
  } catch (error) {
    console.error('Save route error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 2. Unsave a Route
app.delete('/user/routes/save', async (req, res) => {
  try {
    const { user_id, route_id } = req.body;
    
    // Validate input
    if (!user_id || !route_id) {
      return res.status(400).json({ error: 'user_id and route_id are required' });
    }
    
    if (!isValidUUID(user_id) || !isValidUUID(route_id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    // Delete the saved route
    const { error } = await supabase
      .from('user_routes')
      .delete()
      .eq('user_id', user_id)
      .eq('route_id', route_id)
      .eq('status', 'saved');
    
    if (error) throw error;
    
    res.json({ success: true, message: 'Route unsaved successfully' });
  } catch (error) {
    console.error('Unsave route error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 3. Complete a Route
app.post('/user/routes/complete', async (req, res) => {
  try {
    const { user_id, route_id } = req.body;
    
    // Validate input
    if (!user_id || !route_id) {
      return res.status(400).json({ error: 'user_id and route_id are required' });
    }
    
    if (!isValidUUID(user_id) || !isValidUUID(route_id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    // Check if route exists
    const { data: routeExists, error: routeError } = await supabase
      .from('routes')
      .select('id')
      .eq('id', route_id)
      .single();
      
    if (routeError || !routeExists) {
      return res.status(404).json({ error: 'Route not found' });
    }
    
    // Insert with conflict handling
    const { error } = await supabase
      .from('user_routes')
      .insert({
        user_id,
        route_id,
        status: 'completed'
      });
    
    if (error) {
      if (error.code === '23505') { // Unique constraint violation
        return res.status(409).json({ error: 'Route already completed' });
      }
      throw error;
    }
    
    res.json({ success: true, message: 'Route marked as completed' });
  } catch (error) {
    console.error('Complete route error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 4. Uncomplete a Route
app.delete('/user/routes/complete', async (req, res) => {
  try {
    const { user_id, route_id } = req.body;
    
    // Validate input
    if (!user_id || !route_id) {
      return res.status(400).json({ error: 'user_id and route_id are required' });
    }
    
    if (!isValidUUID(user_id) || !isValidUUID(route_id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    // Delete the completed route
    const { error } = await supabase
      .from('user_routes')
      .delete()
      .eq('user_id', user_id)
      .eq('route_id', route_id)
      .eq('status', 'completed');
    
    if (error) throw error;
    
    res.json({ success: true, message: 'Route unmarked as completed' });
  } catch (error) {
    console.error('Uncomplete route error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 5. Get User's Saved Routes
app.get('/user/routes/saved/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    
    // Validate UUID
    if (!isValidUUID(user_id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    // Get saved routes with route details
    const { data, error } = await supabase
      .from('user_routes')
      .select(`
        created_at,
        routes (
          id,
          name,
          distance,
          difficulty,
          duration,
          elevation_gain,
          start_location,
          end_location,
          images,
          rating,
          tags,
          categories (name, icon)
        )
      `)
      .eq('user_id', user_id)
      .eq('status', 'saved')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    // Format response
    const routes = data.map(item => ({
      id: item.routes.id,
      name: item.routes.name,
      distance: item.routes.distance,
      difficulty: item.routes.difficulty,
      duration: item.routes.duration,
      elevation_gain: item.routes.elevation_gain,
      start_location: item.routes.start_location,
      end_location: item.routes.end_location,
      images: item.routes.images,
      rating: item.routes.rating,
      tags: item.routes.tags,
      category: item.routes.categories,
      saved_at: item.created_at
    }));
    
    res.json({ routes });
  } catch (error) {
    console.error('Get saved routes error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 6. Get User's Completed Routes
app.get('/user/routes/completed/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    
    // Validate UUID
    if (!isValidUUID(user_id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    // Get completed routes with route details
    const { data, error } = await supabase
      .from('user_routes')
      .select(`
        created_at,
        routes (
          id,
          name,
          distance,
          difficulty,
          duration,
          elevation_gain,
          start_location,
          end_location,
          images,
          rating,
          tags,
          categories (name, icon)
        )
      `)
      .eq('user_id', user_id)
      .eq('status', 'completed')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    // Format response
    const routes = data.map(item => ({
      id: item.routes.id,
      name: item.routes.name,
      distance: item.routes.distance,
      difficulty: item.routes.difficulty,
      duration: item.routes.duration,
      elevation_gain: item.routes.elevation_gain,
      start_location: item.routes.start_location,
      end_location: item.routes.end_location,
      images: item.routes.images,
      rating: item.routes.rating,
      tags: item.routes.tags,
      category: item.routes.categories,
      completed_at: item.created_at
    }));
    
    res.json({ routes });
  } catch (error) {
    console.error('Get completed routes error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 7. Check Route Status
app.get('/user/routes/status/:user_id/:route_id', async (req, res) => {
  try {
    const { user_id, route_id } = req.params;
    
    // Validate UUIDs
    if (!isValidUUID(user_id) || !isValidUUID(route_id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    // Get route statuses
    const { data, error } = await supabase
      .from('user_routes')
      .select('status')
      .eq('user_id', user_id)
      .eq('route_id', route_id);
    
    if (error) throw error;
    
    // Check statuses
    const is_saved = data.some(item => item.status === 'saved');
    const is_completed = data.some(item => item.status === 'completed');
    
    res.json({
      is_saved,
      is_completed
    });
  } catch (error) {
    console.error('Check route status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Routes Management Endpoints (Admin)
// Add these before the "Start server" line

// Middleware to check admin authorization
const isAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing or invalid authorization header' });
    }
    
    const token = authHeader.substring(7); // Remove 'Bearer ' prefix
    const { data: { user }, error } = await supabase.auth.getUser(token);
    
    if (error) throw error;
    
    // Check if user has admin role (you'll need to set this in Supabase)
    const { data: adminData, error: adminError } = await supabase
      .from('admins')
      .select('id')
      .eq('user_id', user.id)
      .single();
    
    if (adminError || !adminData) {
      return res.status(403).json({ error: 'Unauthorized: Admin access required' });
    }
    
    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ error: error.message });
  }
};

// ROUTES MANAGEMENT

// Get all routes (with pagination and filters)
app.get('/admin/routes', isAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, category, search } = req.query;
    const offset = (page - 1) * limit;
    
    let query = supabase.from('routes').select('*, categories(*)');
    
    if (category) {
      query = query.eq('category_id', category);
    }
    
    if (search) {
      query = query.ilike('name', `%${search}%`);
    }
    
    // Get total count for pagination
    const { count, error: countError } = await supabase
      .from('routes')
      .select('id', { count: 'exact' });
      
    if (countError) throw countError;
    
    // Get paginated data
    const { data, error } = await query
      .range(offset, offset + limit - 1)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    // Ensure all routes have the expected fields, even if null
    const formattedRoutes = data.map(route => ({
      ...route,
      gpx_file_url: route.gpx_file_url || null,
      google_maps_url: route.google_maps_url || null,
      images: route.images || [],
      tags: route.tags || [],
      start_point_name: route.start_point_name || null,
      end_point_name: route.end_point_name || null,
      elevation_profile: route.elevation_profile || null,
      max_elevation: route.max_elevation || null
    }));
    
    res.json({
      routes: formattedRoutes,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single route by ID
app.get('/admin/routes/:id', isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabase
      .from('routes')
      .select('*, categories(*)')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({ error: 'Route not found' });
    }
    
    // Format the response to include all fields from the schema
    const route = {
      ...data,
      gpx_file_url: data.gpx_file_url || null,
      google_maps_url: data.google_maps_url || null,
      images: data.images || [],
      tags: data.tags || [],
      start_point_name: data.start_point_name || null,
      end_point_name: data.end_point_name || null,
      elevation_profile: data.elevation_profile || null,
      max_elevation: data.max_elevation || null
    };
    
    res.json(route);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create new route
app.post('/admin/routes', isAdmin, async (req, res) => {
  try {
    const { 
      name, 
      description, 
      distance, 
      duration, 
      difficulty, 
      elevation_gain,
      start_location,
      end_location,
      route_points,
      category_id,
      images,
      gpx_file_url,
      google_maps_url,
      tags,
      start_point_name,
      end_point_name,
      elevation_profile,
      max_elevation
    } = req.body;
    
    // Validate required fields
    if (!name || !description || !distance || !duration || !difficulty) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    const { data, error } = await supabase
      .from('routes')
      .insert({
        name,
        description,
        distance,
        duration,
        difficulty,
        elevation_gain,
        start_location,
        end_location,
        route_points,
        category_id,
        images,
        gpx_file_url,
        google_maps_url,
        tags,
        start_point_name,
        end_point_name,
        elevation_profile,
        max_elevation,
        created_at: new Date(),
        updated_at: new Date()
      })
      .select();
    
    if (error) throw error;
    
    res.status(201).json(data[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update route
app.put('/admin/routes/:id', isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      name, 
      description, 
      distance, 
      duration, 
      difficulty, 
      elevation_gain,
      start_location,
      end_location,
      route_points,
      category_id,
      images,
      gpx_file_url,
      google_maps_url,
      tags,
      rating,
      review_count,
      start_point_name,
      end_point_name,
      elevation_profile,
      max_elevation
    } = req.body;
    
    // Check if route exists
    const { data: existingRoute, error: findError } = await supabase
      .from('routes')
      .select('id')
      .eq('id', id)
      .single();
      
    if (findError || !existingRoute) {
      return res.status(404).json({ error: 'Route not found' });
    }
    
    const { data, error } = await supabase
      .from('routes')
      .update({
        name,
        description,
        distance,
        duration,
        difficulty,
        elevation_gain,
        start_location,
        end_location,
        route_points,
        category_id,
        images,
        gpx_file_url,
        google_maps_url,
        tags,
        rating,
        review_count,
        start_point_name,
        end_point_name,
        elevation_profile,
        max_elevation,
        updated_at: new Date()
      })
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    res.json(data[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete route
app.delete('/admin/routes/:id', isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if route exists
    const { data: existingRoute, error: findError } = await supabase
      .from('routes')
      .select('id')
      .eq('id', id)
      .single();
      
    if (findError || !existingRoute) {
      return res.status(404).json({ error: 'Route not found' });
    }
    
    const { error } = await supabase
      .from('routes')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    
    res.status(200).json({ message: 'Route deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// CATEGORIES MANAGEMENT

// Get all categories
app.get('/admin/categories', isAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('name');
    
    if (error) throw error;
    
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single category
app.get('/admin/categories/:id', isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({ error: 'Category not found' });
    }
    
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create new category
app.post('/admin/categories', isAdmin, async (req, res) => {
  try {
    const { name, description, icon } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }
    
    const { data, error } = await supabase
      .from('categories')
      .insert({
        name,
        description,
        icon,
        created_at: new Date()
      })
      .select();
    
    if (error) throw error;
    
    res.status(201).json(data[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update category
app.put('/admin/categories/:id', isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, icon } = req.body;
    
    // Check if category exists
    const { data: existingCategory, error: findError } = await supabase
      .from('categories')
      .select('id')
      .eq('id', id)
      .single();
      
    if (findError || !existingCategory) {
      return res.status(404).json({ error: 'Category not found' });
    }
    
    const { data, error } = await supabase
      .from('categories')
      .update({
        name,
        description,
        icon,
        updated_at: new Date()
      })
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    res.json(data[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete category
app.delete('/admin/categories/:id', isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if category exists
    const { data: existingCategory, error: findError } = await supabase
      .from('categories')
      .select('id')
      .eq('id', id)
      .single();
      
    if (findError || !existingCategory) {
      return res.status(404).json({ error: 'Category not found' });
    }
    
    // Check if any routes are using this category
    const { count, error: countError } = await supabase
      .from('routes')
      .select('id', { count: 'exact' })
      .eq('category_id', id);
      
    if (countError) throw countError;
    
    if (count > 0) {
      return res.status(400).json({ error: `Cannot delete category: ${count} routes are using this category` });
    }
    
    const { error } = await supabase
      .from('categories')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    
    res.status(200).json({ message: 'Category deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// FILE UPLOAD ENDPOINTS

// Upload route image (requires Supabase storage)
app.post('/admin/upload/image', isAdmin, async (req, res) => {
  try {
    // This is a simplified version - in production you'd use multer or similar
    // to handle file uploads, then upload to Supabase Storage
    
    const { image_data, file_name, content_type } = req.body;
    
    if (!image_data || !file_name || !content_type) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    // Convert base64 to buffer
    const buffer = Buffer.from(image_data.replace(/^data:image\/\w+;base64,/, ''), 'base64');
    
    // Upload to Supabase Storage
    const { data, error } = await supabase
      .storage
      .from('route-images')
      .upload(`routes/${Date.now()}_${file_name}`, buffer, {
        contentType: content_type,
        upsert: false
      });
    
    if (error) throw error;
    
    // Get public URL
    const { data: urlData } = supabase
      .storage
      .from('route-images')
      .getPublicUrl(data.path);
    
    res.json({ 
      success: true, 
      url: urlData.publicUrl,
      path: data.path
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// We're not implementing GPX file upload in the backend
// The frontend will handle this and just send the URL to the backend

// ADMIN AUTHENTICATION

// Admin login
app.post('/admin/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    
    // Sign in with Supabase Auth
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });
    
    if (error) throw error;
    
    // Check if user is an admin
    const { data: adminData, error: adminError } = await supabase
      .from('admins')
      .select('id')
      .eq('user_id', data.user.id)
      .single();
    
    if (adminError || !adminData) {
      return res.status(403).json({ error: 'Unauthorized: Admin access required' });
    }
    
    res.json({ 
      message: 'Login successful',
      session: data.session
    });
  } catch (error) {
    res.status(401).json({ error: error.message });
  }
});

// Create admin user (should be protected or removed in production)
app.post('/admin/create', async (req, res) => {
  try {
    const { email, password, name } = req.body;
    
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, password and name are required' });
    }
    
    // Create user with Supabase Auth
    const { data: userData, error: userError } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { name }
    });
    
    if (userError) throw userError;
    
    // Add user to admins table
    const { data: adminData, error: adminError } = await supabase
      .from('admins')
      .insert({
        user_id: userData.user.id,
        name,
        email,
        created_at: new Date()
      })
      .select();
    
    if (adminError) throw adminError;
    
    res.status(201).json({ 
      message: 'Admin created successfully',
      admin: adminData[0]
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GROUP RIDE ENDPOINTS
// Collaborative riding functionality

// 1. Create Group Ride
app.post('/group-rides', async (req, res) => {
  try {
    const { route_id, created_by } = req.body;
    
    console.log('[GROUP RIDE] Creating group ride:', { route_id, created_by });
    
    // Validate input
    if (!route_id || !created_by) {
      return res.status(400).json({ error: 'route_id and created_by are required' });
    }
    
    if (!isValidUUID(route_id) || !isValidUUID(created_by)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    // Check if route exists
    const { data: routeExists, error: routeError } = await supabase
      .from('routes')
      .select('id, name')
      .eq('id', route_id)
      .single();
      
    if (routeError || !routeExists) {
      return res.status(404).json({ error: 'Route not found' });
    }
    
    // Check if user exists
    const { data: userExists, error: userError } = await supabase
      .from('profiles')
      .select('id, full_name')
      .eq('id', created_by)
      .single();
      
    if (userError || !userExists) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Create group ride
    const { data: groupRide, error: createError } = await supabase
      .from('group_rides')
      .insert({
        route_id,
        created_by,
        status: 'active'
      })
      .select(`
        id,
        route_id,
        created_by,
        status,
        created_at,
        routes (id, name, distance, difficulty, duration),
        profiles!group_rides_created_by_fkey (id, full_name, username)
      `)
      .single();
    
    if (createError) throw createError;
    
    // Add creator as leader member
    const { error: memberError } = await supabase
      .from('group_ride_members')
      .insert({
        group_ride_id: groupRide.id,
        user_id: created_by,
        role: 'leader'
      });
    
    if (memberError) throw memberError;
    
    console.log('[GROUP RIDE] Group ride created successfully:', groupRide.id);
    
    res.status(201).json({
      message: 'Group ride created successfully',
      group_ride: groupRide
    });
  } catch (error) {
    console.error('[GROUP RIDE] Create error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 2. Get Group Ride Details
app.get('/group-rides/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log('[GROUP RIDE] Getting group ride details:', id);
    
    if (!isValidUUID(id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    // Get group ride with all details
    const { data: groupRide, error: groupError } = await supabase
      .from('group_rides')
      .select(`
        id,
        route_id,
        created_by,
        status,
        created_at,
        updated_at,
        routes (
          id,
          name,
          description,
          distance,
          difficulty,
          duration,
          elevation_gain,
          start_location,
          end_location,
          images,
          rating,
          tags,
          categories (name, icon)
        ),
        profiles!group_rides_created_by_fkey (
          id,
          full_name,
          username,
          avatar_url
        )
      `)
      .eq('id', id)
      .single();
    
    if (groupError || !groupRide) {
      return res.status(404).json({ error: 'Group ride not found' });
    }
    
    // Get members (these are users who have joined/accepted)
    const { data: members, error: membersError } = await supabase
      .from('group_ride_members')
      .select(`
        id,
        role,
        joined_at,
        profiles (
          id,
          full_name,
          username,
          avatar_url
        )
      `)
      .eq('group_ride_id', id)
      .order('joined_at', { ascending: true });
    
    if (membersError) throw membersError;
    
    // Get ALL invitations (pending, accepted, rejected) to count statuses
    const { data: allInvitations, error: invitationsError } = await supabase
      .from('group_ride_invitations')
      .select(`
        id,
        status,
        created_at,
        sender:profiles!group_ride_invitations_sender_id_fkey (
          id,
          full_name,
          username,
          avatar_url
        ),
        receiver:profiles!group_ride_invitations_receiver_id_fkey (
          id,
          full_name,
          username,
          avatar_url
        )
      `)
      .eq('group_ride_id', id);
    
    if (invitationsError) throw invitationsError;
    
    // Calculate status counts
    const acceptedCount = members.length; // All members have joined (have joined_at timestamp)
    const pendingCount = allInvitations.filter(inv => inv.status === 'pending').length;
    const rejectedCount = allInvitations.filter(inv => inv.status === 'rejected').length;
    const totalParticipants = acceptedCount + pendingCount + rejectedCount;
    
    // Find the ride leader (creator)
    const rideLeader = members.find(member => member.role === 'leader');
    
    console.log('[GROUP RIDE] Status counts:', {
      total: totalParticipants,
      accepted: acceptedCount,
      pending: pendingCount,
      rejected: rejectedCount
    });
    
    res.json({
      ...groupRide,
      members,
      pending_invitations: allInvitations.filter(inv => inv.status === 'pending'),
      status_counts: {
        total: totalParticipants,
        accepted: acceptedCount,
        pending: pendingCount,
        rejected: rejectedCount
      },
      ride_leader: rideLeader,
      organizer: groupRide.profiles // The creator
    });
  } catch (error) {
    console.error('[GROUP RIDE] Get details error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 3. Invite User to Group Ride
app.post('/group-rides/:id/invite', async (req, res) => {
  try {
    const { id } = req.params;
    const { sender_id, receiver_username } = req.body;
    
    console.log('[GROUP RIDE] Inviting user to group ride:', { id, sender_id, receiver_username });
    
    // Validate input
    if (!sender_id || !receiver_username) {
      return res.status(400).json({ error: 'sender_id and receiver_username are required' });
    }
    
    if (!isValidUUID(id) || !isValidUUID(sender_id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    // Check if group ride exists
    const { data: groupRide, error: groupError } = await supabase
      .from('group_rides')
      .select('id, status, created_by')
      .eq('id', id)
      .single();
      
    if (groupError || !groupRide) {
      return res.status(404).json({ error: 'Group ride not found' });
    }
    
    if (groupRide.status !== 'active') {
      return res.status(400).json({ error: 'Cannot invite to inactive group ride' });
    }
    
    // Check if sender is the creator or a member
    const { data: memberCheck, error: memberError } = await supabase
      .from('group_ride_members')
      .select('id')
      .eq('group_ride_id', id)
      .eq('user_id', sender_id)
      .single();
      
    if (memberError || !memberCheck) {
      return res.status(403).json({ error: 'Only group members can send invitations' });
    }
    
    // Find receiver by username
    const { data: receiver, error: receiverError } = await supabase
      .from('profiles')
      .select('id, full_name, username')
      .eq('username', receiver_username)
      .single();
      
    if (receiverError || !receiver) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    if (receiver.id === sender_id) {
      return res.status(400).json({ error: 'Cannot invite yourself' });
    }
    
    // Check if user is already a member
    const { data: existingMember, error: existingMemberError } = await supabase
      .from('group_ride_members')
      .select('id')
      .eq('group_ride_id', id)
      .eq('user_id', receiver.id)
      .single();
      
    if (existingMemberError && existingMemberError.code !== 'PGRST116') {
      throw existingMemberError;
    }
    
    if (existingMember) {
      return res.status(409).json({ error: 'User is already a member of this group ride' });
    }
    
    // Check if invitation already exists
    const { data: existingInvitation, error: existingInvitationError } = await supabase
      .from('group_ride_invitations')
      .select('id, status')
      .eq('group_ride_id', id)
      .eq('receiver_id', receiver.id)
      .single();
      
    if (existingInvitationError && existingInvitationError.code !== 'PGRST116') {
      throw existingInvitationError;
    }
    
    if (existingInvitation) {
      if (existingInvitation.status === 'pending') {
        return res.status(409).json({ error: 'Invitation already sent' });
      } else {
        return res.status(409).json({ error: 'User has already responded to the invitation' });
      }
    }
    
    // Create invitation
    const { data: invitation, error: inviteError } = await supabase
      .from('group_ride_invitations')
      .insert({
        group_ride_id: id,
        sender_id,
        receiver_id: receiver.id,
        status: 'pending'
      })
      .select()
      .single();
    
    if (inviteError) throw inviteError;
    
    // Create notification
    const { error: notificationError } = await supabase
      .from('notifications')
      .insert({
        user_id: receiver.id,
        type: 'group_ride_invitation',
        message: `You have been invited to join a group ride`,
        related_id: id, // Use group ride ID instead of invitation ID
        is_read: false
      });
    
    if (notificationError) {
      console.warn('[GROUP RIDE] Failed to create notification:', notificationError);
      // Don't fail the request if notification creation fails
    }
    
    console.log('[GROUP RIDE] Invitation sent successfully:', invitation.id);
    
    res.status(201).json({
      message: 'Invitation sent successfully',
      invitation: {
        ...invitation,
        receiver
      }
    });
  } catch (error) {
    console.error('[GROUP RIDE] Invite error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 4. Accept Group Ride Invitation
app.post('/group-rides/:id/accept', async (req, res) => {
  try {
    const { id } = req.params;
    const { user_id } = req.body;
    
    console.log('[GROUP RIDE] Accepting invitation:', { id, user_id });
    
    // Validate input
    if (!user_id) {
      return res.status(400).json({ error: 'user_id is required' });
    }
    
    if (!isValidUUID(id) || !isValidUUID(user_id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    // Get the invitation
    const { data: invitation, error: invitationError } = await supabase
      .from('group_ride_invitations')
      .select('id, group_ride_id, status, sender_id')
      .eq('group_ride_id', id)
      .eq('receiver_id', user_id)
      .eq('status', 'pending')
      .single();
      
    if (invitationError || !invitation) {
      return res.status(404).json({ error: 'Pending invitation not found' });
    }
    
    // Check if group ride is still active
    const { data: groupRide, error: groupError } = await supabase
      .from('group_rides')
      .select('id, status')
      .eq('id', id)
      .single();
      
    if (groupError || !groupRide) {
      return res.status(404).json({ error: 'Group ride not found' });
    }
    
    if (groupRide.status !== 'active') {
      return res.status(400).json({ error: 'Cannot join inactive group ride' });
    }
    
    // Update invitation status
    const { error: updateError } = await supabase
      .from('group_ride_invitations')
      .update({ 
        status: 'accepted',
        updated_at: new Date()
      })
      .eq('id', invitation.id);
    
    if (updateError) throw updateError;
    
    // Add user to group ride members
    const { data: member, error: memberError } = await supabase
      .from('group_ride_members')
      .insert({
        group_ride_id: id,
        user_id,
        role: 'member'
      })
      .select(`
        id,
        role,
        joined_at,
        profiles (
          id,
          full_name,
          username,
          avatar_url
        )
      `)
      .single();
    
    if (memberError) throw memberError;
    
    // Create notification for sender
    const { error: notificationError } = await supabase
      .from('notifications')
      .insert({
        user_id: invitation.sender_id,
        type: 'group_ride_accepted',
        message: `Your group ride invitation has been accepted`,
        related_id: id,
        is_read: false
      });
    
    if (notificationError) {
      console.warn('[GROUP RIDE] Failed to create notification:', notificationError);
    }
    
    console.log('[GROUP RIDE] Invitation accepted successfully');
    
    res.json({
      message: 'Invitation accepted successfully',
      member
    });
  } catch (error) {
    console.error('[GROUP RIDE] Accept error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 5. Reject Group Ride Invitation
app.post('/group-rides/:id/reject', async (req, res) => {
  try {
    const { id } = req.params;
    const { user_id } = req.body;
    
    console.log('[GROUP RIDE] Rejecting invitation:', { id, user_id });
    
    // Validate input
    if (!user_id) {
      return res.status(400).json({ error: 'user_id is required' });
    }
    
    if (!isValidUUID(id) || !isValidUUID(user_id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    // Get the invitation
    const { data: invitation, error: invitationError } = await supabase
      .from('group_ride_invitations')
      .select('id, sender_id')
      .eq('group_ride_id', id)
      .eq('receiver_id', user_id)
      .eq('status', 'pending')
      .single();
      
    if (invitationError || !invitation) {
      return res.status(404).json({ error: 'Pending invitation not found' });
    }
    
    // Update invitation status
    const { error: updateError } = await supabase
      .from('group_ride_invitations')
      .update({ 
        status: 'rejected',
        updated_at: new Date()
      })
      .eq('id', invitation.id);
    
    if (updateError) throw updateError;
    
    // Create notification for sender
    const { error: notificationError } = await supabase
      .from('notifications')
      .insert({
        user_id: invitation.sender_id,
        type: 'group_ride_rejected',
        message: `Your group ride invitation has been rejected`,
        related_id: id,
        is_read: false
      });
    
    if (notificationError) {
      console.warn('[GROUP RIDE] Failed to create notification:', notificationError);
    }
    
    console.log('[GROUP RIDE] Invitation rejected successfully');
    
    res.json({
      message: 'Invitation rejected successfully'
    });
  } catch (error) {
    console.error('[GROUP RIDE] Reject error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 6. Leave Group Ride
app.delete('/group-rides/:id/leave', async (req, res) => {
  try {
    const { id } = req.params;
    const { user_id } = req.body;
    
    console.log('[GROUP RIDE] Leaving group ride:', { id, user_id });
    
    // Validate input
    if (!user_id) {
      return res.status(400).json({ error: 'user_id is required' });
    }
    
    if (!isValidUUID(id) || !isValidUUID(user_id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    // Check if user is a member
    const { data: member, error: memberError } = await supabase
      .from('group_ride_members')
      .select('id, role')
      .eq('group_ride_id', id)
      .eq('user_id', user_id)
      .single();
      
    if (memberError || !member) {
      return res.status(404).json({ error: 'User is not a member of this group ride' });
    }
    
    // Check if user is the creator (leader)
    if (member.role === 'leader') {
      return res.status(400).json({ error: 'Group ride creator cannot leave. Please cancel the group ride instead.' });
    }
    
    // Remove user from group ride members
    const { error: deleteError } = await supabase
      .from('group_ride_members')
      .delete()
      .eq('id', member.id);
    
    if (deleteError) throw deleteError;
    
    console.log('[GROUP RIDE] User left successfully');
    
    res.json({
      message: 'Left group ride successfully'
    });
  } catch (error) {
    console.error('[GROUP RIDE] Leave error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 7. Cancel Group Ride (creator only)
app.delete('/group-rides/:id/cancel', async (req, res) => {
  try {
    const { id } = req.params;
    const { user_id } = req.body;
    
    console.log('[GROUP RIDE] Cancelling group ride:', { id, user_id });
    
    // Validate input
    if (!user_id) {
      return res.status(400).json({ error: 'user_id is required' });
    }
    
    if (!isValidUUID(id) || !isValidUUID(user_id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    // Check if group ride exists and user is the creator
    const { data: groupRide, error: groupError } = await supabase
      .from('group_rides')
      .select('id, created_by, status')
      .eq('id', id)
      .single();
      
    if (groupError || !groupRide) {
      return res.status(404).json({ error: 'Group ride not found' });
    }
    
    if (groupRide.created_by !== user_id) {
      return res.status(403).json({ error: 'Only the group ride creator can cancel it' });
    }
    
    if (groupRide.status !== 'active') {
      return res.status(400).json({ error: 'Group ride is not active' });
    }
    
    // Update group ride status to cancelled
    const { error: updateError } = await supabase
      .from('group_rides')
      .update({ 
        status: 'cancelled',
        updated_at: new Date()
      })
      .eq('id', id);
    
    if (updateError) throw updateError;
    
    // Get all members (excluding creator) to notify them
    const { data: members, error: membersError } = await supabase
      .from('group_ride_members')
      .select('user_id')
      .eq('group_ride_id', id)
      .neq('user_id', user_id);
    
    if (membersError) throw membersError;
    
    // Create notifications for all members
    if (members && members.length > 0) {
      const notifications = members.map(member => ({
        user_id: member.user_id,
        type: 'group_ride_cancelled',
        message: `The group ride you joined has been cancelled`,
        related_id: id,
        is_read: false
      }));
      
      const { error: notificationError } = await supabase
        .from('notifications')
        .insert(notifications);
      
      if (notificationError) {
        console.warn('[GROUP RIDE] Failed to create notifications:', notificationError);
      }
    }
    
    console.log('[GROUP RIDE] Group ride cancelled successfully');
    
    res.json({
      message: 'Group ride cancelled successfully'
    });
  } catch (error) {
    console.error('[GROUP RIDE] Cancel error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 8. Get User's Group Rides
app.get('/group-rides/user/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { status, page = 1, limit = 10 } = req.query;
    
    console.log('[GROUP RIDE] Getting user group rides:', { user_id, status });
    
    // Validate UUID
    if (!isValidUUID(user_id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    const offset = (page - 1) * limit;
    
    let query = supabase
      .from('group_ride_members')
      .select(`
        id,
        role,
        joined_at,
        group_rides (
          id,
          route_id,
          created_by,
          status,
          created_at,
          updated_at,
          routes (
            id,
            name,
            distance,
            difficulty,
            duration,
            elevation_gain,
            start_location,
            end_location,
            images,
            rating,
            tags,
            categories (name, icon)
          ),
          profiles!group_rides_created_by_fkey (
            id,
            full_name,
            username,
            avatar_url
          )
        )
      `)
      .eq('user_id', user_id);
    
    if (status) {
      query = query.eq('group_rides.status', status);
    }
    
    // Get total count
    const { count, error: countError } = await supabase
      .from('group_ride_members')
      .select('id', { count: 'exact' })
      .eq('user_id', user_id);
    
    if (countError) throw countError;
    
    // Get paginated data
    const { data, error } = await query
      .range(offset, offset + limit - 1)
      .order('joined_at', { ascending: false });
    
    if (error) throw error;
    
    // Format response
    const groupRides = data.map(item => ({
      id: item.group_rides.id,
      route_id: item.group_rides.route_id,
      created_by: item.group_rides.created_by,
      status: item.group_rides.status,
      created_at: item.group_rides.created_at,
      updated_at: item.group_rides.updated_at,
      route: item.group_rides.routes,
      creator: item.group_rides.profiles,
      user_role: item.role,
      joined_at: item.joined_at
    }));
    
    res.json({
      group_rides: groupRides,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('[GROUP RIDE] Get user group rides error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 9. Get User Notifications
app.get('/notifications/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { is_read, page = 1, limit = 20 } = req.query;
    
    console.log('[NOTIFICATIONS] Getting user notifications:', { user_id, is_read });
    
    // Validate UUID
    if (!isValidUUID(user_id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    const offset = (page - 1) * limit;
    
    let query = supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user_id);
    
    if (is_read !== undefined) {
      query = query.eq('is_read', is_read === 'true');
    }
    
    // Get total count
    const { count, error: countError } = await supabase
      .from('notifications')
      .select('id', { count: 'exact' })
      .eq('user_id', user_id);
    
    if (countError) throw countError;
    
    // Get paginated data
    const { data, error } = await query
      .range(offset, offset + limit - 1)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    res.json({
      notifications: data,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('[NOTIFICATIONS] Get notifications error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 10. Mark Notification as Read
app.put('/notifications/:id/read', async (req, res) => {
  try {
    const { id } = req.params;
    const { user_id } = req.body;
    
    console.log('[NOTIFICATIONS] Marking notification as read:', { id, user_id });
    
    // Validate input
    if (!user_id) {
      return res.status(400).json({ error: 'user_id is required' });
    }
    
    if (!isValidUUID(id) || !isValidUUID(user_id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    // Check if notification exists and belongs to user
    const { data: notification, error: notificationError } = await supabase
      .from('notifications')
      .select('id, is_read')
      .eq('id', id)
      .eq('user_id', user_id)
      .single();
      
    if (notificationError || !notification) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    
    if (notification.is_read) {
      return res.status(200).json({ message: 'Notification already marked as read' });
    }
    
    // Mark as read
    const { error: updateError } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id);
    
    if (updateError) throw updateError;
    
    console.log('[NOTIFICATIONS] Notification marked as read successfully');
    
    res.json({
      message: 'Notification marked as read'
    });
  } catch (error) {
    console.error('[NOTIFICATIONS] Mark as read error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// USER SEARCH ENDPOINTS
// Search for users by username or name
app.get('/users/search', async (req, res) => {
  try {
    const { q, page = 1, limit = 10 } = req.query;
    
    console.log('[USER SEARCH] Searching users:', { q, page, limit });
    
    if (!q || q.trim().length < 2) {
      return res.status(400).json({ error: 'Search query must be at least 2 characters long' });
    }
    
    const offset = (page - 1) * limit;
    const searchTerm = `%${q.trim()}%`;
    
    // Search in profiles table for username and full_name
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, created_at')
      .or(`username.ilike.${searchTerm},full_name.ilike.${searchTerm}`)
      .range(offset, offset + limit - 1)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    // Get total count for pagination
    const { count, error: countError } = await supabase
      .from('profiles')
      .select('id', { count: 'exact' })
      .or(`username.ilike.${searchTerm},full_name.ilike.${searchTerm}`);
    
    if (countError) throw countError;
    
    console.log('[USER SEARCH] Found users:', data?.length || 0);
    
    res.json({
      users: data || [],
      pagination: {
        total: count || 0,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil((count || 0) / limit)
      }
    });
  } catch (error) {
    console.error('[USER SEARCH] Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user profile by ID
app.get('/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log('[USER PROFILE] Getting user profile:', id);
    
    if (!isValidUUID(id)) {
      return res.status(400).json({ error: 'Invalid UUID format' });
    }
    
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, date_of_birth, fuel_capacity, created_at')
      .eq('id', id)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'User not found' });
      }
      throw error;
    }
    
    console.log('[USER PROFILE] User found:', data.username || data.full_name);
    
    res.json(data);
  } catch (error) {
    console.error('[USER PROFILE] Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user profile by username
app.get('/users/username/:username', async (req, res) => {
  try {
    const { username } = req.params;
    
    console.log('[USER PROFILE] Getting user by username:', username);
    
    if (!username || username.trim().length < 2) {
      return res.status(400).json({ error: 'Username must be at least 2 characters long' });
    }
    
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, date_of_birth, fuel_capacity, created_at')
      .eq('username', username.trim())
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'User not found' });
      }
      throw error;
    }
    
    console.log('[USER PROFILE] User found by username:', data.username);
    
    res.json(data);
  } catch (error) {
    console.error('[USER PROFILE] Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Search users by email (Note: This requires email column in profiles table)
app.get('/users/search/email', async (req, res) => {
  try {
    const { email, page = 1, limit = 10 } = req.query;
    
    console.log('[USER EMAIL SEARCH] Searching users by email:', { email, page, limit });
    
    if (!email || email.trim().length < 3) {
      return res.status(400).json({ error: 'Email must be at least 3 characters long' });
    }
    
    // Basic email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return res.status(400).json({ error: 'Invalid email format' });
    }
    
    const offset = (page - 1) * limit;
    const searchTerm = `%${email.trim()}%`;
    
    // Search in profiles table for email (requires email column to be added)
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, date_of_birth, fuel_capacity, created_at, email')
      .ilike('email', searchTerm)
      .range(offset, offset + limit - 1)
      .order('created_at', { ascending: false });
    
    if (error) {
      console.log('[USER EMAIL SEARCH] Error:', error);
      return res.status(500).json({ error: 'Database error: ' + error.message });
    }
    
    // Get total count for pagination
    const { count, error: countError } = await supabase
      .from('profiles')
      .select('id', { count: 'exact' })
      .ilike('email', searchTerm);
    
    if (countError) {
      console.log('[USER EMAIL SEARCH] Count Error:', countError);
    }
    
    console.log('[USER EMAIL SEARCH] Found users:', data?.length || 0);
    
    res.json({
      users: data || [],
      pagination: {
        total: count || 0,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil((count || 0) / limit)
      }
    });
  } catch (error) {
    console.error('[USER EMAIL SEARCH] Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user profile by email (Note: This requires email to be stored in profiles table)
app.get('/users/email/:email', async (req, res) => {
  try {
    const { email } = req.params;
    
    console.log('[USER PROFILE] Getting user by email:', email);
    
    if (!email || email.trim().length < 3) {
      return res.status(400).json({ error: 'Email must be at least 3 characters long' });
    }
    
    // Basic email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return res.status(400).json({ error: 'Invalid email format' });
    }
    
    // Search in profiles table for exact email match (requires email column)
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, date_of_birth, fuel_capacity, created_at, email')
      .eq('email', email.trim())
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'User not found' });
      }
      console.log('[USER PROFILE] Error:', error);
      return res.status(500).json({ error: 'Database error: ' + error.message });
    }
    
    console.log('[USER PROFILE] User found by email:', data.email);
    
    res.json(data);
  } catch (error) {
    console.error('[USER PROFILE] Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Check username availability
app.get('/auth/username/check/:username', async (req, res) => {
  try {
    const { username } = req.params;
    
    console.log('[USERNAME CHECK] Checking availability:', username);
    
    if (!username || username.trim().length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 characters long' });
    }
    
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      return res.status(400).json({ error: 'Username can only contain letters, numbers, and underscores' });
    }
    
    // Check if username exists
    const { data: existingUser, error } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', username.trim())
      .single();
      
    if (error && error.code !== 'PGRST116') { // PGRST116 is "no rows returned" error
      throw error;
    }
    
    const isAvailable = !existingUser;
    
    console.log('[USERNAME CHECK] Username available:', isAvailable);
    
    res.json({ 
      available: isAvailable,
      username: username.trim()
    });
  } catch (error) {
    console.error('[USERNAME CHECK] Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// WAYPOINT ENDPOINTS
// Get major waypoints for a route with estimated reach times
app.get('/routes/:id/major-waypoints', async (req, res) => {
  try {
    const { id } = req.params;
    const { start_time } = req.query;
    
    console.log('[WAYPOINTS] Getting major waypoints for route:', { id, start_time });
    
    // Validate route ID
    if (!isValidUUID(id)) {
      return res.status(400).json({ error: 'Invalid route ID format' });
    }
    
    // Check if route exists
    const { data: route, error: routeError } = await supabase
      .from('routes')
      .select('id, name, base_driving_duration')
      .eq('id', id)
      .single();
      
    if (routeError || !route) {
      return res.status(404).json({ error: 'Route not found' });
    }
    
    // Get major waypoints (gas_station, restaurant, coffee_shop)
    const { data: waypoints, error: waypointsError } = await supabase
      .from('route_major_points')
      .select('*')
      .eq('route_id', id)
      .in('point_type', ['gas_station', 'restaurant', 'coffee_shop'])
      .order('base_driving_time', { ascending: true });
    
    if (waypointsError) throw waypointsError;
    
    if (!waypoints || waypoints.length === 0) {
      console.log('[WAYPOINTS] No major waypoints found for route:', id);
      return res.json({
        route_id: id,
        route_name: route.name,
        waypoints: [],
        major_waypoints: [], // Add this for frontend compatibility
        message: 'No major waypoints found for this route'
      });
    }
    
    // Calculate estimated reach times
    const startTime = start_time ? new Date(start_time) : new Date();
    const waypointsWithTimes = calculateWaypointTimes(waypoints, startTime);
    
    console.log('[WAYPOINTS] Found major waypoints:', waypointsWithTimes.length);
    console.log('[WAYPOINTS] Response structure:', {
      route_id: id,
      route_name: route.name,
      start_time: startTime.toISOString(),
      waypoints_count: waypointsWithTimes.length,
      waypoints_sample: waypointsWithTimes.length > 0 ? waypointsWithTimes[0] : null
    });
    
    res.json({
      route_id: id,
      route_name: route.name,
      start_time: startTime.toISOString(),
      waypoints: waypointsWithTimes,
      major_waypoints: waypointsWithTimes // Add this for frontend compatibility
    });
  } catch (error) {
    console.error('[WAYPOINTS] Get major waypoints error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all waypoints for a route with estimated reach times
app.get('/routes/:id/all-waypoints', async (req, res) => {
  try {
    const { id } = req.params;
    const { start_time } = req.query;
    
    console.log('[WAYPOINTS] Getting all waypoints for route:', { id, start_time });
    
    // Validate route ID
    if (!isValidUUID(id)) {
      return res.status(400).json({ error: 'Invalid route ID format' });
    }
    
    // Check if route exists
    const { data: route, error: routeError } = await supabase
      .from('routes')
      .select('id, name, base_driving_duration')
      .eq('id', id)
      .single();
      
    if (routeError || !route) {
      return res.status(404).json({ error: 'Route not found' });
    }
    
    // Get navigation waypoints
    const { data: navWaypoints, error: navError } = await supabase
      .from('route_navigation_waypoints')
      .select('*')
      .eq('route_id', id)
      .order('sequence_number', { ascending: true });
    
    if (navError) throw navError;
    
    // Get major waypoints
    const { data: majorWaypoints, error: majorError } = await supabase
      .from('route_major_points')
      .select('*')
      .eq('route_id', id)
      .order('base_driving_time', { ascending: true });
    
    if (majorError) throw majorError;
    
    if ((!navWaypoints || navWaypoints.length === 0) && (!majorWaypoints || majorWaypoints.length === 0)) {
      console.log('[WAYPOINTS] No waypoints found for route:', id);
      return res.json({
        route_id: id,
        route_name: route.name,
        navigation_waypoints: [],
        major_waypoints: [],
        waypoints: [], // Add this for frontend compatibility
        message: 'No waypoints found for this route'
      });
    }
    
    // Calculate estimated reach times
    const startTime = start_time ? new Date(start_time) : new Date();
    
    const navigationWithTimes = navWaypoints ? calculateNavigationWaypointTimes(navWaypoints, startTime) : [];
    const majorWithTimes = majorWaypoints ? calculateWaypointTimes(majorWaypoints, startTime) : [];
    
    console.log('[WAYPOINTS] Found waypoints - Navigation:', navigationWithTimes.length, 'Major:', majorWithTimes.length);
    console.log('[WAYPOINTS] All waypoints response structure:', {
      route_id: id,
      route_name: route.name,
      start_time: startTime.toISOString(),
      navigation_count: navigationWithTimes.length,
      major_count: majorWithTimes.length
    });
    
    res.json({
      route_id: id,
      route_name: route.name,
      start_time: startTime.toISOString(),
      navigation_waypoints: navigationWithTimes,
      major_waypoints: majorWithTimes,
      waypoints: [...navigationWithTimes, ...majorWithTimes] // Combined for frontend compatibility
    });
  } catch (error) {
    console.error('[WAYPOINTS] Get all waypoints error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Helper function to calculate waypoint times with stop durations
function calculateWaypointTimes(waypoints, startTime) {
  let currentTime = new Date(startTime);
  let cumulativeStopTime = 0;
  
  return waypoints.map(waypoint => {
    // Calculate driving time from start (including previous stops)
    const drivingTimeFromStart = waypoint.base_driving_time;
    const totalTimeToWaypoint = drivingTimeFromStart + cumulativeStopTime;
    
    // Calculate estimated arrival time
    const arrivalTime = new Date(startTime.getTime() + totalTimeToWaypoint * 60000); // Convert minutes to milliseconds
    
    console.log('[CALC TIME] Waypoint:', waypoint.name, {
      startTime: startTime.toISOString(),
      totalTimeToWaypoint,
      arrivalTime: arrivalTime.toISOString(),
      isValid: !isNaN(arrivalTime.getTime())
    });
    
    // Add stop duration to cumulative time for next waypoints
    cumulativeStopTime += waypoint.stop_duration;
    
    return {
      ...waypoint,
      estimated_arrival_time: arrivalTime.toISOString(),
      estimated_arrival_time_formatted: formatTime(arrivalTime),
      total_time_from_start: totalTimeToWaypoint,
      driving_time_from_start: drivingTimeFromStart,
      stop_duration: waypoint.stop_duration
    };
  });
}

// Helper function to calculate navigation waypoint times (no stop durations)
function calculateNavigationWaypointTimes(waypoints, startTime) {
  return waypoints.map(waypoint => {
    // Calculate driving time from start
    const drivingTimeFromStart = waypoint.base_driving_time;
    
    // Calculate estimated arrival time
    const arrivalTime = new Date(startTime.getTime() + drivingTimeFromStart * 60000); // Convert minutes to milliseconds
    
    console.log('[CALC NAV TIME] Waypoint sequence:', waypoint.sequence_number, {
      startTime: startTime.toISOString(),
      drivingTimeFromStart,
      arrivalTime: arrivalTime.toISOString(),
      isValid: !isNaN(arrivalTime.getTime())
    });
    
    return {
      ...waypoint,
      estimated_arrival_time: arrivalTime.toISOString(),
      estimated_arrival_time_formatted: formatTime(arrivalTime),
      total_time_from_start: drivingTimeFromStart,
      driving_time_from_start: drivingTimeFromStart
    };
  });
}

// Helper function to format time for display
function formatTime(date) {
  try {
    // Ensure we have a valid date
    if (!date || isNaN(date.getTime())) {
      console.error('[FORMAT TIME] Invalid date:', date);
      return 'Invalid Time';
    }
    
    // Get hours and minutes
    const hours = date.getHours();
    const minutes = date.getMinutes();
    
    // Format to 12-hour time
    const hour12 = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const formatted = `${hour12}:${minutes.toString().padStart(2, '0')} ${ampm}`;
    
    console.log('[FORMAT TIME] Input date:', date, 'Formatted:', formatted);
    return formatted;
  } catch (error) {
    console.error('[FORMAT TIME] Error formatting time:', error, 'Date:', date);
    return 'Invalid Time';
  }
}

// Test endpoint to verify waypoint functionality
app.get('/test/waypoints/:id', async (req, res) => {
  try {
    const { id } = req.params;
    console.log('[TEST] Testing waypoints for route:', id);
    
    // Test major waypoints endpoint
    const majorResponse = await fetch(`http://localhost:${port}/routes/${id}/major-waypoints`);
    const majorData = await majorResponse.json();
    
    // Test all waypoints endpoint
    const allResponse = await fetch(`http://localhost:${port}/routes/${id}/all-waypoints`);
    const allData = await allResponse.json();
    
    res.json({
      message: 'Waypoint endpoints test',
      route_id: id,
      major_waypoints_status: majorResponse.status,
      major_waypoints_data: majorData,
      all_waypoints_status: allResponse.status,
      all_waypoints_data: allData
    });
  } catch (error) {
    console.error('[TEST] Waypoint test error:', error);
    res.status(500).json({ error: 'Test failed', details: error.message });
  }
});

// Test time formatting
app.get('/test/time-format', (req, res) => {
  try {
    const now = new Date();
    const testTimes = [
      now,
      new Date(now.getTime() + 30 * 60000), // +30 minutes
      new Date(now.getTime() + 120 * 60000), // +2 hours
      new Date(now.getTime() + 480 * 60000), // +8 hours
    ];
    
    const formattedTimes = testTimes.map(time => ({
      input: time.toISOString(),
      formatted: formatTime(time),
      isValid: !isNaN(time.getTime())
    }));
    
    res.json({
      message: 'Time formatting test',
      test_times: formattedTimes
    });
  } catch (error) {
    console.error('[TEST] Time format test error:', error);
    res.status(500).json({ error: 'Test failed', details: error.message });
  }
});

// Start server
app.listen(port, '0.0.0.0', () => {
  console.log(`
  ======================================
  🚀 Server running on port ${port}
  
  📍 Authentication Endpoints:
     - /auth/email/signup (Email Registration)
     - /auth/email/login (Email Authentication)
     - /auth/username/check/:username (Check Username Availability)
     - /auth/signin (OAuth Flow)
     - /auth/callback (OAuth Callback)
     - /auth/signup (Complete OAuth Registration)
     - /auth/user (Get Current User)
     - /auth/mobile/signin (Mobile OAuth Flow)
     - /auth/mobile/callback (Mobile OAuth Callback)
  
  🚲 Routes Endpoints:
     - /routes (List all routes)
     - /routes/:id (Get route details)
     - /routes/:id/elevation (Get route elevation profile)
     - /routes/:id/coordinates (Get simplified coordinates for map display)
     - /routes/search (Search routes with elevation filters)
     - /routes/:id/major-waypoints (Get major waypoints with estimated times)
     - /routes/:id/all-waypoints (Get all waypoints with estimated times)
     - /test/waypoints/:id (Test waypoint endpoints)
     - /test/time-format (Test time formatting)
     
  👤 User Routes Endpoints:
     - POST /user/routes/save (Save a route)
     - DELETE /user/routes/save (Unsave a route)
     - POST /user/routes/complete (Complete a route)
     - DELETE /user/routes/complete (Uncomplete a route)
     - GET /user/routes/saved/:user_id (Get saved routes)
     - GET /user/routes/completed/:user_id (Get completed routes)
     - GET /user/routes/status/:user_id/:route_id (Check route status)
     
  🚴‍♂️ Group Ride Endpoints:
     - POST /group-rides (Create group ride)
     - GET /group-rides/:id (Get group ride details)
     - POST /group-rides/:id/invite (Invite user to group ride)
     - POST /group-rides/:id/accept (Accept group ride invitation)
     - POST /group-rides/:id/reject (Reject group ride invitation)
     - DELETE /group-rides/:id/leave (Leave group ride)
     - DELETE /group-rides/:id/cancel (Cancel group ride)
     - GET /group-rides/user/:user_id (Get user's group rides)
     - GET /notifications/:user_id (Get user notifications)
     - PUT /notifications/:id/read (Mark notification as read)
     
  👥 User Search Endpoints:
     - GET /users/search (Search users by username or name)
     - GET /users/search/email (Search users by email)
     - GET /users/:id (Get user profile by ID)
     - GET /users/username/:username (Get user profile by username)
     - GET /users/email/:email (Get user profile by email)
     
  🗂️ Categories Endpoints:
     - /categories (List all categories)
     - /categories/:id (Get category details)
  
  🔐 Authentication is handled by Supabase
  
  🌐 Public URLs:
     - Production: ${process.env.HEROKU_APP_URL || 'Not set'}
     - Development (ngrok): https://7477b4c1d1b3.ngrok-free.app
     - Local: http://localhost:3000
  
  ======================================
  `);
});
