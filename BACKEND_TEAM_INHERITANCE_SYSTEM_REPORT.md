# Backend Team Report: Database Inheritance System Implementation

## 🎯 Executive Summary

We've implemented a comprehensive **hierarchy inheritance system** in our database that automatically populates foreign key relationships. This eliminates manual field management and ensures data consistency across the entire application stack.

## 📊 New Database Schema Overview

### Hierarchy Structure
```
Facilities
    ↓
Garden Beds  
    ↓
Systems (NEW) ← Ecological/agricultural groupings within beds
    ↓
Plant Sets ← Can belong to either beds OR systems
    ↓
Plantings ← Auto-populated with ALL hierarchy fields
    ↓
Plants
```

### Key Schema Changes

#### 1. **New `systems` Table** (Migration: `20250613180200`)
```sql
CREATE TABLE public.systems (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id),
    garden_bed_id UUID REFERENCES garden_beds(id), -- Systems belong to beds
    name VARCHAR(255) NOT NULL,
    system_type VARCHAR(100), -- 'Guild', 'Polyculture', etc.
    objective TEXT,
    environmental_conditions JSONB,
    biology_observations JSONB,
    -- ... other fields
);
```

#### 2. **Updated `plant_sets` Table** (Migrations: `20250613180200`, `20250613180300`)
```sql
-- plant_sets now supports EITHER bed OR system assignment
ALTER TABLE plant_sets 
ADD COLUMN system_id UUID REFERENCES systems(id),
ADD COLUMN facility_id UUID REFERENCES facilities(id); -- Optional, inherits if null

-- Constraint: Must have either bed_id OR system_id (not both, not neither)
CHECK ((bed_id IS NOT NULL AND system_id IS NULL) OR 
       (bed_id IS NULL AND system_id IS NOT NULL))
```

#### 3. **Auto-Population Triggers** (Migration: `20250613180600`)
- **`populate_planting_hierarchy_fks()`** - Auto-populates plantings with all hierarchy fields
- **`populate_soil_compaction_parent_fks()`** - Auto-populates soil readings with hierarchy

## 🔧 Critical Backend Updates Required

### ✅ **COMPLETED - Database Functions Updated**
These functions have been updated to handle the new schema:
- `create_single_planting_with_set_logic()` 
- `create_plantings_batch_with_set()`

### ❌ **REQUIRED - API Endpoint Updates**

#### 1. **Plant Sets API Endpoints**
**Current Issue**: API likely expects `bed_id` to always exist on plant_sets
**Required Fix**: Update to handle both `bed_id` and `system_id`

```typescript
// OLD - Assumes bed_id always exists
const plantSet = await supabase
  .from('plant_sets')
  .select('*, garden_beds(*)')
  .eq('bed_id', bedId);

// NEW - Handle both bed and system relationships
const plantSet = await supabase
  .from('plant_sets')
  .select(`
    *,
    garden_beds(*),
    systems(*, garden_beds(*))
  `)
  .or(`bed_id.eq.${bedId},systems.garden_bed_id.eq.${bedId}`);
```

#### 2. **Systems API Endpoints** (NEW)
**Required**: Create full CRUD API for systems management

```typescript
// Required endpoints:
POST   /api/systems              // Create system
GET    /api/systems              // List user's systems  
GET    /api/systems/:id          // Get system details
PUT    /api/systems/:id          // Update system
DELETE /api/systems/:id          // Delete system
GET    /api/beds/:id/systems     // Get systems in a bed
```

#### 3. **Plantings API Endpoints**
**Current Issue**: May not handle inheritance properly
**Required Fix**: Ensure queries work with auto-populated fields

```typescript
// Queries should work with inherited fields
const plantings = await supabase
  .from('plantings')
  .select(`
    *,
    plant_sets(*),
    garden_beds(*),
    facilities(*)
  `)
  .eq('facility_id', facilityId); // This now works via inheritance!
```

### ❌ **REQUIRED - Helper Function Integration**

#### Available Helper Functions
```sql
-- Use these in your API queries when needed
public.get_plant_set_bed_id(plant_set_id)      -- Resolves effective bed
public.get_plant_set_facility_id(plant_set_id) -- Resolves effective facility
```

