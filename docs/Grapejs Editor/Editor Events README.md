## Grapejs Events-

GrapesJS provides a robust event system that allows you to listen to and act upon various events in the editor lifecycle. These events are emitted from different parts of the editor, such as the canvas, components, panels, storage, and commands.

## Editor Events -
## These are core editor events you can listen to using editor.on(eventName, callback):

<!-- Grapejs provide multiple events, some of them as fallow - -->

- **load** - Triggered when the editor is loaded.

- **component:update** - When any property of a component changes.

- **component:selected** - When a component is selected.

- **component:drag:start** - Component drag started.

- **component:drag:end** - Component drag ended.

- **block:drag:start** - When block drag starts.

- **block:drag:stop** - When block drag ends.

- **Examples** -
  editor.on('component:add', (model) => {
    console.log('Component added:', model);
  });

  editor.on('component:selected', component => {
    console.log('component selected', component);
  });