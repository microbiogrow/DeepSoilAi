# Frontend Team Report: BioSystems & Inheritance Implementation

## 🎯 Executive Summary

We've implemented a powerful **BioSystems layer** that allows users to create ecological/agricultural groupings within garden beds. This introduces a new UI paradigm where plant sets can belong to either beds directly OR to systems within beds, with automatic inheritance handling all the complexity.

## 🌱 **New User Experience: "BioSystems"**

### What Users Will See
- **BioSystems** = Ecological groupings within beds (Guilds, Polycultures, Cover Crop Mixes, etc.)
- **Intuitive Organization** = Users can organize plants by ecological function, not just location
- **Automatic Management** = Moving plants between systems automatically updates all relationships

### User Journey Examples
```
1. User creates a "Three Sisters Guild" BioSystem in their "Main Garden Bed"
2. User adds plant sets to the guild: "Corn Set", "Bean Set", "Squash Set"  
3. User creates plantings in each set
4. System automatically knows: Plantings → Sets → Guild → Bed → Facility
5. User can move plantings between sets, everything updates automatically
```

## 🎨 **Required Frontend Components**

### 🔴 **HIGH PRIORITY - Core BioSystems UI**

#### 1. **BioSystems Management Interface**
**Location**: Likely within bed detail views
**Components Needed**:

```typescript
// New components to build:
<BioSystemsList bedId={bedId} />
<BioSystemCard system={system} />
<CreateBioSystemModal bedId={bedId} />
<EditBioSystemModal system={system} />
<BioSystemDetailView systemId={systemId} />
```

**Key Features**:
- ✅ Create new BioSystems within a bed
- ✅ List all BioSystems in a bed
- ✅ Edit BioSystem details (name, type, objective, notes)
- ✅ Delete BioSystems (with plant set reassignment handling)
- ✅ Visual indicators for system types (Guild, Polyculture, etc.)

#### 2. **Plant Set Assignment Interface**
**Current Issue**: Plant set creation likely only supports bed assignment
**Required Update**: Support both bed AND BioSystem assignment

```typescript
// OLD - Plant set creation
interface CreatePlantSetForm {
  name: string;
  bed_id: string; // Only bed assignment
  description?: string;
}

// NEW - Plant set creation with BioSystem support
interface CreatePlantSetForm {
  name: string;
  assignment_type: 'bed' | 'biosystem'; // NEW: User chooses
  bed_id?: string;        // For direct bed assignment
  system_id?: string;     // For BioSystem assignment  
  description?: string;
}
```

**UI Flow**:
1. User clicks "Create Plant Set"
2. Modal shows: "Where should this plant set belong?"
   - Option A: "Directly in bed" → Select bed
   - Option B: "In a BioSystem" → Select bed → Select BioSystem
3. Form validates: exactly one assignment type selected

#### 3. **Enhanced Plant Set Display**
**Current Issue**: Plant sets likely only show bed relationship
**Required Update**: Show both bed AND BioSystem relationships

```typescript
// Plant set card should show:
<PlantSetCard>
  <h3>{plantSet.name}</h3>
  
  {/* NEW: Show assignment context */}
  {plantSet.system_id ? (
    <div className="assignment-context">
      <BioSystemBadge system={plantSet.systems} />
      <span>in {plantSet.systems.garden_beds.name}</span>
    </div>
  ) : (
    <div className="assignment-context">
      <BedBadge bed={plantSet.garden_beds} />
    </div>
  )}
  
  {/* Existing content */}
</PlantSetCard>
```

### 🟡 **MEDIUM PRIORITY - Enhanced UX**

#### 4. **Drag & Drop Plant Set Management**
**Feature**: Allow users to drag plant sets between BioSystems and beds
**Implementation**: 
```typescript
// Drag handlers
const handlePlantSetDrop = async (plantSetId: string, targetId: string, targetType: 'bed' | 'biosystem') => {
  if (targetType === 'bed') {
    await updatePlantSet(plantSetId, { bed_id: targetId, system_id: null });
  } else {
    await updatePlantSet(plantSetId, { system_id: targetId, bed_id: null });
  }
  // Inheritance system automatically updates all plantings!
};
```

