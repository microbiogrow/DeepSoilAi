# Backend Team: Pricing Table Rename Report
**Date:** 2025-01-13  
**Migration:** `20250613180900_create_pricing_monitor_tables.sql`  
**Impact:** Database schema changes affecting API endpoints and services

## 🔄 **Critical Database Schema Change**

### **Table Rename Summary:**
We resolved a table naming conflict during migration by renaming:

| Old Name | New Name | Purpose | API Impact |
|----------|----------|---------|------------|
| `pricing_change_history` | `provider_pricing_changes` | Automated provider pricing changes | Requires API endpoint updates |

### **Root Cause:**
- **Issue:** Two different tables were created with identical name `pricing_change_history`
- **Conflict:** Previous migration created table for admin manual changes
- **Solution:** Renamed provider pricing table to `provider_pricing_changes`

## 📊 **Current Schema Structure:**

### **Two Distinct Tables:**

**1. `pricing_change_history` (Existing - No Changes)**
```sql
-- Admin manual pricing changes (unchanged)
CREATE TABLE pricing_change_history (
  id SERIAL PRIMARY KEY,
  model_id VARCHAR(100) NOT NULL,
  field_changed VARCHAR(100) NOT NULL,
  old_value TEXT,
  new_value TEXT NOT NULL,
  changed_by UUID NOT NULL REFERENCES auth.users(id),
  changed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  -- ... other admin-specific fields
);
```

**2. `provider_pricing_changes` (New - Renamed)**
```sql
-- Automated provider pricing changes (new table)
CREATE TABLE provider_pricing_changes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id VARCHAR(200) NOT NULL,
  provider VARCHAR(100) NOT NULL,
  model_name VARCHAR(200) NOT NULL,
  field_changed VARCHAR(50) NOT NULL CHECK (field_changed IN ('input_cost', 'output_cost', 'both')),
  old_value DECIMAL(10,4) NOT NULL,
  new_value DECIMAL(10,4) NOT NULL,
  percentage_change DECIMAL(8,2) NOT NULL,
  detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status VARCHAR(20) NOT NULL DEFAULT 'detected',
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  applied_at TIMESTAMPTZ,
  changed_by VARCHAR(100) DEFAULT 'pricing_monitor_system',
  -- ... other provider-specific fields
);
```

## 🎯 **Backend Action Items:**

### **1. Update API Endpoints**

**Check these endpoint patterns and update table references:**

```typescript
// API Routes that may need updates:
// /api/pricing/changes          → Check which table it queries
// /api/admin/pricing-history    → Likely needs both tables
// /api/pricing/monitor          → Should use new provider_pricing_changes table
// /api/pricing/providers        → Should use new provider_pricing_changes table
```

**Example API endpoint updates:**

```typescript
// OLD - Single table query (may break)
app.get('/api/pricing/changes', async (req, res) => {
  const { data } = await supabase
    .from('pricing_change_history')  // ❌ Ambiguous - which changes?
    .select('*')
  res.json(data)
})

// NEW - Specific table queries
app.get('/api/pricing/admin-changes', async (req, res) => {
  const { data } = await supabase
    .from('pricing_change_history')  // ✅ Admin manual changes
    .select('*')
  res.json(data)
})

app.get('/api/pricing/provider-changes', async (req, res) => {
  const { data } = await supabase
    .from('provider_pricing_changes')  // ✅ Provider automated changes
    .select('*')
  res.json(data)
})
```

### **2. Service Layer Updates**

**Update your service classes:**

```typescript
// PricingService.ts updates needed
class PricingService {
  // Admin changes (existing functionality)
  async getAdminPricingChanges() {
    return supabase
      .from('pricing_change_history')  // ✅ Correct for admin changes
      .select('*')
  }
  
  // Provider changes (new functionality)  
  async getProviderPricingChanges() {
    return supabase
      .from('provider_pricing_changes')  // ✅ New table for provider changes
      .select('*')
  }
  
  // Combined view (recommended approach)
  async getAllPricingChanges() {
    const [adminChanges, providerChanges] = await Promise.all([
      this.getAdminPricingChanges(),
      this.getProviderPricingChanges()
    ])
    
    return {
      adminChanges: adminChanges.data,
      providerChanges: providerChanges.data
    }
  }
}
```

### **3. Pricing Monitor Service**

**Update pricing monitoring code:**

```typescript
// PricingMonitorService.ts
class PricingMonitorService {
  async detectPricingChanges() {
    // When detecting provider pricing changes
    const changes = await this.fetchProviderPricing()
    
    // Insert into the NEW table
    const { data, error } = await supabase
      .from('provider_pricing_changes')  // ✅ Correct table
      .insert({
        model_id: change.modelId,
        provider: change.provider,
        model_name: change.modelName,
        field_changed: change.fieldChanged,
        old_value: change.oldValue,
        new_value: change.newValue,
        percentage_change: change.percentageChange,
        detected_at: new Date().toISOString(),
        status: 'detected'
      })
  }
  
  async applyPricingChange(changeId: string) {
    // Update the NEW table
    return supabase
      .from('provider_pricing_changes')  // ✅ Correct table
      .update({ 
        status: 'applied', 
        applied_at: new Date().toISOString() 
      })
      .eq('id', changeId)
  }
}
```

