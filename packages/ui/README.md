# @deepsoil/ui

Shared DeepSoil UI library for web + desktop parity.

## Features
- Design tokens (colors, spacing, radii, typography)
- Core components (starting with `Button`)
- ESM + CJS builds with type declarations

## Usage
Install and import in your app (React 18+):

```tsx
import { Button, colors } from '@deepsoil/ui';

export default function Example() {
  return <Button variant="primary">Click me</Button>;
}
```

## Build
From the `packages/ui` directory:

```bash
npm install
npm run build
```

Outputs `dist/index.mjs`, `dist/index.cjs`, and `dist/index.d.ts`.

## Next Steps
- Port full design tokens from desktop
- Add primitives (Input, Select, Checkbox, Tooltip, Tabs, Modal)
- Add data display (Table/Grid, Pagination, Breadcrumbs)
- Wire Storybook for visual baselines
- Port Samples/Slides/Frames views and align props with backend APIs
