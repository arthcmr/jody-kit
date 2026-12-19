// Public entry for jody-kit/exec (JK-69): the executive cards, their `exec` board item and `execWidgets`. Its own
// subpath so an app that shows no executive cards pays nothing for them: jody-kit/widgets and the default registry of
// jody-kit/board/full leave them out. A host opts in by passing `execWidgets` through `widgetOptions.extra`.
// The code stays in src/widgets/exec (it is built from the data widgets' parts); this file only names the surface.
export * from '../widgets/exec';
