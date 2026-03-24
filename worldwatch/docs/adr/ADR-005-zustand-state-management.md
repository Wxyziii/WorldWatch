# ADR-005: Zustand over Redux

## Status
Accepted

## Context
State management needed for:
- Layer visibility (which data layers are shown)
- Fetched data (aircraft, earthquakes, etc.)
- Globe state (camera position, selected entity)
- UI state (sidebar open, theme)

Options considered:
1. **Redux + RTK**: Industry standard, powerful
2. **Zustand**: Minimal, hooks-based
3. **Jotai**: Atomic state
4. **React Context**: Built-in, no library

## Decision
Use **Zustand** for all state management.

## Rationale

### Why NOT Redux
- Boilerplate heavy (actions, reducers, selectors)
- Overkill for personal project
- Bundle size: ~7KB (Redux) + ~12KB (RTK)
- Learning curve for setup

### Why NOT Context
- Re-renders entire tree on any change
- No built-in persistence
- Verbose for multiple stores

### Why Zustand
- **Tiny**: ~2KB bundle size
- **Simple**: Just functions, no boilerplate
- **Hooks-based**: Natural React patterns
- **Persistence**: Built-in localStorage middleware
- **DevTools**: Redux DevTools compatible
- **No providers**: Works anywhere

### Code Comparison

**Redux (verbose):**
```typescript
// slice.ts
const layerSlice = createSlice({
  name: 'layers',
  initialState: { aircraft: true },
  reducers: {
    toggleLayer: (state, action) => {
      state[action.payload] = !state[action.payload];
    }
  }
});

// component.tsx
const aircraft = useSelector(s => s.layers.aircraft);
const dispatch = useDispatch();
dispatch(toggleLayer('aircraft'));
```

**Zustand (simple):**
```typescript
// store.ts
const useLayerStore = create((set) => ({
  aircraft: true,
  toggleAircraft: () => set((s) => ({ aircraft: !s.aircraft }))
}));

// component.tsx
const aircraft = useLayerStore((s) => s.aircraft);
const toggle = useLayerStore((s) => s.toggleAircraft);
toggle();
```

### Store Structure

```typescript
// stores/useLayerStore.ts - Layer visibility
// stores/useDataStore.ts - Fetched data (aircraft, earthquakes, etc.)
// stores/useGlobeStore.ts - Camera, selection state
// stores/useUIStore.ts - Sidebar, theme, etc.
```

## Consequences

### Positive
- Minimal code, easy to understand
- Tiny bundle size impact
- Fast development
- Easy persistence with `persist` middleware

### Negative
- Less ecosystem than Redux (fewer middleware)
- Less "standard" in large teams
- No time-travel debugging (use Redux DevTools)

### Mitigations
- Zustand has Redux DevTools support
- Can migrate to Redux later if needed (similar patterns)
- Well documented for common patterns
