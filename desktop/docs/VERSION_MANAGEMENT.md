# Version Management and Release Process

This document outlines the version management and release process for DeepSoilAI Desktop.

## Version Display

The application now displays its version in two ways:
1. In the sidebar UI via the `VersionDisplay` component
2. In the About dialog, accessible from the sidebar

## Version Structure

We follow Semantic Versioning (SemVer):

- **MAJOR** version (1.0.0): Breaking changes
- **MINOR** version (0.1.0): New features, backwards-compatible
- **PATCH** version (0.0.1): Bug fixes, backwards-compatible

## Release Scripts

### Package Script
```bash
npm run package
```
This creates a DMG file without rebuilding native modules, using our mock database services.

### Version Scripts
```bash
# Bump patch version (1.0.0 -> 1.0.1)
npm run version:patch

# Bump minor version (1.0.0 -> 1.1.0)
npm run version:minor

# Bump major version (1.0.0 -> 2.0.0)
npm run version:major
```

## Auto-Update System

The application is now configured with an auto-update system using `electron-updater`. When a new version is available:

1. Users will see a notification in the bottom-right corner
2. They can choose to download and install the update
3. The update will be applied when the application restarts

For auto-updates to work:
- The application must be code-signed
- Updates must be published to GitHub releases or another compatible endpoint
- The `publish` configuration in electron-builder must point to the correct repository

## Release Workflow

1. **Develop features** on feature branches
2. **Create a release branch**: `release/v1.x.x`
3. **Bump the version**: 
   ```bash
   npm run version:patch  # or minor/major
   ```
4. **Build and package**:
   ```bash
   npm run package
   ```
5. **Test** the packaged application
6. **Create a tag** and push:
   ```bash
   git tag v1.x.x
   git push origin v1.x.x
   ```
7. **Upload** the DMG files to GitHub releases
8. **Merge** the release branch to main

## Future Improvements

- Add proper code signing for macOS
- Configure automated CI/CD for releases
- Add a custom application icon
- Enable asar packaging for better performance
- Properly integrate native modules (SQLite3)
