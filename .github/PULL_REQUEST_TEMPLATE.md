## Summary

<!-- Briefly describe what this PR changes and why. -->

## Type of Change

- [ ] Bug fix
- [ ] New feature / customization option
- [ ] UI / Web Studio polish
- [ ] Documentation / CI / packaging

## Verification Checklist

- [ ] Unit tests pass (`QT_QPA_PLATFORM=offscreen QT_QPA_PLATFORMTHEME="" python3 -m unittest discover -s tests -v`)
- [ ] Added or updated tests for behavioral changes
- [ ] Updated `docs/` or `README.md` if user-facing behavior changed
- [ ] Preserved LaTeX `-no-shell-escape` sandbox, path traversal guards, and session checks (for web/core changes)
