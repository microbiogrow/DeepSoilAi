# Frontend Team: Pricing Table Rename Report
**Date:** 2025-01-13  
**Migration:** `20250613180900_create_pricing_monitor_tables.sql`  
**Impact:** Database table naming changes affecting frontend queries

## 🔄 **Critical Table Name Change**

### **What Changed:**
We renamed a table to resolve a naming conflict during migration:

| Old Name | New Name | Purpose |
|----------|----------|---------|
| `pricing_change_history` | `provider_pricing_changes` | Tracks automated provider pricing changes |

### **Why the Change:**
- **Conflict:** Two different tables had the same name `pricing_change_history`
- **Solution:** Renamed the provider pricing changes table to `provider_pricing_changes`
- **Clarity:** Now we have clear separation between admin changes vs provider changes

## 📊 **Current Table Structure:**

### **Two Distinct Tables:**
1. **`pricing_change_history`** - Admin manual pricing changes (existing)
2. **`provider_pricing_changes`** - Automated provider pricing changes (new)

## 🎯 **Frontend Action Items:**

### **1. Update API Calls**
If you have any frontend code querying pricing changes, update table references:

```typescript
// OLD - Don't use this for provider changes
const query = supabase
  .from('pricing_change_history')  // ❌ This is for admin changes only
  .select('*')

// NEW - Use this for provider pricing changes  
const query = supabase
  .from('provider_pricing_changes')  // ✅ Correct table for provider changes
  .select('*')
```

### **2. Component Updates Needed**

**If you have components showing pricing changes:**

```typescript
// Update component imports and queries
import { ProviderPricingChange } from '@/types/pricing'

// Update type definitions
interface ProviderPricingChange {
  id: string
  model_id: string
  provider: string
  model_name: string
  field_changed: 'input_cost' | 'output_cost' | 'both'
  old_value: number
  new_value: number
  percentage_change: number
  detected_at: string
  status: 'detected' | 'approved' | 'applied' | 'rejected'
  // ... other fields
}
```

### **3. View References**
The following views are available and already updated:

```typescript
// Pending changes view - already updated to use new table
const pendingChanges = supabase
  .from('pending_pricing_changes')
  .select('*')

// Dashboard view - already updated  
const dashboard = supabase
  .from('pricing_monitor_dashboard')
  .select('*')
```

### **4. Admin Dashboard Components**

**Update any admin pricing dashboard components:**

```typescript
// Provider pricing changes (automated)
const providerChanges = await supabase
  .from('provider_pricing_changes')
  .select('*')
  .eq('status', 'detected')

// Admin manual changes (existing functionality)  
const adminChanges = await supabase
  .from('pricing_change_history')
  .select('*')
```

## 🔍 **Search and Replace Guide:**

### **Files to Check:**
- Any pricing-related components
- Admin dashboard files
- API service files
- Type definition files

### **Search For:**
```bash
# Search your codebase for references
grep -r "pricing_change_history" src/
grep -r "pricingChangeHistory" src/
grep -r "pricing-change-history" src/
```

### **Update Pattern:**
```typescript
// IF the code is for provider pricing changes:
'pricing_change_history' → 'provider_pricing_changes'

// IF the code is for admin manual changes:
'pricing_change_history' → keep as is (no change needed)
```

## 📝 **New Features Available:**

### **Enhanced Provider Tracking:**
```typescript
// New columns available in provider_pricing_changes:
- provider: string           // 'anthropic', 'openai', 'google'  
- model_name: string        // Human readable name
- field_changed: string     // 'input_cost', 'output_cost', 'both'
- percentage_change: number // Calculated change percentage
- detected_at: timestamp    // When change was detected
- reviewed_by: UUID        // Admin who reviewed
- applied_at: timestamp    // When change was applied
```

### **Useful Queries:**
```typescript
// Get pending provider pricing changes
const pendingProviderChanges = supabase
  .from('provider_pricing_changes')
  .select('*')
  .eq('status', 'detected')
  .order('detected_at', { ascending: false })

// Get recent applied changes
const recentChanges = supabase
  .from('provider_pricing_changes')
  .select('*')
  .eq('status', 'applied')
  .gte('applied_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
```

## ✅ **Testing Checklist:**

- [ ] Verify all pricing-related API calls work
- [ ] Test admin dashboard pricing sections
- [ ] Confirm pricing change notifications display correctly
- [ ] Check provider pricing monitoring displays
- [ ] Validate no broken queries or 404 errors

## 🆘 **Need Help?**

If you encounter any issues:
1. Check the browser console for SQL errors
2. Verify table names in your queries match the new schema
3. Contact backend team if you need clarification on data structure

## 🎉 **Benefits of This Change:**

✅ **Clear separation** between admin changes and provider changes  
✅ **Better organization** for different types of pricing data  
✅ **Enhanced tracking** with more detailed provider information  
✅ **Improved reporting** capabilities for pricing analytics 