# PHASE 1 — Frontend 3D Globe Foundation (GPT Codex 5.3)

**🤖 YOUR ROLE**: You are GPT Codex 5.3, the primary implementation engineer. Your job is to build the frontend application with React, TypeScript, CesiumJS, and Tailwind CSS.

**⚠️ CRITICAL**: Focus on CODE GENERATION. Implement the architecture from Phase 0. Write production-quality, typed code.

---

## Your Responsibilities

### 1. Project Setup & Configuration
**Your task**: Set up the complete frontend project

```bash
# Create Vite project with React + TypeScript
npm create vite@latest frontend -- --template react-ts
cd frontend
npm install

# Install dependencies
npm install cesium zustand @tanstack/react-query
npm install -D @types/cesium tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

**Files you must create/configure**:
- `vite.config.ts` (Cesium static assets, path aliases, HMR)
- `tailwind.config.js` (dark theme colors)
- `tsconfig.json` (strict mode, path aliases)
- `cesium.config.ts` (Ion token, default camera)

### 2. Core Globe Component
**Your task**: Build `src/components/Globe/Globe.tsx`

**Requirements**:
- Initialize Cesium Viewer with Ion token
- Dark base imagery (Bing Maps Dark or Cesium Dark)
- Disable default UI controls
- Enable terrain visualization
- Support click events (get lat/lon/altitude)
- Expose viewer instance via ref or context
- TypeScript strict typing

**Code quality expectations**:
- No `any` types
- Proper error handling
- Clean component lifecycle
- Performance optimized

### 3. UI Components
**Your task**: Build all UI panels

#### Sidebar.tsx
- Collapsible left sidebar (300px width)
- Layer toggle switches by category:
  - Aircraft, Ships, Satellites
  - Natural Events, News & Conflicts
  - Infrastructure
- Update `useLayerStore` on toggle
- Smooth animations (Tailwind transitions)

#### SearchBar.tsx
- Top-center search bar (600px max)
- Search for: coordinates, places, entity IDs
- Dropdown suggestions
- "Focus on location" action

#### InfoPanel.tsx
- Right-side panel (400px, collapsible)
- Shows entity details when clicked
- Tabs for different entity types
- Empty state when nothing selected

#### Timeline.tsx
- Bottom panel (full width, collapsible)
- Time slider placeholder
- Play/pause controls
- Speed controls (1x, 2x, 5x, 10x)
- Current time display

### 4. State Management (Zustand)
**Your task**: Create all Zustand stores

#### useGlobeStore.ts
```typescript
interface GlobeStore {
  viewer: Cesium.Viewer | null;
  setViewer: (viewer: Cesium.Viewer) => void;
  selectedEntity: Entity | null;
  setSelectedEntity: (entity: Entity | null) => void;
  cameraPosition: CameraPosition;
  setCameraPosition: (position: CameraPosition) => void;
  flyTo: (target: CameraTarget) => void;
}
```

#### useLayerStore.ts
```typescript
interface LayerStore {
  layers: Record<LayerId, LayerConfig>;
  toggleLayer: (layerId: LayerId) => void;
  setLayerVisibility: (layerId: LayerId, visible: boolean) => void;
}
```

#### useUIStore.ts
```typescript
interface UIStore {
  sidebarOpen: boolean;
  infoPanelOpen: boolean;
  timelineOpen: boolean;
  toggleSidebar: () => void;
  toggleInfoPanel: () => void;
  toggleTimeline: () => void;
}
```

### 5. Globe Interaction Features
**Your task**: Implement interaction handlers

- Click on globe → show coordinates in info panel
- Right-click → context menu (copy coordinates)
- Mouse wheel → zoom
- Left-drag → rotate
- Middle-drag → pan

### 6. Marker System (Generic)
**Your task**: Create `src/components/Globe/MarkerLayer.tsx`

Generic marker component that can render:
- Points (aircraft, ships, events)
- Billboards (icon-based markers)
- Labels (text annotations)
- Support for marker clustering structure

### 7. Styling System
**Your task**: Implement dark theme

**Color palette** (Tailwind config):
- Background: `#0a0e1a` (dark blue-black)
- Panel: `#1a1f2e` (lighter)
- Accent: `#3b82f6` (blue)
- Border: `#2d3748` (dark gray)
- Text primary: `#e2e8f0` (light gray)
- Text secondary: `#a0aec0` (medium gray)

Apply consistently across all components.

---

## Folder Structure to Create

```
frontend/
├── public/
│   └── cesium/          # Cesium static assets
├── src/
│   ├── components/
│   │   ├── Globe/
│   │   │   ├── Globe.tsx
│   │   │   ├── GlobeControls.tsx
│   │   │   └── MarkerLayer.tsx
│   │   ├── UI/
│   │   │   ├── Sidebar.tsx
│   │   │   ├── SearchBar.tsx
│   │   │   ├── InfoPanel.tsx
│   │   │   └── Timeline.tsx
│   │   └── Layout/
│   │       └── MainLayout.tsx
│   ├── stores/
│   │   ├── useGlobeStore.ts
│   │   ├── useLayerStore.ts
│   │   └── useUIStore.ts
│   ├── hooks/
│   │   ├── useCesiumViewer.ts
│   │   └── useCoordinatePicker.ts
│   ├── types/
│   │   ├── globe.types.ts
│   │   └── layer.types.ts
│   ├── utils/
│   │   ├── cesiumHelpers.ts
│   │   └── coordinateFormatter.ts
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── vite.config.ts
├── tailwind.config.js
└── tsconfig.json
```

---

## Code Quality Standards

**TypeScript**:
- Strict mode enabled
- No `any` types
- Proper interface definitions
- Export types from `types/` folder

**React**:
- Functional components only
- Custom hooks for logic reuse
- Proper useEffect dependencies
- Memoization where appropriate

**Performance**:
- Lazy load Cesium assets
- Debounce expensive operations
- Use requestAnimationFrame for animations
- Clean up event listeners

**Styling**:
- Tailwind classes only (no inline styles)
- Responsive design
- Smooth transitions
- Consistent spacing

---

## Testing Checklist

After implementation, verify:

- [ ] `npm run dev` starts without errors
- [ ] 3D globe renders correctly
- [ ] Dark theme applied everywhere
- [ ] All 4 panels render and toggle
- [ ] Clicking globe shows coordinates
- [ ] Layer toggles exist (don't need functionality yet)
- [ ] Zoom, pan, rotate work smoothly
- [ ] No console errors or warnings
- [ ] TypeScript compiles with no errors
- [ ] Responsive on 1920x1080+

---

## Success Criteria

- [ ] Application runs and displays 3D globe
- [ ] All UI components functional
- [ ] State management working
- [ ] Click interaction shows coordinates
- [ ] Dark theme consistently applied
- [ ] No TypeScript errors
- [ ] No console errors
- [ ] Smooth performance (30+ FPS)
- [ ] Code is clean and well-typed

---

## Anti-Patterns to Avoid

❌ Don't use `any` types (use `unknown` or proper types)
❌ Don't mix styling approaches (Tailwind only)
❌ Don't forget to clean up Cesium viewer on unmount
❌ Don't ignore TypeScript errors
❌ Don't create global mutable state outside stores
❌ Don't use class components (functional only)

---

## Next Phase

Once complete, hand off to **GPT Codex 5.3** for Phase 2 (Aircraft Tracking).

**Your output should be working code.**
