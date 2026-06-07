# Legacy ReactJS – Role-Based Authentication & UI Rendering (Reference Implementation)

**Project**: Nadeem Beef Centre - Old ReactJS Web Application  
**Location**: c:\Users\hrith\OneDrive\Desktop\abc\billing\melhan2\quiz  
**Analysis Date**: 2026-02-12  
**Purpose**: Document the EXACT implementation of role-based authentication and UI rendering in the legacy system

---

##  DOCUMENT SCOPE

This document describes how the OLD ReactJS website handled role-based authentication and UI rendering. **NO code has been modified**. This is purely descriptive documentation of the existing implementation.

---

## 1 AUTHENTICATION FLOW (OLD SYSTEM)

### Login Process (Step-by-Step)

**File**: src/App.js  
**Component**: LoginPage  
**Lines**: 523-642

#### Step 1: User Submits Login Form
- **Line 530**: handleSubmit function triggered
- **Form data**: { email, password }

#### Step 2: API Call to Backend
- **Line 536-542**: POST request to ${API_BASE}/login
- **Endpoint**: http://localhost:5000/api/login (default)
- **Method**: POST
- **Headers**: Content-Type: application/json
- **Body**: JSON.stringify({ email, password })

#### Step 3: Backend Response
- **Line 544**: Response parsed as JSON
- **Expected structure**:
  `json
  {
    \"token\": \"JWT_ACCESS_TOKEN\",
    \"refresh_token\": \"JWT_REFRESH_TOKEN\",
    \"user\": {
      \"id\": \"uuid\",
      \"email\": \"user@example.com\",
      \"name\": \"User Name\",
      \"role\": \"admin\" | \"customer\" | \"delivery_boy\",
      \"phone\": \"1234567890\",
      \"created_at\": \"timestamp\"
    }
  }
  `

#### Step 4: Supabase Session Setup
- **Lines 551-557**: If tokens present, calls supabase.auth.setSession()
- **Purpose**: Sync Supabase session with backend JWT
- **Error handling**: Logged but not blocking

#### Step 5: Token Storage
- **Line 559**: localStorage.setItem('token', data.token)
- **Line 560**: localStorage.setItem('user', JSON.stringify(data.user))
- **Storage location**: Browser localStorage
- **Format**: 
  - 	oken: Raw JWT string
  - user: Stringified JSON object

#### Step 6: AuthContext Update
- **Line 561**: login(data.user) called
- **Effect**: Triggers setUser(userData) (Line 4573)
- **Result**: User state updated, triggers re-render

#### Step 7: Role-Based Navigation
- **Lines 563-569**:
  `javascript
  if (data.user.role === 'admin') {
    navigate('/admin/dashboard');
  } else if (data.user.role === 'delivery_boy') {
    navigate('/delivery/orders');
  } else {
    navigate('/');  // Customer goes to home
  }
  `

### Token Storage Locations

1. **localStorage['token']**: JWT access token (string)
2. **localStorage['user']**: Stringified user object including role
3. **Supabase session**: Managed internally by Supabase client

### User Object Structure

**Source**: Backend API response (/api/login)

`javascript
{
  id: string (UUID),
  email: string,
  name: string,
  role: 'admin' | 'customer' | 'delivery_boy',
  phone: string,
  created_at: timestamp,
  is_active: boolean (optional)
}
`

### Role Source

**Primary Source**: Backend API (/api/login)
- Role comes from database users table
- Included in login response
- **NOT** derived from JWT payload
- **NOT** fetched separately after login
- **NOT** from Supabase Auth metadata

### Page Refresh Behavior

**File**: src/App.js  
**Lines**: 4514-4524

`javascript
useEffect(() => {
  const storedUser = localStorage.getItem('user');
  if (storedUser) {
    try {
      setUser(JSON.parse(storedUser));  // Line 4518
    } catch (e) {
      localStorage.removeItem('user');
      localStorage.removeItem('token');
    }
  }
  setLoading(false);  // Line 4524
}, []);
`

**Execution**:
1. App component mounts
2. useEffect runs (empty dependency array = once on mount)
3. Reads localStorage['user']
4. Parses JSON string
5. Calls setUser() with parsed object
6. Sets loading = false

**CRITICAL**: User object (including role) is restored from localStorage **AS-IS**. **NO re-validation** with backend. **NO re-fetch** of role.

