# Frontend Team: Role Column Migration Report

## Executive Summary
We are migrating from the `profiles.role` (varchar) column to the `profiles.user_role` (enum) column for better type safety and consistency. This migration affects frontend authentication, routing, and UI permission logic.

## Current State Analysis

### Database Schema Changes
- **BEFORE**: `profiles` table has both `role` (varchar) and `user_role` (enum) columns
- **AFTER**: Only `user_role` (enum) column remains - `role` column will be removed

### Valid Role Values
```typescript
type UserRole = 'user' | 'consultant' | 'admin'
```

## Frontend Impact Assessment

### 1. Authentication & User Context
**Current Usage**: Frontend likely reads `profiles.role` from database
**Required Changes**:
- Update all API calls to use `user_role` instead of `role`
- Update TypeScript interfaces/types
- Update user context/state management

### 2. Route Protection & Guards
**Current Usage**: Route guards may check `user.role === 'admin'`
**Required Changes**:
```typescript
// OLD - Will break after migration
if (user.role === 'admin') {
  // admin logic
}

// NEW - Use user_role instead
if (user.user_role === 'admin') {
  // admin logic
}
```

### 3. UI Components & Conditional Rendering
**Current Usage**: Components may conditionally render based on role
**Required Changes**:
```jsx
// OLD - Will break after migration
{user.role === 'admin' && <AdminPanel />}
{user.role === 'consultant' && <ConsultantDashboard />}

// NEW - Use user_role instead
{user.user_role === 'admin' && <AdminPanel />}
{user.user_role === 'consultant' && <ConsultantDashboard />}
```

### 4. API Requests & Headers
**Current Usage**: Frontend may send role in headers or request bodies
**Required Changes**:
- Update any API calls that include role data
- Update form submissions that modify user roles
- Update admin interfaces that manage user roles

## Action Items for Frontend Team

### Phase 1: Code Audit (IMMEDIATE)
1. **Search codebase for all instances of**:
   - `user.role`
   - `profile.role` 
   - `"role"` (in object keys)
   - Role-based conditionals

2. **Identify affected files**:
   - Authentication/login components
   - Route guards and protected routes  
   - User context/state management
   - Admin interfaces
   - Role-based UI components

### Phase 2: Implementation (BEFORE MIGRATION)
1. **Update TypeScript interfaces**:
```typescript
// Update user/profile interfaces
interface UserProfile {
  id: string;
  // role: string; // REMOVE THIS
  user_role: 'user' | 'consultant' | 'admin'; // USE THIS
  // ... other fields
}
```

2. **Update authentication logic**:
   - User login/signup flows
   - Session management  
   - JWT token handling (if role stored in tokens)

3. **Update route guards**:
   - Admin route protection
   - Consultant-specific routes
   - Role-based navigation

4. **Update UI components**:
   - Role-based conditional rendering
   - User role display/badges
   - Admin user management interfaces

### Phase 3: Testing (CRITICAL)
1. **Test all user flows**:
   - Standard user login and navigation
   - Consultant workflow access
   - Admin panel functionality
   - Role-based feature visibility

2. **Verify API integration**:
   - Profile updates work correctly
   - Role changes are handled properly
   - No broken API calls

## Database Migration Timeline

### Migration: `20250613181400_migrate_role_policies_to_user_role.sql`
**What it does**:
1. Updates all 8 database security policies to use `user_role` instead of `role`
2. Safely removes the `role` column after updating dependencies
3. Adds documentation to `user_role` column

**Impact**: After this migration runs, any frontend code using `profiles.role` will break.

## Recommended Testing Strategy

### 1. Pre-Migration Testing
- Deploy frontend changes to staging environment
- Test all role-based functionality with current database schema
- Verify no regressions in existing flows

### 2. Post-Migration Testing  
- Run database migration on staging
- Re-test all role-based functionality
- Verify admin, consultant, and user workflows work correctly
- Test edge cases and error handling

## Risk Assessment

### HIGH RISK
- **Authentication failures**: Users unable to log in if role checks fail
- **Authorization bugs**: Users seeing content they shouldn't or getting access denied
- **Admin lockout**: Admin users unable to access admin features

### MEDIUM RISK  
- **UI rendering issues**: Role-based components not displaying correctly
- **Navigation problems**: Role-based routing not working

### LOW RISK
- **Cosmetic issues**: Role display badges showing incorrect values

## Communication Plan

### Before Migration
- [ ] Frontend team completes code audit
- [ ] All role-related code updated to use `user_role`
- [ ] Changes tested on staging environment
- [ ] Sign-off from frontend team lead

### During Migration
- [ ] Monitor application for authentication/authorization errors
- [ ] Have rollback plan ready if critical issues arise
- [ ] Test admin functionality immediately after migration

### After Migration
- [ ] Verify all role-based features working correctly
- [ ] Update documentation to reflect new column usage
- [ ] Remove any fallback code that checks for old `role` column

## Key Contacts
- **Database Team**: For migration timeline and rollback procedures
- **Backend Team**: For API changes and user_role enum values
- **QA Team**: For comprehensive role-based testing

## Questions for Frontend Team
1. Are there any other places where role information is cached or stored locally?
2. Do you have any custom role validation logic that needs updating?
3. Are there any third-party integrations that might depend on the role field?
4. Do you need any additional enum values for user_role beyond 'user', 'consultant', 'admin'?

---

**Status**: ⚠️  **URGENT ACTION REQUIRED** - Frontend changes must be completed before database migration runs to avoid breaking authentication and authorization functionality. 