#### Example Usage in API
```typescript
// When you need to resolve effective bed/facility for a plant_set
const { data } = await supabase.rpc('get_plant_set_bed_id', {
  p_plant_set_id: plantSetId
});
```

## 🚨 **Breaking Changes & Migration Impact**

### 1. **Plant Set Creation**
**OLD**: Required `bed_id`
```typescript
const plantSet = {
  name: "Tomato Guild",
  bed_id: "bed-uuid", // Required
  user_id: userId
};
```

**NEW**: Requires EITHER `bed_id` OR `system_id`
```typescript
// Option A: Direct bed assignment (unchanged)
const plantSet = {
  name: "Standalone Tomatoes", 
  bed_id: "bed-uuid",
  user_id: userId
};

// Option B: System assignment (NEW)
const plantSet = {
  name: "Tomato Guild Members",
  system_id: "system-uuid", // NEW
  user_id: userId
};
```

### 2. **Planting Queries**
**Impact**: All hierarchy fields are now auto-populated
**Benefit**: Queries by facility/bed work regardless of plant_set assignment method

```typescript
// These queries now work seamlessly:
const facilityPlantings = await supabase
  .from('plantings')
  .eq('facility_id', facilityId); // Works for both bed and system-based plantings

const bedPlantings = await supabase
  .from('plantings') 
  .eq('garden_bed_id', bedId); // Works for both bed and system-based plantings
```

## 📋 **Backend Team Action Items**

### 🔴 **HIGH PRIORITY** (Required for system to work)
1. **Update Plant Sets API** - Handle both `bed_id` and `system_id` in all endpoints
2. **Create Systems API** - Full CRUD endpoints for systems management
3. **Test Auto-Population** - Verify triggers work correctly in all scenarios
4. **Update Validation Logic** - Ensure API validates new constraints properly

### 🟡 **MEDIUM PRIORITY** (Recommended improvements)
1. **Add Helper Function RPCs** - Expose helper functions as API endpoints
2. **Update Error Messages** - Improve error handling for new constraints
3. **Performance Testing** - Verify trigger performance with large datasets
4. **Documentation Updates** - Update API documentation with new schema

### 🟢 **LOW PRIORITY** (Nice to have)
1. **Query Optimization** - Optimize queries using new inheritance structure
2. **Monitoring** - Add logging for inheritance resolution
3. **Backup Validation** - Ensure backup/restore works with new schema

## 🧪 **Testing Requirements**

### Critical Test Cases
1. **Plant Set Creation**
   - Create with `bed_id` only ✓
   - Create with `system_id` only ✓  
   - Attempt create with both (should fail) ✓
   - Attempt create with neither (should fail) ✓

2. **Planting Auto-Population**
   - Create planting in bed-based plant_set → verify all fields populated
   - Create planting in system-based plant_set → verify all fields populated
   - Move planting between plant_sets → verify fields update

3. **Systems Management**
   - Create system in bed ✓
   - Delete system with plant_sets (should handle gracefully) ✓
   - Update system bed assignment ✓

## 🔗 **Database Migration Status**

| Migration | Status | Description |
|-----------|--------|-------------|
| `20250613180200_add_garden_systems.sql` | ✅ Ready | Creates systems table |
| `20250613180300_add_facility_id_to_plant_sets.sql` | ✅ Ready | Adds facility_id to plant_sets |
| `20250613180400_populate_existing_facility_ids.sql` | ✅ Ready | Populates existing data |
| `20250613180500_update_planting_functions_for_systems.sql` | ✅ Ready | Updates database functions |
| `20250613180600_update_planting_trigger_for_systems.sql` | ✅ Ready | Updates auto-population triggers |

## 📞 **Questions for Backend Team**

1. **API Framework**: Are you using any ORM that might need schema updates?
2. **Caching**: Do you cache plant_set relationships that need invalidation?
3. **Permissions**: Do current RLS policies work with the new system relationships?
4. **Performance**: Any concerns about trigger performance in high-volume scenarios?
5. **Timeline**: What's your preferred timeline for implementing these changes?

---

**Contact**: Please reach out with any questions about the inheritance system implementation. We're here to support the transition! 