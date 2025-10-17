# Workflow Structure Guide for DeepSoil Project

## 🏗️ **CURRENT SETUP**

You have two workflow approaches that can work together:

### **Root Workflow** (`/.github/workflows/backend-smoke-validate.yml`)
- **Purpose**: Integration testing when backend changes affect the overall project
- **Trigger**: Changes to `deepsoilbackendv4/**` 
- **Context**: Runs from project root, includes all components
- **Status**: ✅ Fixed and ready

### **Backend Workflow** (`/deepsoilbackendv4/.github/workflows/backend-smoke-validate.yml`)
- **Purpose**: Reference/template for backend-focused development
- **Trigger**: Not executed by GitHub (subdirectory workflows don't run)
- **Context**: Backend-focused configuration 
- **Status**: ✅ Fixed and can serve as template

## 🎯 **RECOMMENDED APPROACH**

### **Option 1: Keep Both (Recommended)**

**Root Workflow**: 
- Keep for actual CI/CD when you push changes
- Triggers on backend changes and tests integration
- Uses GitHub Container Registry properly

**Backend Workflow**: 
- Keep as reference/documentation 
- Use when working in backend directory
- Copy to root if you need backend-specific CI

### **Option 2: Workflow Copy Script**

Create a simple script to copy backend workflow to root when needed:

```bash
#!/bin/bash
# Copy backend workflow to root for execution
cp deepsoilbackendv4/.github/workflows/backend-smoke-validate.yml .github/workflows/
echo "Backend workflow copied to root for execution"
```

## 🔧 **CURRENT STATUS**

✅ **Root workflow fixed**: 
- GitHub Container Registry configured
- Syntax errors resolved
- Proper context path (`./deepsoilbackendv4`)

✅ **Backend workflow updated**:
- Same fixes applied
- Can serve as template
- Ready to copy to root if needed

## 🚀 **WORKFLOW EXECUTION**

**When you work in backend directory:**
1. Make your changes in `/deepsoilbackendv4/`
2. Commit and push
3. **Root workflow** automatically runs (triggered by `deepsoilbackendv4/**` changes)
4. Tests your backend in the context of the full project

**If you need backend-only testing:**
1. Copy backend workflow to root
2. Modify triggers as needed
3. Run tests
4. Remove/restore original workflow

## 💡 **BENEFITS OF THIS SETUP**

- **Separation of concerns**: Backend work stays in backend directory
- **Integration testing**: Root workflow tests how backend works with overall project
- **Flexibility**: Can copy backend workflow when needed
- **No conflicts**: Clear purpose for each workflow

## ⚠️ **IMPORTANT NOTES**

- Only **root workflows** are executed by GitHub Actions
- **Subdirectory workflows** are never run automatically
- The **root workflow is what's actually running** in your CI/CD
- Both workflows are now **syntax error free** and **GHCR compatible**

## 🎯 **RECOMMENDATION**

**Keep both workflows** with this structure:
- Use root workflow for normal development (it's working now)
- Keep backend workflow as reference/template
- Copy backend to root only if you need specialized backend testing

Your current setup will work perfectly for your workflow! The root workflow will run when you make backend changes, and you can keep working in your separate backend window.