#### 5. **BioSystem Templates**
**Feature**: Pre-built BioSystem templates (Three Sisters, Forest Garden Layer, etc.)
**Components**:
```typescript
<BioSystemTemplateSelector onSelect={handleTemplateSelect} />
<TemplatePreview template={selectedTemplate} />
```

#### 6. **Hierarchy Visualization**
**Feature**: Visual tree showing Facility → Bed → BioSystem → Plant Sets → Plantings
**Component**:
```typescript
<HierarchyTree 
  facilityId={facilityId} 
  expandedLevels={['beds', 'biosystems']}
  onNodeClick={handleNodeNavigation}
/>
```

## 🔧 **Required Frontend Updates**

### ✅ **Data Fetching Updates**

#### 1. **BioSystems API Integration**
```typescript
// New API calls needed:
export const bioSystemsApi = {
  // Core CRUD
  create: (data: CreateBioSystemData) => post('/api/systems', data),
  list: (bedId: string) => get(`/api/beds/${bedId}/systems`),
  get: (systemId: string) => get(`/api/systems/${systemId}`),
  update: (systemId: string, data: UpdateBioSystemData) => put(`/api/systems/${systemId}`, data),
  delete: (systemId: string) => del(`/api/systems/${systemId}`),
  
  // Relationships
  getPlantSets: (systemId: string) => get(`/api/systems/${systemId}/plant-sets`),
  getPlantings: (systemId: string) => get(`/api/systems/${systemId}/plantings`),
};
```

#### 2. **Updated Plant Set Queries**
```typescript
// OLD - Simple bed relationship
const { data: plantSets } = useQuery(['plant-sets', bedId], () =>
  supabase
    .from('plant_sets')
    .select('*, garden_beds(*)')
    .eq('bed_id', bedId)
);

// NEW - Handle both bed and BioSystem relationships
const { data: plantSets } = useQuery(['plant-sets', bedId], () =>
  supabase
    .from('plant_sets')
    .select(`
      *,
      garden_beds(*),
      systems(*, garden_beds(*))
    `)
    .or(`bed_id.eq.${bedId},systems.garden_bed_id.eq.${bedId}`)
);
```

### ✅ **Form Updates**

#### 1. **Plant Set Creation Form**
```typescript
const CreatePlantSetForm = () => {
  const [assignmentType, setAssignmentType] = useState<'bed' | 'biosystem'>('bed');
  const [selectedBed, setSelectedBed] = useState<string>('');
  const [selectedSystem, setSelectedSystem] = useState<string>('');
  
  const handleSubmit = (data: FormData) => {
    const payload = {
      ...data,
      bed_id: assignmentType === 'bed' ? selectedBed : null,
      system_id: assignmentType === 'biosystem' ? selectedSystem : null,
    };
    
    createPlantSet(payload);
  };
  
  return (
    <form onSubmit={handleSubmit}>
      {/* Assignment Type Selection */}
      <RadioGroup value={assignmentType} onChange={setAssignmentType}>
        <Radio value="bed">Directly in bed</Radio>
        <Radio value="biosystem">In a BioSystem</Radio>
      </RadioGroup>
      
      {/* Conditional Selection */}
      {assignmentType === 'bed' ? (
        <BedSelector value={selectedBed} onChange={setSelectedBed} />
      ) : (
        <>
          <BedSelector value={selectedBed} onChange={setSelectedBed} />
          <BioSystemSelector 
            bedId={selectedBed} 
            value={selectedSystem} 
            onChange={setSelectedSystem} 
          />
        </>
      )}
      
      {/* Rest of form */}
    </form>
  );
};
```

