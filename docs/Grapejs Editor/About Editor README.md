## About Editor Basic Rules

GrapesJS is a free and open-source web builder framework used to build HTML templates through a visual interface. It enables users to drag and drop components, configure styles, and manage layouts visually without writing code directly — making it ideal for building responsive designs and CMS-driven layouts.

## Overview of Key Editor Concepts

1. **Initialization -**
The editor is initialized using grapesjs.init().

You define the target container, dimensions, and other configurations.

Canvas includes external styles and scripts that affect the preview environment inside the editor.

2. **Plugins -**
GrapesJS supports a variety of plugins.

Example plugins used:
    - **gjs-blocks-basic**: Basic content blocks like text, image, video. <br/>
    - **grapesjs-custom-code**: Allows adding custom HTML/JS/CSS.

3. **Block Manager -** <br />
    Blocks are draggable components in the left panel. You can group blocks using the category property.Blocks can be simple HTML structures or complex components with scripts.

4. **Style Manager -**
    - The style manager allows users to visually apply CSS styles to components.
    - Custom sectors group related CSS properties.

5. **Custom Components -**

    - Components can include HTML + inline scripts (using IIFE pattern).
    - Dynamic rendering and functionality can be embedded directly within the component block definition.

## Initialization

```js
// How To initialize editor
const gJeditor = grapesjs.init({
  container: '#gjs',
  fromElement: true,
  height: '100vh',
  width: 'auto',
  storageManager: false,
  canvas: {
    styles: [
      'https://cdn.jsdelivr.net/npm/bootstrap@5.0.2/dist/css/bootstrap.min.css',
      'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap',
      'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css',
      '/static/eg.dynamics_page/css/eg_template2.css',
    ],
    scripts: [
      'https://code.jquery.com/jquery-3.6.0.min.js',
      'https://cdn.jsdelivr.net/npm/bootstrap@5.0.2/dist/js/bootstrap.bundle.min.js',
      '/static/eg.dynamics_page/js/eg_template2_helper.js',
    ]
  }
   <!-- Plugins , Grapejs provide multiple plugins we can use plugins as per our needs -->
    plugins: [
        "gjs-blocks-basic",   // Core set of basic blocks (text, image, video, etc.)
        "grapesjs-custom-code" // Plugin to add custom HTML/JS code blocks
    ],
    pluginsOpts: {
        "gjs-blocks-basic": {
            category: 'Basic Components', // Group name shown in the block panel
        },
        "grapesjs-custom-code": {
            category: 'Basic Components'  // Assigns custom code block to the same group
        }
    },

    <!-- The Style Manager UI configuration, Styles will be appended to the element with id 'style-manager-container' -->
    styleManager: {
        // These styles appendTo: '#style-manager-container'.
        sectors: [
            {
                name: 'Dimension',
                open: false,
                buildProps: ['width', 'height','margin-top', 'margin-right', 'margin-bottom', 'margin-left'],
                    properties: [
                        {
                            name: 'Center Horizontally',
                            property: 'margin',
                            type: 'select',
                            options: [
                                { value: 'none', name: 'none' },
                                { value: 'auto', name: 'center' },
                            ]
                        },
                    ]
            },
            {
                name: 'Typography',
                open: false,
                buildProps: ['font-size', 'font-weight', 'font-family', 'color', 'text-align', 'background', 'text-decoration'],
                properties: [
                    {
                        name: 'text-decoration',
                        property: 'text-decoration',
                        type: 'select',
                        options: [
                            { value: 'underline', name: 'underline' },
                            { value: 'none', name: 'none' },
                        ]
                    },
                    {
                        name: 'vertical-align',
                        property: 'justify-content',
                        type: 'select',
                        options: [
                            { value: 'flex-start', name: 'top' },
                            { value: 'center', name: 'center' },
                            { value: 'flex-end', name: 'bottom' },
                        ]
                    }
                ]
            },
            {
                name: 'Decorations',
                open: false,
                buildProps: ['background-color', 'border-radius', 'background-image','background-repeat','background-position','background-size', 'border', 'opacity'],
            },
            {
                name: 'Flex',
                open: false,
                buildProps: ['display', 'flex-direction', 'justify-content', 'align-items', 'flex-grow'],
            }
        ]
    },
    blockManager: {
        blocks: [
            <!-- All custom components are defined inside the 'blocks' array of the block manager -->
            {
                category: 'Homepage Components',
                id: '<component_id>',
                label: '<i class="eg_gjs_label_icon fa fa-icon"></i><br/><b>Component Name</b>',
                content: {
                    ...eg_gjs_parent_component_properties,
                    components: [
                    {
                        name: '<Descriptive Name>',
                        tagName: 'div',
                        ...eg_gjs_child_component_properties,
                        content: '<HTML content here>'
                    },
                    {
                        tagName: 'script',
                        selectable: false,
                        content: '(' + (() => {
                            // IIFE Script, we can add component related scripts inside this IIFE scripts of that component
                        }).toString() + ')()'
                    }
                    ]
                }
            }
        ]
    }
});
```
![GrapesJS Editor Screenshot](./Images/editor_style_manager.webp)
