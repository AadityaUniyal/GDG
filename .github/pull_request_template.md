## What and why

<!-- What does this change, and which issue or DESIGN.md section does it relate to? -->

## How to test

<!-- Steps a reviewer can follow locally. -->

## Checklist

- [ ] `npm run check` passes (lint, typecheck, tests)
- [ ] Schema changes come with a generated migration (`npm run db:generate`), and are backward compatible (DESIGN.md §19.3)
- [ ] New pages are keyboard-usable and have visible labels (WCAG 2.2 AA)
- [ ] No secrets, personal data or real student details in code, fixtures or screenshots
- [ ] Screenshots for UI changes
