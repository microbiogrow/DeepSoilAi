# Core Components

This document outlines core UI components and their accessibility notes. Styling follows `docs/cloud-deliverables/tokens.json` and the app theme in `src/renderer/styles/theme.ts`.

## Button
- Props: `variant (primary|secondary|ghost)`, `size (sm|md|lg)`, `disabled`, `onClick`.
- States: default, hover, active, focus-visible, disabled.
- A11y: `role=button` (implicit), keyboard Space/Enter, focus ring visible.

## Input
- Props: `type`, `id`, `name`, `value`, `onChange`, `placeholder`, `disabled`, `aria-describedby`.
- States: default, focus, error.
- A11y: label association via `label[for]` → `input#id`, error messaging via `aria-describedby`.

## Table
- Props: `columns[]`, `rows[]`, `pagination`, `onSort`, `onSelect`.
- A11y: semantic `<table>`, `<thead>`, `<tbody>`, `<th scope="col">`, keyboard navigation for focusable cells.

## Modal
- Props: `isOpen`, `onClose`, `title`, `children`, `aria-label`.
- A11y: trap focus, `role=dialog`, `aria-modal=true`, close on Escape.

## Pagination
- Props: `page`, `pageSize`, `total`, `onPageChange`.
- A11y: list of links/buttons with `aria-current` on active page; keyboard navigation.

Source references:
- Layouts and visual usage: `src/renderer/components/Layout.tsx`, `src/renderer/pages/Settings.tsx`, `src/renderer/pages/Login.tsx`, `src/renderer/pages/Monitoring.tsx`.
- Theming: `src/renderer/contexts/ThemeContext.tsx`, `src/renderer/styles/theme.ts`.

Design constraints:
- High contrast for dark theme; minimum color contrast ratio 4.5:1 for text.
- Focus outlines must be visible on keyboard navigation.
