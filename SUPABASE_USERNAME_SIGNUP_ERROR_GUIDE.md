# Supabase Username Signup Error - Complete Troubleshooting Guide

## 🚨 **Problem Summary**
Users cannot sign up with email because the signup process fails with "Database error saving new user" error. The username field is not being saved to the database despite being included in the signup request.

## 🔍 **Root Cause Analysis**

### **Error Details from Server Logs:**
```
❌ Supabase Auth Error: AuthApiError: Database error saving new user
status: 500, code: 'unexpected_failure'
```

### **What's Happening:**
1. **Supabase Auth** tries to create a user in the `auth.users` table
2. **Database trigger** (automatically creates a profile) tries to insert into the `profiles` table
3. **The trigger fails** because the `username` column is **NOT NULL** but no username is provided
4. **The entire transaction fails**, including the auth user creation

## 🏗️ **Database Schema Context**

### **Current Profiles Table Structure:**
```sql
CREATE TABLE public.profiles (
  id uuid NOT NULL,
  full_name text,
  avatar_url text,
  date_of_birth date,
  fuel_capacity integer,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  username varchar UNIQUE,  -- This column is NOT NULL
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);
```

### **Key Constraints:**
- `username` column is **NOT NULL** (this is the problem)
- `username` column has **UNIQUE** constraint
- `id` references `auth.users(id)` (foreign key constraint)

## 🔧 **Backend Code Context**

### **Current Signup Endpoint (`/auth/email/signup`):**
```javascript
app.post('/auth/email/signup', async (req, res) => {
  console.log('📧 Email Signup Request:', req.body);
  const { email, password, name, username, date_of_birth, fuel_capacity_km } = req.body;
  
  // Validation
  if (!email || !password || !name || !username) {
    return res.status(400).json({ error: 'Email, password, name and username are required' });
  }
  
  // Username format validation
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return res.status(400).json({ error: 'Username can only contain letters, numbers, and underscores' });
  }
  
  if (username.length < 3 || username.length > 20) {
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
      return res.status(409).json({ error: 'Username is already taken' });
    }
    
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
    
    // Add additional user data to profiles table
    if (data.user) {
      const { error: insertError } = await supabase.from('profiles').insert({
        id: data.user.id,
        full_name: name,
        username: username,
        date_of_birth,
        fuel_capacity: fuel_capacity_km
      });
      
      if (insertError) {
        console.log('❌ Database Insert Error:', insertError);
        throw insertError;
      }
    }
    
    res.json({ 
      message: 'Registration successful. Please check your email to confirm your account.',
      user: data.user,
      session: data.session
    });
  } catch (error) {
    console.log('❌ Email Signup Error:', error.message);
    res.status(500).json({ error: error.message });
  }
});
```

## 🎯 **Solution Options**

### **Option 1: Make Username Column Nullable (Recommended)**
```sql
ALTER TABLE public.profiles ALTER COLUMN username DROP NOT NULL;
```

**Pros:**
- Simple fix
- Allows signup to work immediately
- Username is still validated and required in the application logic

**Cons:**
- Database allows NULL usernames (but application prevents this)

### **Option 2: Update Database Trigger**
If there's a trigger that automatically creates profiles, modify it to handle the username:

```sql
-- Example trigger function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, username)
  VALUES (new.id, new.raw_user_meta_data->>'name', 'temp_username_' || new.id);
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### **Option 3: Use Supabase Auth Hooks**
Set up a webhook or database function that handles profile creation with proper username handling.

### **Option 4: Modify Signup Flow**
Change the signup flow to:
1. Create user without profile
2. Create profile with username
3. Handle any errors appropriately

## 🔍 **Diagnostic Steps**

### **1. Check Database Triggers:**
```sql
SELECT trigger_name, event_manipulation, action_statement 
FROM information_schema.triggers 
WHERE event_object_table = 'profiles';
```

### **2. Check Table Constraints:**
```sql
SELECT column_name, is_nullable, data_type, column_default
FROM information_schema.columns 
WHERE table_name = 'profiles' AND column_name = 'username';
```

### **3. Test Username Availability:**
```bash
GET /auth/username/check/:username
```

### **4. Check User Search:**
```bash
GET /users/search?q=username
```

## 🧪 **Testing Process**

### **Test Data:**
```json
{
  "email": "testuser@example.com",
  "password": "testpassword123",
  "name": "Test User",
  "username": "testuser123",
  "date_of_birth": "1990-01-01",
  "fuel_capacity_km": 50
}
```

### **Expected Flow:**
1. ✅ Username validation passes
2. ✅ Username availability check passes
3. ✅ Supabase Auth user creation succeeds
4. ✅ Profiles table insertion succeeds
5. ✅ Username is saved and searchable

### **Current Failure Point:**
- ❌ Supabase Auth user creation fails due to database trigger/constraint

## 🛠️ **Implementation Steps**

### **Step 1: Fix Database Schema**
```sql
-- Make username nullable
ALTER TABLE public.profiles ALTER COLUMN username DROP NOT NULL;
```

### **Step 2: Test Signup**
```bash
POST /auth/email/signup
Content-Type: application/json

{
  "email": "testuser@example.com",
  "password": "testpassword123",
  "name": "Test User",
  "username": "testuser123",
  "date_of_birth": "1990-01-01",
  "fuel_capacity_km": 50
}
```

### **Step 3: Verify Username is Saved**
```bash
GET /users/search?q=testuser123
```

### **Step 4: Test Username Availability**
```bash
GET /auth/username/check/testuser123
```

## 🔐 **Security Considerations**

### **Username Validation:**
- Only alphanumeric characters and underscores
- 3-20 characters length
- Unique constraint in database
- Required in application logic

### **Database Constraints:**
- Foreign key constraint: `profiles.id` → `auth.users.id`
- Unique constraint on username
- NOT NULL constraint (if kept)

## 📊 **Error Codes and Messages**

### **Common Errors:**
- `AuthApiError: Database error saving new user` - Database constraint violation
- `Username is already taken` - Username uniqueness violation
- `Invalid username format` - Username validation failure
- `Username must be between 3 and 20 characters` - Length validation failure

### **HTTP Status Codes:**
- `400` - Bad Request (validation errors)
- `409` - Conflict (username already taken)
- `500` - Internal Server Error (database errors)

## 🎯 **Success Criteria**

### **Signup Success:**
1. User receives confirmation email
2. Username is saved in profiles table
3. Username is searchable via `/users/search`
4. Username availability check returns `false` for used usernames

### **Validation Success:**
1. Username format validation works
2. Username length validation works
3. Username uniqueness validation works
4. Required field validation works

## 🔄 **Rollback Plan**

If changes cause issues:
1. Revert database schema changes
2. Remove username requirement from signup
3. Implement username as optional field
4. Add username update functionality later

## 📝 **Additional Context**

### **Frontend Integration:**
- Username input field in signup form
- Real-time username availability checking
- Username format validation
- Error message display

### **API Endpoints:**
- `POST /auth/email/signup` - Email signup with username
- `GET /auth/username/check/:username` - Check username availability
- `GET /users/search?q=username` - Search users by username
- `GET /users/username/:username` - Get user by username

### **Database Dependencies:**
- Supabase Auth system
- Profiles table with username column
- Database triggers (if any)
- Foreign key constraints

This guide contains all the information needed to understand and resolve the Supabase username signup error.
