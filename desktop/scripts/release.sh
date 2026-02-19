#!/bin/bash
set -e

# Color output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}DeepSoilAI Desktop - Release Script${NC}"
echo "=================================================="

# Check if release type is provided
if [ -z "$1" ]; then
  echo -e "${RED}Error: Release type is required.${NC}"
  echo "Usage: $0 <release-type>"
  echo "Release types: major, minor, patch"
  exit 1
fi

RELEASE_TYPE=$1

# Validate release type
if [[ "$RELEASE_TYPE" != "major" && "$RELEASE_TYPE" != "minor" && "$RELEASE_TYPE" != "patch" ]]; then
  echo -e "${RED}Error: Invalid release type.${NC}"
  echo "Valid release types: major, minor, patch"
  exit 1
fi

# Get current version
CURRENT_VERSION=$(node -e "console.log(require('./package.json').version)")
echo -e "${YELLOW}Current version: ${CURRENT_VERSION}${NC}"

# Check if git workspace is clean
if [[ -n $(git status -s) ]]; then
  echo -e "${RED}Error: Git workspace is not clean.${NC}"
  echo "Please commit or stash your changes before creating a release."
  exit 1
fi

# Create release branch
BRANCH_NAME="release/v${CURRENT_VERSION}"
git checkout -b $BRANCH_NAME

# Bump version
echo -e "${YELLOW}Bumping ${RELEASE_TYPE} version...${NC}"
npm version $RELEASE_TYPE --no-git-tag-version

# Get new version
NEW_VERSION=$(node -e "console.log(require('./package.json').version)")
echo -e "${GREEN}New version: ${NEW_VERSION}${NC}"

# Update version in README if exists
if [ -f "README.md" ]; then
  sed -i '' "s/version ${CURRENT_VERSION}/version ${NEW_VERSION}/g" README.md
fi

# Commit version changes
git add package.json package-lock.json README.md
git commit -m "Bump version to ${NEW_VERSION}"

# Build the application
echo -e "${YELLOW}Building application...${NC}"
NODE_ENV=production npm run build

# Package the application
echo -e "${YELLOW}Packaging application...${NC}"
NODE_ENV=production ./scripts/two-step-package.sh

# Create a tag
echo -e "${YELLOW}Creating git tag v${NEW_VERSION}...${NC}"
git tag -a "v${NEW_VERSION}" -m "Release v${NEW_VERSION}"

echo -e "${GREEN}Release v${NEW_VERSION} created successfully!${NC}"
echo ""
echo "Next steps:"
echo "1. Push the branch: git push origin $BRANCH_NAME"
echo "2. Push the tag:    git push origin v${NEW_VERSION}"
echo "3. Create a PR to merge $BRANCH_NAME into main"
echo "4. After PR is merged, checkout main and pull changes"
echo "5. Distribute the DMG files in the release directory"

exit 0