### Role Revalidation

**Answer**: **NO role revalidation on page refresh**

- Role is trusted from localStorage
- No API call to verify role
- No check against backend
- Assumes localStorage is source of truth

### What Happens If User Exists But Role Is Missing

**Scenario**: localStorage['user'] = { email: \"...\", role: undefined }

**Behavior**:
- User object is set exactly as stored
- No fallback role assignment
- No default role
- Role checks will fail (all conditions false)
- Desktop nav: Shows nothing (no links)
- Mobile nav: Shows fallback UI (customer-like)
- Routes: Protected routes will redirect to /

---

## 2 AUTH CONTEXT / STATE MANAGEMENT (OLD)

### Context Definition

**File**: src/App.js  
**Line**: 12

`javascript
const AuthContext = createContext();
`

**Initial value**: undefined (no default provided to createContext)

### Context Provider

**File**: src/App.js  
**Lines**: 4592-4665

`javascript
<AuthContext.Provider value={{ user, login, logout }}>
  <Router>
    <div className=\"app\">
      <Navbar />
      <main className=\"main-content\">
        <Routes>
          {/* All routes */}
        </Routes>
      </main>
    </div>
  </Router>
</AuthContext.Provider>
`

### State Structure

**File**: src/App.js  
**Component**: App  
**Lines**: 4502-4504

`javascript
const [user, setUser] = useState(null);  // Initial: null
const [loading, setLoading] = useState(true);  // Initial: true
const [showSplash, setShowSplash] = useState(true);  // Initial: true
`

**Initial state values**:
- user: 
ull
- loading: 	rue
- showSplash: 	rue

**Context value**:
`javascript
{
  user: null | UserObject,
  login: Function,
  logout: Function
}
`

### Default Role

**Answer**: **NO default role**

- No fallback like user.role || 'customer'
- No role normalization
- No automatic role assignment
- Role is used exactly as received from API

### When setUser() Is Called

**Occurrences**:

1. **On page load** (Line 4518):
   - From localStorage
   - Triggered by useEffect on mount

2. **On login success** (Line 4573):
   - From login(userData) function
   - Called after API response

3. **On logout** (Line 4579):
   - Set to 
ull
   - Clears user state

4. **On 401/403 error** (Line 4537):
   - Set to 
ull
   - Global fetch interceptor

5. **On Supabase SIGNED_OUT event** (Line 4565):
   - Set to 
ull
   - Supabase auth state change listener

### Role Overwriting

**Answer**: **NO role overwriting observed**

- Role is set once during login
- Not modified after initial set
- Not overwritten by any other process
- Remains constant until logout

### Role Fallback

**Answer**: **NO role fallback in AuthContext**

- User object stored as-is
- No default role assignment
- No role validation
- No role sanitization

**Example**:
`javascript
// After login
user = { email: \"...\", role: \"admin\" }

// On refresh
user = JSON.parse(localStorage.getItem('user'))
// Exact same object, no modification
`

---

## 3 ROLE DETECTION RULES (VERY IMPORTANT)

### Exact Role Strings

**Valid roles** (from code analysis):

1. **'admin'** (lowercase)
2. **'customer'** (lowercase)
3. **'delivery_boy'** (lowercase with underscore)

**Evidence**:
- Line 563: data.user.role === 'admin'
- Line 565: data.user.role === 'delivery_boy'
- Line 117: user.role === 'customer'
- Line 135: user.role === 'admin'
- Line 158: user.role === 'delivery_boy'

### Case Sensitivity

**Answer**: **YES, case-sensitive**

- All checks use strict equality (===)
- No .toLowerCase() normalization
- No case-insensitive comparison
- Role must match exactly as stored

**Example**:
- 'Admin'  'admin' (would fail)
- 'ADMIN'  'admin' (would fail)
- 'delivery boy'  'delivery_boy' (would fail)

### Fallback Role

**Desktop Navigation**: **NO fallback**

**Mobile Navigation**: **YES, fallback exists**

**File**: src/App.js  
**Lines**: 228-232

`javascript
} else {
  // fallback
  items.push({ to: '/products', label: 'Shop', icon: '', key: 'shop' });
  items.push({ to: '/profile', label: 'Account', icon: '', key: 'profile' });
}
`

**Triggers when**:
- user.role !== 'customer'
- user.role !== 'admin'
- user.role !== 'delivery_boy'
- user.role === undefined
- user.role === null

### Undefined Role Handling

**Answer**: **Undefined role is allowed but causes issues**

**Behavior**:
- No error thrown
- No validation
- Desktop nav: Shows nothing
- Mobile nav: Shows fallback (customer-like UI)
- Routes: Redirects to / (home)

### Role Mismatch Blocking

**UI Level**:
- Desktop nav: Blocks by not rendering links
- Mobile nav: Shows fallback instead of correct UI

**Route Level**:
- ProtectedRoute component checks role
- Redirects to / if role doesn't match
- Shows <LoadingSpinner /> during check

**File**: src/App.js  
**Lines**: 278-295

`javascript
const ProtectedRoute = ({ children, roles = [] }) => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      navigate('/login');
    } else if (roles.length > 0 && !roles.includes(user.role)) {
      navigate('/');  // Redirect to home if role doesn't match
    }
  }, [user, roles, navigate]);

  if (!user || (roles.length > 0 && !roles.includes(user.role))) {
    return <LoadingSpinner />;
  }

  return children;
};
`

---

## 4 NAVIGATION RENDERING (OLD SYSTEM)

### Desktop Navigation

**File**: src/App.js  
**Component**: Navbar  
**Lines**: 28-280

#### Admin Menu (Lines 135-156)

**Condition**: user.role === 'admin'

**Links shown**:
1. Dashboard (/admin/dashboard)
2. Products (/admin/products)
3. Orders (/admin/orders)
4. Contacts (/admin/contacts) - with badge for new messages
5. Users (/admin/users)
6. Settings (/admin/settings)

**Code**:
`javascript
{user.role === 'admin' && (
  <>
    <Link to=\"/admin/dashboard\">Dashboard</Link>
    <Link to=\"/admin/products\">Products</Link>
    <Link to=\"/admin/orders\">Orders</Link>
    <Link to=\"/admin/contacts\">Contacts</Link>
    <Link to=\"/admin/users\">Users</Link>
    <Link to=\"/admin/settings\">Settings</Link>
  </>
)}
`

#### Customer Menu (Lines 117-133)

**Condition**: user.role === 'customer'

**Links shown**:
1. Products (/products)
2. Cart (/cart) - with badge for item count
3. Orders (/orders)
4. Profile (/profile)

**Code**:
`javascript
{user.role === 'customer' && (
  <>
    <Link to=\"/products\">Products</Link>
    <Link to=\"/cart\">Cart</Link>
    <Link to=\"/orders\">Orders</Link>
    <Link to=\"/profile\">Profile</Link>
  </>
)}
`

#### Delivery Boy Menu (Lines 158-162)

**Condition**: user.role === 'delivery_boy'

**Links shown**:
1. My Deliveries (/delivery/orders)

**Code**:
`javascript
{user.role === 'delivery_boy' && (
  <Link to=\"/delivery/orders\">My Deliveries</Link>
)}
`

#### Invalid Role Behavior

**What happens if role is invalid**:
- No links rendered
- Logout button still shows
- User greeting still shows
- Empty navigation area

**NO fallback** - desktop nav is strict

### Mobile Navigation (Bottom Nav)

**File**: src/App.js  
**Lines**: 191-272

**Implementation**: IIFE (Immediately Invoked Function Expression)

#### Guest Navigation (Lines 198-210)

**Condition**: !user

**Items**:
1. Home (/)
2. Shop (/products)
3. Login (/login)

#### Customer Navigation (Lines 213-217)

**Condition**: user.role === 'customer'

**Items**:
1. Home (/)
2. Shop (/products)
3. Cart (/cart) - with badge
4. Orders (/orders)
5. Account (/profile)
6. Logout (button)

#### Admin Navigation (Lines 218-223)

**Condition**: user.role === 'admin'

**Items**:
1. Home (/)
2. Dashboard (/admin/dashboard)
3. Products (/admin/products)
4. Orders (/admin/orders)
5. Contacts (/admin/contacts) - with badge
6. Settings (/admin/settings)
7. Logout (button)

#### Delivery Boy Navigation (Lines 224-227)

**Condition**: user.role === 'delivery_boy'

**Items**:
1. Home (/)
2. Deliveries (/delivery/orders)
3. Orders (/orders)
4. Account (/profile)
5. Logout (button)

#### Fallback Navigation (Lines 228-232)

**Condition**: else (role doesn't match any above)

**Items**:
1. Home (/)
2. Shop (/products)
3. Account (/profile)
4. Logout (button)

**CRITICAL**: This fallback shows customer-like UI for invalid roles!

### UI Dependency

**Answer**: **Role-dependent, NOT route-dependent**

- Navigation is determined by user.role
- Not determined by current route
- Not determined by URL path
- Role is the single source of truth for UI

---

## 5 ROUTE PROTECTION (OLD)

### ProtectedRoute Component

**File**: src/App.js  
**Lines**: 278-295

**Implementation**:
`javascript
const ProtectedRoute = ({ children, roles = [] }) => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      navigate('/login');
    } else if (roles.length > 0 && !roles.includes(user.role)) {
      navigate('/');
    }
  }, [user, roles, navigate]);

  if (!user || (roles.length > 0 && !roles.includes(user.role))) {
    return <LoadingSpinner />;
  }

  return children;
};
`

### Admin Route Protection

**Example** (Lines 4622-4626):
`javascript
<Route path=\"/admin/dashboard\" element={
  <ProtectedRoute roles={['admin']}>
    <AdminDashboard />
  </ProtectedRoute>
} />
`

**Protection level**:
- Checks login status (!user)
- Checks role match (!roles.includes(user.role))
- Both must pass

### Role Checking Method

**Line 285**: !roles.includes(user.role)

**Logic**:
- Uses array .includes() method
- Checks if user.role is in allowed roles array
- Case-sensitive exact match

### Customer Opening Admin URL

**Scenario**: Customer navigates to /admin/dashboard

**Flow**:
1. Route matches
2. ProtectedRoute component renders
3. useEffect checks user and user.role
4. oles = ['admin'], user.role = 'customer'
5. !['admin'].includes('customer') = 	rue
6. Executes 
avigate('/')
7. Redirects to home page

**Result**: Customer cannot access admin routes

### Redirect Behavior

**On role mismatch**:
- Redirects to / (home page)
- Shows <LoadingSpinner /> during redirect
- No error message
- No alert

**On no login**:
- Redirects to /login
- Same spinner behavior

---

## 6 EXECUTION ORDER (OLD APP)

### Timeline

`
T=0ms:     App component mounts
T=1ms:     State initialized (user=null, loading=true, showSplash=true)
T=2ms:     First useEffect runs (Supabase connection log)
T=3ms:     Second useEffect runs (session restore)
T=4ms:     localStorage.getItem('user') called
T=5ms:     JSON.parse(storedUser) executed
T=6ms:     setUser(parsedUser) called
T=7ms:     user state updated
T=8ms:     setLoading(false) called
T=9ms:     loading state updated
T=10ms:    Third useEffect runs (Supabase auth listener)
T=11ms:    Global fetch interceptor set up
T=12ms:    Render cycle triggered
T=13ms:    showSplash=true  <Splash /> rendered
T=2000ms:  Splash finishes, setShowSplash(false)
T=2001ms:  Re-render triggered
T=2002ms:  <AuthContext.Provider> rendered
T=2003ms:  <Router> rendered
T=2004ms:  <Navbar /> rendered
T=2005ms:  Navbar reads user from context
T=2006ms:  Navbar logs: \"AUTH USER:\" and \"ROLE DETECTED:\"
T=2007ms:  Role-based links rendered
T=2008ms:  <Routes> rendered
T=2009ms:  Current route component rendered
`

### Critical Points

1. **User available at**: T=7ms (after setUser)
2. **Role available at**: T=7ms (part of user object)
3. **Navbar first render**: T=2004ms (after splash)
4. **Role-based UI shown**: T=2007ms

### Mismatch Scenarios

**Scenario 1**: localStorage has correct role
-  Works perfectly
- Role shown immediately after splash

**Scenario 2**: localStorage has undefined role
-  Partial failure
- Desktop nav: Empty
- Mobile nav: Fallback (customer-like)
- Routes: Redirect to /

**Scenario 3**: localStorage has wrong case role
-  Fails
- Same as Scenario 2

**Scenario 4**: No localStorage
-  Works correctly
- Shows guest UI
- Redirects to login on protected routes

---

## 7 FAILURE HANDLING (OLD)

### Role Missing

**Scenario**: user = { email: \"...\", role: undefined }

**Behavior**:
- No error thrown
- No console warning
- Desktop nav: Shows nothing
- Mobile nav: Shows fallback
- Routes: Redirects to /
- User appears logged in but with broken UI

### Role Wrong

**Scenario**: user = { email: \"...\", role: \"Admin\" } (wrong case)

**Behavior**:
- Same as role missing
- All role checks fail
- Fallback UI shown

### localStorage Corrupted

**Scenario**: localStorage['user'] = \"invalid json\"

**Behavior** (Lines 4519-4522):
`javascript
try {
  setUser(JSON.parse(storedUser));
} catch (e) {
  localStorage.removeItem('user');
  localStorage.removeItem('token');
}
`

**Result**:
- JSON.parse throws error
- Caught by try-catch
- localStorage cleared
- User remains 
ull
- Shows guest UI

---

## 8 KEY GUARANTEES OF OLD SYSTEM

### Why Admin NEVER Saw Customer UI (Desktop)

**Guarantee**: **Strict role checking with NO fallback**

**Evidence**:
- Line 135: {user.role === 'admin' && (...)}
- Line 117: {user.role === 'customer' && (...)}
- Mutually exclusive conditions
- No overlap
- No fallback

**Result**: If user.role === 'admin', customer block never executes

### Why Role Mismatch Was Possible (Mobile)

**Issue**: **Fallback logic in mobile nav**

**Evidence** (Lines 228-232):
`javascript
} else {
  // fallback
  items.push({ to: '/products', label: 'Shop', icon: '', key: 'shop' });
  items.push({ to: '/profile', label: 'Account', icon: '', key: 'profile' });
}
`

**Result**: If role doesn't match exactly, fallback shows customer-like UI

### Design Decision Enforcing Correctness

**Desktop Navigation**:
- **No fallback** - strict role matching
- **Explicit conditions** - no else block
- **Mutual exclusivity** - only one block executes

**Route Protection**:
- **ProtectedRoute component** - checks role before render
- **Redirect on mismatch** - prevents unauthorized access
- **Loading state** - prevents flash of wrong content

---

## 9 ADDITIONAL FINDINGS

### CRUD Operations (Admin Users Page)

**File**: src/App.js  
**Component**: AdminUsersPage  
**Lines**: 3535-3800

**Operations**:
1. **Fetch Users** (Line 3548): GET /api/users
2. **Add User** (Line 3626): POST /api/users
3. **Update Role** (Line 3570): PUT /api/users/:id
4. **Delete User** (Line 3598): DELETE /api/users/:id

**All operations**:
- Use Authorization: Bearer  header
- Call etchUsers() after success to refresh list
- Show success/error messages

### Order Status Dropdown (Admin Orders Page)

**File**: src/App.js  
**Lines**: 3466-3472

**All 7 statuses**:
1. placed
2. confirmed
3. preparing
4. packed
5. out_for_delivery
6. delivered
7. cancelled

**Implementation**: Full dropdown with all options

### Delivery Assignment

**File**: src/App.js  
**Lines**: 3321-3348

**Function**: ssignRider(orderId, riderId)

**Behavior**:
- Calls PUT /api/admin/orders/:id/assign
- Sends { delivery_boy_id: riderId }
- **Does NOT change order status**
- Only assigns delivery boy
- Refreshes orders after success

**Separate from status update** (Lines 3350-3378)

---

##  SUMMARY

### Authentication System

- **Source**: Backend API (/api/login)
- **Storage**: localStorage (token + user object)
- **Validation**: None on page refresh
- **Role source**: API response, not JWT

### Role-Based UI

- **Desktop nav**: Strict, no fallback
- **Mobile nav**: Has fallback (customer-like)
- **Routes**: Protected by ProtectedRoute component
- **Dependency**: Role-based, not route-based

### Critical Characteristics

1. **Case-sensitive role matching**
2. **No role normalization**
3. **No role revalidation on refresh**
4. **localStorage as source of truth**
5. **Mobile nav fallback (potential issue)**
6. **Desktop nav strict (no fallback)**

### Known Issues

1. **Mobile nav fallback**: Shows customer UI for invalid roles
2. **No role validation**: Trusts localStorage completely
3. **No role re-fetch**: Never updates role from backend

---

**This document describes the OLD ReactJS role-based behavior exactly as implemented, without modification.**
