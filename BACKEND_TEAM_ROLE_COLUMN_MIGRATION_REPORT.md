# Backend Team: Role Column Migration Report

## Executive Summary
We are consolidating role management by migrating from the `profiles.role` (varchar) column to the `profiles.user_role` (enum) column. This migration affects backend APIs, authentication middleware, and database security policies.

## Current State Analysis

### Database Schema Impact
- **BEFORE**: `profiles` table has both `role` (varchar) and `user_role` (enum) columns
- **AFTER**: Only `user_role` (enum) column remains - `role` column will be removed

### Affected Database Objects
**8 RLS Policies Updated** (all now use `user_role` instead of `role`):
1. `admin_pricing_access` on `ai_model_pricing`
2. `admin_history_access` on `pricing_change_history` 
3. `admin_stats_access` on `admin_system_stats`
4. `admin_session_access` on `admin_session_log`
5. `Admin users can view all provider pricing changes` on `provider_pricing_changes`
6. `Admin users can update provider pricing change status` on `provider_pricing_changes`
7. `Admin users can manage margin config` on `pricing_margin_config`
8. `Admin users can view monitor runs` on `pricing_monitor_runs`

### Role Enum Values
```sql
-- Valid user_role enum values
'user'       -- Standard customer
'consultant' -- Professional service provider  
'admin'      -- System administrator
```

## Backend Impact Assessment

### 1. API Endpoints & Controllers
**Current Usage**: APIs likely read/write to `profiles.role` column
**Required Changes**:
- Update all profile CRUD operations to use `user_role`
- Update user registration/signup endpoints
- Update admin user management endpoints
- Update authentication response payloads

### 2. Authentication & Authorization Middleware
**Current Usage**: Middleware may check `user.role` for permissions
**Required Changes**:
```python
# OLD - Will break after migration
if user.role == 'admin':
    # admin logic
    
# NEW - Use user_role instead  
if user.user_role == 'admin':
    # admin logic
```

### 3. Database Queries & ORM Models
**Current Usage**: Queries filter by `profiles.role`
**Required Changes**:
- Update all SQL queries to use `user_role` column
- Update ORM model definitions
- Update database seeders/fixtures
- Update any stored procedures or functions

### 4. API Response Serialization
**Current Usage**: API responses may include `role` field
**Required Changes**:
- Update API response serializers to use `user_role`
- Consider backward compatibility for frontend transition
- Update API documentation

## Migration Details

### Migration File: `20250613181400_migrate_role_policies_to_user_role.sql`

**Step 1: Policy Updates**
- All 8 RLS policies updated to use `profiles.user_role = 'admin'` instead of `profiles.role = 'admin'`
- Maintains same security logic with proper enum type checking

**Step 2: Column Removal**
- Safely drops `profiles.role` column after removing dependencies
- Uses conditional logic to prevent errors if column doesn't exist

**Step 3: Documentation**
- Adds comprehensive comments to `user_role` column
- Documents the role-based access control system

## Action Items for Backend Team

### Phase 1: Code Audit (IMMEDIATE)
1. **Search codebase for all instances of**:
   - `profiles.role` (in SQL queries)
   - `user.role` (in Python/Node.js code)
   - `"role"` (in JSON/dict keys)
   - Role-based conditionals and permissions

2. **Identify affected components**:
   - Authentication/login endpoints
   - User profile CRUD operations
   - Admin user management APIs
   - Role-based authorization middleware
   - Database query builders/ORM models

### Phase 2: Implementation (BEFORE MIGRATION)

1. **Update ORM Models**:
```python
# Django Example
class Profile(models.Model):
    # role = models.CharField(max_length=20)  # REMOVE THIS
    user_role = models.CharField(  # USE THIS
        max_length=20,
        choices=[
            ('user', 'User'),
            ('consultant', 'Consultant'), 
            ('admin', 'Admin'),
        ],
        default='user'
    )
```

2. **Update API Endpoints**:
```python
# Update profile serializers
class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = Profile
        fields = ['id', 'user_role', ...]  # Remove 'role', use 'user_role'

# Update authentication responses
def login_response(user):
    return {
        'id': user.id,
        'user_role': user.profile.user_role,  # Not 'role'
        # ... other fields
    }
```