### **4. Database Query Updates**

**Update raw SQL queries:**

```sql
-- OLD queries that need updating
SELECT * FROM pricing_change_history WHERE provider = 'anthropic';  -- ❌ No provider column

-- NEW queries  
-- For admin changes:
SELECT * FROM pricing_change_history WHERE changed_by = $1;  -- ✅ Admin changes

-- For provider changes:
SELECT * FROM provider_pricing_changes WHERE provider = 'anthropic';  -- ✅ Provider changes
```

## 🔍 **Code Search & Replace Guide:**

### **Search Commands:**
```bash
# Find files that may need updates
grep -r "pricing_change_history" src/
grep -r "pricingChangeHistory" src/
grep -r "pricing-change-history" src/

# Check for provider-related queries that should use new table
grep -r "provider.*pricing" src/
grep -r "pricing.*provider" src/
```

### **Update Strategy:**
```typescript
// Decision tree for updates:
if (query_involves_provider_pricing_changes) {
  // Use new table
  table = 'provider_pricing_changes'
} else if (query_involves_admin_manual_changes) {
  // Use existing table  
  table = 'pricing_change_history'
} else {
  // Consider if you need both tables
  // Use appropriate view or multiple queries
}
```

## 📝 **New Database Features Available:**

### **Enhanced Columns in `provider_pricing_changes`:**
```typescript
interface ProviderPricingChange {
  id: string                    // UUID (vs SERIAL in admin table)
  model_id: string              // Longer VARCHAR(200)
  provider: string              // NEW: 'anthropic', 'openai', 'google'
  model_name: string            // NEW: Human readable name
  field_changed: string         // NEW: Specific field types
  old_value: number             // NEW: DECIMAL precision
  new_value: number             // NEW: DECIMAL precision  
  percentage_change: number     // NEW: Calculated percentage
  detected_at: string           // NEW: When automatically detected
  status: string                // NEW: Workflow status
  reviewed_by?: string          // NEW: Admin reviewer
  reviewed_at?: string          // NEW: Review timestamp
  applied_at?: string           // NEW: Application timestamp
  changed_by: string            // NEW: System identifier
}
```

### **Available Views (Already Updated):**
```sql
-- Pre-built views you can use
SELECT * FROM pending_pricing_changes;        -- Pending provider changes
SELECT * FROM pricing_monitor_dashboard;      -- Dashboard metrics
```

## 🚀 **Migration Benefits:**

### **Better Data Organization:**
- **Separation of concerns** between admin and system changes
- **Enhanced tracking** with provider-specific fields
- **Improved workflows** with status tracking

### **API Improvements:**
- **Clearer endpoints** for different change types
- **Better data types** (UUID, DECIMAL precision)
- **Enhanced filtering** capabilities

## ✅ **Testing Checklist:**

- [ ] Verify all pricing API endpoints work
- [ ] Test pricing monitor service functionality  
- [ ] Confirm admin pricing changes still work
- [ ] Validate provider pricing detection works
- [ ] Check pricing dashboard displays correctly
- [ ] Test pricing change approval workflows

## 🔧 **Database Permissions:**

The following permissions are already configured:
```sql
-- Service role access (already granted)
GRANT ALL ON provider_pricing_changes TO service_role;
GRANT ALL ON pricing_change_history TO service_role;

-- RLS policies (already configured)
-- Admin users can read/write both tables
-- System can insert provider changes
-- Users can view their own admin notifications
```

## 🆘 **Troubleshooting:**

### **Common Issues:**
1. **"Table doesn't exist"** → Check table name in query
2. **"Column doesn't exist"** → Verify you're using correct table structure
3. **"Permission denied"** → Ensure RLS policies are properly configured

### **Quick Fixes:**
```typescript
// If you get table not found errors:
// 1. Check the table name
supabase.from('provider_pricing_changes')  // ✅ Correct
// NOT: supabase.from('pricing_change_history') for provider data

// 2. Check if you need admin vs provider data
if (isAdminManualChange) {
  table = 'pricing_change_history'
} else if (isProviderAutomatedChange) {
  table = 'provider_pricing_changes'  
}
```

## 📞 **Need Support?**

1. Check migration logs for any constraint violations
2. Verify your local/dev environment has the latest migrations
3. Test queries in Supabase dashboard first
4. Contact DevOps if migration rollback is needed

## 🎉 **New Capabilities Enabled:**

✅ **Automated provider pricing monitoring**  
✅ **Separate audit trails** for admin vs system changes  
✅ **Enhanced pricing analytics** and reporting  
✅ **Better admin workflows** with approval processes  
✅ **Improved data integrity** with proper typing 