#### 2. **BioSystem Creation Form**
```typescript
const CreateBioSystemForm = ({ bedId }: { bedId: string }) => {
  return (
    <form onSubmit={handleSubmit}>
      <Input name="name" label="BioSystem Name" required />
      
      <Select name="system_type" label="System Type">
        <option value="Guild">Guild</option>
        <option value="Polyculture">Polyculture</option>
        <option value="Cover Crop Mix">Cover Crop Mix</option>
        <option value="Succession Planting">Succession Planting</option>
        <option value="Forest Garden Layer">Forest Garden Layer</option>
      </Select>
      
      <Textarea name="objective" label="Primary Objective" />
      <Textarea name="description" label="Description" />
      
      {/* Advanced fields */}
      <JSONEditor 
        name="environmental_conditions" 
        label="Environmental Conditions"
        schema={environmentalConditionsSchema}
      />
      
      <JSONEditor 
        name="biology_observations" 
        label="Biology Observations"
        schema={biologyObservationsSchema}
      />
    </form>
  );
};
```

## 🎨 **UI/UX Design Considerations**

### Visual Hierarchy
```
📍 Facility Name
  🌱 Garden Bed Name
    🔬 BioSystem Name (NEW)
      📦 Plant Set Name
        🌿 Individual Plantings
```

### Color Coding System
- **Facilities**: Blue theme
- **Garden Beds**: Green theme  
- **BioSystems**: Purple/Orange theme (NEW)
- **Plant Sets**: Gray theme
- **Plantings**: Plant-specific colors

### Icons & Badges
```typescript
const systemTypeIcons = {
  'Guild': '🤝',
  'Polyculture': '🌾', 
  'Cover Crop Mix': '🌿',
  'Succession Planting': '📅',
  'Forest Garden Layer': '🌳',
};
```

## 📱 **Mobile Considerations**

### Responsive Design
- **Desktop**: Full hierarchy tree view
- **Tablet**: Collapsible sections
- **Mobile**: Breadcrumb navigation with drill-down

### Touch Interactions
- **Tap**: Select/navigate
- **Long press**: Context menu (move, edit, delete)
- **Swipe**: Quick actions (edit, delete)

## 🧪 **Testing Requirements**

### Critical User Flows
1. **Create BioSystem** → Add plant sets → Create plantings → Verify hierarchy
2. **Move plant set** between BioSystems → Verify all plantings update
3. **Delete BioSystem** → Verify plant sets reassignment options
4. **Bulk operations** → Move multiple plant sets at once

### Edge Cases
1. **Empty BioSystems** → Show empty state with creation prompt
2. **BioSystem with many plant sets** → Pagination/virtualization
3. **Nested navigation** → Breadcrumbs work correctly
4. **Offline mode** → Graceful degradation

## 📋 **Frontend Team Action Items**

### 🔴 **IMMEDIATE** (Week 1-2)
1. **Design BioSystems UI** - Wireframes and component designs
2. **Update Plant Set Forms** - Support both bed and BioSystem assignment
3. **Create BioSystems API Client** - All CRUD operations
4. **Basic BioSystems CRUD** - Create, list, edit, delete BioSystems

### 🟡 **SHORT TERM** (Week 3-4)
1. **Enhanced Plant Set Display** - Show BioSystem relationships
2. **Drag & Drop** - Move plant sets between BioSystems
3. **Hierarchy Visualization** - Tree view of relationships
4. **Mobile Optimization** - Responsive design implementation

### 🟢 **LONG TERM** (Month 2+)
1. **BioSystem Templates** - Pre-built system templates
2. **Advanced Analytics** - BioSystem performance metrics
3. **Collaboration Features** - Share BioSystem designs
4. **AI Suggestions** - Recommend plant combinations

## 🔗 **Dependencies**

### Backend Dependencies
- ✅ BioSystems API endpoints (Backend team responsibility)
- ✅ Updated plant sets API (Backend team responsibility)
- ✅ Database migrations (Already complete)

### Design Dependencies
- 🔄 BioSystems UI/UX designs
- 🔄 Icon set for system types
- 🔄 Color scheme for hierarchy levels

## 📞 **Questions for Frontend Team**

1. **Framework**: Any React/Vue/Angular specific considerations?
2. **State Management**: How should BioSystems fit into current state structure?
3. **Routing**: URL structure for BioSystem navigation?
4. **Performance**: Concerns about hierarchy queries and rendering?
5. **Timeline**: Preferred implementation timeline and milestones?

---

**Next Steps**: Schedule design review session to align on BioSystems UI/UX approach! 