3. **Update Database Queries**:
```sql
-- OLD - Will break after migration
SELECT * FROM profiles WHERE role = 'admin';

-- NEW - Use user_role instead
SELECT * FROM profiles WHERE user_role = 'admin';
```

4. **Update Authorization Middleware**:
```python
# Update permission decorators/middleware
def require_admin(func):
    def wrapper(request, *args, **kwargs):
        if request.user.profile.user_role != 'admin':  # Not 'role'
            return HttpResponseForbidden()
        return func(request, *args, **kwargs)
    return wrapper
```

### Phase 3: Testing (CRITICAL)
1. **API Testing**:
   - Test all authentication endpoints
   - Verify role-based authorization works
   - Test admin user management functionality
   - Test profile update operations

2. **Database Testing**:
   - Run migration on staging database
   - Verify all RLS policies work correctly
   - Test role-based data access patterns

## Compatibility Strategy

### Option 1: Hard Cutover (Recommended)
- Update all backend code to use `user_role` before migration
- Run migration to remove `role` column
- Simpler, cleaner approach

### Option 2: Gradual Migration (If needed)
- Temporarily support both columns in API responses
- Gradually update frontend, then backend
- More complex but allows staged rollout

```python
# Temporary compatibility layer
class ProfileSerializer(serializers.ModelSerializer):
    # Support both for transition period
    role = serializers.SerializerMethodField()
    
    def get_role(self, obj):
        return obj.user_role  # Map old field to new field
        
    class Meta:
        model = Profile
        fields = ['id', 'role', 'user_role', ...]
```

## Database Migration Rollback Plan

### If Migration Fails
1. **Restore from backup** (if available)
2. **Manual rollback steps**:
   - Re-add `role` column: `ALTER TABLE profiles ADD COLUMN role VARCHAR(20);`
   - Copy data back: `UPDATE profiles SET role = user_role;`
   - Restore original RLS policies

### If Application Breaks After Migration
1. **Immediate hotfix**: Deploy backend changes that use `user_role`
2. **Monitor**: Watch for authentication/authorization errors
3. **Escalate**: Contact database team if rollback needed

## Performance Considerations

### Index Updates
- Existing indexes on `role` column will be dropped with the column
- Ensure indexes exist on `user_role` column for performance:
```sql
CREATE INDEX IF NOT EXISTS idx_profiles_user_role ON profiles(user_role);
```

### Query Performance
- Enum columns are generally more efficient than varchar
- Role-based queries should perform better with proper indexing

## Security Implications

### Enhanced Type Safety
- Enum constraint prevents invalid role values
- Reduces risk of SQL injection in role-based queries

### RLS Policy Updates
- All admin policies now use enum comparison
- More robust permission checking

## Action Timeline

### Pre-Migration (URGENT)
- [ ] Complete backend code audit
- [ ] Update all `role` references to `user_role`
- [ ] Test changes on staging environment
- [ ] Backend team sign-off

### Migration Day
- [ ] Run database migration
- [ ] Monitor application logs for errors
- [ ] Test admin functionality immediately
- [ ] Verify all role-based APIs working

### Post-Migration
- [ ] Remove any compatibility code
- [ ] Update API documentation
- [ ] Performance monitoring for role-based queries

## Key Contacts
- **Database Team**: For migration execution and rollback procedures
- **Frontend Team**: For coordinated changes and testing
- **DevOps Team**: For deployment and monitoring

## Questions for Backend Team
1. Are there any background jobs or scheduled tasks that query the role column?
2. Do you have any custom SQL queries or stored procedures using the role column?
3. Are there any external integrations that might depend on the role field?
4. Do you need any additional role types beyond 'user', 'consultant', 'admin'?
5. Are there any caching layers that might store role information?

---

**Status**: ⚠️ **URGENT ACTION REQUIRED** - Backend changes must be completed and tested before database migration runs to avoid breaking authentication, authorization, and admin functionality. 