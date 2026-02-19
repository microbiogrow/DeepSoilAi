#!/bin/bash
set -e

# Color output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}DeepSoilAI Desktop - Simple Release Script${NC}"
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
  echo -e "${YELLOW}Warning: Git workspace is not clean.${NC}"
  echo "You should commit your changes before creating a release."
  
  read -p "Continue anyway? (y/N) " -n 1 -r
  echo
  if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    exit 1
  fi
fi

# Bump version using npm version
echo -e "${YELLOW}Bumping ${RELEASE_TYPE} version...${NC}"
npm version $RELEASE_TYPE --no-git-tag-version

# Get new version
NEW_VERSION=$(node -e "console.log(require('./package.json').version)")
echo -e "${GREEN}New version: ${NEW_VERSION}${NC}"

# Build and package
echo -e "${YELLOW}Building and packaging application...${NC}"
NODE_ENV=production npm run package

# Ask to commit changes
echo
read -p "Commit version bump to git? (Y/n) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Nn]$ ]]; then
  git add package.json package-lock.json
  git commit -m "Bump version to ${NEW_VERSION}"
  
  # Create a git tag
  echo -e "${YELLOW}Creating git tag v${NEW_VERSION}...${NC}"
  git tag -a "v${NEW_VERSION}" -m "Release v${NEW_VERSION}"
  
  echo -e "${GREEN}✅ Version bumped and git tag created!${NC}"
  echo
  echo "Next steps:"
  echo "1. Push the commit:  git push origin HEAD"
  echo "2. Push the tag:     git push origin v${NEW_VERSION}"
  echo "3. Upload the DMG files from the release directory to GitHub"
else
  echo -e "${YELLOW}Skipped git commit and tag.${NC}"
  echo "You can manually commit the version bump later."
fi

echo
echo -e "${GREEN}✅ Release process complete!${NC}"
echo "DMG files are available in the release directory."

exit 0
