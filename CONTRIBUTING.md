# Contributing to Fatomate Extension

First off, thank you for considering contributing to Fatomate! It's people like you that make this tool better for everyone.

## Code of Conduct

By participating in this project, you agree to maintain a respectful and inclusive environment for all contributors.

## How Can I Contribute?

### Reporting Bugs

Before creating bug reports, please check the existing issues to avoid duplicates. When you create a bug report, include as many details as possible:

- **Use a clear and descriptive title**
- **Describe the exact steps to reproduce the problem**
- **Provide specific examples** (screenshots, code snippets)
- **Describe the behavior you observed** and what you expected
- **Include your environment details** (browser version, OS, extension version)

### Suggesting Enhancements

Enhancement suggestions are tracked as GitHub issues. When creating an enhancement suggestion:

- **Use a clear and descriptive title**
- **Provide a detailed description** of the suggested enhancement
- **Explain why this enhancement would be useful**
- **List any similar features** in other tools if applicable

### Pull Requests

1. **Fork the repository** and create your branch from `main`
2. **Make your changes** following our coding standards
3. **Test thoroughly** - ensure your changes work as expected
4. **Update documentation** if you're changing functionality
5. **Write clear commit messages** describing what and why
6. **Submit a pull request** with a comprehensive description

## Development Setup

```bash
# Clone your fork
git clone https://github.com/YOUR_USERNAME/automate-facebook-extension.git
cd automate-facebook-extension

# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

## Coding Standards

### TypeScript

- Use TypeScript for all new code
- Define proper types and interfaces
- Avoid `any` types when possible
- Use meaningful variable and function names

### Code Style

- Use 2 spaces for indentation
- Use semicolons
- Use single quotes for strings
- Add comments for complex logic
- Keep functions small and focused

### React Components

- Use functional components with hooks
- Keep components focused on a single responsibility
- Extract reusable logic into custom hooks
- Use proper prop types

### Example

```typescript
// Good
interface UserData {
  id: string;
  name: string;
  email: string;
}

function processUser(user: UserData): string {
  return `${user.name} (${user.email})`;
}

// Bad
function processUser(user: any) {
  return user.name + " (" + user.email + ")";
}
```

## Testing

- Test your changes manually in the browser
- Verify all existing features still work
- Test edge cases and error scenarios
- Check console for errors or warnings

## Commit Messages

Write clear, concise commit messages:

```
feat: add bulk unlike pages feature
fix: resolve memory leak in activity tracker
docs: update installation instructions
refactor: simplify authentication logic
```

### Commit Message Format

- `feat:` - New feature
- `fix:` - Bug fix
- `docs:` - Documentation changes
- `style:` - Code style changes (formatting, etc.)
- `refactor:` - Code refactoring
- `test:` - Adding or updating tests
- `chore:` - Maintenance tasks

## Project Structure

```
src/
├── background.ts       # Service worker
├── content.ts          # Content script
├── inject.ts           # Injected script
├── sidebar.tsx         # Main UI
├── lib/
│   ├── fb-api.ts       # Facebook API
│   ├── fb-actions.ts   # Automation logic
│   └── types.ts        # Type definitions
└── pages/              # UI pages
```

## Key Areas for Contribution

### High Priority

- Bug fixes for existing features
- Performance improvements
- Better error handling
- UI/UX enhancements

### Medium Priority

- New automation features
- Additional filtering options
- Export/import functionality
- Analytics improvements

### Low Priority

- Code refactoring
- Documentation improvements
- Test coverage
- Accessibility enhancements

## Questions?

Feel free to:

- Open an issue for discussion
- Join our GitHub Discussions
- Reach out to [@fabwaseem](https://github.com/fabwaseem)

## Recognition

Contributors will be recognized in:

- README.md contributors section
- Release notes
- Project documentation

Thank you for contributing to Fatomate! 🚀
